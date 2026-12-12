import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import HttpError from '../utils/httpError.js';
import { gatewayEnabled, createOrder as createRazorpayOrder, verifySignature, refund } from '../services/razorpay.js';
import { confirmBooking, reserveSeat } from '../services/bookingService.js';

/** GET /api/payments/config */
export function paymentConfig(_req, res) {
  res.json({ mode: gatewayEnabled() ? 'razorpay' : 'demo', keyId: process.env.RAZORPAY_KEY_ID || null, currency: 'INR' });
}

async function loadPendingBooking(req, bookingId) {
  const booking = await Booking.findById(bookingId).populate('fitnessClass', 'title startTime price');
  if (!booking) throw new HttpError(404, 'Booking not found');
  if (String(booking.user) !== String(req.user._id)) throw new HttpError(403, 'This is not your booking');
  return booking;
}

/** POST /api/payments/order  body: { bookingId } */
export async function createOrder(req, res) {
  const booking = await loadPendingBooking(req, req.body.bookingId);
  if (booking.status === 'confirmed') throw new HttpError(400, 'This booking is already paid');
  if (booking.status !== 'pending_payment') throw new HttpError(410, 'This booking expired. Please book the class again.');
  if (booking.holdExpiresAt && booking.holdExpiresAt < new Date()) throw new HttpError(410, 'Your seat hold expired. Please book again.');

  let orderId;
  const provider = gatewayEnabled() ? 'razorpay' : 'demo';
  if (provider === 'razorpay') {
    const order = await createRazorpayOrder(booking.amount, `bk_${booking._id}`);
    orderId = order.id;
  } else {
    orderId = `demo_order_${booking._id}_${Date.now()}`;
  }

  const payment = await Payment.create({ user: req.user._id, booking: booking._id, provider, orderId, amount: booking.amount });

  res.status(201).json({
    provider,
    orderId,
    amount: booking.amount,
    amountPaise: Math.round(booking.amount * 100),
    currency: 'INR',
    keyId: process.env.RAZORPAY_KEY_ID || null,
    paymentRecordId: payment._id,
    classTitle: booking.fitnessClass.title,
    prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' },
  });
}

/**
 * POST /api/payments/verify
 * Razorpay: { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
 * Demo:     { bookingId, orderId }
 */
export async function verifyPayment(req, res) {
  const booking = await loadPendingBooking(req, req.body.bookingId);
  const orderId = req.body.razorpay_order_id || req.body.orderId;
  const payment = await Payment.findOne({ orderId, booking: booking._id });
  if (!payment) throw new HttpError(404, 'Payment order not found');

  if (payment.status === 'paid' && booking.status === 'confirmed') return res.json({ booking, payment });

  if (payment.provider === 'razorpay') {
    const ok = verifySignature(orderId, req.body.razorpay_payment_id, req.body.razorpay_signature);
    if (!ok) {
      payment.status = 'failed';
      await payment.save();
      throw new HttpError(400, 'Payment verification failed');
    }
    payment.paymentId = req.body.razorpay_payment_id;
  } else {
    payment.paymentId = `demo_pay_${Date.now()}`;
  }
  payment.status = 'paid';
  await payment.save();

  // The seat hold may have expired while the user was paying: try to re-take a seat, otherwise refund.
  if (booking.status === 'cancelled') {
    const seat = await reserveSeat(booking.fitnessClass._id);
    if (!seat) {
      if (payment.provider === 'razorpay') await refund(payment.paymentId, payment.amount).catch(() => {});
      payment.status = 'refunded';
      await payment.save();
      throw new HttpError(409, 'Sorry, the class filled up while you were paying. Your payment has been refunded.');
    }
    booking.cancelReason = undefined;
    booking.cancelledAt = undefined;
  }

  await confirmBooking(booking, payment);
  res.json({ booking, payment });
}
