import { TIMEZONE } from '../config/constants.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Calendar parts of `date` as seen in `tz`. */
export function tzParts(date, tz = TIMEZONE) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
  });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    weekday: WEEKDAYS.indexOf(p.weekday),
  };
}

function offsetMs(date, tz) {
  const p = tzParts(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const truncated = Math.floor(date.getTime() / 60000) * 60000;
  return asUtc - truncated;
}

/** Converts a wall-clock time in `tz` to a UTC Date. */
export function zonedTimeToUtc(year, month, day, hour = 0, minute = 0, tz = TIMEZONE) {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  return new Date(guess - offsetMs(new Date(guess), tz));
}

/** [start, end) of a YYYY-MM-DD day in `tz`. */
export function dayRange(dateStr, tz = TIMEZONE) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  if (!y || !m || !d) return null;
  const start = zonedTimeToUtc(y, m, d, 0, 0, tz);
  const end = zonedTimeToUtc(y, m, d + 1, 0, 0, tz);
  return [start, end];
}

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** True when a class starting at `start` for `duration` minutes fits one of the weekly availability windows. */
export function fitsAvailability(start, duration, availability = [], tz = TIMEZONE) {
  if (!availability.length) return true; // trainer has not restricted their hours
  const p = tzParts(start, tz);
  const startMin = p.hour * 60 + p.minute;
  const endMin = startMin + duration;
  return availability.some(
    (slot) => slot.day === p.weekday && toMinutes(slot.start) <= startMin && endMin <= toMinutes(slot.end)
  );
}

export function formatDateTime(date, tz = TIMEZONE) {
  return new Date(date).toLocaleString('en-IN', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Monday 00:00 (in `tz`) of the week containing `date`, as a UTC Date. */
export function weekStart(date = new Date(), tz = TIMEZONE) {
  const p = tzParts(date, tz);
  const sinceMonday = (p.weekday + 6) % 7; // weekday: 0 = Sunday
  return zonedTimeToUtc(p.year, p.month, p.day - sinceMonday, 0, 0, tz);
}
