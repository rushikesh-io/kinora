// Read-only database health check. It never changes data.
// Usage (from /server):  npm run check:data
// Uses MONGO_URI from server/.env, so it checks whichever database that points to.
import 'dotenv/config';
import mongoose from 'mongoose';

if (!process.env.MONGO_URI) {
  console.error('MONGO_URI is not set in server/.env');
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 });
const db = mongoose.connection.db;
let problems = 0;

function report(name, count, detail = '') {
  console.log(`${count === 0 ? 'OK  ' : 'FAIL'}  ${name}: ${count}${detail ? `  (${detail})` : ''}`);
  if (count !== 0) problems += 1;
}

const users = await db.collection('users').find({}, { projection: { email: 1, name: 1, role: 1 } }).toArray();
const classes = await db.collection('fitnessclasses').find({}).toArray();
const bookings = await db.collection('bookings').find({}).toArray();
const reviews = await db.collection('reviews').find({}).toArray();
const profiles = await db.collection('trainerprofiles').find({}).toArray();

console.log(`Database "${db.databaseName}": ${users.length} users, ${classes.length} classes, ${bookings.length} bookings, ${reviews.length} reviews\n`);

// 1. Every user has a unique email and the required fields
const emails = users.map((u) => u.email);
report('Duplicate user emails', emails.length - new Set(emails).size);
report('Users missing name, email or role', users.filter((u) => !u.name || !u.email || !u.role).length);

// 2. Every booking points to a real user and a real class
const userIds = new Set(users.map((u) => String(u._id)));
const classIds = new Set(classes.map((c) => String(c._id)));
report('Bookings with a missing user', bookings.filter((b) => !userIds.has(String(b.user))).length);
report('Bookings with a missing class', bookings.filter((b) => !classIds.has(String(b.fitnessClass))).length);

// 3. Each class's seat counter equals the bookings that hold a seat
//    (pending_payment = seat on hold while paying, confirmed = paid, completed = attended)
const seatsTaken = {};
for (const b of bookings) {
  if (['pending_payment', 'confirmed', 'completed'].includes(b.status)) {
    const key = String(b.fitnessClass);
    seatsTaken[key] = (seatsTaken[key] || 0) + 1;
  }
}
const wrongCounters = classes.filter((c) => (c.bookedCount || 0) !== (seatsTaken[String(c._id)] || 0));
report('Classes whose seat counter does not match bookings', wrongCounters.length, wrongCounters.slice(0, 3).map((c) => c.title).join(', '));
report('Overbooked classes', classes.filter((c) => (c.bookedCount || 0) > c.capacity).length);

// 4. Reviews are valid and trainer ratings match them
report('Reviews with a rating outside 1–5', reviews.filter((r) => !(r.rating >= 1 && r.rating <= 5)).length);
const ratingMismatch = profiles.filter((p) => {
  const own = reviews.filter((r) => String(r.trainer) === String(p.user));
  const avg = own.length ? own.reduce((sum, r) => sum + r.rating, 0) / own.length : 0;
  return Math.abs((p.ratingAvg || 0) - avg) > 0.05 || (p.ratingCount || 0) !== own.length;
});
report('Trainer ratings out of sync with reviews', ratingMismatch.length);

// 5. Every time-slot filter has upcoming classes to show
const upcoming = classes.filter((c) => c.status === 'scheduled' && new Date(c.startTime) > new Date());
const hourInIndia = (d) => Number(new Date(d).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }));
for (const [slot, [from, to]] of Object.entries({ morning: [5, 12], afternoon: [12, 17], evening: [17, 23] })) {
  const count = upcoming.filter((c) => hourInIndia(c.startTime) >= from && hourInIndia(c.startTime) < to).length;
  report(`Upcoming ${slot} classes missing`, count > 0 ? 0 : 1, `${count} found`);
}

await mongoose.disconnect();
console.log(problems === 0 ? '\nAll data checks passed.' : `\n${problems} check(s) failed.`);
process.exitCode = problems === 0 ? 0 : 1;
