// Payment, refund, email and "two requests at once" tests.
// Usage: npm run test:payments
// Starts its own server on a throwaway in-memory database and answers for Razorpay and Brevo
// itself, so it needs no keys, moves no money and sends no email. It can never touch real data.
import crypto from 'node:crypto';

Object.assign(process.env, {
  MONGO_URI: '',
  NODE_ENV: 'test',
  JWT_SECRET: 'test-only',
  RAZORPAY_KEY_ID: 'rzp_test_fake',
  RAZORPAY_KEY_SECRET: 'fake-secret',
  BREVO_API_KEY: 'fake',
  EMAIL_FROM_ADDRESS: 'studio@example.com',
  CLOUDINARY_API_KEY: '',
  TWILIO_ACCOUNT_SID: '',
});

/* ---------- stand-ins for Razorpay and Brevo ---------- */
const realFetch = globalThis.fetch;
const mails = []; // { to, subject }
const refunds = []; // { paymentId, amount }
const orders = [];
const capturedOrders = new Map(); // orderId -> payment id, as Razorpay would know it
let refundsWork = true;
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, options = {}) => {
  const u = String(url);
  if (u.includes('localhost')) return realFetch(url, options);
  const body = options.body ? JSON.parse(options.body) : null;
  await new Promise((r) => setTimeout(r, 40)); // long enough for parallel requests to overlap
  if (u.includes('brevo')) {
    if (body.to[0].email.startsWith('blocked')) return reply({ code: 'unauthorized' }, 401);
    mails.push({ to: body.to[0].email, subject: body.subject });
    return reply({ messageId: '1' }, 201);
  }
  if (u.endsWith('/orders')) {
    orders.push(body);
    return reply({ id: `order_${orders.length}` });
  }
  const refunded = u.match(/payments\/(\w+)\/refund$/);
  if (refunded) {
    if (!refundsWork) return reply({ error: { description: 'Refund not possible right now' } }, 400);
    refunds.push({ paymentId: refunded[1], amount: body.amount });
    return reply({ id: `rfnd_${refunds.length}` });
  }
  const lookup = u.match(/orders\/(\w+)\/payments$/);
  if (lookup) return reply({ items: capturedOrders.has(lookup[1]) ? [{ id: capturedOrders.get(lookup[1]), status: 'captured' }] : [{ id: 'pay_x', status: 'failed' }] });
  throw new Error(`Unexpected outside request in a test: ${u}`);
};

const { connectDB } = await import('../src/config/db.js');
const { createApp } = await import('../src/app.js');
const { seedDatabase } = await import('../src/utils/seedData.js');
const { reconcilePayments, expireUnpaidBookings } = await import('../src/jobs/scheduler.js');
const { default: Booking } = await import('../src/models/Booking.js');
const { default: Payment } = await import('../src/models/Payment.js');

console.error = () => {}; // expected failures below would fill the output
const log = console.log;
console.log = () => {};
const inMemory = await connectDB();
if (!inMemory) throw new Error('Refusing to run: this is not the in-memory database');
await seedDatabase();
const server = await new Promise((resolve) => {
  const s = createApp().listen(0, () => resolve(s));
});
const API = `http://localhost:${server.address().port}/api`;

/* ---------- helpers ---------- */
const results = [];
const check = (area, name, ok, detail = '') => results.push({ area, name, ok: Boolean(ok), detail });
const call = async (method, path, token, body) => {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
};
const settle = () => new Promise((r) => setTimeout(r, 250)); // emails are sent in the background
const codes = (list) => list.map((r) => r.status).join(', ');
const mailsTo = (user) => mails.filter((m) => m.to === user.email);
const member = async (name) => {
  const email = `${name}@example.com`;
  const { data } = await call('POST', '/auth/register', null, { name, email, password: 'secret123' });
  return { email, token: data.token };
};
const [anna, ben, cara, dev, blocked] = await Promise.all(['anna', 'ben', 'cara', 'dev', 'blocked'].map(member));
const trainer = (await call('POST', '/auth/login', null, { email: 'ananya@kinora.demo', password: 'password123' })).data.token;

let week = 8; // well past the seeded timetable
const newClass = async (extra = {}) => {
  const start = new Date(Date.now() + week * 7 * 864e5);
  week += 5;
  while (start.getUTCDay() === 0) start.setUTCDate(start.getUTCDate() + 1);
  start.setUTCHours(13, 30, 0, 0); // 7 pm in India
  const { data } = await call('POST', '/classes', trainer, {
    title: `Test Class ${week}`, type: 'yoga', startTime: start.toISOString(), duration: 45, capacity: 5, price: 250, mode: 'online', repeatWeeks: 2, ...extra,
  });
  return data.classes;
};
const seats = async (classes) => Promise.all(classes.map(async (c) => (await call('GET', `/classes/${c._id}`)).data.class.bookedCount));
const book = async (user, cls) => (await call('POST', '/bookings', user.token, { classId: cls._id })).data.booking;
let payCount = 0;
const startPayment = async (user, booking) => {
  const { data } = await call('POST', '/payments/order', user.token, { bookingId: booking._id });
  payCount += 1;
  const paymentId = `pay_${payCount}`;
  const signature = crypto.createHmac('sha256', 'fake-secret').update(`${data.orderId}|${paymentId}`).digest('hex');
  return { orderId: data.orderId, paymentId, body: { bookingId: booking._id, razorpay_order_id: data.orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } };
};
const verify = (user, payment, extra) => call('POST', '/payments/verify', user.token, { ...payment.body, ...extra });
const bookAndPay = async (user, cls) => {
  const booking = await book(user, cls);
  const payment = await startPayment(user, booking);
  await verify(user, payment);
  await settle();
  return { booking, payment };
};
const status = async (booking) => (await Booking.findById(booking._id)).status;

/* ---------- payment ---------- */
{
  const [cls] = await newClass();
  const booking = await book(anna, cls);
  const payment = await startPayment(anna, booking);
  check('Payment', 'Order amount is sent in paise', orders.at(-1).amount === 25000);
  check('Payment', 'Wrong signature rejected', (await verify(anna, payment, { razorpay_signature: 'bad' })).status === 400);
  check('Payment', 'Another member cannot confirm it', (await verify(ben, payment)).status === 403);
  const good = await verify(anna, payment);
  check('Payment', 'Correct payment confirms the booking, even after a failed try', good.data?.booking?.status === 'confirmed');
  await settle();
  check('Emails', 'Confirmation and receipt sent', mailsTo(anna).length === 2, mailsTo(anna).map((m) => m.subject).join(' | '));
  const again = await verify(anna, payment);
  await settle();
  check('Payment', 'Sending the same payment again changes nothing', again.status === 200 && mailsTo(anna).length === 2);

  const bens = await book(ben, cls);
  check('Payment', "Someone else's payment cannot pay my booking", (await verify(ben, payment, { bookingId: bens._id })).status === 404);
  const p = await startPayment(ben, bens);
  const twice = await Promise.all([verify(ben, p), verify(ben, p), verify(ben, p)]);
  await settle();
  check('Two at once', 'Same payment confirmed 3 times at once: one set of emails', twice.every((r) => r.status === 200) && mailsTo(ben).length === 2, `${codes(twice)}; ${mailsTo(ben).length} emails`);
}

/* ---------- reschedule ---------- */
{
  const classes = await newClass();
  const { booking } = await bookAndPay(anna, classes[0]);
  const before = mailsTo(anna).length;
  const race = await Promise.all([classes[1], classes[2]].map((c) => call('PATCH', `/bookings/${booking._id}/reschedule`, anna.token, { newClassId: c._id })));
  await settle();
  const taken = await seats(classes);
  check('Two at once', 'Two reschedules at once: one wins, one seat taken', codes(race).split(', ').sort().join() === '200,409' && taken.join('') .replace(/0/g, '') === '1', `${codes(race)}; seats ${taken}`);
  check('Emails', 'One reschedule email', mailsTo(anna).length - before === 1);
}

/* ---------- cancel and refund ---------- */
{
  const classes = await newClass();
  const { booking, payment } = await bookAndPay(anna, classes[0]);
  const [m, r] = [mailsTo(anna).length, refunds.length];
  const race = await Promise.all([1, 2, 3].map(() => call('PATCH', `/bookings/${booking._id}/cancel`, anna.token, {})));
  await settle();
  check('Two at once', '3 cancels at once: one refund, one email, one seat freed', refunds.length - r === 1 && mailsTo(anna).length - m === 1 && (await seats(classes)).join() === '0,0,0', `${codes(race)}; ${refunds.length - r} refund`);
  check('Refund', 'Full amount goes back to the right payment', refunds.at(-1).amount === 25000 && refunds.at(-1).paymentId === payment.paymentId);
  const replay = await verify(anna, payment);
  check('Refund', 'A refunded payment cannot confirm the booking again', replay.status === 409 && (await status(booking)) === 'cancelled', `${replay.status} ${replay.data?.message}`);

  const b2 = await bookAndPay(ben, classes[0]);
  const mixed = await Promise.all([
    call('PATCH', `/bookings/${b2.booking._id}/cancel`, ben.token, {}),
    call('PATCH', `/bookings/${b2.booking._id}/reschedule`, ben.token, { newClassId: classes[1]._id }),
  ]);
  check('Two at once', 'Cancel and reschedule at once leave no seat behind', (await seats(classes)).join() === '0,0,0' && (await status(b2.booking)) === 'cancelled', codes(mixed));

  const b3 = await bookAndPay(cara, classes[0]);
  const r3 = refunds.length;
  await call('DELETE', `/classes/${classes[0]._id}`, trainer, {});
  await settle();
  check('Refund', 'Trainer cancels the class: member refunded and emailed', refunds.length - r3 === 1 && /cancelled by trainer/i.test(mailsTo(cara).at(-1).subject) && (await status(b3.booking)) === 'cancelled');

  refundsWork = false;
  const b4 = await bookAndPay(dev, classes[1]);
  const failed = await call('PATCH', `/bookings/${b4.booking._id}/cancel`, dev.token, {});
  refundsWork = true;
  check('Refund', 'If Razorpay refuses the refund, it is not shown as refunded', failed.data?.booking?.refundStatus === 'failed' && (await Payment.findOne({ orderId: b4.payment.orderId })).status === 'paid');
}

/* ---------- paid, but the app never heard back ---------- */
{
  const expire = async (booking) => {
    await Booking.updateOne({ _id: booking._id }, { holdExpiresAt: new Date(Date.now() - 1000) });
    await expireUnpaidBookings();
  };
  const classes = await newClass({ capacity: 1 });

  const b1 = await book(anna, classes[0]);
  const p1 = await startPayment(anna, b1);
  await reconcilePayments({ olderThanMs: 0 });
  check('Lost payment', 'Not paid yet: booking keeps waiting', (await status(b1)) === 'pending_payment');
  capturedOrders.set(p1.orderId, p1.paymentId);
  const m = mailsTo(anna).length;
  await reconcilePayments({ olderThanMs: 0 });
  await settle();
  check('Lost payment', 'Paid, then closed the tab: booking confirmed and emailed', (await status(b1)) === 'confirmed' && mailsTo(anna).length - m === 2);
  const r = refunds.length;
  await reconcilePayments({ olderThanMs: 0 });
  check('Lost payment', 'Checking again changes nothing', (await status(b1)) === 'confirmed' && refunds.length === r);

  const b2 = await book(ben, classes[1]);
  const p2 = await startPayment(ben, b2);
  await expire(b2);
  check('Lost payment', 'Unpaid seat is released after 15 minutes', (await status(b2)) === 'cancelled' && (await seats(classes))[1] === 0);
  const late = await verify(ben, p2);
  check('Lost payment', 'Paid late, seat still free: booking confirmed', late.data?.booking?.status === 'confirmed' && (await seats(classes))[1] === 1);

  const b3 = await book(cara, classes[2]);
  const p3 = await startPayment(cara, b3);
  await expire(b3);
  await bookAndPay(dev, classes[2]);
  const r3 = refunds.length;
  capturedOrders.set(p3.orderId, p3.paymentId);
  await reconcilePayments({ olderThanMs: 0 });
  check('Lost payment', 'Paid late, class now full: money refunded', refunds.length - r3 === 1 && (await status(b3)) === 'cancelled' && (await seats(classes))[2] === 1);

  const [roomy] = await newClass();
  const b4 = await book(anna, roomy);
  const [o1, o2] = [await startPayment(anna, b4), await startPayment(anna, b4)];
  await verify(anna, o1);
  const r4 = refunds.length;
  const second = await verify(anna, o2);
  check('Payment', 'Paid twice in two tabs: second payment refunded, booking kept', second.status === 409 && refunds.length - r4 === 1 && refunds.at(-1).paymentId === o2.paymentId && (await status(b4)) === 'confirmed');
}

/* ---------- booking ---------- */
{
  const [one] = await newClass({ capacity: 1, price: 0 });
  const race = await Promise.all([anna, ben, cara, dev].map((u) => call('POST', '/bookings', u.token, { classId: one._id })));
  check('Two at once', '4 members race for the last seat: one gets it', race.filter((r) => r.status === 201).length === 1 && (await seats([one]))[0] === 1, codes(race));

  const [two] = await newClass({ price: 0 });
  const m = mailsTo(dev).length;
  await Promise.all([1, 2, 3].map(() => call('POST', '/bookings', dev.token, { classId: two._id })));
  await settle();
  const held = await Booking.countDocuments({ fitnessClass: two._id, status: 'confirmed' });
  check('Two at once', 'Book clicked 3 times: one booking, one seat, one email', held === 1 && (await seats([two]))[0] === 1 && mailsTo(dev).length - m === 1, `${held} booking, seats ${await seats([two])}, ${mailsTo(dev).length - m} email`);

  const { booking } = await bookAndPay(blocked, two.price ? two : (await newClass())[0]);
  check('Emails', 'Booking still works when the email service refuses', (await status(booking)) === 'confirmed');
  const num = await call('POST', '/auth/register', null, { name: 'Num', email: 'num@example.com', password: 123456 });
  check('Validation', 'Password must be text', num.status === 400, `${num.status}`);
}

/* ---------- report ---------- */
for (const area of [...new Set(results.map((r) => r.area))]) {
  log(`\n## ${area}`);
  for (const r of results.filter((x) => x.area === area)) log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
}
const passed = results.filter((r) => r.ok).length;
log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
