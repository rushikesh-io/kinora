import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Sunrise, Sun, Moon, LayoutGrid, ListOrdered, ChevronRight } from 'lucide-react';
import api, { errMsg } from '../api/client';
import ClassCard from '../components/ClassCard';
import { Avatar, CardSkeletons, EmptyState, PageHeader, Segmented } from '../components/ui';
import { CLASS_TYPES, dayLabel, formatDate, formatTime, labelize, money, toDateKey, typeMeta, typePhoto } from '../utils/format';

const DURATIONS = [
  { key: 'short', label: '≤ 30 min', min: '', max: '30' },
  { key: 'medium', label: '31–45 min', min: '31', max: '45' },
  { key: 'long', label: '46+ min', min: '46', max: '' },
];
const SLOTS = [
  { key: 'morning', label: 'Morning', hint: '5am–12pm', icon: Sunrise },
  { key: 'afternoon', label: 'Afternoon', hint: '12–5pm', icon: Sun },
  { key: 'evening', label: 'Evening', hint: '5–11pm', icon: Moon },
];

/**
 * Schedule view: classes grouped by day, one compact row each, like a studio timetable.
 * Faster to scan than cards when planning a week.
 */
function ScheduleList({ classes }) {
  const days = [];
  for (const c of classes) {
    const key = toDateKey(c.startTime);
    let day = days.find((d) => d.key === key);
    if (!day) days.push((day = { key, date: c.startTime, items: [] }));
    day.items.push(c);
  }
  return (
    <div className="space-y-8">
      {days.map((day) => (
        <section key={day.key} aria-label={formatDate(day.date)}>
          <h3 className="sticky top-16 z-10 -mx-1 mb-3 flex items-baseline gap-2 bg-canvas/95 px-1 py-2 backdrop-blur">
            <span className="font-display text-xl font-semibold">{dayLabel(day.date)}</span>
            {dayLabel(day.date) !== formatDate(day.date) && <span className="text-sm text-muted">{formatDate(day.date)}</span>}
          </h3>
          <ul className="stagger card divide-y divide-line overflow-hidden">
            {day.items.map((c, i) => {
              const seatsLeft = c.seatsLeft ?? c.capacity - c.bookedCount;
              return (
                <li key={c._id} style={{ '--i': i }}>
                  <Link to={`/classes/${c._id}`} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-canvas sm:gap-4">
                    <div className="w-16 shrink-0 sm:w-20">
                      <p className="text-sm font-bold text-ink">{formatTime(c.startTime)}</p>
                      <p className="text-xs text-muted">{c.duration} min</p>
                    </div>
                    <img src={typePhoto(c.type, 120)} alt="" loading="lazy" className="hidden h-12 w-12 shrink-0 rounded-xl object-cover sm:block" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{c.title}</p>
                      <p className="flex items-center gap-1.5 truncate text-xs text-muted">
                        {c.trainer && <Avatar src={c.trainer.avatar} name={c.trainer.name} size="h-4 w-4" />}
                        {c.trainer?.name} · {typeMeta(c.type).label} · {c.level === 'all' ? 'All levels' : labelize(c.level)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold">{money(c.price)}</p>
                      <p className={`text-xs ${seatsLeft <= 0 ? 'font-semibold text-ink' : seatsLeft <= 3 ? 'font-semibold text-coral-700' : 'text-muted'}`}>
                        {seatsLeft <= 0 ? 'Full' : seatsLeft <= 3 ? `${seatsLeft} left` : `${seatsLeft} spots`}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function FilterGroup({ title, children }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Next 7 days as tappable pills. */
function DateStrip({ value, onChange }) {
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i);
        return d;
      }),
    []
  );
  return (
    <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Choose a day">
      <button role="tab" aria-selected={!value} onClick={() => onChange('')} className={`flex min-h-16 min-w-20 flex-col items-center justify-center rounded-2xl border px-3 text-sm font-bold transition ${!value ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:border-ink-500'}`}>
        Any day
      </button>
      {days.map((d, i) => {
        const key = toDateKey(d);
        const active = value === key;
        return (
          <button
            key={key}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(key)}
            className={`flex min-h-16 min-w-16 flex-col items-center justify-center rounded-2xl border px-3 transition ${active ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:border-ink-500'}`}
          >
            <span className={`text-[11px] font-bold uppercase tracking-wider ${active ? 'text-coral-300' : 'text-muted'}`}>
              {i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' })}
            </span>
            <span className="text-lg font-bold leading-tight">{d.getDate()}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function Classes() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState({ classes: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [q, setQ] = useState(params.get('q') || '');

  const get = (k) => params.get(k) || '';
  const list = (k) => (params.get(k) ? params.get(k).split(',') : []);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v === '' || v == null || (Array.isArray(v) && !v.length) ? next.delete(k) : next.set(k, Array.isArray(v) ? v.join(',') : v)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };
  const toggle = (k, value) => {
    const cur = list(k);
    update({ [k]: cur.includes(value) ? cur.filter((x) => x !== value) : [...cur, value] });
  };

  const durationKey = DURATIONS.find((d) => d.min === get('minDuration') && d.max === get('maxDuration'))?.key || '';

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get('/classes', { params: { ...Object.fromEntries(params), limit: 12 } })
      .then(({ data: d }) => setData(d))
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, [params]);

  // debounce search box into the URL
  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== get('q')) update({ q });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const activeCount = ['type', 'timeSlot', 'minDuration', 'level', 'maxPrice', 'mode'].filter((k) => params.get(k)).length + (get('maxDuration') && !get('minDuration') ? 1 : 0);
  const page = Number(get('page') || 1);
  const view = get('view') || 'cards';

  const filters = (
    <div className="space-y-7">
      <FilterGroup title="Class type">
        <div className="flex flex-wrap gap-2">
          {CLASS_TYPES.map((t) => {
            const active = list('type').includes(t);
            const Icon = typeMeta(t).icon;
            return (
              <button key={t} aria-pressed={active} onClick={() => toggle('type', t)} className={active ? 'chip-toggle-on' : 'chip-toggle'}>
                <Icon className="h-4 w-4" /> {typeMeta(t).label}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      <FilterGroup title="Time of day">
        <div className="grid grid-cols-3 gap-2">
          {SLOTS.map(({ key, label, hint, icon: Icon }) => {
            const active = list('timeSlot').includes(key);
            return (
              <button
                key={key}
                aria-pressed={active}
                onClick={() => toggle('timeSlot', key)}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-xs font-semibold transition ${active ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface hover:border-ink-500'}`}
              >
                <Icon className="h-4 w-4" />
                {label}
                <span className={`text-[10px] font-medium ${active ? 'text-white/70' : 'text-muted'}`}>{hint}</span>
              </button>
            );
          })}
        </div>
      </FilterGroup>

      <FilterGroup title="Duration">
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((d) => {
            const active = durationKey === d.key;
            return (
              <button
                key={d.key}
                aria-pressed={active}
                onClick={() => (active ? update({ minDuration: '', maxDuration: '' }) : update({ minDuration: d.min, maxDuration: d.max }))}
                className={active ? 'chip-toggle-on' : 'chip-toggle'}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </FilterGroup>

      <div className="grid grid-cols-2 gap-3">
        <FilterGroup title="Level">
          <select className="input" value={get('level')} onChange={(e) => update({ level: e.target.value })}>
            <option value="">Any</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </FilterGroup>
        <FilterGroup title="Format">
          <select className="input" value={get('mode')} onChange={(e) => update({ mode: e.target.value })}>
            <option value="">Any</option>
            <option value="online">Online</option>
            <option value="in_person">In person</option>
          </select>
        </FilterGroup>
      </div>

      <FilterGroup title="Max price">
        <select className="input" value={get('maxPrice')} onChange={(e) => update({ maxPrice: e.target.value })}>
          <option value="">Any price</option>
          <option value="0">Free only</option>
          <option value="199">Up to ₹199</option>
          <option value="299">Up to ₹299</option>
          <option value="499">Up to ₹499</option>
        </select>
      </FilterGroup>

      {activeCount > 0 && (
        <button className="btn-secondary w-full" onClick={() => setParams(q ? { q } : {})}>
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <PageHeader eyebrow="Schedule" title="Find your next class" subtitle="Pick a day, filter by type, time and duration, then book in a few taps." />

      <DateStrip value={get('date')} onChange={(date) => update({ date })} />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-10" placeholder="Search classes, e.g. Power Yoga" aria-label="Search classes" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-3">
          <select className="input sm:w-44" aria-label="Sort" value={get('sort') || 'time'} onChange={(e) => update({ sort: e.target.value === 'time' ? '' : e.target.value })}>
            <option value="time">Soonest first</option>
            <option value="price">Lowest price</option>
            <option value="popular">Most popular</option>
          </select>
          <button className="btn-secondary lg:hidden" onClick={() => setShowFilters(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Filters
            {activeCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] text-white">{activeCount}</span>}
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <div className="card sticky top-24 p-5">{filters}</div>
        </aside>

        {showFilters && (
          <div className="fixed inset-0 z-50 bg-ink/50 lg:hidden" onClick={() => setShowFilters(false)}>
            <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-surface p-5 pb-0" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filters">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-bold">Filters</h2>
                <button className="btn-ghost px-2" onClick={() => setShowFilters(false)} aria-label="Close filters">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {filters}
              {/* Solid footer; its bottom padding keeps the button above the Netlify badge */}
              <div className="sticky bottom-0 -mx-5 mt-6 border-t border-line bg-surface px-5 pt-3 pb-[var(--badge-clearance)]">
                <button className="btn-primary btn-lg w-full" onClick={() => setShowFilters(false)}>
                  Show {data.total} classes
                </button>
              </div>
            </div>
          </div>
        )}

        <section aria-live="polite">
          {loading ? (
            <CardSkeletons />
          ) : error ? (
            <EmptyState icon="⚠️" title="Could not load classes">
              {error}
            </EmptyState>
          ) : data.classes.length === 0 ? (
            <EmptyState icon="🔍" title="No classes match your filters" action={<button className="btn-secondary" onClick={() => setParams({})}>Clear filters</button>}>
              Try a different day, time slot or class type.
            </EmptyState>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted">
                  {data.total} {data.total === 1 ? 'class' : 'classes'}
                </p>
                <Segmented
                  options={[
                    { value: 'cards', label: <><LayoutGrid className="h-4 w-4" /> Cards</> },
                    { value: 'schedule', label: <><ListOrdered className="h-4 w-4" /> Schedule</> },
                  ]}
                  value={view}
                  onChange={(v) => update({ view: v === 'cards' ? '' : v })}
                />
              </div>
              {view === 'schedule' ? (
                <ScheduleList classes={data.classes} />
              ) : (
                <div className="stagger grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {data.classes.map((c, i) => (
                    <ClassCard key={c._id} cls={c} index={i} />
                  ))}
                </div>
              )}
              {data.pages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                  <button className="btn-secondary" disabled={page <= 1} onClick={() => update({ page: page - 1 })}>
                    Previous
                  </button>
                  <span className="px-3 text-sm font-medium text-muted">
                    Page {page} of {data.pages}
                  </span>
                  <button className="btn-secondary" disabled={page >= data.pages} onClick={() => update({ page: page + 1 })}>
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
