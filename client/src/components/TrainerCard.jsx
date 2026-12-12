import { Link } from 'react-router-dom';
import { MapPin, Award, Sparkles } from 'lucide-react';
import { Avatar, Stars, TypeBadge } from './ui';
import { typePhoto } from '../utils/format';

/** Trainer card: a cover photo from their gallery, face, rating, then specialties. */
export default function TrainerCard({ trainer, reasons }) {
  const user = trainer.user || {};
  const cover = trainer.photos?.[1] || (trainer.specializations?.[0] && typePhoto(trainer.specializations[0], 640));

  return (
    <Link to={`/trainers/${trainer._id}`} className="card card-hover group flex h-full flex-col overflow-hidden">
      <div className="relative h-28 overflow-hidden bg-sage-200">
        {cover && (
          <img
            src={cover}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 ease-[var(--ease-out-soft)] group-hover:scale-105"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col px-5 pb-5">
        <div className="-mt-9 flex items-end gap-3">
          <Avatar src={user.avatar || trainer.photos?.[0]} name={user.name} size="h-[72px] w-[72px]" className="ring-4 ring-surface" />
          <div className="mb-1">
            <Stars value={trainer.ratingAvg} size="h-3.5 w-3.5" showValue count={trainer.ratingCount} />
          </div>
        </div>
        <h3 className="mt-3 truncate text-lg font-bold">{user.name}</h3>
        <p className="truncate text-sm text-muted">{trainer.headline || 'Fitness trainer'}</p>
        <div className="mb-4 mt-3 flex flex-wrap gap-1.5">
          {(trainer.specializations || []).map((s) => (
            <TypeBadge key={s} type={s} />
          ))}
        </div>
        <div className="mt-auto flex gap-4 border-t border-line pt-4 text-xs font-medium text-muted">
          {trainer.city && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {trainer.city}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Award className="h-3.5 w-3.5" /> {trainer.experienceYears || 0} yrs experience
          </span>
        </div>
        {reasons?.length > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-coral-700">
            <Sparkles className="h-3.5 w-3.5" /> {reasons.join(' · ')}
          </p>
        )}
      </div>
    </Link>
  );
}
