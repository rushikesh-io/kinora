import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Field, PageHeader } from '../components/ui';
import AvatarPicker from '../components/AvatarPicker';
import useValidation from '../hooks/useValidation';
import { validatePasswordChange, validateProfile } from '../utils/validate';
import { CLASS_TYPES, GOALS, labelize, typeMeta } from '../utils/format';

function ChipToggle({ options, value, onChange, render = labelize }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? value.filter((x) => x !== o) : [...value, o])}
            className={active ? 'chip-toggle-on' : 'chip-toggle'}
          >
            {render(o)}
          </button>
        );
      })}
    </div>
  );
}

export default function Profile() {
  const { user, isMember, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const onboarding = params.get('onboarding') === '1';
  const prefs = user.preferences || {};

  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone || '',
    avatar: user.avatar || '',
    fitnessGoals: user.fitnessGoals || [],
    preferences: {
      classTypes: prefs.classTypes || [],
      preferredTime: prefs.preferredTime || 'any',
      maxDuration: prefs.maxDuration || '',
      level: prefs.level || 'any',
      notifyEmail: prefs.notifyEmail !== false,
      notifySms: Boolean(prefs.notifySms),
    },
  });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const v = useValidation(form, validateProfile);
  const pv = useValidation(pw, validatePasswordChange);

  const setPref = (k, v) => setForm((f) => ({ ...f, preferences: { ...f.preferences, [k]: v } }));

  const save = async (e) => {
    e.preventDefault();
    if (!v.check(e.currentTarget)) return;
    setSaving(true);
    try {
      await updateProfile({ ...form, preferences: { ...form.preferences, maxDuration: form.preferences.maxDuration || null } });
      toast.success('Profile saved');
      if (onboarding) navigate('/dashboard');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (!pv.check(e.currentTarget)) return;
    try {
      await api.put('/auth/me/password', pw);
      toast.success('Password updated');
      setPw({ currentPassword: '', newPassword: '' });
      pv.reset();
    } catch (err) {
      if (/current password/i.test(errMsg(err))) pv.reject('currentPassword', errMsg(err));
      else toast.error(errMsg(err));
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <PageHeader
        title={onboarding ? 'Personalize your experience' : 'My profile'}
        subtitle={onboarding ? 'Tell us your goals so we can recommend the right classes.' : 'Manage your details, fitness goals and preferences.'}
      />

      <form noValidate onSubmit={save} className="space-y-6">
        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">Account</h2>
          <AvatarPicker value={form.avatar} name={form.name} onChange={(avatar) => setForm((f) => ({ ...f, avatar }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={v.error('name')}>
              <input {...v.bind('name')} className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Phone" hint="Needed for SMS notifications." error={v.error('phone')}>
              <input type="tel" {...v.bind('phone')} className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91…" />
            </Field>
          </div>
          <Field label="Email">
            <input className="input bg-canvas" value={user.email} disabled />
          </Field>
        </section>

        {isMember && (
          <section className="card space-y-5 p-6">
            <h2 className="font-semibold">Fitness goals & preferences</h2>
            <div>
              <span className="label">My goals</span>
              <ChipToggle options={GOALS} value={form.fitnessGoals} onChange={(v) => setForm({ ...form, fitnessGoals: v })} />
            </div>
            <div>
              <span className="label">Class types I enjoy</span>
              <ChipToggle
                options={CLASS_TYPES}
                value={form.preferences.classTypes}
                onChange={(v) => setPref('classTypes', v)}
                render={(t) => {
                  const Icon = typeMeta(t).icon;
                  return (
                    <>
                      <Icon className="h-4 w-4" /> {typeMeta(t).label}
                    </>
                  );
                }}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Preferred time">
                <select className="input" value={form.preferences.preferredTime} onChange={(e) => setPref('preferredTime', e.target.value)}>
                  <option value="any">Any time</option>
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                </select>
              </Field>
              <Field label="Max class length">
                <select className="input" value={form.preferences.maxDuration} onChange={(e) => setPref('maxDuration', e.target.value ? Number(e.target.value) : '')}>
                  <option value="">No limit</option>
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">60 min</option>
                </select>
              </Field>
              <Field label="My level">
                <select className="input" value={form.preferences.level} onChange={(e) => setPref('level', e.target.value)}>
                  <option value="any">Any</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </Field>
            </div>
          </section>
        )}

        <section className="card space-y-3 p-6">
          <h2 className="font-semibold">Notifications</h2>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={form.preferences.notifyEmail} onChange={(e) => setPref('notifyEmail', e.target.checked)} />
            Email me booking confirmations, reminders and changes
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-ink" checked={form.preferences.notifySms} onChange={(e) => setPref('notifySms', e.target.checked)} />
            Send SMS reminders {!form.phone && <span className="text-xs text-muted">(add a phone number first)</span>}
          </label>
        </section>

        <div className="flex justify-end">
          <button className="btn-primary px-6" disabled={saving}>
            {saving ? 'Saving…' : onboarding ? 'Save & continue' : 'Save changes'}
          </button>
        </div>
      </form>

      {!onboarding && (
        <form noValidate onSubmit={changePassword} className="card mt-6 space-y-4 p-6">
          <h2 className="font-semibold">Change password</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password" error={pv.error('currentPassword')}>
              <input type="password" {...pv.bind('currentPassword')} className="input" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            </Field>
            <Field label="New password" hint="At least 6 characters." error={pv.error('newPassword')}>
              <input type="password" {...pv.bind('newPassword')} className="input" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end">
            <button className="btn-secondary">Update password</button>
          </div>
        </form>
      )}
    </div>
  );
}
