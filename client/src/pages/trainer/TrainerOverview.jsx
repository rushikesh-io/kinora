import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Users, IndianRupee, Star, MessageSquare, AlertCircle } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { EmptyState, PageLoader, StatCard, TypeBadge } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export default function TrainerOverview() {
  const [stats, setStats] = useState(null);
  const [classes, setClasses] = useState([]);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/trainers/me/stats'), api.get('/classes/mine', { params: { scope: 'upcoming' } }), api.get('/trainers/me/profile')])
      .then(([s, c, p]) => {
        setStats(s.data);
        setClasses(c.data.classes.slice(0, 6));
        setProfile(p.data.trainer);
      })
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (error) return <EmptyState icon="⚠️" title="Could not load overview">{error}</EmptyState>;
  if (!stats) return <PageLoader />;

  const todo = [];
  if (!profile.bio || !profile.headline) todo.push({ text: 'Complete your profile (headline, bio, qualifications)', to: '/trainer/profile' });
  if (!profile.specializations.length) todo.push({ text: 'Add your specializations so members can find you', to: '/trainer/profile' });
  if (!profile.availability.length) todo.push({ text: 'Set your weekly availability', to: '/trainer/availability' });
  if (stats.upcomingClasses === 0) todo.push({ text: 'Publish your first upcoming class', to: '/trainer/classes' });

  const cards = [
    { icon: CalendarDays, label: 'Upcoming classes', value: stats.upcomingClasses },
    { icon: Users, label: 'Unique students', value: stats.uniqueStudents },
    { icon: IndianRupee, label: 'Total earnings', value: `₹${stats.revenue.toLocaleString('en-IN')}` },
    { icon: Star, label: `Rating (${stats.ratingCount} reviews)`, value: stats.ratingAvg ? stats.ratingAvg.toFixed(1) : '–' },
  ];

  return (
    <div className="space-y-8">
      {todo.length > 0 && (
        <div className="card border-amber-200 bg-amber-50 p-5">
          <p className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertCircle className="h-5 w-5" /> Finish setting up
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {todo.map((t) => (
              <li key={t.text}>
                <Link to={t.to} className="text-amber-900 underline-offset-2 hover:underline">
                  → {t.text}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c, i) => (
          <StatCard key={c.label} {...c} accent={i === 2} />
        ))}
      </div>

      {stats.pendingReplies > 0 && (
        <Link to="/trainer/reviews" className="card flex items-center gap-3 p-4 hover:bg-canvas">
          <MessageSquare className="h-5 w-5 text-ink" />
          <span className="text-sm">
            You have <b>{stats.pendingReplies}</b> reviews without a reply. Responding builds trust with new members.
          </span>
        </Link>
      )}

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-semibold">Next classes</h2>
          <Link to="/trainer/classes" className="text-sm font-medium text-ink hover:underline">
            Manage classes →
          </Link>
        </div>
        {classes.length === 0 ? (
          <EmptyState title="No upcoming classes" action={<Link to="/trainer/classes" className="btn-primary">Create a class</Link>} />
        ) : (
          <div className="card divide-y divide-line">
            {classes.map((c) => (
              <div key={c._id} className="flex flex-wrap items-center gap-3 p-4">
                <TypeBadge type={c.type} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{c.title}</p>
                  <p className="text-sm text-muted">{formatDateTime(c.startTime)}</p>
                </div>
                <div className="w-40">
                  <div className="mb-1 text-right text-xs text-muted">
                    {c.bookedCount}/{c.capacity} booked
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-canvas">
                    <div className="h-full bg-coral-500" style={{ width: `${(c.bookedCount / c.capacity) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
