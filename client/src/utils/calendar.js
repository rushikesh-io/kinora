/**
 * "Add to calendar" without any third-party service: builds a standard .ics
 * file (RFC 5545) in the browser. Google Calendar, Apple Calendar and Outlook
 * all open it.
 */

const pad = (n) => String(n).padStart(2, '0');

/** 20261214T013000Z: iCalendar UTC timestamp */
const icsDate = (d) => {
  const x = new Date(d);
  return `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00Z`;
};

/** Escapes text per RFC 5545 (backslash, semicolon, comma, newline). */
const esc = (s = '') => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export function buildIcs(cls, { bookingId } = {}) {
  const start = new Date(cls.startTime);
  const end = new Date(start.getTime() + cls.duration * 60000);
  const where = cls.mode === 'online' ? 'Online (link in your Kinora booking)' : cls.location || 'In person';
  const description = [
    cls.trainer?.name ? `Trainer: ${cls.trainer.name}` : '',
    `${cls.duration} min · ${cls.level === 'all' ? 'All levels' : cls.level}`,
    'Free cancellation up to 2 hours before class.',
    `${window.location.origin}/classes/${cls._id}`,
  ]
    .filter(Boolean)
    .join('\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kinora//Class booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${bookingId || cls._id}@kinora`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(cls.title)}`,
    `DESCRIPTION:${esc(description)}`,
    `LOCATION:${esc(where)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(cls.title)} starts in 1 hour`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcs(cls, opts) {
  const blob = new Blob([buildIcs(cls, opts)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${cls.title.replace(/[^\w-]+/g, '-').toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
