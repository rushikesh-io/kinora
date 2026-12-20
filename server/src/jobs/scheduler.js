import cron from 'node-cron';
import Booking from '../models/Booking.js';
import FitnessClass from '../models/FitnessClass.js';
import Payment from '../models/Payment.js';
import { cancelBooking, claimPayment, settlePayment, HOLD_EXPIRED } from '../services/bookingService.js';
import { findCapturedPayment, gatewayEnabled } from '../services/razorpay.js';
import { notifyUser } from '../services/notify.js';
import { templates } from '../services/emailTemplates.js';

/**
 * Finds payments the app never heard back about, e.g. the member paid and closed the tab before
 * returning to Kinora. Asks Razorpay, then confirms the booking or refunds the money.
 */
export async function reconcilePayments({ olderThanMs = 2 * 60000 } = {}) {
  if (!gatewayEnabled()) return 0;
  const now = Date.now();
  const open = await Payment.find({
    provider: 'razorpay',
    status: { $in: ['created', 'failed', 'paid'] },
    createdAt: { $gt: new Date(now - 24 * 3600 * 1000), $lte: new Date(now - olderThanMs) },
  }).populate('booking');

  let settled = 0;
  for (const payment of open) {
    const { booking } = payment;
    if (!booking) continue;
    try {
      let paid;
      if (payment.status === 'paid') {
        // normal case: the booking already has its payment. Otherwise the server stopped half-way.
        if (booking.payment || payment.updatedAt > new Date(now - olderThanMs)) continue;
        paid = payment;
      } else {
        const captured = await findCapturedPayment(payment.orderId);
        paid = captured && (await claimPayment(payment, captured.id));
      }
      if (!paid) continue;
      console.log(`Recovered payment for booking ${booking._id}: ${await settlePayment(booking, paid)}`);
      settled += 1;
    } catch (err) {
      console.error('Payment check failed:', err.message);
    }
  }
  return settled;
}

/** Releases seats held by bookings that were never paid. */
export async function expireUnpaidBookings() {
  const expired = await Booking.find({ status: 'pending_payment', holdExpiresAt: { $lt: new Date() } });
  for (const booking of expired) await cancelBooking(booking, { reason: HOLD_EXPIRED, notify: false });
  return expired.length;
}

/** Marks finished classes (and their confirmed bookings) as completed so members can review. */
export async function completeFinishedClasses() {
  const now = Date.now();
  const started = await FitnessClass.find({ status: 'scheduled', startTime: { $lt: new Date(now) } });
  const finished = started.filter((c) => c.endTime.getTime() <= now);
  for (const cls of finished) {
    cls.status = 'completed';
    await cls.save();
    await Booking.updateMany({ fitnessClass: cls._id, status: 'confirmed' }, { status: 'completed' });
  }
  return finished.length;
}

/** Emails a reminder for confirmed bookings whose class starts within the next 24 hours. */
export async function sendReminders() {
  const now = new Date();
  const soon = new Date(now.getTime() + 24 * 3600 * 1000);
  const classIds = await FitnessClass.find({ status: 'scheduled', startTime: { $gt: now, $lt: soon } }).distinct('_id');
  const bookings = await Booking.find({ fitnessClass: { $in: classIds }, status: 'confirmed', reminderSent: false })
    .populate('user')
    .populate('fitnessClass');
  for (const booking of bookings) {
    notifyUser(booking.user, templates.reminder(booking.user, booking.fitnessClass));
    booking.reminderSent = true;
    await booking.save();
  }
  return bookings.length;
}

export async function runAllJobs() {
  try {
    await reconcilePayments(); // before releasing seats, so a paid seat is never given away
    await expireUnpaidBookings();
    await completeFinishedClasses();
    await sendReminders();
  } catch (err) {
    console.error('Scheduled job failed:', err.message);
  }
}

export function startScheduler() {
  cron.schedule('*/5 * * * *', runAllJobs);
  runAllJobs();
}
