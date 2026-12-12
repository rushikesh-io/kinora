import { useState } from 'react';
import { ArrowRight, CalendarClock, IndianRupee, Plus, Search, Trash2 } from 'lucide-react';
import ClassCard from '../components/ClassCard';
import TrainerCard from '../components/TrainerCard';
import {
  Avatar,
  CardSkeletons,
  EmptyState,
  Field,
  Modal,
  Segmented,
  StarInput,
  Stars,
  StatCard,
  StatusBadge,
  TypeBadge,
  TypeIcon,
} from '../components/ui';
import { CLASS_TYPES, typeMeta } from '../utils/format';

/* Living style guide: every swatch and component below is the real code used in the app. */

const COLORS = [
  { group: 'Ink: text and actions', items: [
    { name: 'ink', hex: '#183024', cls: 'bg-ink', text: 'text-white', use: 'Headings, primary buttons, dark sections' },
    { name: 'ink-700', hex: '#2E4A3C', cls: 'bg-ink-700', text: 'text-white', use: 'Body text, primary hover' },
    { name: 'muted', hex: '#6E6A63', cls: 'bg-muted', text: 'text-white', use: 'Secondary text (4.9:1 on cream)' },
  ] },
  { group: 'Coral: the one accent', items: [
    { name: 'coral-50', hex: '#FEF4F0', cls: 'bg-coral-50', text: 'text-ink', use: 'Recommendation and streak chips' },
    { name: 'coral-400', hex: '#F26A4B', cls: 'bg-coral-400', text: 'text-ink', use: 'Accent buttons, success badge (ink text only)' },
    { name: 'coral-500', hex: '#E4532F', cls: 'bg-coral-500', text: 'text-white', use: 'Progress ring, step bars, numerals' },
    { name: 'coral-600', hex: '#C2401F', cls: 'bg-coral-600', text: 'text-white', use: 'Eyebrows and small accent text' },
  ] },
  { group: 'Sage: calm support', items: [
    { name: 'sage-100', hex: '#E6EDDE', cls: 'bg-sage-100', text: 'text-ink', use: 'Calm bands, selected tiles' },
    { name: 'sage-300', hex: '#B9C9A8', cls: 'bg-sage-300', text: 'text-ink', use: 'Past-week bars, image placeholders' },
    { name: 'sage-700', hex: '#4A6344', cls: 'bg-sage-700', text: 'text-white', use: 'Live indicator, free price' },
  ] },
  { group: 'Surfaces', items: [
    { name: 'canvas', hex: '#FBF6EE', cls: 'bg-canvas border border-line', text: 'text-ink', use: 'Page background (warm cream)' },
    { name: 'surface', hex: '#FFFFFF', cls: 'bg-surface border border-line', text: 'text-ink', use: 'Cards, inputs, sheets' },
    { name: 'line', hex: '#EDE5D8', cls: 'bg-line', text: 'text-ink', use: 'Card borders, dividers' },
    { name: 'line-strong', hex: '#DDD2C1', cls: 'bg-line-strong', text: 'text-ink', use: 'Input and secondary button borders' },
  ] },
];

const TYPE_SCALE = [
  { label: 'Display · Fraunces', cls: 'font-display text-6xl font-semibold', sample: 'Train right' },
  { label: 'H1 · Fraunces', cls: 'font-display text-4xl font-semibold', sample: 'Find your next class' },
  { label: 'H2 · Fraunces', cls: 'font-display text-3xl font-semibold', sample: 'Starting soon' },
  { label: 'Accent · Fraunces italic', cls: 'font-display text-3xl font-medium italic text-coral-600', sample: 'and your week.' },
  { label: 'H3 · DM Sans', cls: 'text-base font-bold', sample: 'Sunrise Vinyasa Flow' },
  { label: 'Body · DM Sans', cls: 'text-base', sample: 'Book yoga, strength and HIIT with certified trainers.' },
  { label: 'Small', cls: 'text-sm text-muted', sample: 'Free cancellation up to 2 hours before class.' },
  { label: 'Eyebrow', cls: 'eyebrow', sample: 'This week' },
];

const now = Date.now();
const SAMPLE_CLASS = {
  _id: 'demo1',
  title: 'Sunrise Vinyasa Flow',
  type: 'yoga',
  level: 'beginner',
  startTime: new Date(now + 26 * 3600 * 1000).toISOString(),
  duration: 45,
  capacity: 12,
  bookedCount: 10,
  price: 299,
  mode: 'online',
  trainer: { name: 'Ananya Sharma', avatar: 'https://randomuser.me/api/portraits/women/44.jpg' },
  trainerProfile: { ratingAvg: 4.6 },
};
const SAMPLE_TRAINER = {
  _id: 'demo-t',
  user: { name: 'Rohan Mehta', avatar: 'https://randomuser.me/api/portraits/men/32.jpg' },
  headline: 'Strength & conditioning specialist',
  ratingAvg: 4.5,
  ratingCount: 15,
  specializations: ['strength', 'hiit'],
  city: 'Mumbai',
  experienceYears: 10,
};

const SECTIONS = ['Principles', 'Color', 'Typography', 'Shape', 'Motion', 'Buttons', 'Forms', 'Badges', 'Cards', 'Feedback', 'Navigation'];

function Section({ id, title, description, children }) {
  return (
    <section id={id.toLowerCase()} className="scroll-mt-24 border-t border-line py-12 first:border-t-0 first:pt-0">
      <h2 className="text-2xl font-bold">{title}</h2>
      {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Demo({ label, children, className = '' }) {
  return (
    <div>
      <p className="eyebrow mb-2">{label}</p>
      <div className={`card flex flex-wrap items-center gap-3 p-5 ${className}`}>{children}</div>
    </div>
  );
}

function MotionDemo() {
  const [run, setRun] = useState(0);
  const items = [
    { name: 'animate-fade', use: 'Page changes', cls: 'animate-fade' },
    { name: 'animate-rise', use: 'Content entering', cls: 'animate-rise' },
    { name: 'animate-pop', use: 'Success moments', cls: 'animate-pop' },
    { name: 'card-hover', use: 'Lift on hover', cls: 'card-hover' },
  ];
  return (
    <div>
      <div key={run} className="stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((m, i) => (
          <div key={m.name} style={{ '--i': i }} className={`card p-5 ${m.cls === 'card-hover' ? 'card-hover' : ''}`}>
            <div className={`h-12 w-12 rounded-full bg-coral-400 ${m.cls === 'card-hover' ? '' : m.cls}`} />
            <p className="mt-3 font-mono text-xs font-semibold">{m.name}</p>
            <p className="text-xs text-muted">{m.use}</p>
          </div>
        ))}
      </div>
      <button className="btn-secondary mt-4" onClick={() => setRun((r) => r + 1)}>
        Replay
      </button>
    </div>
  );
}

function Code({ children }) {
  return <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-ink-700">{children}</code>;
}

export default function DesignSystem() {
  const [tab, setTab] = useState('upcoming');
  const [rating, setRating] = useState(4);
  const [modal, setModal] = useState(false);
  const [types, setTypes] = useState(['yoga']);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <p className="eyebrow">Kinora UI</p>
      <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Design system</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        The tokens, components and rules every screen follows. Everything on this page is the live production code, so it never drifts
        from the app.
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[200px_1fr]">
        <nav className="hidden lg:block" aria-label="Design system sections">
          <ul className="sticky top-24 space-y-1 text-sm">
            {SECTIONS.map((s) => (
              <li key={s}>
                <a href={`#${s.toLowerCase()}`} className="block rounded-lg px-3 py-2 font-semibold text-ink-700 hover:bg-ink/5">
                  {s}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0">
          <Section id="Principles" title="Principles">
            <div className="grid gap-4 md:grid-cols-2">
              {[
                ['Schedule first', 'Time, day and spots left are the first things people scan. Lead every class with them.'],
                ['One accent', 'Ink (deep forest) carries actions and text. Coral is the only accent: progress, highlights, celebration. Sage keeps things calm.'],
                ['Thumb-friendly', 'Interactive elements are at least 40px tall; the main action on phones sits in a sticky bottom bar.'],
                ['Honest UI', 'Real icons instead of emoji, real data instead of invented numbers or testimonials, and a label next to every color.'],
                ['Photo first', 'Fitness is visual. Every class type and trainer has a real photo; text sits on a dark gradient so it stays readable.'],
                ['Purposeful motion', 'Motion explains: pages fade in, lists rise in sequence, success pops. Everything respects reduced-motion settings.'],
              ].map(([t, d]) => (
                <div key={t} className="card p-5">
                  <h3 className="font-bold">{t}</h3>
                  <p className="mt-1 text-sm text-muted">{d}</p>
                </div>
              ))}
            </div>
          </Section>

          <Section id="Color" title="Color" description="Defined as Tailwind v4 theme tokens in src/index.css. Use the token name, never a raw hex.">
            <div className="space-y-8">
              {COLORS.map(({ group, items }) => (
                <div key={group}>
                  <p className="eyebrow mb-3">{group}</p>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {items.map((c) => (
                      <div key={c.name} className="card overflow-hidden p-0">
                        <div className={`flex h-20 items-end p-3 text-sm font-bold ${c.cls} ${c.text}`}>{c.name}</div>
                        <div className="p-3">
                          <p className="font-mono text-xs font-semibold">{c.hex}</p>
                          <p className="mt-1 text-xs text-muted">{c.use}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div>
                <p className="eyebrow mb-3">Class types: one icon and hue each</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {CLASS_TYPES.map((t) => (
                    <div key={t} className="card flex items-center gap-3 p-3">
                      <TypeIcon type={t} />
                      <div>
                        <p className="text-sm font-bold">{typeMeta(t).label}</p>
                        <p className="font-mono text-[11px] text-muted">{typeMeta(t).soft.split(' ')[0]}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="eyebrow mb-3">Semantic status</p>
                <div className="flex flex-wrap gap-2">
                  {['confirmed', 'pending_payment', 'completed', 'cancelled'].map((s) => (
                    <StatusBadge key={s} status={s} />
                  ))}
                </div>
              </div>
            </div>
          </Section>

          <Section id="Typography" title="Typography" description="Fraunces (a soft serif) for headlines gives the boutique-studio voice; DM Sans keeps everything else crisp and readable on phones.">
            <div className="card divide-y divide-line p-0">
              {TYPE_SCALE.map((t) => (
                <div key={t.label} className="flex flex-col gap-1 p-5 sm:flex-row sm:items-baseline sm:gap-6">
                  <span className="w-36 shrink-0 text-xs font-semibold text-muted">{t.label}</span>
                  <span className={t.cls}>{t.sample}</span>
                  <span className="ml-auto hidden font-mono text-[11px] text-muted md:block">{t.cls}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section id="Shape" title="Shape, spacing & elevation" description="4px spacing grid (Tailwind default). Two radii and two shadows cover every case.">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card p-5">
                <div className="h-16 rounded-[var(--radius-control)] border-2 border-dashed border-ink-500" />
                <p className="mt-3 text-sm font-bold">Control radius</p>
                <p className="text-xs text-muted">12px · inputs; buttons are full pills</p>
              </div>
              <div className="card p-5">
                <div className="h-16 rounded-[var(--radius-card)] border-2 border-dashed border-ink-500" />
                <p className="mt-3 text-sm font-bold">Card radius</p>
                <p className="text-xs text-muted">20px · cards; 32px for photo heroes and sheets</p>
              </div>
              <div className="card p-5">
                <div className="h-16 rounded-xl bg-surface shadow-[var(--shadow-card)] ring-1 ring-line" />
                <p className="mt-3 text-sm font-bold">shadow-card</p>
                <p className="text-xs text-muted">Resting cards</p>
              </div>
              <div className="card p-5">
                <div className="h-16 rounded-xl bg-surface shadow-[var(--shadow-raised)] ring-1 ring-line" />
                <p className="mt-3 text-sm font-bold">shadow-raised</p>
                <p className="text-xs text-muted">Hovered cards, popovers</p>
              </div>
            </div>
          </Section>

          <Section id="Motion" title="Motion" description="Four tokens in index.css. Use them for meaning, never decoration. Press Replay to see them again.">
            <MotionDemo />
          </Section>

          <Section id="Buttons" title="Buttons" description="One primary action per view. All buttons are at least 40px tall and show a focus outline for keyboard users.">
            <div className="grid gap-5">
              <Demo label="Variants">
                <button className="btn-primary">Primary</button>
                <button className="btn-accent">Accent</button>
                <button className="btn-secondary">Secondary</button>
                <button className="btn-ghost">Ghost</button>
                <button className="btn-danger">
                  <Trash2 className="h-4 w-4" /> Danger
                </button>
              </Demo>
              <Demo label="Sizes & states">
                <button className="btn-primary btn-lg">
                  Large <ArrowRight className="h-4 w-4" />
                </button>
                <button className="btn-primary">
                  <Plus className="h-4 w-4" /> With icon
                </button>
                <button className="btn-primary" disabled>
                  Disabled
                </button>
              </Demo>
              <p className="text-sm text-muted">
                Use <Code>btn-primary</Code> for the main action, <Code>btn-accent</Code> on dark backgrounds or for a single celebratory action,
                <Code>btn-secondary</Code> for everything else.
              </p>
            </div>
          </Section>

          <Section id="Forms" title="Form controls">
            <div className="card grid gap-5 p-5 md:grid-cols-2">
              <Field label="Text input" hint="Hints sit under the field, errors replace them.">
                <input className="input" placeholder="e.g. Power Yoga" />
              </Field>
              <Field label="With icon">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input className="input pl-10" placeholder="Search classes" />
                </div>
              </Field>
              <Field label="Select">
                <select className="input">
                  <option>Soonest first</option>
                  <option>Lowest price</option>
                </select>
              </Field>
              <Field label="Disabled">
                <input className="input" value="member@kinora.demo" disabled readOnly />
              </Field>
              <div>
                <span className="label">Toggle chips (multi-select)</span>
                <div className="flex flex-wrap gap-2">
                  {['yoga', 'strength', 'cardio'].map((t) => {
                    const on = types.includes(t);
                    const Icon = typeMeta(t).icon;
                    return (
                      <button key={t} aria-pressed={on} onClick={() => setTypes(on ? types.filter((x) => x !== t) : [...types, t])} className={on ? 'chip-toggle-on' : 'chip-toggle'}>
                        <Icon className="h-4 w-4" /> {typeMeta(t).label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <span className="label">Star rating input</span>
                <StarInput value={rating} onChange={setRating} />
              </div>
            </div>
          </Section>

          <Section id="Badges" title="Badges & identity">
            <div className="grid gap-5">
              <Demo label="Class type badges">
                {CLASS_TYPES.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
              </Demo>
              <Demo label="Type icon tiles: sm / md / lg">
                <TypeIcon type="cycling" size="sm" />
                <TypeIcon type="cycling" />
                <TypeIcon type="cycling" size="lg" />
              </Demo>
              <Demo label="Avatars & ratings">
                <Avatar src={SAMPLE_TRAINER.user.avatar} name="Rohan Mehta" />
                <Avatar name="Kavya Reddy" />
                <Stars value={4.4} showValue count={21} />
                <Stars value={0} showValue />
              </Demo>
            </div>
          </Section>

          <Section id="Cards" title="Cards" description="Cards lead with what people scan first: schedule for classes, rating for trainers.">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <ClassCard cls={SAMPLE_CLASS} />
              <ClassCard cls={{ ...SAMPLE_CLASS, _id: 'demo2', title: 'HIIT Express', type: 'hiit', bookedCount: 3, price: 0, mode: 'in_person' }} reasons={['Good for weight loss', 'In your morning slot']} />
              <TrainerCard trainer={SAMPLE_TRAINER} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={CalendarClock} label="Upcoming" value={3} />
              <StatCard icon={IndianRupee} label="Total earnings" value="₹4,386" accent />
            </div>
          </Section>

          <Section id="Feedback" title="Feedback & states" description="Every list has a loading, empty and error state. Loading keeps the layout with skeletons.">
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <p className="eyebrow mb-2">Skeleton</p>
                <CardSkeletons count={1} className="grid" />
              </div>
              <div>
                <p className="eyebrow mb-2">Empty state</p>
                <EmptyState title="No upcoming bookings" action={<button className="btn-primary">Browse classes</button>}>
                  Book your next session to keep the streak going.
                </EmptyState>
              </div>
              <Demo label="Modal / bottom sheet on phones">
                <button className="btn-secondary" onClick={() => setModal(true)}>
                  Open modal
                </button>
              </Demo>
            </div>
            <Modal open={modal} onClose={() => setModal(false)} title="Cancel this booking?">
              <p className="text-sm text-ink-700">You will get a full refund of ₹299.</p>
              <div className="mt-5 flex justify-end gap-2">
                <button className="btn-secondary" onClick={() => setModal(false)}>
                  Keep booking
                </button>
                <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => setModal(false)}>
                  Yes, cancel
                </button>
              </div>
            </Modal>
          </Section>

          <Section id="Navigation" title="Navigation">
            <Demo label="Segmented control">
              <Segmented options={['upcoming', 'past']} value={tab} onChange={setTab} />
            </Demo>
          </Section>
        </div>
      </div>
    </div>
  );
}
