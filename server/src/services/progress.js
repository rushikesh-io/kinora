import { weekStart } from '../utils/time.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Weekly goal progress and streak for the member dashboard.
 * A session counts when the booking is confirmed or completed and the class
 * starts in that week (Monday to Sunday, in the app time zone).
 *  - thisWeek:  sessions booked or done this week, against the member's goal
 *  - streak:    consecutive weeks, ending this week or last week, with at least one completed class
 *  - last8:     completed sessions per week for the last 8 weeks (oldest first), for a small chart
 */
export function weeklyProgress(bookings, goal = 3, now = new Date()) {
  const thisMonday = weekStart(now).getTime();
  const weekIndex = (date) => Math.floor((thisMonday - weekStart(new Date(date)).getTime()) / WEEK_MS + 0.5);

  let thisWeek = 0;
  const completedPerWeek = new Map();
  for (const b of bookings) {
    const start = b.fitnessClass?.startTime;
    if (!start) continue;
    const idx = weekIndex(start);
    if (idx === 0 && ['confirmed', 'completed'].includes(b.status)) thisWeek += 1;
    if (b.status === 'completed' && idx >= 0) completedPerWeek.set(idx, (completedPerWeek.get(idx) || 0) + 1);
  }

  // The current week does not break a streak until it is over.
  let streak = 0;
  let i = completedPerWeek.has(0) ? 0 : 1;
  while (completedPerWeek.has(i)) {
    streak += 1;
    i += 1;
  }

  const last8 = Array.from({ length: 8 }, (_, k) => completedPerWeek.get(7 - k) || 0);
  return { goal, thisWeek, streak, last8 };
}
