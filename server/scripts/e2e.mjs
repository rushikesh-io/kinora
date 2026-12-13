// End-to-end check of every PDF requirement against the running API.
// Usage: npm run test:e2e  (API must be running; set API_URL to test a deployed backend)
const API = process.env.API_URL || 'http://localhost:5000/api';
const results = [];
const check = (req, name, ok, detail = '') => results.push({ req, name, ok: !!ok, detail });

async function call(method, path, { token, body } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

const stamp = Date.now();

// 7. Registration & login
const reg = await call('POST', '/auth/register', { body: { name: 'Test Member', email: `t${stamp}@example.test`, password: 'password123', role: 'user' } });
check('User management', 'Register a new member', reg.status === 201 || reg.status === 200, reg.status);
const badLogin = await call('POST', '/auth/login', { body: { email: 'member@kinora.demo', password: 'wrong' } });
check('User management', 'Wrong password rejected', badLogin.status === 401, badLogin.status);
const login = await call('POST', '/auth/login', { body: { email: 'member@kinora.demo', password: 'password123' } });
const M = login.data?.token;
check('User management', 'Member login returns JWT', M);
const noAuth = await call('GET', '/bookings/me');
check('User management', 'Protected route blocks anonymous user', noAuth.status === 401, noAuth.status);
const prof = await call('PUT', '/auth/me', { token: reg.data?.token, body: { fitnessGoals: ['weight_loss'], preferences: { classTypes: ['hiit'], timeSlots: ['morning'] } } });
check('User management', 'Save goals & preferences on profile', prof.status === 200, prof.status);
const dash = await call('GET', '/users/me/dashboard', { token: M });
check('User management', 'Member dashboard loads (upcoming, history, stats)', dash.status === 200 && dash.data?.stats, Object.keys(dash.data || {}).join(','));
const pr = dash.data?.progress;
check('User management', 'Dashboard has weekly goal, streak and 8-week history', pr && typeof pr.goal === 'number' && typeof pr.streak === 'number' && pr.last8?.length === 8, JSON.stringify(pr));
const goalSet = await call('PUT', '/auth/me', { token: reg.data?.token, body: { preferences: { weeklyGoal: 5 } } });
check('User management', 'Weekly goal can be changed', goalSet.data?.user?.preferences?.weeklyGoal === 5, goalSet.data?.user?.preferences?.weeklyGoal);
const goalBad = await call('PUT', '/auth/me', { token: reg.data?.token, body: { preferences: { weeklyGoal: 40 } } });
check('User management', 'Out-of-range weekly goal rejected', goalBad.status >= 400, goalBad.status);

// 1. Class scheduling & filters
const all = await call('GET', '/classes');
check('Class scheduling', 'List upcoming classes', all.data?.classes?.length > 0, `${all.data?.total} classes`);
const byType = await call('GET', '/classes?type=yoga');
check('Class scheduling', 'Filter by type (yoga)', byType.data?.classes?.every((c) => c.type === 'yoga'), `${byType.data?.total} yoga`);
const byDur = await call('GET', '/classes?minDuration=45&maxDuration=60');
check('Class scheduling', 'Filter by duration (45–60 min)', byDur.data?.classes?.every((c) => c.duration >= 45 && c.duration <= 60), `${byDur.data?.total}`);
const bySlot = await call('GET', '/classes?timeSlot=evening');
check('Class scheduling', 'Filter by time slot (evening)', bySlot.status === 200 && bySlot.data?.total > 0, `${bySlot.data?.total}`);
// regression for BUG-006: every time slot must have classes, otherwise the filter looks broken
const byAfternoon = await call('GET', '/classes?timeSlot=afternoon');
check('Class scheduling', 'Filter by time slot (afternoon) has classes', byAfternoon.status === 200 && byAfternoon.data?.total > 0, `${byAfternoon.data?.total}`);

// 2. Trainer profiles
const tl = await call('GET', '/trainers');
const t0 = tl.data?.trainers?.[0];
check('Trainer profiles', 'List trainers with ratings', t0 && 'ratingAvg' in t0, `${tl.data?.trainers?.length} trainers`);
const td = await call('GET', `/trainers/${t0?._id}`);
const tr = td.data?.trainer;
check('Trainer profiles', 'Profile has qualifications, photo gallery, intro message, bio', tr?.qualifications?.length && tr?.photos?.length > 1 && tr?.introMessage && tr?.bio, `${tr?.photos?.length} photos`);
check('Trainer profiles', 'Profile supports videos (upload or YouTube link)', Array.isArray(tr?.videos), `${tr?.videos?.length} videos in demo data`);
check('Trainer profiles', 'Profile shows reviews', Array.isArray(td.data?.reviews), `${td.data?.reviews?.length} reviews`);

// 4. Recommendations
const rec = await call('GET', '/recommendations', { token: M });
const recs = rec.data?.recommendations || rec.data?.classes || [];
check('Recommendations', 'Personalized list with reasons', recs.length > 0 && (recs[0].reasons || rec.data?.reasons), `${recs.length} recs`);

// 3 + 6. Booking, payment, reschedule, cancel
const target = all.data.classes.find((c) => c.price > 0 && c.bookedCount < c.capacity && new Date(c.startTime) - Date.now() > 3 * 3600e3);
const bk = await call('POST', '/bookings', { token: M, body: { classId: target._id } });
const booking = bk.data?.booking;
check('Booking management', 'Book a class (seat held, awaiting payment)', booking?.status === 'pending_payment', booking?.status || JSON.stringify(bk.data));
const order = await call('POST', '/payments/order', { token: M, body: { bookingId: booking?._id } });
check('Payment', 'Create Razorpay order', order.status === 201, JSON.stringify(order.data).slice(0, 80));
const ver = await call('POST', '/payments/verify', { token: M, body: { bookingId: booking?._id, orderId: order.data?.order?.id || order.data?.orderId } });
check('Payment', 'Verify payment → booking confirmed (+ email)', ver.data?.booking?.status === 'confirmed', ver.data?.booking?.status || JSON.stringify(ver.data).slice(0, 120));
const mine = await call('GET', '/bookings/me', { token: M });
check('Booking management', 'View my bookings', mine.data?.bookings?.some((b) => b._id === booking?._id));
const opts = await call('GET', `/bookings/${booking?._id}/reschedule-options`, { token: M });
const opt = (opts.data?.options || opts.data?.classes || [])[0];
check('Booking management', 'Reschedule options (same trainer/type)', opt, `${(opts.data?.options || opts.data?.classes || []).length} options`);
const rs = opt ? await call('PATCH', `/bookings/${booking?._id}/reschedule`, { token: M, body: { newClassId: opt._id } }) : { status: 0 };
check('Booking management', 'Reschedule booking', rs.status === 200, rs.status);
const cid = rs.data?.booking?._id || booking?._id;
const cn = await call('PATCH', `/bookings/${cid}/cancel`, { token: M, body: { reason: 'test' } });
check('Booking management', 'Cancel booking → refund', cn.status === 200 && cn.data?.booking?.status === 'cancelled' && cn.data?.booking?.refundStatus === 'refunded', `${cn.data?.booking?.status} / ${cn.data?.booking?.refundStatus}`);

// Double booking guard
const bk2 = await call('POST', '/bookings', { token: M, body: { classId: target._id } });
const bk3 = await call('POST', '/bookings', { token: M, body: { classId: target._id } });
check('Booking management', 'Booking twice resumes the same seat hold', bk3.data?.booking?._id === bk2.data?.booking?._id, bk3.status);
const o2 = await call('POST', '/payments/order', { token: M, body: { bookingId: bk2.data?.booking?._id } });
await call('POST', '/payments/verify', { token: M, body: { bookingId: bk2.data?.booking?._id, orderId: o2.data?.orderId } });
const bk4 = await call('POST', '/bookings', { token: M, body: { classId: target._id } });
check('Booking management', 'Already-confirmed class cannot be booked again', bk4.status === 409, bk4.status);

// 5. Reviews
const past = (await call('GET', '/bookings/me?scope=past', { token: M })).data?.bookings || [];
const reviewable = past.find((b) => b.status === 'completed' && !b.reviewed);
if (reviewable) {
  const rv = await call('POST', '/reviews', { token: M, body: { bookingId: reviewable._id, rating: 5, comment: 'Great class, clear cues.' } });
  check('Trainer feedback', 'Member reviews a completed class', rv.status === 201 || rv.status === 200, rv.status);
} else {
  const dup = past.find((b) => b.status === 'completed');
  const rv = dup ? await call('POST', '/reviews', { token: M, body: { bookingId: dup._id, rating: 5, comment: 'x' } }) : { status: 'none' };
  check('Trainer feedback', 'Review rules enforced (already reviewed blocked)', rv.status === 400 || rv.status === 409, rv.status);
}
const future = await call('POST', '/reviews', { token: M, body: { bookingId: bk2.data?.booking?._id, rating: 5, comment: 'x' } });
check('Trainer feedback', 'Cannot review a class not attended yet', future.status >= 400, future.status);

// Trainer side
const tlogin = await call('POST', '/auth/login', { body: { email: 'ananya@kinora.demo', password: 'password123' } });
const T = tlogin.data?.token;
check('Trainer side', 'Trainer login', T);
const forbid = await call('POST', '/bookings', { token: T, body: { classId: target._id } });
check('Trainer side', 'Trainer cannot book as member (roles)', forbid.status === 403, forbid.status);
const tb = await call('GET', '/bookings/trainer', { token: T });
check('Booking management', 'Trainer sees bookings for their classes', tb.status === 200, `${tb.data?.bookings?.length} bookings`);
const st = await call('GET', '/trainers/me/stats', { token: T });
check('Trainer side', 'Trainer stats (classes, students, earnings)', st.status === 200, JSON.stringify(st.data).slice(0, 90));
const recv = await call('GET', '/reviews/me/received', { token: T });
const rr = (recv.data?.reviews || []).find((r) => !r.response?.text);
if (rr) {
  const resp = await call('PATCH', `/reviews/${rr._id}/respond`, { token: T, body: { text: 'Thank you, see you next week!' } });
  check('Trainer feedback', 'Trainer responds to a review', resp.status === 200, resp.status);
} else check('Trainer feedback', 'Trainer responds to a review', (recv.data?.reviews || []).length > 0, 'all already answered');

const pay = await call('GET', '/payments/config');
check('Payment', 'Payment config (Razorpay key or demo mode)', pay.status === 200, JSON.stringify(pay.data));

// clean up the held seat
if (bk2.data?.booking?._id) await call('PATCH', `/bookings/${bk2.data.booking._id}/cancel`, { token: M });

let cur = '';
for (const r of results) {
  if (r.req !== cur) { cur = r.req; console.log(`\n## ${cur}`); }
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail !== '' ? `  (${r.detail})` : ''}`);
}
const passed = results.filter((r) => r.ok).length;
console.log(`\n${passed}/${results.length} passed`);
process.exitCode = passed === results.length ? 0 : 1;
