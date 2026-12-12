import crypto from 'node:crypto';
import HttpError from '../utils/httpError.js';

const API = 'https://api.razorpay.com/v1';

export const gatewayEnabled = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

function authHeader() {
  const raw = `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`;
  return `Basic ${Buffer.from(raw).toString('base64')}`;
}

async function call(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: authHeader(), 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(502, data?.error?.description || 'Payment gateway error');
  return data;
}

/** Creates a Razorpay order. `amount` is in rupees. */
export function createOrder(amount, receipt) {
  return call('/orders', { amount: Math.round(amount * 100), currency: 'INR', receipt: String(receipt).slice(0, 40) });
}

/** Checks the signature Razorpay Checkout returns after a successful payment. */
export function verifySignature(orderId, paymentId, signature) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function refund(paymentId, amount) {
  return call(`/payments/${paymentId}/refund`, { amount: Math.round(amount * 100) });
}
