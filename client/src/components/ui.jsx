import { cloneElement, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import {
  Star,
  X,
  Loader2,
  AlertTriangle,
  SearchX,
  Frown,
  CheckCircle2,
  Hourglass,
  MessageSquare,
  Sparkles,
  CalendarX2,
} from 'lucide-react';
import { typeMeta, labelize, STATUS_STYLES } from '../utils/format';

/* ---------------------------------------------------------------- feedback */

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin text-ink ${className}`} aria-label="Loading" />;
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner className="h-7 w-7" />
    </div>
  );
}

/** Placeholder grid shown while cards load (keeps the layout from jumping). */
export function CardSkeletons({ count = 6, className = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3' }) {
  return (
    <div className={className} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card space-y-3 p-5">
          <div className="flex gap-3">
            <div className="skeleton h-11 w-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-1/3" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          </div>
          <div className="skeleton h-3 w-1/2" />
          <div className="skeleton h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

// Old callers pass an emoji string; map them to real icons so rendering is consistent everywhere.
const EMPTY_ICONS = {
  '⚠️': AlertTriangle,
  '🔍': SearchX,
  '😕': Frown,
  '✅': CheckCircle2,
  '⌛': Hourglass,
  '💬': MessageSquare,
  '✨': Sparkles,
};

export function EmptyState({ icon, title, children, action }) {
  const Icon = typeof icon === 'function' || typeof icon === 'object' ? icon : EMPTY_ICONS[icon] || CalendarX2;
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-coral-100 text-ink">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- overlays */

export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  // Rendered on <body>: inside an animated page section it would be trapped under the header.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-surface p-6 pb-[var(--badge-clearance)] shadow-2xl sm:rounded-2xl sm:pb-6 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong sm:hidden" />
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="btn-ghost -mr-2 -mt-1 min-h-9 px-2" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ---------------------------------------------------------------- identity */

export function Avatar({ src, name = '', size = 'h-10 w-10', className = '' }) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  if (src) return <img src={src} alt="" className={`${size} shrink-0 rounded-full object-cover ${className}`} />;
  return (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-full bg-coral-200 text-xs font-bold text-ink ${className}`} aria-hidden="true">
      {initials || '?'}
    </div>
  );
}

export function Stars({ value = 0, size = 'h-4 w-4', showValue = false, count }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={value ? `Rated ${value.toFixed(1)} out of 5` : 'No ratings yet'}>
      <span className="inline-flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`${size} ${i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-zinc-200 text-zinc-200'}`} />
        ))}
      </span>
      {showValue && <span className="text-sm font-semibold text-ink">{value ? value.toFixed(1) : 'New'}</span>}
      {count !== undefined && <span className="text-sm text-muted">({count})</span>}
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
          onClick={() => onChange(i)}
          className="rounded-lg p-1 transition hover:scale-110"
        >
          <Star className={`h-9 w-9 ${i <= value ? 'fill-amber-400 text-amber-400' : 'fill-zinc-200 text-zinc-200'}`} />
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- class types */

/** Square icon tile for a class type. */
export function TypeIcon({ type, size = 'md' }) {
  const meta = typeMeta(type);
  const Icon = meta.icon;
  const box = { sm: 'h-8 w-8 rounded-lg', md: 'h-11 w-11 rounded-xl', lg: 'h-14 w-14 rounded-2xl' }[size];
  const icon = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-7 w-7' }[size];
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${box} ${meta.soft}`} aria-hidden="true">
      <Icon className={icon} strokeWidth={2.25} />
    </span>
  );
}

export function TypeBadge({ type }) {
  const meta = typeMeta(type);
  const Icon = meta.icon;
  return (
    <span className={`chip ${meta.soft}`}>
      <Icon className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" /> {meta.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const label = status === 'pending_payment' ? 'Awaiting payment' : labelize(status);
  const style = STATUS_STYLES[status] || { className: 'bg-canvas text-ink-700 ring-zinc-200', dot: 'bg-zinc-400' };
  return (
    <span className={`chip ring-1 ring-inset ${style.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}

/* ---------------------------------------------------------------- layout */

export function PageHeader({ eyebrow, title, subtitle, action }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Label + control. With `error`, the message replaces the hint and is linked to the control for screen readers. */
export function Field({ label, children, hint, error }) {
  const errorId = useId();
  return (
    <div>
      <label className="block">
        <span className="label">{label}</span>
        {error ? cloneElement(children, { 'aria-invalid': true, 'aria-describedby': errorId }) : children}
        {hint && !error && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
      </label>
      {error && (
        <p id={errorId} role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Pill tab switcher (Upcoming / Past etc.). */
export function Segmented({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist">
      {options.map((o) => {
        const key = typeof o === 'string' ? o : o.value;
        const label = typeof o === 'string' ? labelize(o) : o.label;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={value === key}
            onClick={() => onChange(key)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${value === key ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Small metric tile. */
export function StatCard({ icon: Icon, label, value, accent = false }) {
  return (
    <div className={`card p-5 ${accent ? 'border-ink bg-ink text-white' : ''}`}>
      <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent ? 'bg-coral-400 text-ink' : 'bg-canvas text-ink'}`}>
        <Icon className="h-4.5 w-4.5" />
      </div>
      <p className="font-display mt-4 text-3xl font-semibold">{value}</p>
      <p className={`text-sm ${accent ? 'text-white/70' : 'text-muted'}`}>{label}</p>
    </div>
  );
}
