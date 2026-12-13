import Booking from '../models/Booking.js';
import FitnessClass from '../models/FitnessClass.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { CHANGE_CUTOFF_HOURS } from '../config/constants.js';
import { refund, gatewayEnabled } from './razorpay.js';
import { notifyUser } from './notify.js';
import { templates } from './emailTemplates.js';

/** Atomically takes one seat in a future, scheduled class. Returns the class or null when full/unavailable. */
export function reserveSeat(classId) {
  return FitnessClass.findOneAndUpdate(
    {
      _id: classId,
      status: 'scheduled',
      startTime: { $gt: new Date() },
      $expr: { $lt: ['$bookedCount', '$capacity'] },
    },
    { $inc: { bookedCount: 1 } },
    // return the class as it is after the update (Mongoose 9 replaced `new: true` with this option)
    { returnDocument: 'after' }
  );
}

export function releaseSeat(classId) {
  return FitnessClass.updateOne({ _id: classId, bookedCount: { $gt: 0 } }, { $inc: { bookedCount: -1 } });
}

export const isBeforeCutoff = (cls) => new Date(cls.startTime).getTime() - Date.now() > CHANGE_CUTOFF_HOURS * 3600 * 1000;

async function refundBookingPayment(booking) {
  const payment = booking.payment && (await Payment.findById(booking.payment));
  if (!payment || payment.status !== 'paid') return 'none';
  try {
    if (payment.provider === 'razorpay' && gatewayEnabled()) {
      const result = await refund(payment.paymentId, payment.amount);
      payment.refundId = result.id;
    }
    payment.status = 'refunded';
    await payment.save();
    return 'refunded';
  } catch (err) {
    console.error('Refund failed:', err.message);
    return 'failed';
  }
}

/**
 * Cancels a booking, frees its seat, refunds when eligible and notifies the user.
 * `byTrainer` forces a full refund (the trainer cancelled the class).
 */
export async function cancelBooking(booking, { reason = 'Cancelled by user', byTrainer = false, notify = true } = {}) {
  const cls = booking.fitnessClass?.startTime ? booking.fitnessClass : await FitnessClass.findById(booking.fitnessClass);
  const wasConfirmed = booking.status === 'confirmed';

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  booking.cancelReason = reason;
  booking.holdExpiresAt = undefined;

  if (wasConfirmed && booking.amount > 0) {
    booking.refundStatus = byTrainer || isBeforeCutoff(cls) ? await refundBookingPayment(booking) : 'not_eligible';
  }
  await booking.save();
  await releaseSeat(cls._id);

  if (notify && (wasConfirmed || byTrainer)) {
    const user = booking.user?.email ? booking.user : await User.findById(booking.user);
    const message = byTrainer ? templates.classCancelledByTrainer(user, cls) : templates.bookingCancelled(user, cls, booking.refundStatus);
    notifyUser(user, message);
  }
  return booking;
}

/** Marks a booking confirmed and sends the confirmation (and receipt) notifications. */
export async function confirmBooking(booking, payment = null) {
  booking.status = 'confirmed';
  booking.holdExpiresAt = undefined;
  if (payment) booking.payment = payment._id;
  await booking.save();

  const classId = booking.fitnessClass?._id || booking.fitnessClass;
  const [user, cls] = await Promise.all([User.findById(booking.user), FitnessClass.findById(classId)]);
  notifyUser(user, templates.bookingConfirmed(user, cls));
  if (payment) notifyUser({ ...user.toObject(), preferences: { notifyEmail: true } }, templates.paymentReceipt(user, cls, payment));

  const trainer = await User.findById(booking.trainer);
  if (trainer) notifyUser(trainer, templates.newBookingForTrainer(trainer, user, cls));
  return booking;
}

/** Active = holds a seat. */
export const ACTIVE_STATUSES = ['pending_payment', 'confirmed'];

export function findActiveBooking(userId, classId) {
  return Booking.findOne({ user: userId, fitnessClass: classId, status: { $in: ACTIVE_STATUSES } });
}
