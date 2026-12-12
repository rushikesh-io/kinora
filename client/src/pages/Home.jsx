import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, CalendarCheck2, CreditCard, Star, ShieldCheck, RotateCcw, BellRing } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import ClassCard from '../components/ClassCard';
import TrainerCard from '../components/TrainerCard';
import { CardSkeletons } from '../components/ui';
import { CLASS_TYPES, dayLabel, formatTime, money, typeMeta, typePhoto } from '../utils/format';

/** Floating "Up next" card on the hero: real classes from the API, not decoration. */
function UpNext({ classes }) {
  return (
    <div className="w-full rounded-3xl border border-white/60 bg-surface/90 p-4 shadow-[var(--shadow-raised)] backdrop-blur-md animate-rise [animation-delay:200ms]">
      <div className="flex items-center justify-between px-1">
        <p className="text-sm font-bold">Up next</p>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-sage-700">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sage-700 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-sage-700" />
          </span>
          Live schedule
        </span>
      </div>
      <ul className="mt-2">
        {classes.length === 0
          ? [0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-3 px-1 py-2.5">
                <div className="skeleton h-11 w-11" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3 w-1/3" />
                  <div className="skeleton h-4 w-2/3" />
                </div>
              </li>
            ))
          : classes.slice(0, 3).map((c) => (
              <li key={c._id}>
                <Link to={`/classes/${c._id}`} className="flex items-center gap-3 rounded-2xl px-1 py-2.5 transition hover:bg-canvas">
                  <img src={typePhoto(c.type, 120)} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-muted">
                      {dayLabel(c.startTime)} · {formatTime(c.startTime)}
                    </p>
                    <p className="truncate text-sm font-bold">{c.title}</p>
                  </div>
                  <span className="text-sm font-bold">{money(c.price)}</span>
                </Link>
              </li>
            ))}
      </ul>
    </div>
  );
}

export default function Home() {
  const { user, isTrainer } = useAuth();
  const [trainers, setTrainers] = useState(null);
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);

  useEffect(() => {
    api
      .get('/trainers', { params: { sort: 'rating' } })
      .then(({ data }) => setTrainers(data.trainers.slice(0, 3)))
      .catch(() => setTrainers([]));
    api
      .get('/classes', { params: { limit: 6 } })
      .then(({ data }) => setClasses(data.classes))
      .catch(() => {})
      .finally(() => setLoadingClasses(false));
  }, []);

  const steps = [
    { icon: Search, title: 'Pick a class', text: 'Filter by type, duration and time of day, or start from classes picked for your goals.' },
    { icon: CreditCard, title: 'Book in two taps', text: 'Your spot is held while you pay with Razorpay, and the confirmation lands in your inbox.' },
    { icon: CalendarCheck2, title: 'Show up and review', text: 'Get a reminder before class, then rate your trainer to help others choose.' },
  ];

  const promises = [
    { icon: RotateCcw, text: 'Free cancellation up to 2 hours before class' },
    { icon: ShieldCheck, text: 'Secure payments with Razorpay' },
    { icon: BellRing, text: 'Email and SMS reminders' },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:pb-24">
          <div className="animate-rise">
            <p className="eyebrow">Personalized fitness classes</p>
            <h1 className="mt-4 text-[2.75rem] font-semibold leading-[1.02] sm:text-7xl">
              Classes that fit your goals, <em className="font-medium italic text-coral-600">and your week.</em>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-ink-700">
              Yoga, strength, HIIT, cycling and more with certified trainers. Tell us what you are working towards and we line up the
              right sessions.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/classes" className="btn-primary btn-lg">
                Find a class <ArrowRight className="h-4 w-4" />
              </Link>
              {user ? (
                <Link to={isTrainer ? '/trainer' : '/dashboard'} className="btn-secondary btn-lg">
                  Go to my dashboard
                </Link>
              ) : (
                <Link to="/register" className="btn-secondary btn-lg">
                  Create free account
                </Link>
              )}
            </div>
            <ul className="mt-10 grid gap-3 text-sm text-ink-700 sm:grid-cols-3 lg:max-w-xl">
              {promises.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-coral-600" aria-hidden="true" /> {text}
                </li>
              ))}
            </ul>
          </div>

          {/* Photo collage with the live schedule floating on top */}
          <div className="relative min-h-[460px] sm:min-h-[540px]">
            <img
              src={typePhoto('yoga', 900)}
              alt="Yoga pose at sunset"
              className="absolute right-0 top-0 h-[74%] w-[80%] rounded-[2rem] object-cover shadow-[var(--shadow-raised)] animate-fade"
            />
            <img
              src={typePhoto('hiit', 500)}
              alt="Battle rope training"
              className="absolute left-0 top-[38%] h-[34%] w-[42%] rounded-[1.5rem] border-4 border-canvas object-cover shadow-[var(--shadow-raised)] animate-rise [animation-delay:120ms]"
            />
            <div className="absolute bottom-0 right-0 w-[min(100%,22rem)] sm:right-4">
              <UpNext classes={classes} />
            </div>
          </div>
        </div>
      </section>

      {/* Browse by type: photo tiles */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <p className="eyebrow">Explore</p>
        <h2 className="mb-6 mt-2 text-3xl font-semibold sm:text-4xl">What do you feel like today?</h2>
        <ul className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CLASS_TYPES.map((t, i) => {
            const meta = typeMeta(t);
            const Icon = meta.icon;
            return (
              <li key={t} style={{ '--i': i }}>
                <Link
                  to={`/classes?type=${t}`}
                  className="group relative block aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] bg-sage-100"
                >
                  <img
                    src={typePhoto(t, 480)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 ease-[var(--ease-out-soft)] group-hover:scale-105"
                  />
                  <span className="absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/10 to-transparent" aria-hidden="true" />
                  <span className="absolute bottom-3 left-3 flex items-center gap-2 text-base font-semibold text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" /> {meta.label}
                  </span>
                  <ArrowRight
                    className="absolute bottom-3.5 right-3 h-4 w-4 -translate-x-1 text-white opacity-0 transition duration-300 group-hover:translate-x-0 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Starting soon */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">This week</p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Starting soon</h2>
          </div>
          <Link to="/classes" className="btn-secondary hidden sm:inline-flex">
            Full schedule <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {loadingClasses ? (
          <CardSkeletons count={3} />
        ) : (
          <div className="stagger grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {classes.slice(0, 6).map((c, i) => (
              <ClassCard key={c._id} cls={c} index={i} />
            ))}
          </div>
        )}
        <Link to="/classes" className="btn-secondary mt-6 w-full sm:hidden">
          Full schedule <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* How it works */}
      <section className="bg-sage-100 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">From browsing to sweating in three steps</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex gap-4">
                <span className="font-display text-5xl font-semibold leading-none text-coral-600" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="flex items-center gap-2 text-lg font-bold">
                    <Icon className="h-5 w-5 text-sage-700" aria-hidden="true" /> {title}
                  </h3>
                  <p className="mt-1 text-sm text-ink-700">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Trainers */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-coral-500 text-coral-500" aria-hidden="true" /> Rated by members
            </p>
            <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Meet the coaches</h2>
          </div>
          <Link to="/trainers" className="btn-secondary">
            All trainers <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {trainers === null ? (
          <CardSkeletons count={3} className="grid gap-5 md:grid-cols-3" />
        ) : (
          <div className="stagger grid gap-5 md:grid-cols-3">
            {trainers.map((t, i) => (
              <div key={t._id} style={{ '--i': i }}>
                <TrainerCard trainer={t} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Trainer CTA */}
      {!user && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-ink p-8 text-white md:p-12">
            <img src={typePhoto('strength', 900)} alt="" className="absolute inset-y-0 right-0 hidden h-full w-2/5 object-cover opacity-50 md:block" />
            <div className="absolute inset-y-0 right-0 hidden w-2/5 bg-gradient-to-r from-ink to-transparent md:block" aria-hidden="true" />
            <div className="relative max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-coral-300">For trainers</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-4xl">Teach on Kinora</h2>
              <p className="mt-3 text-white/75">
                Set your weekly availability, publish classes and get paid. Bookings, reminders and refunds are handled for you.
              </p>
              <Link to="/register?role=trainer" className="btn-accent btn-lg mt-6">
                Join as a trainer <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
