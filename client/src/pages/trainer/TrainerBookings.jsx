import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../../api/client';
import { Avatar, EmptyState, PageLoader, Segmented, StatusBadge, TypeBadge } from '../../components/ui';
import { formatDateTime, money } from '../../utils/format';

export default function TrainerBookings() {
  const [scope, setScope] = useState('upcoming');
  const [bookings, setBookings] = useState(null);

  useEffect(() => {
    setBookings(null);
    api
      .get('/bookings/trainer', { params: { scope } })
      .then(({ data }) => setBookings(data.bookings))
      .catch((err) => {
        toast.error(errMsg(err));
        setBookings([]);
      });
  }, [scope]);

  // group by class so the trainer sees a roster per session
  const groups = [];
  (bookings || []).forEach((b) => {
    let g = groups.find((x) => x.cls._id === b.fitnessClass._id);
    if (!g) {
      g = { cls: b.fitnessClass, items: [] };
      groups.push(g);
    }
    g.items.push(b);
  });

  return (
    <div>
      <div className="mb-5">
        <Segmented options={['upcoming', 'past']} value={scope} onChange={setScope} />
      </div>

      {!bookings ? (
        <PageLoader />
      ) : groups.length === 0 ? (
        <EmptyState title={`No ${scope} bookings`}>Bookings appear here as soon as members reserve your classes.</EmptyState>
      ) : (
        <div className="space-y-4">
          {groups.map(({ cls, items }) => (
            <div key={cls._id} className="card">
              <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
                <TypeBadge type={cls.type} />
                <div className="flex-1">
                  <p className="font-semibold">{cls.title}</p>
                  <p className="text-sm text-muted">
                    {formatDateTime(cls.startTime)} · {cls.duration} min
                  </p>
                </div>
                <span className="text-sm text-muted">
                  {cls.bookedCount}/{cls.capacity} seats
                </span>
              </div>
              <ul className="divide-y divide-line">
                {items.map((b) => (
                  <li key={b._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <Avatar src={b.user?.avatar} name={b.user?.name} size="h-8 w-8" />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-medium">{b.user?.name}</p>
                      <p className="truncate text-muted">
                        {b.user?.email}
                        {b.user?.phone && ` · ${b.user.phone}`}
                      </p>
                    </div>
                    <span className="text-sm text-ink-700">{money(b.amount)}</span>
                    <StatusBadge status={b.status} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
