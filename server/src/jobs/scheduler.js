import cron from 'node-cron';
import Booking from '../models/Booking.js';
import FitnessClass from '../models/FitnessClass.js';
import { releaseSeat } from '../services/bookingService.js';
import { notifyUser } from '../services/notify.js';
import { templates } from '../services/emailTemplates.js';

/** Releases seats held by bookings that were never paid. */
export async function expireUnpaidBookings() {
  const expired = await Booking.find({ status: 'pending_payment', holdExpiresAt: { $lt: new Date() } });
  for (const booking of expired) {
    booking.status = 'cancelled';
    booking.cancelReason = 'Payment not completed in time';
    booking.cancelledAt = new Date();
    await booking.save();
    await releaseSeat(booking.fitnessClass);
  }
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
