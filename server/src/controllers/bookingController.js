import Booking from '../models/Booking.js';
import FitnessClass from '../models/FitnessClass.js';
import HttpError from '../utils/httpError.js';
import { PAYMENT_HOLD_MINUTES } from '../config/constants.js';
import {
  reserveSeat,
  releaseSeat,
  cancelBooking,
  confirmBooking,
  findActiveBooking,
  isBeforeCutoff,
  ACTIVE_STATUSES,
} from '../services/bookingService.js';
import { notifyUser } from '../services/notify.js';
import { templates } from '../services/emailTemplates.js';

const CLASS_POPULATE = {
  path: 'fitnessClass',
  populate: [
    { path: 'trainer', select: 'name avatar' },
    { path: 'trainerProfile', select: 'ratingAvg' },
  ],
};

/** POST /api/bookings  body: { classId } */
export async function createBooking(req, res) {
  const { classId } = req.body;
  if (!classId) throw new HttpError(400, 'classId is required');
  if (req.user.role !== 'user') throw new HttpError(403, 'Trainer accounts cannot book classes. Use a member account.');

  const existing = await findActiveBooking(req.user._id, classId);
  if (existing) {
    if (existing.status === 'pending_payment') return res.json({ booking: existing, resumed: true });
    throw new HttpError(409, 'You have already booked this class');
  }

  const cls = await reserveSeat(classId);
  if (!cls) {
    const exists = await FitnessClass.exists({ _id: classId });
    throw new HttpError(exists ? 409 : 404, exists ? 'This class is full, has started, or was cancelled' : 'Class not found');
  }

  let booking;
  try {
    booking = await Booking.create({
      user: req.user._id,
      trainer: cls.trainer,
      fitnessClass: cls._id,
      amount: cls.price,
      status: 'pending_payment',
      holdExpiresAt: new Date(Date.now() + PAYMENT_HOLD_MINUTES * 60000),
    });
  } catch (err) {
    await releaseSeat(cls._id);
    throw err;
  }

  // Two clicks at the same moment can both get this far: the older booking wins, the other is dropped.
  const first = await Booking.findOne({ user: req.user._id, fitnessClass: cls._id, status: { $in: ACTIVE_STATUSES } }).sort({ _id: 1 });
  if (first && String(first._id) !== String(booking._id)) {
    await booking.deleteOne();
    await releaseSeat(cls._id);
    return res.json({ booking: first, resumed: true });
  }

  if (cls.price === 0) await confirmBooking(booking);
  res.status(201).json({ booking });
}

function scopeFilter(bookings, scope) {
  const now = Date.now();
  if (scope === 'upcoming') {
    return bookings.filter((b) => ACTIVE_STATUSES.includes(b.status) && new Date(b.fitnessClass.startTime).getTime() > now);
  }
  if (scope === 'past') {
    return bookings.filter((b) => !ACTIVE_STATUSES.includes(b.status) || new Date(b.fitnessClass.startTime).getTime() <= now);
  }
  return bookings;
}

/** GET /api/bookings/me?scope=upcoming|past|all */
export async function myBookings(req, res) {
  const scope = req.query.scope || 'all';
  const bookings = (await Booking.find({ user: req.user._id }).populate(CLASS_POPULATE)).filter((b) => b.fitnessClass);
  const filtered = scopeFilter(bookings, scope).sort((a, b) => {
    const diff = new Date(a.fitnessClass.startTime) - new Date(b.fitnessClass.startTime);
    return scope === 'upcoming' ? diff : -diff;
  });
  res.json({ bookings: filtered });
}

/** GET /api/bookings/trainer?scope=upcoming|past|all (trainer) */
export async function trainerBookings(req, res) {
  const scope = req.query.scope || 'upcoming';
  const bookings = (
    await Booking.find({ trainer: req.user._id, status: { $ne: 'pending_payment' } })
      .populate('user', 'name email phone avatar')
      .populate('fitnessClass')
  ).filter((b) => b.fitnessClass);
  const filtered = scopeFilter(bookings, scope).sort((a, b) => {
    const diff = new Date(a.fitnessClass.startTime) - new Date(b.fitnessClass.startTime);
    return scope === 'upcoming' ? diff : -diff;
  });
  res.json({ bookings: filtered });
}

async function loadOwnBooking(req) {
  const booking = await Booking.findById(req.params.id).populate(CLASS_POPULATE).populate('payment');
  if (!booking) throw new HttpError(404, 'Booking not found');
  const isOwner = String(booking.user) === String(req.user._id);
  const isTrainer = String(booking.trainer) === String(req.user._id);
  if (!isOwner && !isTrainer) throw new HttpError(403, 'This is not your booking');
  return { booking, isOwner };
}

/** GET /api/bookings/:id */
export async function getBooking(req, res) {
  const { booking } = await loadOwnBooking(req);
  res.json({ booking });
}

/** PATCH /api/bookings/:id/cancel */
export async function cancelMyBooking(req, res) {
  const { booking, isOwner } = await loadOwnBooking(req);
  if (!isOwner) throw new HttpError(403, 'Only the member can cancel this booking');
  if (!ACTIVE_STATUSES.includes(booking.status)) throw new HttpError(400, 'This booking is not active');
  if (new Date(booking.fitnessClass.startTime) <= new Date()) throw new HttpError(400, 'The class has already started');

  const cancelled = await cancelBooking(booking, { reason: req.body?.reason || 'Cancelled by user' });
  if (!cancelled) throw new HttpError(409, 'This booking is already cancelled');
  res.json({ booking });
}

/**
 * Other sessions of the same class: same trainer, title and type. Rescheduling changes
 * the time slot of what the member booked; it never swaps it for a different class.
 */
const sameClass = (booking) => ({
  trainer: booking.trainer,
  title: booking.fitnessClass.title,
  type: booking.fitnessClass.type,
});

/** PATCH /api/bookings/:id/reschedule  body: { newClassId } */
export async function rescheduleBooking(req, res) {
  const { booking, isOwner } = await loadOwnBooking(req);
  const { newClassId } = req.body;
  if (!isOwner) throw new HttpError(403, 'Only the member can reschedule this booking');
  if (booking.status !== 'confirmed') throw new HttpError(400, 'Only confirmed bookings can be rescheduled');
  if (!isBeforeCutoff(booking.fitnessClass)) throw new HttpError(400, 'Bookings can only be rescheduled at least 2 hours before class');
  if (!newClassId || String(newClassId) === String(booking.fitnessClass._id)) throw new HttpError(400, 'Choose a different time slot');

  const target = await FitnessClass.findById(newClassId);
  if (!target) throw new HttpError(404, 'That time slot was not found');
  const same = sameClass(booking);
  if (String(target.trainer) !== String(same.trainer) || target.title !== same.title || target.type !== same.type) {
    throw new HttpError(400, 'You can only move to another time slot of the same class');
  }
  if (target.price > booking.amount) throw new HttpError(400, 'That time slot costs more than you paid. Cancel and book it instead.');
  if (await findActiveBooking(req.user._id, target._id)) throw new HttpError(409, 'You already have a booking for that time slot');

  const reserved = await reserveSeat(target._id);
  if (!reserved) throw new HttpError(409, 'That time slot is full or no longer available');

  const fromClass = booking.fitnessClass;
  // Only move it if it is still confirmed for the original slot; otherwise give the new seat back.
  const moved = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'confirmed', fitnessClass: fromClass._id },
    { $set: { fitnessClass: target._id, reminderSent: false }, $push: { rescheduleHistory: { from: fromClass._id, to: target._id } } },
    { returnDocument: 'after' }
  );
  if (!moved) {
    await releaseSeat(target._id);
    throw new HttpError(409, 'This booking was just changed. Refresh the page and try again.');
  }
  await releaseSeat(fromClass._id);

  notifyUser(req.user, templates.bookingRescheduled(req.user, fromClass, reserved));
  await moved.populate(CLASS_POPULATE);
  res.json({ booking: moved });
}

/** GET /api/bookings/:id/reschedule-options — other future time slots of the same class */
export async function rescheduleOptions(req, res) {
  const { booking } = await loadOwnBooking(req);
  // leave out slots this member already holds
  const held = await Booking.find({ user: booking.user, status: { $in: ACTIVE_STATUSES } }).distinct('fitnessClass');
  const classes = await FitnessClass.find({
    ...sameClass(booking),
    status: 'scheduled',
    startTime: { $gt: new Date() },
    _id: { $nin: [booking.fitnessClass._id, ...held] },
    price: { $lte: booking.amount },
    $expr: { $lt: ['$bookedCount', '$capacity'] },
  })
    .sort({ startTime: 1 })
    .limit(30);
  res.json({ classes });
}
