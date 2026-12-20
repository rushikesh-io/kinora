import User from '../models/User.js';
import TrainerProfile from '../models/TrainerProfile.js';
import FitnessClass from '../models/FitnessClass.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import Payment from '../models/Payment.js';
import { tzParts, zonedTimeToUtc } from './time.js';

// Demo accounts (all use the same password). Shown in the README for reviewers.
export const DEMO_PASSWORD = 'password123';
export const DEMO_MEMBER_EMAIL = 'member@kinora.demo';

const TRAINERS = [
  {
    name: 'Ananya Sharma', email: 'ananya@kinora.demo', avatar: 'https://randomuser.me/api/portraits/women/44.jpg',
    headline: 'Hatha & Vinyasa yoga coach', city: 'Pune', experienceYears: 8, specializations: ['yoga', 'pilates'],
    qualifications: ['RYT-500 Yoga Alliance', 'B.Sc. Physiotherapy'], expertise: ['Flexibility', 'Back pain relief', 'Breathwork'],
    bio: 'I help busy professionals build strength and calm through mindful movement. My classes blend classic Hatha alignment with flowing Vinyasa sequences.',
    introMessage: 'Whether you have never rolled out a mat or you practise daily, there is a place for you in my classes.',
  },
  {
    name: 'Rohan Mehta', email: 'rohan@kinora.demo', avatar: 'https://randomuser.me/api/portraits/men/32.jpg',
    headline: 'Strength & conditioning specialist', city: 'Mumbai', experienceYears: 10, specializations: ['strength', 'hiit'],
    qualifications: ['NSCA-CSCS', 'ACE Certified Personal Trainer'], expertise: ['Muscle gain', 'Powerlifting basics', 'Mobility'],
    bio: 'Former state-level athlete. I focus on proper form and progressive overload so you get stronger safely, week after week.',
    introMessage: 'Lift with confidence. I will teach you the why behind every rep.',
  },
  {
    name: 'Priya Nair', email: 'priya@kinora.demo', avatar: 'https://randomuser.me/api/portraits/women/68.jpg',
    headline: 'Zumba & dance cardio instructor', city: 'Bengaluru', experienceYears: 6, specializations: ['zumba', 'cardio'],
    qualifications: ['Licensed Zumba Instructor (ZIN)', 'Diploma in Sports Nutrition'], expertise: ['Weight loss', 'Dance fitness', 'Stamina'],
    bio: 'Cardio should feel like a party. My high-energy sessions burn calories while you forget you are working out.',
    introMessage: 'No dance experience needed, just bring your energy!',
  },
  {
    name: 'Vikram Singh', email: 'vikram@kinora.demo', avatar: 'https://randomuser.me/api/portraits/men/45.jpg',
    headline: 'Boxing & HIIT coach', city: 'Delhi', experienceYears: 12, specializations: ['boxing', 'hiit'],
    qualifications: ['AIBA 1-Star Coach', 'CrossFit Level 2'], expertise: ['Endurance', 'Self-defence', 'Fat loss'],
    bio: 'Twelve years in the ring taught me discipline. My classes combine boxing technique with intense intervals.',
    introMessage: 'Gloves up. You will leave every session stronger than you came in.',
  },
  {
    name: 'Meera Iyer', email: 'meera@kinora.demo', avatar: 'https://randomuser.me/api/portraits/women/21.jpg',
    headline: 'Pilates & core strength trainer', city: 'Chennai', experienceYears: 7, specializations: ['pilates', 'yoga'],
    qualifications: ['STOTT Pilates Certified', 'Pre/Post-natal fitness'], expertise: ['Core strength', 'Posture', 'Rehab'],
    bio: 'I specialise in low-impact, high-results training. Perfect if you want a stronger core and better posture.',
    introMessage: 'Small, controlled movements, big changes.',
  },
  {
    name: 'Arjun Kapoor', email: 'arjun@kinora.demo', avatar: 'https://randomuser.me/api/portraits/men/12.jpg',
    headline: 'Indoor cycling & endurance coach', city: 'Hyderabad', experienceYears: 5, specializations: ['cycling', 'cardio', 'strength'],
    qualifications: ['Spinning® Certified Instructor', 'Marathon finisher x6'], expertise: ['Endurance', 'Heart health', 'Leg strength'],
    bio: 'I coach riders of every level to push their limits with music-driven rides and smart interval training.',
    introMessage: 'Clip in and let us ride. Every pedal stroke counts.',
  },
];

const MEMBERS = [
  { name: 'Demo Member', email: DEMO_MEMBER_EMAIL, goals: ['weight_loss', 'flexibility'], types: ['yoga', 'cardio'], time: 'morning' },
  { name: 'Kavya Reddy', email: 'kavya@kinora.demo', goals: ['muscle_gain'], types: ['strength'], time: 'evening' },
  { name: 'Aditya Joshi', email: 'aditya@kinora.demo', goals: ['endurance'], types: ['cycling', 'boxing'], time: 'morning' },
  { name: 'Sneha Patil', email: 'sneha@kinora.demo', goals: ['stress_relief'], types: ['yoga', 'pilates'], time: 'evening' },
  { name: 'Rahul Verma', email: 'rahul@kinora.demo', goals: ['weight_loss'], types: ['zumba', 'hiit'], time: 'any' },
  { name: 'Ishita Das', email: 'ishita@kinora.demo', goals: ['general_fitness'], types: ['hiit', 'yoga'], time: 'morning' },
];

const TITLES = {
  yoga: ['Sunrise Vinyasa Flow', 'Gentle Hatha Yoga', 'Power Yoga'],
  pilates: ['Core Pilates', 'Mat Pilates Basics', 'Pilates Sculpt'],
  strength: ['Full Body Strength', 'Upper Body Power', 'Lower Body Builder'],
  hiit: ['HIIT Express', 'Tabata Burn', 'Metabolic HIIT'],
  zumba: ['Zumba Party', 'Bollywood Zumba', 'Zumba Toning'],
  cardio: ['Cardio Blast', 'Dance Cardio', 'Low-Impact Cardio'],
  boxing: ['Boxing Fundamentals', 'Boxing Conditioning', 'Fight Fit'],
  cycling: ['Rhythm Ride', 'Endurance Ride', 'Hill Climb Intervals'],
};

const COMMENTS = [
  'Amazing session, clear instructions and great energy!',
  'Really helped my form. Will definitely book again.',
  'Challenging but fun. The time flew by.',
  'Very patient with beginners. Loved it.',
  'Good class, though it started a few minutes late.',
  'Best trainer I have worked with so far.',
];

// Mon–Sat: morning, lunchtime and evening windows (so every time-slot filter has classes)
const AVAILABILITY = [1, 2, 3, 4, 5, 6].flatMap((day) => [
  { day, start: '06:00', end: '10:00' },
  { day, start: '12:00', end: '15:00' },
  { day, start: '17:00', end: '21:00' },
]);

// deterministic pseudo-random so the demo looks the same every time
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pickOne = (arr) => arr[Math.floor(rand() * arr.length)];

function dateAtOffset(dayOffset, hour, minute = 0) {
  const today = tzParts(new Date());
  return zonedTimeToUtc(today.year, today.month, today.day + dayOffset, hour, minute);
}

export async function seedDatabase({ log = console.log } = {}) {
  await Promise.all([User, TrainerProfile, FitnessClass, Booking, Review, Payment].map((m) => m.deleteMany({})));

  const trainerUsers = [];
  const profiles = [];
  // Real fitness photos (Unsplash) for each trainer's gallery, matched to their specialty.
  const unsplash = (id) => `https://images.unsplash.com/photo-${id}?w=800&q=70&auto=format&fit=crop`;
  const GALLERY = {
    'ananya@kinora.demo': ['1544367567-0f2fcb009e0b', '1599901860904-17e6ed7083a0', '1518611012118-696072aa579a'],
    'rohan@kinora.demo': ['1517836357463-d25dfeac3438', '1534438327276-14e5300c3a48', '1574680096145-d05b474e2155'],
    'priya@kinora.demo': ['1518310383802-640c2de311b2', '1571019613454-1cb2f99b2d8b'],
    'vikram@kinora.demo': ['1549060279-7e168fcee0c2', '1594737625785-a6cbdabd333c'],
    'meera@kinora.demo': ['1518611012118-696072aa579a', '1571019613454-1cb2f99b2d8b', '1599901860904-17e6ed7083a0'],
    'arjun@kinora.demo': ['1517649763962-0c623066013b', '1540497077202-7c8a3999166f'],
  };

  for (const t of TRAINERS) {
    const user = await User.create({ name: t.name, email: t.email, password: DEMO_PASSWORD, role: 'trainer', avatar: t.avatar, phone: '+919800000000' });
    const profile = await TrainerProfile.create({
      user: user._id,
      headline: t.headline,
      bio: t.bio,
      introMessage: t.introMessage,
      qualifications: t.qualifications,
      expertise: t.expertise,
      specializations: t.specializations,
      experienceYears: t.experienceYears,
      city: t.city,
      photos: [t.avatar, ...(GALLERY[t.email] || []).map(unsplash)],
      availability: AVAILABILITY,
    });
    trainerUsers.push(user);
    profiles.push(profile);
  }

  const members = [];
  for (const m of MEMBERS) {
    members.push(
      await User.create({
        name: m.name,
        email: m.email,
        password: DEMO_PASSWORD,
        role: 'user',
        fitnessGoals: m.goals,
        preferences: { classTypes: m.types, preferredTime: m.time, level: 'any', notifyEmail: true },
      })
    );
  }

  const classDocs = [];
  // start hours inside the availability windows above: morning, afternoon (12–2 pm) and evening
  const SLOT_HOURS = [6, 7, 8, 12, 13, 17, 18, 19];
  trainerUsers.forEach((trainer, i) => {
    const profile = profiles[i];
    // Each trainer has a fixed weekly timetable, repeated every week. That gives every class
    // several time slots, which is what a member picks from when rescheduling.
    const timetable = [1, 2, 3, 4, 5, 6].map(() => {
      const first = pickOne(SLOT_HOURS);
      const later = SLOT_HOURS.filter((h) => Math.abs(h - first) >= 2); // never overlapping
      const hours = rand() < 0.45 ? [first, pickOne(later)] : [first];
      return hours.map((hour) => {
        const type = pickOne(profile.specializations);
        const duration = pickOne([30, 45, 60, 60]);
        const mode = rand() < 0.6 ? 'online' : 'in_person';
        return {
          hour,
          minute: pickOne([0, 0, 30]),
          details: {
            title: pickOne(TITLES[type]),
            description: `A ${duration}-minute ${type} session with ${trainer.name.split(' ')[0]}. Bring water and a towel.`,
            type,
            level: pickOne(['beginner', 'intermediate', 'all', 'all']),
            duration,
            capacity: pickOne([8, 10, 12, 15, 20]),
            price: pickOne([0, 199, 299, 349, 399, 499]),
            mode,
            location: mode === 'online' ? 'Live video link shared after booking' : `${profile.city} studio`,
          },
        };
      });
    });

    for (let offset = -10; offset <= 28; offset += 1) {
      const day = tzParts(dateAtOffset(offset, 12)).weekday;
      if (day === 0) continue; // trainers rest on Sunday
      if (offset < 0 && rand() < 0.6) continue; // fewer past classes
      for (const { hour, minute, details } of timetable[day - 1]) {
        const startTime = dateAtOffset(offset, hour, minute);
        if (offset === 0 && startTime < new Date()) continue;
        classDocs.push({
          ...details,
          trainer: trainer._id,
          trainerProfile: profile._id,
          startTime,
          status: startTime < new Date() ? 'completed' : 'scheduled',
        });
      }
    }
  });
  const classes = await FitnessClass.insertMany(classDocs);

  // past bookings + reviews, so ratings and recommendations have data
  const past = classes.filter((c) => c.status === 'completed');
  const reviewDocs = [];
  for (const cls of past) {
    const attendees = members.slice(1).filter(() => rand() < 0.5);
    for (const member of attendees) {
      const booking = await Booking.create({ user: member._id, trainer: cls.trainer, fitnessClass: cls._id, status: 'completed', amount: cls.price, reviewed: true });
      const rating = pickOne([5, 5, 5, 4, 4, 3]);
      reviewDocs.push({
        user: member._id,
        trainer: cls.trainer,
        booking: booking._id,
        fitnessClass: cls._id,
        rating,
        comment: pickOne(COMMENTS),
        ...(rand() < 0.4 ? { response: { text: 'Thank you so much for the feedback! See you in the next class.', respondedAt: new Date() } } : {}),
      });
    }
    cls.bookedCount = attendees.length;
    await cls.save();
  }
  await Review.insertMany(reviewDocs);

  // demo member: 3 completed classes (2 reviewed, 1 waiting for review) + 1 upcoming paid booking
  const demo = members[0];
  const demoPast = past.filter((c) => ['yoga', 'cardio', 'pilates', 'zumba'].includes(c.type) && c.bookedCount < c.capacity).slice(0, 3);
  for (const [idx, cls] of demoPast.entries()) {
    const booking = await Booking.create({ user: demo._id, trainer: cls.trainer, fitnessClass: cls._id, status: 'completed', amount: cls.price, reviewed: idx < 2 });
    // the demo member took a seat too, so the class's seat counter must include them
    cls.bookedCount += 1;
    await cls.save();
    if (idx < 2) {
      await Review.create({ user: demo._id, trainer: cls.trainer, booking: booking._id, fitnessClass: cls._id, rating: 5, comment: 'Loved this class, felt great afterwards!' });
    }
  }
  const nextPaid = classes.find((c) => c.status === 'scheduled' && c.price > 0 && c.type === 'yoga');
  if (nextPaid) {
    const booking = await Booking.create({ user: demo._id, trainer: nextPaid.trainer, fitnessClass: nextPaid._id, status: 'confirmed', amount: nextPaid.price });
    const payment = await Payment.create({ user: demo._id, booking: booking._id, provider: 'demo', orderId: `demo_order_seed_${booking._id}`, paymentId: 'demo_pay_seed', amount: nextPaid.price, status: 'paid' });
    booking.payment = payment._id;
    await booking.save();
    nextPaid.bookedCount += 1;
    await nextPaid.save();
  }

  for (const t of trainerUsers) await Review.refreshTrainerRating(t._id);

  log(`Seeded ${trainerUsers.length} trainers, ${members.length} members, ${classes.length} classes, ${reviewDocs.length + 2} reviews.`);
  log(`Demo logins (password "${DEMO_PASSWORD}"): member ${DEMO_MEMBER_EMAIL}, trainer ${TRAINERS[0].email}`);
}
