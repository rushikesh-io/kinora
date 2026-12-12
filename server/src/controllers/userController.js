import Booking from '../models/Booking.js';
import { recommendForUser } from '../services/recommendations.js';
import { weeklyProgress } from '../services/progress.js';
import { CLASS_TYPES, GOALS, LEVELS } from '../config/constants.js';

const CLASS_POPULATE = {
  path: 'fitnessClass',
  populate: [{ path: 'trainer', select: 'name avatar' }],
};

/** GET /api/users/me/dashboard — everything the member dashboard needs in one call */
export async function dashboard(req, res) {
  const now = Date.now();
  const bookings = (await Booking.find({ user: req.user._id }).populate(CLASS_POPULATE)).filter((b) => b.fitnessClass);

  const upcoming = bookings
    .filter((b) => ['confirmed', 'pending_payment'].includes(b.status) && new Date(b.fitnessClass.startTime) > now)
    .sort((a, b) => new Date(a.fitnessClass.startTime) - new Date(b.fitnessClass.startTime));
  const completed = bookings.filter((b) => b.status === 'completed');
  const toReview = completed.filter((b) => !b.reviewed).slice(0, 5);
  const history = bookings
    .filter((b) => !upcoming.includes(b))
    .sort((a, b) => new Date(b.fitnessClass.startTime) - new Date(a.fitnessClass.startTime))
    .slice(0, 8);

  const typeCounts = {};
  completed.forEach((b) => {
    typeCounts[b.fitnessClass.type] = (typeCounts[b.fitnessClass.type] || 0) + 1;
  });
  const favouriteType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  const recommendations = await recommendForUser(req.user, { limit: 6 });

  res.json({
    stats: {
      upcoming: upcoming.length,
      completed: completed.length,
      minutesTrained: completed.reduce((sum, b) => sum + b.fitnessClass.duration, 0),
      favouriteType,
    },
    progress: weeklyProgress(bookings, req.user.preferences?.weeklyGoal || 3),
    upcoming: upcoming.slice(0, 5),
    toReview,
    history,
    recommendations,
  });
}

/** GET /api/recommendations */
export async function recommendations(req, res) {
  res.json(await recommendForUser(req.user, { limit: Number(req.query.limit) || 12 }));
}

/** GET /api/meta — option lists for forms and filters */
export function meta(_req, res) {
  res.json({ classTypes: CLASS_TYPES, goals: GOALS, levels: LEVELS, timeSlots: ['morning', 'afternoon', 'evening'] });
}
