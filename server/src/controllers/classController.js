import FitnessClass from '../models/FitnessClass.js';
import TrainerProfile from '../models/TrainerProfile.js';
import Booking from '../models/Booking.js';
import HttpError, { pick } from '../utils/httpError.js';
import { CLASS_TYPES, TIME_SLOTS, TIMEZONE } from '../config/constants.js';
import { dayRange, fitsAvailability } from '../utils/time.js';
import { cancelBooking, findActiveBooking, ACTIVE_STATUSES } from '../services/bookingService.js';
import { notifyUser } from '../services/notify.js';
import { templates } from '../services/emailTemplates.js';

const POPULATE_TRAINER = [
  { path: 'trainer', select: 'name avatar' },
  { path: 'trainerProfile', select: 'headline ratingAvg ratingCount photos specializations' },
];

const escapeRx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * GET /api/classes
 * Filters: type (csv), level, minDuration, maxDuration, timeSlot (csv: morning,afternoon,evening),
 * date (YYYY-MM-DD), trainer (user id), q, maxPrice, mode, page, limit, sort (time|price|popular)
 */
export async function listClasses(req, res) {
  const { type, level, minDuration, maxDuration, timeSlot, date, trainer, q, maxPrice, mode, sort = 'time' } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

  const filter = { status: 'scheduled', startTime: { $gt: new Date() } };
  if (type) filter.type = { $in: String(type).split(',').filter((t) => CLASS_TYPES.includes(t)) };
  if (level) filter.level = { $in: [level, 'all'] };
  if (mode) filter.mode = mode;
  if (trainer) filter.trainer = trainer;
  if (maxPrice !== undefined && maxPrice !== '') filter.price = { $lte: Number(maxPrice) };
  if (minDuration || maxDuration) {
    filter.duration = {};
    if (minDuration) filter.duration.$gte = Number(minDuration);
    if (maxDuration) filter.duration.$lte = Number(maxDuration);
  }
  if (q) filter.title = new RegExp(escapeRx(q), 'i');
  if (date) {
    const range = dayRange(date);
    if (range) filter.startTime = { $gt: new Date(Math.max(Date.now(), range[0].getTime())), $lt: range[1] };
  }
  if (timeSlot) {
    const hourExpr = { $hour: { date: '$startTime', timezone: TIMEZONE } };
    const slots = String(timeSlot).split(',').map((s) => TIME_SLOTS[s]).filter(Boolean);
    if (slots.length) {
      filter.$expr = { $or: slots.map(([from, to]) => ({ $and: [{ $gte: [hourExpr, from] }, { $lt: [hourExpr, to] }] })) };
    }
  }

  const sortBy = { time: { startTime: 1 }, price: { price: 1, startTime: 1 }, popular: { bookedCount: -1, startTime: 1 } }[sort] || { startTime: 1 };

  const [classes, total] = await Promise.all([
    FitnessClass.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit).populate(POPULATE_TRAINER),
    FitnessClass.countDocuments(filter),
  ]);
  res.json({ classes, total, page, pages: Math.ceil(total / limit) || 1 });
}

/** GET /api/classes/:id */
export async function getClass(req, res) {
  const cls = await FitnessClass.findById(req.params.id).populate(POPULATE_TRAINER);
  if (!cls) throw new HttpError(404, 'Class not found');
  const myBooking = req.user ? await findActiveBooking(req.user._id, cls._id) : null;
  res.json({ class: cls, myBooking });
}

function validateClassInput(body, { partial = false } = {}) {
  const data = pick(body, ['title', 'description', 'type', 'level', 'startTime', 'duration', 'capacity', 'price', 'mode', 'location']);
  if (!partial) {
    for (const field of ['title', 'type', 'startTime', 'duration', 'capacity', 'price']) {
      if (data[field] === undefined || data[field] === '') throw new HttpError(400, `${field} is required`);
    }
  }
  if (data.startTime !== undefined) {
    data.startTime = new Date(data.startTime);
    if (Number.isNaN(data.startTime.getTime())) throw new HttpError(400, 'Invalid start time');
    if (data.startTime <= new Date()) throw new HttpError(400, 'Start time must be in the future');
  }
  for (const n of ['duration', 'capacity', 'price']) if (data[n] !== undefined) data[n] = Number(data[n]);
  return data;
}

async function assertNoOverlap(trainerId, start, duration, ignoreId) {
  const end = new Date(start.getTime() + duration * 60000);
  const others = await FitnessClass.find({
    trainer: trainerId,
    status: 'scheduled',
    _id: { $ne: ignoreId },
    startTime: { $lt: end, $gt: new Date(start.getTime() - 240 * 60000) },
  });
  const clash = others.find((c) => c.endTime > start);
  if (clash) {
    const when = clash.startTime.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: TIMEZONE });
    throw new HttpError(409, `This overlaps with your class "${clash.title}" on ${when}`);
  }
}

const MAX_REPEAT_WEEKS = 12;
const WEEK_MS = 7 * 24 * 3600 * 1000;

/**
 * POST /api/classes (trainer)
 * Optional `repeatWeeks` (0–12) also publishes the class at the same time in each of the
 * following weeks, so members have other time slots of the same class to reschedule to.
 */
export async function createClass(req, res) {
  const data = validateClassInput(req.body);
  const repeatWeeks = Number(req.body.repeatWeeks || 0);
  if (!Number.isInteger(repeatWeeks) || repeatWeeks < 0 || repeatWeeks > MAX_REPEAT_WEEKS) {
    throw new HttpError(400, `Repeat must be between 0 and ${MAX_REPEAT_WEEKS} weeks`);
  }
  const profile = await TrainerProfile.findOne({ user: req.user._id });
  if (!profile) throw new HttpError(400, 'Create your trainer profile first');
  if (!fitsAvailability(data.startTime, data.duration, profile.availability)) {
    throw new HttpError(400, 'This time is outside your availability. Update your availability or pick another time.');
  }
  // check every week before saving any, so a clash never leaves half a series behind
  const starts = Array.from({ length: repeatWeeks + 1 }, (_, week) => new Date(data.startTime.getTime() + week * WEEK_MS));
  for (const start of starts) await assertNoOverlap(req.user._id, start, data.duration);

  const classes = await FitnessClass.insertMany(
    starts.map((startTime) => ({ ...data, startTime, trainer: req.user._id, trainerProfile: profile._id }))
  );
  res.status(201).json({ class: classes[0], classes });
}

async function ownedClass(req) {
  const cls = await FitnessClass.findById(req.params.id);
  if (!cls) throw new HttpError(404, 'Class not found');
  if (String(cls.trainer) !== String(req.user._id)) throw new HttpError(403, 'This is not your class');
  return cls;
}

/** PUT /api/classes/:id (trainer, owner) */
export async function updateClass(req, res) {
  const cls = await ownedClass(req);
  if (cls.status !== 'scheduled' || cls.startTime <= new Date()) throw new HttpError(400, 'Only upcoming scheduled classes can be edited');

  const data = validateClassInput(req.body, { partial: true });
  if (data.capacity !== undefined && data.capacity < cls.bookedCount) {
    throw new HttpError(400, `Capacity cannot be lower than the ${cls.bookedCount} seats already booked`);
  }
  if (cls.bookedCount > 0 && data.price !== undefined && data.price !== cls.price) {
    throw new HttpError(400, 'Price cannot change after people have booked');
  }
  const timeChanged = data.startTime && data.startTime.getTime() !== cls.startTime.getTime();
  const durationChanged = data.duration !== undefined && data.duration !== cls.duration;
  if (timeChanged || durationChanged) {
    const profile = await TrainerProfile.findOne({ user: req.user._id });
    const start = data.startTime || cls.startTime;
    const duration = data.duration ?? cls.duration;
    if (!fitsAvailability(start, duration, profile.availability)) throw new HttpError(400, 'This time is outside your availability');
    await assertNoOverlap(req.user._id, start, duration, cls._id);
  }

  Object.assign(cls, data);
  await cls.save();

  if (timeChanged) {
    const bookings = await Booking.find({ fitnessClass: cls._id, status: 'confirmed' }).populate('user');
    bookings.forEach((b) => notifyUser(b.user, templates.classTimeChanged(b.user, cls)));
  }
  res.json({ class: cls });
}

/** DELETE /api/classes/:id (trainer, owner) — cancels the class and refunds everyone */
export async function cancelClass(req, res) {
  const cls = await ownedClass(req);
  if (cls.status !== 'scheduled') throw new HttpError(400, 'Class is already cancelled or completed');
  cls.status = 'cancelled';
  await cls.save();

  const bookings = await Booking.find({ fitnessClass: cls._id, status: { $in: ACTIVE_STATUSES } }).populate('user');
  for (const booking of bookings) {
    booking.fitnessClass = cls;
    await cancelBooking(booking, { reason: req.body?.reason || 'Class cancelled by trainer', byTrainer: true });
  }
  res.json({ class: cls, cancelledBookings: bookings.length });
}

/** GET /api/classes/mine?scope=upcoming|past (trainer) */
export async function myClasses(req, res) {
  const now = new Date();
  const scope = req.query.scope || 'upcoming';
  const filter = { trainer: req.user._id };
  if (scope === 'upcoming') Object.assign(filter, { startTime: { $gt: now }, status: 'scheduled' });
  else if (scope === 'past') filter.$or = [{ startTime: { $lte: now } }, { status: { $ne: 'scheduled' } }];
  const classes = await FitnessClass.find(filter).sort({ startTime: scope === 'past' ? -1 : 1 }).limit(100);
  res.json({ classes });
}

/** GET /api/classes/:id/attendees (trainer, owner) */
export async function classAttendees(req, res) {
  const cls = await ownedClass(req);
  const bookings = await Booking.find({ fitnessClass: cls._id, status: { $in: ['confirmed', 'completed', 'pending_payment'] } })
    .populate('user', 'name email phone avatar')
    .sort({ createdAt: 1 });
  res.json({ class: cls, bookings });
}
