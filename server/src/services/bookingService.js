import Booking from '../models/Booking.js';
import FitnessClass from '../models/FitnessClass.js';
import Payment from '../models/Payment.js';
import User from '../models/User.js';
import { CHANGE_CUTOFF_HOURS } from '../config/constants.js';
import { refund } from './razorpay.js';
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

/**
 * Refunds a paid payment once. The status change happens first, as a single database step, so two
 * requests at the same moment can never both reach the payment gateway.
 * Returns 'refunded', 'failed' (still marked paid, so it can be retried) or 'none' (nothing to refund).
 */
export async function refundPayment(paymentId) {
  const payment = paymentId && (await Payment.findOneAndUpdate({ _id: paymentId, status: 'paid' }, { status: 'refunded' }, { returnDocument: 'after' }));
  if (!payment) return 'none';
  if (payment.provider !== 'razorpay') return 'refunded';
  try {
    const result = await refund(payment.paymentId, payment.amount);
    await Payment.updateOne({ _id: payment._id }, { refundId: result.id });
    return 'refunded';
  } catch (err) {
    console.error('Refund failed:', err.message);
    await Payment.updateOne({ _id: payment._id }, { status: 'paid' });
    return 'failed';
  }
}

/**
 * Cancels a booking, frees its seat, refunds when eligible and notifies the user.
 * `byTrainer` forces a full refund (the trainer cancelled the class).
 * Returns false when the booking was already cancelled (e.g. a double click): nothing happens twice.
 */
export async function cancelBooking(booking, { reason = 'Cancelled by user', byTrainer = false, notify = true } = {}) {
  const cancelledAt = new Date();
  // Only the request that flips the status continues. `before` is the booking as it was just before.
  const before = await Booking.findOneAndUpdate(
    { _id: booking._id, status: { $in: ACTIVE_STATUSES } },
    { $set: { status: 'cancelled', cancelledAt, cancelReason: reason }, $unset: { holdExpiresAt: 1 } },
    { returnDocument: 'before' }
  );
  if (!before) return false;
  await releaseSeat(before.fitnessClass);

  const cls = await FitnessClass.findById(before.fitnessClass);
  const wasConfirmed = before.status === 'confirmed';
  let refundStatus = before.refundStatus;
  if (wasConfirmed && before.amount > 0) {
    refundStatus = byTrainer || isBeforeCutoff(cls) ? await refundPayment(before.payment) : 'not_eligible';
    await Booking.updateOne({ _id: before._id }, { refundStatus });
  }
  // keep the caller's copy in step, for the response
  Object.assign(booking, { status: 'cancelled', cancelledAt, cancelReason: reason, refundStatus, holdExpiresAt: undefined });

  if (notify && (wasConfirmed || byTrainer)) {
    const user = await User.findById(before.user);
    const message = byTrainer ? templates.classCancelledByTrainer(user, cls) : templates.bookingCancelled(user, cls, refundStatus);
    notifyUser(user, message);
  }
  return true;
}

/**
 * Marks a booking confirmed and sends the confirmation (and receipt) notifications.
 * Only works from the `from` status, in one database step, so confirming twice sends nothing twice.
 * Returns false when the booking was not in that status any more.
 */
export async function confirmBooking(booking, payment = null, from = 'pending_payment') {
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: from },
    {
      $set: { status: 'confirmed', ...(payment && { payment: payment._id }) },
      $unset: { holdExpiresAt: 1, cancelReason: 1, cancelledAt: 1 },
    },
    { returnDocument: 'after' }
  );
  if (!confirmed) return false;
  Object.assign(booking, { status: 'confirmed', payment: confirmed.payment, holdExpiresAt: undefined, cancelReason: undefined, cancelledAt: undefined });

  const [user, cls, trainer] = await Promise.all([
    User.findById(confirmed.user),
    FitnessClass.findById(confirmed.fitnessClass),
    User.findById(confirmed.trainer),
  ]);
  notifyUser(user, templates.bookingConfirmed(user, cls));
  if (payment) notifyUser({ ...user.toObject(), preferences: { notifyEmail: true } }, templates.paymentReceipt(user, cls, payment));
  if (trainer) notifyUser(trainer, templates.newBookingForTrainer(trainer, user, cls));
  return true;
}

/** cancelReason of bookings whose 15-minute seat hold ran out. A late payment can still revive these. */
export const HOLD_EXPIRED = 'Payment not completed in time';

/**
 * Money arrived for a booking: confirm it, or give the money back.
 * Call it once per payment, after marking the payment paid. Returns 'confirmed', 'refunded' or 'failed'.
 */
export async function settlePayment(booking, payment) {
  if (await confirmBooking(booking, payment)) return 'confirmed';

  // The seat hold ran out while the member was paying: take a seat again if there is one.
  const current = await Booking.findById(booking._id);
  const canRevive =
    current.status === 'cancelled' && current.cancelReason === HOLD_EXPIRED && !(await findActiveBooking(current.user, current.fitnessClass));
  if (canRevive && (await reserveSeat(current.fitnessClass))) {
    if (await confirmBooking(booking, payment, 'cancelled')) return 'confirmed';
    await releaseSeat(current.fitnessClass);
  }
  // Class full, booking cancelled by the member, or already paid with another payment.
  return refundPayment(payment._id);
}

/** Marks a payment as paid. Returns null when another request already did. */
export function claimPayment(payment, paymentId) {
  return Payment.findOneAndUpdate(
    { _id: payment._id, status: { $in: ['created', 'failed'] } },
    { status: 'paid', paymentId },
    { returnDocument: 'after' }
  );
}

/** Active = holds a seat. */
export const ACTIVE_STATUSES = ['pending_payment', 'confirmed'];

export function findActiveBooking(userId, classId) {
  return Booking.findOne({ user: userId, fitnessClass: classId, status: { $in: ACTIVE_STATUSES } });
}
