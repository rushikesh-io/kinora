import { formatDateTime } from '../utils/time.js';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const clientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();

function classBlock(cls) {
  const where = cls.mode === 'online' ? 'Online' : esc(cls.location || 'In person');
  return `<table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:14px">
    <tr><td style="padding:6px 0;color:#71717a">Class</td><td style="padding:6px 0"><b>${esc(cls.title)}</b></td></tr>
    <tr><td style="padding:6px 0;color:#71717a">When</td><td style="padding:6px 0">${formatDateTime(cls.startTime)} (${cls.duration} min)</td></tr>
    <tr><td style="padding:6px 0;color:#71717a">Where</td><td style="padding:6px 0">${where}</td></tr>
  </table>`;
}

const button = (label, path) =>
  `<p><a href="${clientUrl()}${path}" style="display:inline-block;background:#059669;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${label}</a></p>`;

export const templates = {
  bookingConfirmed: (user, cls) => ({
    subject: `Booking confirmed: ${cls.title}`,
    html: `<p>Hi ${esc(user.name)}, your spot is booked.</p>${classBlock(cls)}${button('View my bookings', '/bookings')}`,
    sms: `Kinora: booking confirmed for ${cls.title} on ${formatDateTime(cls.startTime)}.`,
  }),

  paymentReceipt: (user, cls, payment) => ({
    subject: `Payment received: ₹${payment.amount}`,
    html: `<p>Hi ${esc(user.name)}, we received your payment.</p>
      <table style="width:100%;font-size:14px;margin:12px 0">
        <tr><td style="color:#71717a;padding:4px 0">Amount</td><td><b>₹${payment.amount}</b></td></tr>
        <tr><td style="color:#71717a;padding:4px 0">Payment ID</td><td>${esc(payment.paymentId || payment.orderId)}</td></tr>
        <tr><td style="color:#71717a;padding:4px 0">For</td><td>${esc(cls.title)}</td></tr>
      </table>`,
  }),

  bookingCancelled: (user, cls, refundStatus) => ({
    subject: `Booking cancelled: ${cls.title}`,
    html: `<p>Hi ${esc(user.name)}, your booking has been cancelled.</p>${classBlock(cls)}
      <p>${refundStatus === 'refunded' ? 'A full refund has been issued to your original payment method.' : refundStatus === 'not_eligible' ? 'This cancellation was inside the refund window, so no refund applies.' : ''}</p>`,
    sms: `Kinora: your booking for ${cls.title} was cancelled.`,
  }),

  classCancelledByTrainer: (user, cls) => ({
    subject: `Class cancelled by trainer: ${cls.title}`,
    html: `<p>Hi ${esc(user.name)}, unfortunately your trainer cancelled this class. Any payment has been refunded in full.</p>${classBlock(cls)}${button('Find another class', '/classes')}`,
    sms: `Kinora: ${cls.title} on ${formatDateTime(cls.startTime)} was cancelled by the trainer. You have been refunded.`,
  }),

  bookingRescheduled: (user, fromCls, toCls) => ({
    subject: `Booking rescheduled: ${toCls.title}`,
    html: `<p>Hi ${esc(user.name)}, your booking has moved.</p>
      <p style="color:#71717a;margin:8px 0 0">Previously: ${formatDateTime(fromCls.startTime)}</p>${classBlock(toCls)}${button('View my bookings', '/bookings')}`,
    sms: `Kinora: booking moved to ${toCls.title} on ${formatDateTime(toCls.startTime)}.`,
  }),

  classTimeChanged: (user, cls) => ({
    subject: `Class time changed: ${cls.title}`,
    html: `<p>Hi ${esc(user.name)}, your trainer changed the time of a class you booked. If the new time does not suit you, you can reschedule or cancel for a full refund.</p>${classBlock(cls)}${button('Manage booking', '/bookings')}`,
    sms: `Kinora: ${cls.title} now starts ${formatDateTime(cls.startTime)}.`,
  }),

  reminder: (user, cls) => ({
    subject: `Reminder: ${cls.title} starts soon`,
    html: `<p>Hi ${esc(user.name)}, this is a reminder about your upcoming class.</p>${classBlock(cls)}`,
    sms: `Kinora reminder: ${cls.title} at ${formatDateTime(cls.startTime)}.`,
  }),

  newBookingForTrainer: (trainer, student, cls) => ({
    subject: `New booking: ${cls.title}`,
    html: `<p>Hi ${esc(trainer.name)}, ${esc(student.name)} booked your class.</p>${classBlock(cls)}
      <p>${cls.bookedCount}/${cls.capacity} seats filled.</p>`,
  }),

  newReviewForTrainer: (trainer, review) => ({
    subject: `New ${review.rating}★ review`,
    html: `<p>Hi ${esc(trainer.name)}, you received a new review.</p>
      <blockquote style="border-left:3px solid #059669;margin:12px 0;padding:4px 12px;color:#3f3f46">${esc(review.comment || '(no comment)')}</blockquote>
      ${button('Reply to the review', '/trainer/reviews')}`,
  }),
};
