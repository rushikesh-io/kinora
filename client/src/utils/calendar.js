/**
 * "Add to calendar" without any API key: a Google Calendar link with the event
 * filled in, or a standard .ics file (RFC 5545) built in the browser for Apple
 * Calendar, Outlook and others.
 */

const pad = (n) => String(n).padStart(2, '0');

/** 20261214T013000Z: iCalendar UTC timestamp */
const icsDate = (d) => {
  const x = new Date(d);
  return `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00Z`;
};

/** Escapes text per RFC 5545 (backslash, semicolon, comma, newline). */
const esc = (s = '') => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export const calendarPlace = (cls) => (cls.mode === 'online' ? 'Online (link in your Kinora booking)' : cls.location || 'In person');

const endOf = (cls) => new Date(new Date(cls.startTime).getTime() + cls.duration * 60000);

const describe = (cls) =>
  [
    cls.trainer?.name ? `Trainer: ${cls.trainer.name}` : '',
    `${cls.duration} min · ${cls.level === 'all' ? 'All levels' : cls.level}`,
    'Free cancellation up to 2 hours before class.',
    `${window.location.origin}/classes/${cls._id}`,
  ]
    .filter(Boolean)
    .join('\n');

/** Opens Google Calendar's "new event" page with everything filled in. */
export function googleCalendarUrl(cls) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: cls.title,
    dates: `${icsDate(cls.startTime)}/${icsDate(endOf(cls))}`,
    details: describe(cls),
    location: calendarPlace(cls),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function buildIcs(cls, { bookingId } = {}) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kinora//Class booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${bookingId || cls._id}@kinora`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(cls.startTime)}`,
    `DTEND:${icsDate(endOf(cls))}`,
    `SUMMARY:${esc(cls.title)}`,
    `DESCRIPTION:${esc(describe(cls))}`,
    `LOCATION:${esc(calendarPlace(cls))}`,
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
