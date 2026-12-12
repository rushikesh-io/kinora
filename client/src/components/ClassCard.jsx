import { Link } from 'react-router-dom';
import { Clock, Users, MapPin, Video, Sparkles, ArrowUpRight } from 'lucide-react';
import { Avatar, Stars } from './ui';
import { dayLabel, formatTime, money, typeMeta, typePhoto, labelize } from '../utils/format';

/**
 * Class card. Photo first (people book with their eyes), then schedule
 * (day + time), what and who, and a clear seats signal.
 * `index` staggers the entrance animation when the parent uses `stagger`.
 */
export default function ClassCard({ cls, reasons, index = 0 }) {
  const meta = typeMeta(cls.type);
  const Icon = meta.icon;
  const seatsLeft = cls.seatsLeft ?? cls.capacity - cls.bookedCount;
  const almostFull = seatsLeft > 0 && seatsLeft <= 3;
  const full = seatsLeft <= 0;

  return (
    <Link
      to={`/classes/${cls._id}`}
      style={{ '--i': index }}
      className="card card-hover group flex flex-col overflow-hidden"
      aria-label={`${cls.title}, ${dayLabel(cls.startTime)} at ${formatTime(cls.startTime)}, ${money(cls.price)}`}
    >
      <div className="relative aspect-[16/8] overflow-hidden bg-sage-100">
        <img
          src={typePhoto(cls.type, 640)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 ease-[var(--ease-out-soft)] group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/0 to-ink/0" aria-hidden="true" />
        <span className="chip absolute left-3 top-3 bg-surface/95 text-ink backdrop-blur">
          <Icon className="h-3.5 w-3.5" /> {meta.label}
        </span>
        {(almostFull || full) && (
          <span className={`chip absolute right-3 top-3 ${full ? 'bg-ink text-white' : 'bg-coral-400 text-ink'}`}>
            {full ? 'Full' : `Only ${seatsLeft} left`}
          </span>
        )}
        <p className="absolute bottom-3 left-3 text-sm font-semibold text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.35)]">
          {dayLabel(cls.startTime)} · {formatTime(cls.startTime)}
        </p>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-ink">{cls.title}</h3>
            <p className="text-xs text-muted">{cls.level === 'all' ? 'All levels' : labelize(cls.level)}</p>
          </div>
          <span className={`shrink-0 text-base font-bold ${cls.price === 0 ? 'text-sage-700' : 'text-ink'}`}>{money(cls.price)}</span>
        </div>

        {cls.trainer && (
          <div className="mt-3 flex items-center gap-2">
            <Avatar src={cls.trainer.avatar} name={cls.trainer.name} size="h-6 w-6" />
            <span className="truncate text-sm font-medium text-ink-700">{cls.trainer.name}</span>
            {cls.trainerProfile?.ratingAvg > 0 && <Stars value={cls.trainerProfile.ratingAvg} size="h-3 w-3" />}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> {cls.duration} min
          </span>
          <span className="inline-flex items-center gap-1">
            {cls.mode === 'online' ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
            {cls.mode === 'online' ? 'Online' : 'In person'}
          </span>
          {!full && !almostFull && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {seatsLeft} spots
            </span>
          )}
        </div>

        {reasons?.length > 0 && (
          <div className="mt-3 flex items-start gap-1.5 rounded-xl bg-coral-50 px-3 py-2 text-xs font-medium text-coral-700">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{reasons.join(' · ')}</span>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-4 text-sm font-semibold text-ink">
          {full ? 'View class' : 'View & book'}
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line transition duration-300 group-hover:border-ink group-hover:bg-ink group-hover:text-white">
            <ArrowUpRight className="h-4 w-4 transition duration-300 group-hover:rotate-45" />
          </span>
        </div>
      </div>
    </Link>
  );
}
