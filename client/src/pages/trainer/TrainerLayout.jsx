import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Clock, UserCog, ClipboardList, MessageSquare, ExternalLink } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const TABS = [
  { to: '/trainer', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/trainer/classes', label: 'Classes', icon: CalendarDays },
  { to: '/trainer/availability', label: 'Availability', icon: Clock },
  { to: '/trainer/bookings', label: 'Bookings', icon: ClipboardList },
  { to: '/trainer/reviews', label: 'Reviews', icon: MessageSquare },
  { to: '/trainer/profile', label: 'Profile', icon: UserCog },
];

export default function TrainerLayout() {
  const { user, trainerProfileId } = useAuth();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Trainer studio</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Welcome, {user.name.split(' ')[0]}</h1>
        </div>
        {trainerProfileId && (
          <Link to={`/trainers/${trainerProfileId}`} className="btn-secondary">
            <ExternalLink className="h-4 w-4" /> View public profile
          </Link>
        )}
      </div>
      <nav className="-mx-4 mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-4 sm:mx-0 sm:px-0">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-[3px] px-3 text-sm font-semibold transition ${
                isActive ? 'border-coral-500 text-ink' : 'border-transparent text-muted hover:text-ink'
              }`
            }
          >
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
