import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { User, Dumbbell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';
import { Field } from '../components/ui';
import AuthShell from '../components/AuthShell';
import useValidation from '../hooks/useValidation';
import { validateRegister } from '../utils/validate';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: params.get('role') === 'trainer' ? 'trainer' : 'user',
  });
  const [loading, setLoading] = useState(false);
  const v = useValidation(form, validateRegister);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!v.check(e.currentTarget)) return;
    setLoading(true);
    try {
      const user = await register(form);
      toast.success('Account created!');
      if (user.role === 'trainer') navigate('/trainer/profile', { replace: true });
      else navigate('/welcome', { replace: true });
    } catch (err) {
      if (err.response?.status === 409) v.reject('email', errMsg(err));
      else toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  const RoleOption = ({ value, icon: Icon, title, text }) => (
    <button
      type="button"
      onClick={() => setForm({ ...form, role: value })}
      className={`flex flex-1 flex-col items-start rounded-2xl border p-4 text-left transition ${
        form.role === value ? 'border-ink bg-surface ring-2 ring-ink' : 'border-line bg-surface hover:border-line-strong'
      }`}
    >
      <Icon className={`h-5 w-5 ${form.role === value ? 'text-coral-600' : 'text-muted'}`} />
      <span className="mt-2 text-sm font-semibold">{title}</span>
      <span className="text-xs text-muted">{text}</span>
    </button>
  );

  return (
    <AuthShell title="Create your account" subtitle="It takes less than a minute. Next, three quick questions to personalize your classes." photo={form.role === 'trainer' ? 'strength' : 'zumba'}>
        <div className="flex gap-3">
          <RoleOption value="user" icon={User} title="I want to train" text="Book classes" />
          <RoleOption value="trainer" icon={Dumbbell} title="I'm a trainer" text="Offer classes" />
        </div>
        <form noValidate onSubmit={submit} className="mt-6 space-y-4">
          <Field label="Full name" error={v.error('name')}>
            <input {...v.bind('name')} className="input" autoComplete="name" value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Email" error={v.error('email')}>
            <input type="email" {...v.bind('email')} className="input" autoComplete="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Phone (optional)" hint="Used only for SMS reminders, if you turn them on." error={v.error('phone')}>
            <input type="tel" {...v.bind('phone')} className="input" autoComplete="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="Password" hint="At least 6 characters." error={v.error('password')}>
            <input type="password" {...v.bind('password')} className="input" autoComplete="new-password" value={form.password} onChange={set('password')} />
          </Field>
          <button className="btn-primary btn-lg w-full" disabled={loading}>
            {loading ? 'Creating account…' : form.role === 'trainer' ? 'Create trainer account' : 'Create account'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-ink hover:underline">
            Log in
          </Link>
        </p>
    </AuthShell>
  );
}
