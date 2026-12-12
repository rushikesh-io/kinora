import Booking from '../models/Booking.js';
import FitnessClass from '../models/FitnessClass.js';
import TrainerProfile from '../models/TrainerProfile.js';
import Review from '../models/Review.js';
import { GOAL_TYPE_MAP, TIME_SLOTS } from '../config/constants.js';
import { tzParts } from '../utils/time.js';

function slotOf(date) {
  const { hour } = tzParts(date);
  return Object.entries(TIME_SLOTS).find(([, [from, to]]) => hour >= from && hour < to)?.[0];
}

/**
 * Content-based recommendations. Each upcoming class gets a score from:
 *  - the user's preferred class types            (+3)
 *  - class types that serve the user's goals     (+2)
 *  - how often the user booked this type before  (+0.75 per booking, max +3)
 *  - preferred time of day / duration / level    (+1 each)
 *  - trainer rating                              (+0 to +2)
 *  - trainers the user rated 4+ before           (+1.5)
 *  - trainers the user has never tried           (+0.5, to help discovery)
 * Every recommendation carries human-readable reasons.
 */
export async function recommendForUser(user, { limit = 8 } = {}) {
  const prefs = user.preferences || {};
  const preferredTypes = new Set(prefs.classTypes || []);
  const goalTypes = new Map();
  for (const goal of user.fitnessGoals || []) {
    for (const type of GOAL_TYPE_MAP[goal] || []) goalTypes.set(type, goal);
  }

  const history = await Booking.find({ user: user._id, status: { $in: ['confirmed', 'completed'] } }).populate('fitnessClass', 'type');
  const typeCounts = {};
  const triedTrainers = new Set();
  const activeClassIds = new Set();
  for (const b of history) {
    if (!b.fitnessClass) continue;
    typeCounts[b.fitnessClass.type] = (typeCounts[b.fitnessClass.type] || 0) + 1;
    triedTrainers.add(String(b.trainer));
    activeClassIds.add(String(b.fitnessClass._id));
  }
  const pending = await Booking.find({ user: user._id, status: 'pending_payment' }).select('fitnessClass');
  pending.forEach((b) => activeClassIds.add(String(b.fitnessClass)));

  const lovedTrainers = new Set(
    (await Review.find({ user: user._id, rating: { $gte: 4 } }).select('trainer')).map((r) => String(r.trainer))
  );

  const horizon = new Date(Date.now() + 21 * 24 * 3600 * 1000);
  const candidates = await FitnessClass.find({
    status: 'scheduled',
    startTime: { $gt: new Date(), $lt: horizon },
    $expr: { $lt: ['$bookedCount', '$capacity'] },
  })
    .populate('trainer', 'name avatar')
    .populate('trainerProfile', 'ratingAvg ratingCount photos headline')
    .limit(400);

  const scored = [];
  for (const cls of candidates) {
    if (activeClassIds.has(String(cls._id))) continue;
    let score = 0;
    const reasons = [];

    if (preferredTypes.has(cls.type)) {
      score += 3;
      reasons.push(`You like ${cls.type}`);
    }
    if (goalTypes.has(cls.type)) {
      score += 2;
      reasons.push(`Good for ${goalTypes.get(cls.type).replace('_', ' ')}`);
    }
    if (typeCounts[cls.type]) {
      score += Math.min(3, typeCounts[cls.type] * 0.75);
      reasons.push(`You've booked ${cls.type} ${typeCounts[cls.type]}x`);
    }
    if (prefs.preferredTime && prefs.preferredTime !== 'any' && slotOf(cls.startTime) === prefs.preferredTime) {
      score += 1;
      reasons.push(`In your ${prefs.preferredTime} slot`);
    }
    if (prefs.maxDuration && cls.duration <= prefs.maxDuration) score += 1;
    if (prefs.level && prefs.level !== 'any' && (cls.level === prefs.level || cls.level === 'all')) score += 1;

    const rating = cls.trainerProfile?.ratingAvg || 0;
    score += (rating / 5) * 2;
    const trainerId = String(cls.trainer?._id);
    if (lovedTrainers.has(trainerId)) {
      score += 1.5;
      reasons.push('A trainer you rated highly');
    } else if (!triedTrainers.has(trainerId)) {
      score += 0.5;
      if (rating >= 4.5) reasons.push('Top-rated trainer, new to you');
    }

    scored.push({ class: cls, score: Math.round(score * 100) / 100, reasons: reasons.slice(0, 3) });
  }

  scored.sort((a, b) => b.score - a.score || a.class.startTime - b.class.startTime);

  // keep variety: at most 2 classes per trainer in the top list
  const perTrainer = {};
  const classes = [];
  for (const item of scored) {
    const t = String(item.class.trainer?._id);
    if ((perTrainer[t] || 0) >= 2) continue;
    perTrainer[t] = (perTrainer[t] || 0) + 1;
    classes.push(item);
    if (classes.length >= limit) break;
  }

  // trainer suggestions: specialists in the user's interest types they haven't tried yet
  const interestTypes = [...new Set([...preferredTypes, ...goalTypes.keys(), ...Object.keys(typeCounts)])];
  const trainerQuery = interestTypes.length ? { specializations: { $in: interestTypes } } : {};
  const trainers = (
    await TrainerProfile.find(trainerQuery).sort({ ratingAvg: -1, ratingCount: -1 }).limit(12).populate('user', 'name avatar')
  )
    .filter((t) => t.user && !triedTrainers.has(String(t.user._id)))
    .slice(0, 4)
    .map((t) => ({
      trainer: t,
      reasons: t.specializations.filter((s) => interestTypes.includes(s)).map((s) => `Specializes in ${s}`).slice(0, 2),
    }));

  return { classes, trainers };
}
