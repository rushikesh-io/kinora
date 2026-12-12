import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Check, Flame, Dumbbell, StretchHorizontal, Footprints, Leaf, HeartPulse, Sunrise, Sun, Moon, Clock3, Minus, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';
import { CLASS_TYPES, typeMeta, typePhoto } from '../utils/format';

const GOAL_OPTIONS = [
  { value: 'weight_loss', label: 'Lose weight', icon: Flame },
  { value: 'muscle_gain', label: 'Build strength', icon: Dumbbell },
  { value: 'flexibility', label: 'Get flexible', icon: StretchHorizontal },
  { value: 'endurance', label: 'Boost endurance', icon: Footprints },
  { value: 'stress_relief', label: 'De-stress', icon: Leaf },
  { value: 'general_fitness', label: 'Stay fit', icon: HeartPulse },
];
const TIMES = [
  { value: 'morning', label: 'Mornings', hint: '5am–12pm', icon: Sunrise },
  { value: 'afternoon', label: 'Afternoons', hint: '12–5pm', icon: Sun },
  { value: 'evening', label: 'Evenings', hint: '5–11pm', icon: Moon },
  { value: 'any', label: 'Any time', hint: 'Show me everything', icon: Clock3 },
];
const LEVELS = [
  { value: 'beginner', label: 'New to this' },
  { value: 'intermediate', label: 'Train regularly' },
  { value: 'advanced', label: 'Very experienced' },
];

const toggleIn = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/**
 * Three-question onboarding for new members. The answers feed the recommendation
 * engine, so the dashboard is personal from the first visit. Every step can be skipped.
 */
export default function Welcome() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [goals, setGoals] = useState(user.fitnessGoals || []);
  const [types, setTypes] = useState(user.preferences?.classTypes || []);
  const [time, setTime] = useState(user.preferences?.preferredTime || 'any');
  const [level, setLevel] = useState(user.preferences?.level && user.preferences.level !== 'any' ? user.preferences.level : 'beginner');
  const [weeklyGoal, setWeeklyGoal] = useState(user.preferences?.weeklyGoal || 3);

  const steps = [
    { title: 'What are you working towards?', hint: 'Pick as many as you like.' },
    { title: 'Which classes sound fun?', hint: 'We will show these first.' },
    { title: 'When and how often?', hint: 'You can change this any time in your profile.' },
  ];
  const last = step === steps.length - 1;

  const finish = async () => {
    setSaving(true);
    try {
      await updateProfile({ fitnessGoals: goals, preferences: { classTypes: types, preferredTime: time, level, weeklyGoal } });
      toast.success('All set. Here are classes picked for you.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <div className="flex items-center justify-between gap-4">
        <p className="eyebrow">
          Step {step + 1} of {steps.length}
        </p>
        <button className="text-sm font-semibold text-muted hover:text-ink" onClick={() => navigate('/dashboard', { replace: true })}>
          Skip for now
        </button>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {steps.map((_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= step ? 'bg-coral-500' : 'bg-line'}`} />
        ))}
      </div>

      <div key={step} className="animate-rise">
        <h1 className="mt-8 text-3xl font-semibold sm:text-5xl">{steps[step].title}</h1>
        <p className="mt-2 text-ink-700">{steps[step].hint}</p>

        {step === 0 && (
          <div className="stagger mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {GOAL_OPTIONS.map(({ value, label, icon: Icon }, i) => {
              const on = goals.includes(value);
              return (
                <button
                  key={value}
                  style={{ '--i': i }}
                  aria-pressed={on}
                  onClick={() => setGoals(toggleIn(goals, value))}
                  className={`relative flex min-h-28 flex-col items-start justify-between rounded-[var(--radius-card)] border-2 p-4 text-left transition active:scale-[0.98] ${
                    on ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:border-line-strong'
                  }`}
                >
                  <Icon className={`h-6 w-6 ${on ? 'text-coral-300' : 'text-coral-600'}`} />
                  <span className="font-semibold">{label}</span>
                  {on && <Check className="absolute right-3 top-3 h-5 w-5 text-coral-300 animate-pop" />}
                </button>
              );
            })}
          </div>
        )}

        {step === 1 && (
          <div className="stagger mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CLASS_TYPES.map((t, i) => {
              const on = types.includes(t);
              const meta = typeMeta(t);
              return (
                <button
                  key={t}
                  style={{ '--i': i }}
                  aria-pressed={on}
                  onClick={() => setTypes(toggleIn(types, t))}
                  className={`group relative aspect-[4/3] overflow-hidden rounded-[var(--radius-card)] text-left ring-offset-2 ring-offset-canvas transition active:scale-[0.98] ${
                    on ? 'ring-4 ring-coral-500' : ''
                  }`}
                >
                  <img src={typePhoto(t, 400)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <span className={`absolute inset-0 transition ${on ? 'bg-ink/55' : 'bg-gradient-to-t from-ink/75 to-transparent'}`} aria-hidden="true" />
                  <span className="absolute bottom-3 left-3 font-semibold text-white">{meta.label}</span>
                  {on && (
                    <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-coral-400 text-ink animate-pop">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="mt-8 space-y-8">
            <fieldset>
              <legend className="label">Best time for you</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {TIMES.map(({ value, label, hint, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={time === value}
                    onClick={() => setTime(value)}
                    className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition ${time === value ? 'border-ink bg-sage-100' : 'border-line bg-surface hover:border-line-strong'}`}
                  >
                    <Icon className="h-5 w-5 text-coral-600" />
                    <span className="mt-3 text-sm font-semibold">{label}</span>
                    <span className="text-xs text-muted">{hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">Your experience</legend>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map(({ value, label }) => (
                  <button key={value} type="button" aria-pressed={level === value} onClick={() => setLevel(value)} className={level === value ? 'chip-toggle-on' : 'chip-toggle'}>
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">Classes per week</legend>
              <div className="flex items-center gap-4">
                <div className="inline-flex items-center rounded-full border border-line-strong bg-surface">
                  <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-ink/5 disabled:opacity-40" onClick={() => setWeeklyGoal(Math.max(1, weeklyGoal - 1))} disabled={weeklyGoal <= 1} aria-label="Fewer classes per week">
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-display w-10 text-center text-2xl font-semibold" aria-live="polite">
                    {weeklyGoal}
                  </span>
                  <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-ink/5 disabled:opacity-40" onClick={() => setWeeklyGoal(Math.min(14, weeklyGoal + 1))} disabled={weeklyGoal >= 14} aria-label="More classes per week">
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm text-muted">We'll track this on your dashboard and keep your streak going.</p>
              </div>
            </fieldset>
          </div>
        )}
      </div>

      <div className="mt-10 flex items-center justify-between gap-3 border-t border-line pt-6">
        <button className="btn-ghost" onClick={() => setStep(step - 1)} disabled={step === 0} style={{ visibility: step === 0 ? 'hidden' : 'visible' }}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        {last ? (
          <button className="btn-primary btn-lg" onClick={finish} disabled={saving}>
            {saving ? 'Saving…' : 'Show my classes'} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button className="btn-primary btn-lg" onClick={() => setStep(step + 1)}>
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
