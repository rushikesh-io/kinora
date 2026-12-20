import { useCallback, useState } from 'react';
import { CalendarPlus, Download, ExternalLink } from 'lucide-react';
import { Modal } from './ui';
import { calendarPlace, downloadIcs, googleCalendarUrl } from '../utils/calendar';
import { formatTime } from '../utils/format';

const longDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** "Add to calendar" button: Google Calendar link, .ics file, or the details to type in by hand. */
export default function AddToCalendar({ cls, bookingId, className = 'btn-secondary' }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const end = new Date(new Date(cls.startTime).getTime() + cls.duration * 60000);
  const details = [
    ['Title', cls.trainer?.name ? `${cls.title} with ${cls.trainer.name}` : cls.title],
    ['Date', longDate(cls.startTime)],
    ['Time', `${formatTime(cls.startTime)} to ${formatTime(end)}`],
    ['Place', calendarPlace(cls)],
  ];

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <CalendarPlus className="h-4 w-4" /> Add to calendar
      </button>
      <Modal open={open} onClose={close} title="Add to calendar">
        <div className="space-y-5 text-left">
          <div className="grid gap-2">
            <a className="btn-primary" href={googleCalendarUrl(cls)} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" /> Open in Google Calendar
            </a>
            <button type="button" className="btn-secondary" onClick={() => downloadIcs(cls, { bookingId })}>
              <Download className="h-4 w-4" /> Apple or Outlook (.ics file)
            </button>
          </div>
          <div className="rounded-2xl bg-canvas p-4">
            <h3 className="text-sm font-bold">How to add it manually</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-700">
              <li>Open your calendar app and create a new event.</li>
              <li>Copy in the details below.</li>
              <li>Set a reminder for 1 hour before, then save.</li>
            </ol>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
              {details.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Modal>
    </>
  );
}
