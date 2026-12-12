import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Flame, Timer, Star, Settings2, ArrowRight, Video, MapPin, Minus, Plus } from 'lucide-react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ClassCard from '../components/ClassCard';
import TrainerCard from '../components/TrainerCard';
import ReviewModal from '../components/ReviewModal';
import { Avatar, CardSkeletons, EmptyState, StatCard, StatusBadge, TypeBadge, TypeIcon } from '../components/ui';
import { dayLabel, formatDateTime, formatTime, labelize, timeUntil, typeMeta, typePhoto } from '../utils/format';
import toast from 'react-hot-toast';

function NextClassCard({ booking }) {
  const c = booking.fitnessClass;
  return (
    <Link to={`/classes/${c._id}`} className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[2rem] bg-ink p-6 text-white sm:p-8">
      <img
        src={typePhoto(c.type, 1000)}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-60 transition duration-700 ease-[var(--ease-out-soft)] group-hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/10" aria-hidden="true" />
      <div className="relative">
        <span className="chip bg-coral-400 text-ink">Your next class · {timeUntil(c.startTime)}</span>
        <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">{c.title}</h2>
        <p className="mt-1 text-white/80">
          {dayLabel(c.startTime)} at {formatTime(c.startTime)} · {c.duration} min
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 text-sm">
            <Avatar src={c.trainer?.avatar} name={c.trainer?.name} size="h-7 w-7" /> {c.trainer?.name}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm text-white/80">
            {c.mode === 'online' ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
            {c.mode === 'online' ? 'Online' : 'In person'}
          </span>
          {booking.status === 'pending_payment' && <StatusBadge status="pending_payment" />}
        </div>
      </div>
    </Link>
  );
}

/** Progress ring: an SVG circle whose stroke fills to the share of the weekly goal. */
function Ring({ value, goal }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const share = Math.min(1, goal ? value / goal : 0);
  const [drawn, setDrawn] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDrawn(share));
    return () => cancelAnimationFrame(id);
  }, [share]);
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24 -rotate-90 sm:h-32 sm:w-32" role="img" aria-label={`${value} of ${goal} sessions this week`}>
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className="stroke-sage-100" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        strokeWidth="12"
        strokeLinecap="round"
        className="stroke-coral-500 transition-[stroke-dashoffset] duration-1000 ease-[var(--ease-out-soft)]"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - drawn)}
      />
    </svg>
  );
}

/** Weekly goal: ring, streak, last 8 weeks, and a stepper to change the goal. */
function WeeklyGoalCard({ progress, onGoalChange }) {
  const { goal, thisWeek, streak, last8 } = progress;
  const [saving, setSaving] = useState(false);
  const done = thisWeek >= goal;
  const max = Math.max(goal, ...last8, 1);

  const change = async (next) => {
    if (next < 1 || next > 14) return;
    setSaving(true);
    try {
      await onGoalChange(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card flex flex-col p-6" aria-labelledby="weekly-goal">
      <div className="flex items-center justify-between">
        <h2 id="weekly-goal" className="text-lg font-semibold">
          This week
        </h2>
        <span className="chip bg-coral-50 text-coral-700">
          <Flame className="h-3.5 w-3.5" /> {streak} week{streak === 1 ? '' : 's'} streak
        </span>
      </div>

      <div className="mt-4 flex items-center gap-4 sm:gap-6">
        <div className="relative shrink-0">
          <Ring value={thisWeek} goal={goal} />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-3xl font-semibold leading-none">{thisWeek}</span>
            <span className="text-xs text-muted">of {goal}</span>
          </div>
        </div>
        <div className="min-w-0">
          <p className="font-semibold">{done ? 'Goal reached. Nice work.' : `${goal - thisWeek} more to hit your goal`}</p>
          <p className="mt-1 text-sm text-muted">Booked and completed classes this week count.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink-700">Goal</span>
            <div className="inline-flex items-center rounded-full border border-line-strong">
              <button className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/5 disabled:opacity-40" onClick={() => change(goal - 1)} disabled={saving || goal <= 1} aria-label="Lower weekly goal">
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-bold" aria-live="polite">
                {goal}
              </span>
              <button className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-ink/5 disabled:opacity-40" onClick={() => change(goal + 1)} disabled={saving || goal >= 14} aria-label="Raise weekly goal">
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <span className="text-sm text-muted">a week</span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <p className="text-xs font-semibold text-muted">Completed classes, last 8 weeks</p>
        <div className="mt-2 flex h-14 items-end gap-1.5" role="img" aria-label={`Completed per week: ${last8.join(', ')}`}>
          {last8.map((n, i) => (
            <div key={i} className="flex h-full flex-1 flex-col justify-end">
              <div
                className={`w-full rounded-md ${i === 7 ? 'bg-coral-500' : n ? 'bg-sage-300' : 'bg-line'} origin-bottom animate-rise`}
                style={{ height: `${Math.max(8, (n / max) * 100)}%`, animationDelay: `${i * 40}ms` }}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user, updateProfile } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState(null);

  const load = useCallback(() => {
    api
      .get('/users/me/dashboard')
      .then(({ data: d }) => setData(d))
      .catch((err) => setError(errMsg(err)));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-12"><EmptyState icon="⚠️" title="Could not load dashboard">{error}</EmptyState></div>;

  const needsPrefs = !user.fitnessGoals?.length && !user.preferences?.classTypes?.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Hi, {user.name.split(' ')[0]}</h1>
          <p className="mt-1 text-muted">
            {user.fitnessGoals?.length ? `Working on: ${user.fitnessGoals.map(labelize).join(', ')}` : 'Here is your fitness at a glance.'}
          </p>
        </div>
        <Link to="/classes" className="btn-primary">
          Book a class <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {needsPrefs && (
        <div className="card mb-6 flex flex-col items-start justify-between gap-3 border-coral-300 bg-coral-50 p-5 sm:flex-row sm:items-center">
          <div className="flex gap-3">
            <Settings2 className="h-5 w-5 shrink-0" />
            <p className="text-sm font-medium">Tell us your goals and favourite classes, and we will pick sessions for you.</p>
          </div>
          <Link to="/welcome" className="btn-primary">
            Take the 1-minute quiz
          </Link>
        </div>
      )}

      {!data ? (
        <CardSkeletons count={4} className="grid grid-cols-2 gap-4 lg:grid-cols-4" />
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr] [&>*]:min-w-0">
            {data.upcoming[0] ? (
              <NextClassCard booking={data.upcoming[0]} />
            ) : (
              <div className="relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-[2rem] bg-ink p-8 text-white">
                <img src={typePhoto('yoga', 1000)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" aria-hidden="true" />
                <div className="relative">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-coral-300">Nothing booked yet</p>
                  <h2 className="mt-2 text-3xl font-semibold">Ready for your next session?</h2>
                  <Link to="/classes" className="btn-accent mt-5">
                    Find a class <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
            {data.progress && (
              <WeeklyGoalCard
                progress={data.progress}
                onGoalChange={async (weeklyGoal) => {
                  try {
                    await updateProfile({ preferences: { weeklyGoal } });
                    setData((d) => ({ ...d, progress: { ...d.progress, goal: weeklyGoal } }));
                  } catch (err) {
                    toast.error(errMsg(err));
                  }
                }}
              />
            )}
          </div>

          <div className="stagger mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard icon={CalendarClock} label="Upcoming" value={data.stats.upcoming} />
            <StatCard icon={CheckCircle2} label="Completed" value={data.stats.completed} />
            <StatCard icon={Timer} label="Minutes trained" value={data.stats.minutesTrained} />
            <StatCard icon={Flame} label="Favourite type" value={data.stats.favouriteType ? typeMeta(data.stats.favouriteType).label : '–'} />
          </div>

          {data.toReview.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-bold">Rate your recent classes</h2>
              <p className="mb-4 text-sm text-muted">Your feedback helps trainers improve and helps others choose.</p>
              <div className="grid gap-3 md:grid-cols-2">
                {data.toReview.map((b) => (
                  <div key={b._id} className="card flex items-center gap-4 p-4">
                    <TypeIcon type={b.fitnessClass.type} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{b.fitnessClass.title}</p>
                      <p className="truncate text-xs text-muted">
                        {b.fitnessClass.trainer?.name} · {formatDateTime(b.fitnessClass.startTime)}
                      </p>
                    </div>
                    <button className="btn-accent" onClick={() => setReviewing(b)}>
                      <Star className="h-4 w-4" /> Rate
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.upcoming.length > 1 && (
            <section className="mt-10">
              <div className="mb-4 flex items-end justify-between">
                <h2 className="text-xl font-bold">Also coming up</h2>
                <Link to="/bookings" className="text-sm font-semibold underline-offset-4 hover:underline">
                  Manage bookings
                </Link>
              </div>
              <div className="card divide-y divide-line">
                {data.upcoming.slice(1).map((b) => (
                  <Link key={b._id} to={`/classes/${b.fitnessClass._id}`} className="flex items-center gap-4 p-4 hover:bg-canvas">
                    <TypeIcon type={b.fitnessClass.type} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{b.fitnessClass.title}</p>
                      <p className="text-sm text-muted">
                        {formatDateTime(b.fitnessClass.startTime)} · {b.fitnessClass.trainer?.name}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="mt-12">
            <p className="eyebrow">Picked for you</p>
            <h2 className="mt-2 text-2xl font-bold">Recommended classes</h2>
            <p className="mb-5 mt-1 text-sm text-muted">Based on your goals, preferences and past bookings.</p>
            {data.recommendations.classes.length === 0 ? (
              <EmptyState icon="✨" title="No recommendations yet">
                Set your preferences or book a class and we'll learn what you like.
              </EmptyState>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.recommendations.classes.map((r) => (
                  <ClassCard key={r.class._id} cls={r.class} reasons={r.reasons} />
                ))}
              </div>
            )}
          </section>

          {data.recommendations.trainers.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-5 text-2xl font-bold">Trainers you might like</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {data.recommendations.trainers.map((t) => (
                  <TrainerCard key={t.trainer._id} trainer={t.trainer} reasons={t.reasons} />
                ))}
              </div>
            </section>
          )}

          {data.history.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-4 text-xl font-bold">Booking history</h2>
              <div className="card overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-canvas/60 text-xs uppercase tracking-wider text-muted">
                    <tr>
                      <th className="p-3 font-bold">Class</th>
                      <th className="p-3 font-bold">Date</th>
                      <th className="p-3 font-bold">Trainer</th>
                      <th className="p-3 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.history.map((b) => (
                      <tr key={b._id}>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <TypeBadge type={b.fitnessClass.type} />
                            <span className="font-semibold">{b.fitnessClass.title}</span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap p-3 text-ink-700">{formatDateTime(b.fitnessClass.startTime)}</td>
                        <td className="p-3 text-ink-700">{b.fitnessClass.trainer?.name}</td>
                        <td className="p-3">
                          <StatusBadge status={b.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      <ReviewModal booking={reviewing} onClose={() => setReviewing(null)} onDone={load} />
    </div>
  );
}
