import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Dumbbell, Menu, X, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './ui';

const linkClass = ({ isActive }) =>
  `relative flex min-h-10 items-center rounded-full px-3.5 text-sm font-semibold transition ${
    isActive ? 'bg-ink text-white' : 'text-ink-700 hover:bg-ink/5'
  }`;

export function Logo({ inverted = false }) {
  return (
    <span className={`font-display flex items-center gap-2 text-xl font-semibold ${inverted ? 'text-white' : 'text-ink'}`}>
      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${inverted ? 'bg-coral-400 text-ink' : 'bg-ink text-coral-400'}`}>
        <Dumbbell className="h-4 w-4" strokeWidth={2.5} />
      </span>
      Kinora
    </span>
  );
}

export default function Layout() {
  const { user, isTrainer, isMember, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { to: '/classes', label: 'Classes' },
    { to: '/trainers', label: 'Trainers' },
    ...(isMember
      ? [
          { to: '/dashboard', label: 'Dashboard' },
          { to: '/bookings', label: 'My bookings' },
        ]
      : []),
    ...(isTrainer ? [{ to: '/trainer', label: 'Trainer studio' }] : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" aria-label="Kinora home">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkClass} end={l.to === '/trainer'}>
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-1 md:flex">
            {user ? (
              <>
                <Link to="/profile" className="flex min-h-10 items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-ink/5">
                  <Avatar src={user.avatar} name={user.name} size="h-8 w-8" />
                  <span className="text-sm font-semibold">{user.name.split(' ')[0]}</span>
                </Link>
                <button onClick={handleLogout} className="btn-ghost px-2.5" aria-label="Log out" title="Log out">
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary">
                  Get started
                </Link>
              </>
            )}
          </div>

          <button className="btn-ghost px-2.5 md:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-line bg-surface px-4 pb-5 pt-3 md:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} className={linkClass} end={l.to === '/trainer'}>
                  {l.label}
                </NavLink>
              ))}
              {user ? (
                <>
                  <NavLink to="/profile" className={linkClass}>
                    <span className="inline-flex items-center gap-2">
                      <UserIcon className="h-4 w-4" /> Profile
                    </span>
                  </NavLink>
                  <button onClick={handleLogout} className="flex min-h-10 items-center rounded-full px-3.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50">
                    Log out
                  </button>
                </>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link to="/login" className="btn-secondary">
                    Log in
                  </Link>
                  <Link to="/register" className="btn-primary">
                    Get started
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </header>

      <main id="main" className="flex-1">
        {/* Keyed by route so each page fades in instead of snapping */}
        <div key={pathname} className="animate-fade">
          <Outlet />
        </div>
      </main>

      <footer className="mt-16 bg-ink text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
          <div>
            <Logo inverted />
            <p className="mt-3 max-w-sm text-sm text-white/60">
              Personalized fitness classes with certified trainers. Book, reschedule and get reminders in one place.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/60">Explore</p>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              <li><Link to="/classes" className="hover:text-coral-300">Browse classes</Link></li>
              <li><Link to="/trainers" className="hover:text-coral-300">Find a trainer</Link></li>
              <li><Link to="/design-system" className="hover:text-coral-300">Design system</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/60">For trainers</p>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              <li><Link to="/register?role=trainer" className="hover:text-coral-300">Become a trainer</Link></li>
              <li><Link to="/login" className="hover:text-coral-300">Trainer login</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-white/60 sm:px-6">© {new Date().getFullYear()} Kinora</p>
        </div>
      </footer>
    </div>
  );
}
