import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarClock, XCircle, CreditCard, Star, Video, MapPin, Check } from 'lucide-react';
import api, { errMsg } from '../api/client';
import ReviewModal from '../components/ReviewModal';
import { Avatar, EmptyState, Modal, PageHeader, PageLoader, Segmented, Spinner, StatusBadge, TypeBadge } from '../components/ui';
import { formatDateTime, money, typePhoto } from '../utils/format';
import AddToCalendar from '../components/AddToCalendar';

const CUTOFF_MS = 2 * 3600 * 1000;

function RescheduleModal({ booking, onClose, onDone }) {
  const [options, setOptions] = useState(null);
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!booking) return;
    setOptions(null);
    setSelected('');
    api
      .get(`/bookings/${booking._id}/reschedule-options`)
      .then(({ data }) => setOptions(data.classes))
      .catch((err) => {
        toast.error(errMsg(err));
        setOptions([]);
      });
  }, [booking]);

  const submit = async () => {
    setSaving(true);
    try {
      await api.patch(`/bookings/${booking._id}/reschedule`, { newClassId: selected });
      toast.success('Booking moved to your new time.');
      onDone();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(booking)} onClose={onClose} title="Choose another time">
      {booking && (
        <>
          <div className="mb-4 rounded-2xl bg-canvas p-4 text-sm">
            <p className="font-bold">{booking.fitnessClass.title}</p>
            <p className="text-ink-700">with {booking.fitnessClass.trainer?.name}</p>
            <p className="mt-1 text-muted">Now booked for {formatDateTime(booking.fitnessClass.startTime)}</p>
          </div>
          {options?.length > 0 && <p className="mb-3 text-sm text-ink-700">Pick a new time for this class. Your payment carries over.</p>}
          {!options ? (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          ) : options.length === 0 ? (
            <p className="text-sm text-ink-700">
              This class has no other open time slots right now. You can keep this booking, or cancel it and book a different class.
            </p>
          ) : (
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {options.map((c) => (
                <label
                  key={c._id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition ${selected === c._id ? 'border-ink bg-coral-50' : 'border-line hover:border-line-strong'}`}
                >
                  <input type="radio" name="newSlot" className="accent-ink" checked={selected === c._id} onChange={() => setSelected(c._id)} />
                  <div className="flex-1">
                    <p className="font-medium">{formatDateTime(c.startTime)}</p>
                    <p className="text-muted">
                      {c.duration} min · {c.capacity - c.bookedCount} {c.capacity - c.bookedCount === 1 ? 'seat' : 'seats'} left
                    </p>
                  </div>
                  <span className="text-ink-700">{money(c.price)}</span>
                </label>
              ))}
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-secondary" onClick={onClose}>
              Keep current
            </button>
            <button className="btn-primary" disabled={!selected || saving} onClick={submit}>
              {saving ? 'Saving…' : 'Confirm new time'}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function CancelModal({ booking, onClose, onDone }) {
  const [saving, setSaving] = useState(false);
  if (!booking) return null;
  const refundable = booking.status === 'confirmed' && booking.amount > 0 && new Date(booking.fitnessClass.startTime) - Date.now() > CUTOFF_MS;

  const submit = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/bookings/${booking._id}/cancel`, {});
      toast.success(data.booking.refundStatus === 'refunded' ? 'Cancelled. Your refund has been issued.' : 'Booking cancelled.');
      onDone();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Cancel this booking?">
      <p className="text-sm text-ink-700">
        <b>{booking.fitnessClass.title}</b> on {formatDateTime(booking.fitnessClass.startTime)}
      </p>
      <p className={`mt-3 rounded-lg p-3 text-sm ${refundable || booking.amount === 0 || booking.status !== 'confirmed' ? 'bg-canvas text-ink-700' : 'bg-amber-50 text-amber-800'}`}>
        {booking.status !== 'confirmed'
          ? 'You have not paid yet, so nothing will be charged.'
          : booking.amount === 0
            ? 'This is a free class.'
            : refundable
              ? `You will get a full refund of ${money(booking.amount)}.`
              : 'This class starts in less than 2 hours, so this cancellation is not refundable.'}
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onClose}>
          Keep booking
        </button>
        <button className="btn bg-red-600 text-white hover:bg-red-700" disabled={saving} onClick={submit}>
          {saving ? 'Cancelling…' : 'Yes, cancel'}
        </button>
      </div>
    </Modal>
  );
}

export default function MyBookings() {
  const [tab, setTab] = useState('upcoming');
  const [bookings, setBookings] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [reviewing, setReviewing] = useState(null);

  const load = useCallback(() => {
    setBookings(null);
    api
      .get('/bookings/me', { params: { scope: tab } })
      .then(({ data }) => setBookings(data.bookings))
      .catch((err) => {
        toast.error(errMsg(err));
        setBookings([]);
      });
  }, [tab]);
  useEffect(load, [load]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <PageHeader eyebrow="Bookings" title="My bookings" subtitle="View, reschedule or cancel your classes." />

      <div className="mb-6">
        <Segmented options={['upcoming', 'past']} value={tab} onChange={setTab} />
      </div>

      {!bookings ? (
        <PageLoader />
      ) : bookings.length === 0 ? (
        <EmptyState
          title={tab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings yet'}
          action={tab === 'upcoming' && <Link to="/classes" className="btn-primary">Browse classes</Link>}
        />
      ) : (
        <div className="stagger space-y-4">
          {bookings.map((b, i) => {
            const c = b.fitnessClass;
            const beforeCutoff = new Date(c.startTime) - Date.now() > CUTOFF_MS;
            const isFuture = new Date(c.startTime) > Date.now();
            return (
              <div key={b._id} style={{ '--i': i }} className={`card p-5 ${b.status === 'cancelled' ? 'opacity-75' : ''}`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  <img src={typePhoto(c.type, 200)} alt="" loading="lazy" className="hidden h-24 w-24 shrink-0 rounded-2xl object-cover sm:block" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <TypeBadge type={c.type} />
                      <StatusBadge status={b.status} />
                      {b.refundStatus === 'refunded' && <span className="chip bg-emerald-50 text-emerald-700">Refunded</span>}
                      {b.rescheduleHistory?.length > 0 && <span className="chip bg-canvas text-ink-700">Rescheduled</span>}
                    </div>
                    <Link to={`/classes/${c._id}`} className="mt-2 block text-lg font-semibold hover:text-ink">
                      {c.title}
                    </Link>
                    <p className="text-sm text-ink-700">
                      {formatDateTime(c.startTime)} · {c.duration} min
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Avatar src={c.trainer?.avatar} name={c.trainer?.name} size="h-5 w-5" /> {c.trainer?.name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {c.mode === 'online' ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                        {b.status === 'confirmed' ? c.location || (c.mode === 'online' ? 'Online' : 'In person') : c.mode === 'online' ? 'Online' : 'In person'}
                      </span>
                      <span>{money(b.amount)}</span>
                    </div>
                    {b.status === 'cancelled' && b.cancelReason && <p className="mt-2 text-xs text-muted">Reason: {b.cancelReason}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
                    {b.status === 'pending_payment' && isFuture && (
                      <Link to={`/checkout/${b._id}`} className="btn-primary">
                        <CreditCard className="h-4 w-4" /> Pay now
                      </Link>
                    )}
                    {b.status === 'confirmed' && isFuture && (
                      <AddToCalendar cls={c} bookingId={b._id} />
                    )}
                    {b.status === 'confirmed' && isFuture && beforeCutoff && (
                      <button className="btn-secondary" onClick={() => setRescheduling(b)}>
                        <CalendarClock className="h-4 w-4" /> Reschedule
                      </button>
                    )}
                    {['confirmed', 'pending_payment'].includes(b.status) && isFuture && (
                      <button className="btn-danger" onClick={() => setCancelling(b)}>
                        <XCircle className="h-4 w-4" /> Cancel
                      </button>
                    )}
                    {b.status === 'completed' && !b.reviewed && (
                      <button className="btn-primary" onClick={() => setReviewing(b)}>
                        <Star className="h-4 w-4" /> Rate trainer
                      </button>
                    )}
                    {b.status === 'completed' && b.reviewed && (
                      <span className="inline-flex items-center gap-1 text-sm text-muted">
                        <Check className="h-4 w-4" /> Reviewed
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <RescheduleModal booking={rescheduling} onClose={() => setRescheduling(null)} onDone={load} />
      <CancelModal booking={cancelling} onClose={() => setCancelling(null)} onDone={load} />
      <ReviewModal booking={reviewing} onClose={() => setReviewing(null)} onDone={load} />
    </div>
  );
}
