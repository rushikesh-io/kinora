import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import HttpError from '../utils/httpError.js';
import { gatewayEnabled, createOrder as createRazorpayOrder, verifySignature } from '../services/razorpay.js';
import { claimPayment, settlePayment } from '../services/bookingService.js';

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

  const isRazorpay = payment.provider === 'razorpay';
  if (isRazorpay && !verifySignature(orderId, req.body.razorpay_payment_id, req.body.razorpay_signature)) {
    await Payment.updateOne({ _id: payment._id, status: 'created' }, { status: 'failed' });
    throw new HttpError(400, 'Payment verification failed');
  }

  const paid = await claimPayment(payment, isRazorpay ? req.body.razorpay_payment_id : `demo_pay_${Date.now()}`);
  if (!paid) return res.json(await alreadyHandled(booking, payment));

  const result = await settlePayment(booking, paid);
  if (result !== 'confirmed') {
    throw new HttpError(
      409,
      result === 'refunded'
        ? 'Sorry, the class filled up or this booking was cancelled while you were paying. Your payment has been refunded.'
        : 'Sorry, this booking could not be completed and the refund did not go through yet. Please contact us with your payment id.'
    );
  }
  res.json({ booking, payment: paid });
}

/** The same payment was sent before (double click, retry): report the outcome, change nothing. */
async function alreadyHandled(booking, payment) {
  for (let i = 0; i < 10; i += 1) {
    const [b, p] = await Promise.all([Booking.findById(booking._id).populate('fitnessClass', 'title startTime price'), Payment.findById(payment._id)]);
    if (p.status === 'refunded') throw new HttpError(409, 'This payment was already refunded. Please book again.');
    if (String(b.payment) === String(p._id)) {
      if (b.status === 'cancelled') throw new HttpError(409, 'This booking was cancelled. Please book again.');
      return { booking: b, payment: p };
    }
    await new Promise((resolve) => setTimeout(resolve, 300)); // the first request is still finishing
  }
  throw new HttpError(409, 'Your payment is being confirmed. Check My bookings in a few minutes.');
}
