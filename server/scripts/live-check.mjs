// Non-destructive API check. It only reads data or sends requests that must be REJECTED,
// so it is safe to run against the live (production) backend.
// Usage (from /server):
//   npm run test:live                                   -> local server (http://localhost:5000)
//   API_URL=https://<your-api>.onrender.com/api npm run test:live   -> deployed backend
// Expects the demo accounts from the seed script (password: password123).
const API = (process.env.API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const SITE = process.env.SITE_URL || 'https://kinora-fitness.netlify.app';
console.log('Checking', API);
const results = [];
const t = (area, name, ok, info = '') => { results.push({ area, name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${area}] ${name}${info !== '' ? `  (${info})` : ''}`); };
async function call(method, path, { token, body, origin, raw } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  const started = Date.now();
  const res = await fetch(API + path, { method, headers, body: raw ?? (body ? JSON.stringify(body) : undefined) });
  let data = null; try { data = await res.json(); } catch {}
  return { status: res.status, data, headers: res.headers, ms: Date.now() - started };
}
const login = async (email) => (await call('POST', '/auth/login', { body: { email, password: 'password123' } })).data?.token;

const h = await call('GET', '/health'); t('Health', 'GET /health', h.status === 200 && h.data?.ok, `${h.ms} ms`);
const meta = await call('GET', '/meta'); t('Health', 'GET /meta returns class types', meta.status === 200, Object.keys(meta.data || {}).join(','));

// Classes: listing + every filter from the assignment
const all = await call('GET', '/classes'); const list = all.data?.classes || [];
t('Classes', 'List upcoming classes', all.status === 200 && list.length > 0, `${all.data?.total ?? list.length} total`);
for (const type of ['yoga', 'strength', 'cardio']) {
  const r = await call('GET', `/classes?type=${type}`); const c = r.data?.classes || [];
  t('Filters', `type=${type}`, r.status === 200 && c.length > 0 && c.every((x) => x.type === type), `${c.length}`);
}
const d = await call('GET', '/classes?maxDuration=30'); t('Filters', 'duration <= 30 min', d.status === 200 && (d.data?.classes || []).every((x) => x.duration <= 30), `${d.data?.classes?.length}`);
for (const slot of ['morning', 'afternoon', 'evening']) {
  const r = await call('GET', `/classes?timeSlot=${slot}&limit=50`); const c = r.data?.classes || [];
  const hour = (x) => Number(new Date(x.startTime).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }));
  const inSlot = { morning: (h) => h < 12, afternoon: (h) => h >= 12 && h < 17, evening: (h) => h >= 17 }[slot];
  t('Filters', `timeSlot=${slot} (has classes, all in the slot)`, r.status === 200 && c.length > 0 && c.every((x) => inSlot(hour(x))), `${r.data?.total}`);
}
const q = await call('GET', '/classes?q=yoga'); t('Search', 'text search q=yoga', q.status === 200 && (q.data?.classes || []).every((x) => /yoga/i.test(x.title)), `${q.data?.classes?.length}`);
const rx = await call('GET', '/classes?q=' + encodeURIComponent('(.*')); t('Search', 'regex characters do not crash search', rx.status === 200, rx.status);
const inj = await call('GET', '/classes?type[$ne]=yoga'); t('Security', 'query-operator injection ignored', inj.status < 500, inj.status);
const one = await call('GET', `/classes/${list[0]?._id}`); t('Classes', 'GET class detail', one.status === 200 && one.data?.class?.title, one.data?.class?.title);
const bad = await call('GET', '/classes/not-an-id'); t('Errors', 'invalid id -> 400', bad.status === 400, bad.status);
const missing = await call('GET', '/classes/000000000000000000000000'); t('Errors', 'unknown id -> 404', missing.status === 404, missing.status);
const nf = await call('GET', '/does-not-exist'); t('Errors', 'unknown route -> 404 JSON', nf.status === 404 && nf.data?.message, nf.status);

// Trainers + reviews
const tr = await call('GET', '/trainers'); const trainers = tr.data?.trainers || tr.data || [];
t('Trainers', 'List trainers', tr.status === 200 && trainers.length > 0, `${trainers.length}`);
// /trainers/:id takes the trainer PROFILE id; reviews are looked up by the trainer's USER id
const profileId = trainers[0]?._id; const trainerUserId = trainers[0]?.user?._id;
const td = await call('GET', `/trainers/${profileId}`); const prof = td.data?.trainer || {};
t('Trainers', 'Trainer profile has qualifications, expertise, specializations, intro, photos', td.status === 200 && ['qualifications', 'expertise', 'specializations', 'introMessage', 'photos'].every((k) => k in prof), prof.user?.name);
const rv = await call('GET', `/reviews/trainer/${trainerUserId}`); t('Reviews', 'Public trainer reviews', rv.status === 200, `${(rv.data?.reviews || rv.data || []).length}`);
const pc = await call('GET', '/payments/config'); t('Payments', 'Payment config', pc.status === 200, JSON.stringify(pc.data));

// Auth validation (all must be rejected, nothing is created)
const empty = await call('POST', '/auth/register', { body: {} }); t('Validation', 'register with empty body -> 400', empty.status === 400, empty.data?.message);
const badEmail = await call('POST', '/auth/register', { body: { name: 'X', email: 'not-an-email', password: 'password123' } }); t('Validation', 'register with invalid email -> 400', badEmail.status === 400, badEmail.data?.message);
const shortPw = await call('POST', '/auth/register', { body: { name: 'X', email: 'audit-never-created@example.com', password: '123' } }); t('Validation', 'register with short password -> 400', shortPw.status === 400, shortPw.data?.message);
const dup = await call('POST', '/auth/register', { body: { name: 'X', email: 'member@kinora.demo', password: 'password123' } }); t('Validation', 'register duplicate email -> 409', dup.status === 409, dup.data?.message);
const le = await call('POST', '/auth/login', { body: {} }); t('Validation', 'login with empty body -> 400', le.status === 400, le.data?.message);
const lw = await call('POST', '/auth/login', { body: { email: 'member@kinora.demo', password: 'wrong' } }); t('Auth', 'wrong password -> 401', lw.status === 401, lw.data?.message);
const lu = await call('POST', '/auth/login', { body: { email: 'nobody@example.com', password: 'whatever1' } }); t('Auth', 'unknown user gets same message (no account enumeration)', lu.status === 401 && lu.data?.message === lw.data?.message, lu.data?.message);
const li = await call('POST', '/auth/login', { body: { email: { $ne: null }, password: 'x' } }); t('Security', 'login operator injection rejected', li.status === 401 || li.status === 400, li.status);
const malformed = await call('POST', '/auth/login', { raw: '{"email": ' }); t('Errors', 'malformed JSON -> 400, not 500', malformed.status === 400, malformed.status);

// Auth + roles
const member = await login('member@kinora.demo'); const other = await login('sneha@kinora.demo'); const trainer = await login('ananya@kinora.demo');
t('Auth', 'demo member, second member and trainer can log in', member && other && trainer);
const me = await call('GET', '/auth/me', { token: member }); t('Security', '/auth/me never returns the password', me.status === 200 && !JSON.stringify(me.data).includes('password'), me.status);
t('Auth', 'photo upload without token -> 401', (await call('POST', '/users/me/avatar', { body: {} })).status === 401);
t('Auth', 'no token -> 401', (await call('GET', '/bookings/me')).status === 401);
t('Auth', 'garbage token -> 401', (await call('GET', '/bookings/me', { token: 'abc.def.ghi' })).status === 401);
t('Roles', 'member cannot open trainer routes -> 403', (await call('GET', '/trainers/me/stats', { token: member })).status === 403);
t('Roles', 'trainer cannot book as member -> 403', (await call('POST', '/bookings', { token: trainer, body: { classId: list[0]?._id } })).status === 403);

// Member features
const dash = await call('GET', '/users/me/dashboard', { token: member }); t('Dashboard', 'upcoming, history, recommendations, progress', dash.status === 200 && ['upcoming', 'history', 'recommendations', 'progress'].every((k) => k in dash.data), `${dash.ms} ms`);
const rec = await call('GET', '/recommendations', { token: member }); const recClasses = rec.data?.classes || [];
t('Recommendations', 'classes with reasons + suggested trainers', rec.status === 200 && recClasses.length > 0 && recClasses.every((r) => r.reasons?.length) && rec.data?.trainers?.length > 0, `${recClasses.length} classes, ${rec.data?.trainers?.length} trainers`);
const mb = await call('GET', '/bookings/me', { token: member }); const myBookings = mb.data?.bookings || mb.data || [];
t('Bookings', 'member sees own bookings', mb.status === 200 && myBookings.length > 0, `${myBookings.length}`);
const upcoming = myBookings.find((b) => b.status === 'confirmed');
if (upcoming) {
  t('Security', "another member cannot read this booking", [403, 404].includes((await call('GET', `/bookings/${upcoming._id}`, { token: other })).status));
  t('Security', "another member cannot cancel this booking", [403, 404].includes((await call('PATCH', `/bookings/${upcoming._id}/cancel`, { token: other })).status));
  const ro = await call('GET', `/bookings/${upcoming._id}/reschedule-options`, { token: member }); const slots = ro.data?.classes || [];
  t('Bookings', 'reschedule options are other slots of the same class', ro.status === 200 && slots.every((c) => c.title === upcoming.fitnessClass.title && c.type === upcoming.fitnessClass.type), `${slots.length} slots`);
}
t('Validation', 'book without classId -> 400', (await call('POST', '/bookings', { token: member, body: {} })).status === 400);
t('Validation', 'review without data -> 400', (await call('POST', '/reviews', { token: member, body: {} })).status === 400);
t('Reviews', 'member written reviews', (await call('GET', '/reviews/me/written', { token: member })).status === 200);

// Trainer features
for (const p of ['/trainers/me/profile', '/trainers/me/stats', '/classes/mine', '/bookings/trainer', '/reviews/me/received']) {
  const r = await call('GET', p, { token: trainer }); t('Trainer', `GET ${p}`, r.status === 200, `${r.ms} ms`);
}
t('Validation', 'trainer creates class with no data -> 400', (await call('POST', '/classes', { token: trainer, body: {} })).status === 400);
t('Validation', 'availability with bad data -> 400', (await call('PUT', '/trainers/me/availability', { token: trainer, body: { availability: [{ day: 9, start: '25:00', end: '01:00' }] } })).status === 400);

// CORS + headers
const okO = await call('GET', '/health', { origin: SITE }); t('CORS', 'frontend site allowed', okO.headers.get('access-control-allow-origin') === SITE, SITE);
const evil = await call('GET', '/health', { origin: 'https://evil.example' }); t('CORS', 'other websites not allowed', !evil.headers.get('access-control-allow-origin'));
t('Security', 'helmet security headers present', !!h.headers.get('x-content-type-options') && !!h.headers.get('strict-transport-security'));
const big = await call('POST', '/auth/login', { raw: JSON.stringify({ email: 'a'.repeat(2_000_000), password: 'x' }) }); t('Security', 'oversized body rejected (413)', big.status === 413, big.status);
const crash = await call('GET', '/classes?page=-5&limit=99999'); t('Errors', 'odd paging values do not crash', crash.status < 500, crash.status);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exitCode = failed.length ? 1 : 0;
