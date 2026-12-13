import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarDays, Clock, MapPin, Users, Video, BarChart3, ShieldCheck, ChevronLeft, BellRing, RotateCcw } from 'lucide-react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Avatar, EmptyState, PageLoader, Stars, StatusBadge, TypeBadge } from '../components/ui';
import { dayLabel, formatTime, labelize, money, timeUntil, typePhoto } from '../utils/format';

export default function ClassDetail() {
  const { id } = useParams();
  const { user, isTrainer } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    api
      .get(`/classes/${id}`)
      .then(({ data: d }) => setData(d))
      .catch((err) => setError(errMsg(err)));
  }, [id, user]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-12"><EmptyState icon="😕" title="Class not found">{error}</EmptyState></div>;
  if (!data) return <PageLoader />;

  const { class: cls, myBooking } = data;
  const seatsLeft = cls.capacity - cls.bookedCount;
  const isPast = new Date(cls.startTime) <= new Date();
  const unavailable = cls.status !== 'scheduled' || isPast || seatsLeft <= 0;
  const fillPct = Math.min(100, (cls.bookedCount / cls.capacity) * 100);

  const book = async () => {
    if (!user) return navigate('/login', { state: { from: `/classes/${id}` } });
    setBooking(true);
    try {
      const { data: d } = await api.post('/bookings', { classId: cls._id });
      if (d.booking.status === 'confirmed') {
        toast.success('Booked! Check your email for the confirmation.');
        navigate('/bookings');
      } else {
        navigate(`/checkout/${d.booking._id}`);
      }
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBooking(false);
    }
  };

  const ctaLabel =
    cls.status === 'cancelled'
      ? 'Class cancelled'
      : isPast
        ? 'Class has started'
        : seatsLeft <= 0
          ? 'Class is full'
          : booking
            ? 'Reserving your spot…'
            : !user
              ? 'Log in to book'
              : cls.price > 0
                ? `Book for ${money(cls.price)}`
                : 'Book for free';

  // One CTA definition, rendered in the sidebar (desktop) and the sticky bar (mobile)
  const action = myBooking ? (
    myBooking.status === 'pending_payment' ? (
      <Link to={`/checkout/${myBooking._id}`} className="btn-primary btn-lg w-full">
        Complete payment
      </Link>
    ) : (
      <Link to="/bookings" className="btn-secondary btn-lg w-full">
        Manage booking
      </Link>
    )
  ) : isTrainer ? null : (
    <button className="btn-primary btn-lg w-full" disabled={unavailable || booking} onClick={book}>
      {ctaLabel}
    </button>
  );

  const facts = [
    { icon: CalendarDays, label: 'Date', value: dayLabel(cls.startTime) },
    { icon: Clock, label: 'Time', value: `${formatTime(cls.startTime)} · ${cls.duration} min` },
    { icon: cls.mode === 'online' ? Video : MapPin, label: 'Where', value: cls.mode === 'online' ? 'Online, link after booking' : cls.location || 'In person' },
    { icon: BarChart3, label: 'Level', value: cls.level === 'all' ? 'All levels' : labelize(cls.level) },
  ];

  return (
    <div className="pb-36 lg:pb-0">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <Link to="/classes" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
          <ChevronLeft className="h-4 w-4" /> All classes
        </Link>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-4 sm:px-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Cover photo with the title on top */}
          <div className="relative overflow-hidden rounded-[2rem] bg-sage-100">
            <img src={typePhoto(cls.type, 1200)} alt="" className="aspect-[16/9] w-full object-cover animate-fade sm:aspect-[21/9]" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" aria-hidden="true" />
            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge type={cls.type} />
                {!isPast && cls.status === 'scheduled' && <span className="chip bg-coral-400 text-ink">Starts {timeUntil(cls.startTime)}</span>}
                {cls.status === 'cancelled' && <StatusBadge status="cancelled" />}
              </div>
              <h1 className="mt-2 text-3xl font-semibold text-white sm:text-5xl">{cls.title}</h1>
            </div>
          </div>

          <div className="card grid grid-cols-2 gap-px overflow-hidden bg-line p-0 sm:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-surface p-4">
                <Icon className="h-5 w-5 text-coral-600" />
                <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
                <p className="mt-0.5 text-sm font-bold">{value}</p>
              </div>
            ))}
          </div>

          {cls.description && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">About this class</h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-700">{cls.description}</p>
            </section>
          )}

          {cls.trainer && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">Your trainer</h2>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
                <Avatar src={cls.trainer.avatar} name={cls.trainer.name} size="h-16 w-16" />
                <div className="flex-1">
                  <p className="text-base font-bold">{cls.trainer.name}</p>
                  <p className="text-sm text-muted">{cls.trainerProfile?.headline}</p>
                  <div className="mt-1">
                    <Stars value={cls.trainerProfile?.ratingAvg} showValue count={cls.trainerProfile?.ratingCount} />
                  </div>
                </div>
                <Link to={`/trainers/${cls.trainerProfile?._id}`} className="btn-secondary">
                  View profile
                </Link>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {(cls.trainerProfile?.specializations || []).map((s) => (
                  <TypeBadge key={s} type={s} />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Booking card */}
        <aside>
          <div className="card sticky top-24 p-6">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-bold">{money(cls.price)}</p>
              <p className="text-sm text-muted">per session</p>
            </div>

            <div className="mt-5">
              <div className="flex justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Users className="h-4 w-4" /> {Math.max(0, seatsLeft)} of {cls.capacity} spots left
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={cls.bookedCount} aria-valuemin={0} aria-valuemax={cls.capacity} aria-label="Spots booked">
                <div className={`h-full rounded-full ${seatsLeft <= 3 ? 'bg-red-500' : 'bg-coral-500'}`} style={{ width: `${fillPct}%` }} />
              </div>
            </div>

            {myBooking && (
              <div className="mt-5 flex items-center justify-between rounded-xl bg-canvas p-3 text-sm font-semibold">
                Your booking <StatusBadge status={myBooking.status} />
              </div>
            )}
            {isTrainer && <p className="mt-5 rounded-xl bg-canvas p-3 text-sm text-ink-700">You're signed in as a trainer. Use a member account to book.</p>}

            <div className="mt-5 hidden lg:block">{action}</div>

            <ul className="mt-6 space-y-3 border-t border-line pt-5 text-sm text-ink-700">
              <li className="flex gap-2.5">
                <ShieldCheck className="h-4 w-4 shrink-0" /> Secure payment via Razorpay
              </li>
              <li className="flex gap-2.5">
                <RotateCcw className="h-4 w-4 shrink-0" /> Free cancellation up to 2 hours before
              </li>
              <li className="flex gap-2.5">
                <BellRing className="h-4 w-4 shrink-0" /> Email confirmation & reminder
              </li>
            </ul>
          </div>
        </aside>
      </div>

      {/* Sticky action bar for phones: keeps the main action in thumb reach.
          The bottom padding keeps the button above the Netlify badge (see --badge-clearance). */}
      {action && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[var(--badge-clearance)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-4">
            <div className="shrink-0">
              <p className="text-lg font-bold leading-none">{money(cls.price)}</p>
              <p className="mt-1 text-xs text-muted">{Math.max(0, seatsLeft)} spots left</p>
            </div>
            <div className="flex-1">{action}</div>
          </div>
        </div>
      )}
    </div>
  );
}
