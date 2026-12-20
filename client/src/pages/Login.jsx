import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api/client';
import { Dumbbell, User } from 'lucide-react';
import { Field } from '../components/ui';
import AuthShell from '../components/AuthShell';
import useValidation from '../hooks/useValidation';
import { validateLogin } from '../utils/validate';

// Seeded demo accounts (server/src/utils/seedData.js) so reviewers can try both roles in one click.
const DEMO_ACCOUNTS = [
  { label: 'Member', email: 'member@kinora.demo', icon: User },
  { label: 'Trainer', email: 'ananya@kinora.demo', icon: Dumbbell },
];
const DEMO_PASSWORD = 'password123';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const v = useValidation(form, validateLogin);

  const signIn = async (email, password) => {
    setLoading(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(location.state?.from || (user.role === 'trainer' ? '/trainer' : '/dashboard'), { replace: true });
    } catch (err) {
      if (err.response?.status === 401 && email === form.email) v.reject('password', errMsg(err));
      else toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (v.check(e.currentTarget)) signIn(form.email, form.password);
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to see your bookings and classes picked for you." photo="pilates">
        <form noValidate onSubmit={submit} className="space-y-4">
          <Field label="Email" error={v.error('email')}>
            <input type="email" {...v.bind('email')} autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="Password" error={v.error('password')}>
            <input type="password" {...v.bind('password')} autoComplete="current-password" className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
          <button className="btn-primary btn-lg w-full" disabled={loading}>
            {loading ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <div className="mt-6 rounded-2xl bg-sage-100 p-4">
          <p className="text-xs font-semibold text-ink-700">Just looking around? Try a demo account</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map(({ label, email, icon: Icon }) => (
              <button key={email} type="button" className="btn-secondary text-sm" disabled={loading} aria-label={`Log in as demo ${label.toLowerCase()}`} onClick={() => signIn(email, DEMO_PASSWORD)}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          New here?{' '}
          <Link to="/register" className="font-medium text-ink hover:underline">
            Create an account
          </Link>
        </p>
    </AuthShell>
  );
}
