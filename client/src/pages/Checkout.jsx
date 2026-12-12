import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Lock, Timer, Info, Check, CalendarPlus, ArrowRight } from 'lucide-react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EmptyState, PageLoader, TypeBadge } from '../components/ui';
import { dayLabel, formatDateTime, formatTime, money, typePhoto } from '../utils/format';
import { downloadIcs } from '../utils/calendar';

function loadRazorpay() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** Shown once payment is verified: a clear end to the flow, with the next useful actions. */
function Confirmed({ booking }) {
  const cls = booking.fitnessClass;
  return (
    <div className="mx-auto max-w-xl px-4 py-12 text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-coral-400 text-ink animate-pop">
        <Check className="h-10 w-10" strokeWidth={3} />
      </div>
      <p className="eyebrow mt-6">Booking confirmed</p>
      <h1 className="mt-2 text-4xl font-semibold">You're in. See you there.</h1>
      <p className="mt-3 text-ink-700">A confirmation and receipt are on their way to your inbox. We'll remind you before class.</p>

      <div className="card mt-8 flex items-center gap-4 p-4 text-left animate-rise [animation-delay:150ms]">
        <img src={typePhoto(cls.type, 200)} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted">
            {dayLabel(cls.startTime)} · {formatTime(cls.startTime)} · {cls.duration} min
          </p>
          <p className="truncate font-bold">{cls.title}</p>
          <p className="text-sm text-muted">with {cls.trainer?.name}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button className="btn-secondary btn-lg" onClick={() => downloadIcs(cls, { bookingId: booking._id })}>
          <CalendarPlus className="h-4 w-4" /> Add to calendar
        </button>
        <Link to="/bookings" className="btn-primary btn-lg">
          My bookings <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default function Checkout() {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const now = useNow();
  const left = booking?.holdExpiresAt ? Math.max(0, new Date(booking.holdExpiresAt) - now) : 0;

  useEffect(() => {
    Promise.all([api.get(`/bookings/${bookingId}`), api.get('/payments/config')])
      .then(([b, c]) => {
        setBooking(b.data.booking);
        setConfig(c.data);
      })
      .catch((err) => setError(errMsg(err)));
  }, [bookingId]);

  if (error) return <div className="mx-auto max-w-xl px-4 py-12"><EmptyState icon="⚠️" title="Checkout unavailable">{error}</EmptyState></div>;
  if (!booking || !config) return <PageLoader />;

  if (confirmed) return <Confirmed booking={confirmed} />;

  const cls = booking.fitnessClass;
  if (booking.status === 'confirmed') {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState icon="✅" title="This booking is already paid" action={<div className="flex flex-wrap justify-center gap-2"><button className="btn-secondary" onClick={() => downloadIcs(cls, { bookingId: booking._id })}><CalendarPlus className="h-4 w-4" /> Add to calendar</button><Link to="/bookings" className="btn-primary">View my bookings</Link></div>} />
      </div>
    );
  }
  if (booking.status !== 'pending_payment' || (left === 0 && !paying)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <EmptyState icon="⌛" title="Seat hold expired" action={<Link to={`/classes/${cls._id}`} className="btn-primary">Book again</Link>}>
          Seats are held for 15 minutes while you pay. Book the class again to continue.
        </EmptyState>
      </div>
    );
  }

  const onSuccess = (verified) => {
    // Keep the populated class from checkout; take the new status from the server.
    setConfirmed({ ...booking, ...(verified?.booking || {}), fitnessClass: booking.fitnessClass });
    window.scrollTo(0, 0);
  };

  const pay = async () => {
    setPaying(true);
    try {
      const { data: order } = await api.post('/payments/order', { bookingId });

      if (order.provider === 'demo') {
        const { data: verified } = await api.post('/payments/verify', { bookingId, orderId: order.orderId });
        onSuccess(verified);
        return;
      }

      if (!(await loadRazorpay())) throw new Error('Could not load Razorpay. Check your connection.');
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'Kinora',
        description: order.classTitle,
        order_id: order.orderId,
        prefill: order.prefill,
        theme: { color: '#183024' },
        handler: async (response) => {
          try {
            const { data: verified } = await api.post('/payments/verify', { bookingId, ...response });
            onSuccess(verified);
          } catch (err) {
            toast.error(errMsg(err));
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rzp.on('payment.failed', (resp) => {
        toast.error(resp.error?.description || 'Payment failed');
        setPaying(false);
      });
      rzp.open();
    } catch (err) {
      toast.error(errMsg(err));
      setPaying(false);
    }
  };

  const mm = String(Math.floor(left / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <ol className="mb-8 flex items-center gap-2 text-xs font-bold" aria-label="Booking progress">
        {['Reserve', 'Pay', 'Confirmed'].map((step, i) => (
          <li key={step} className="flex flex-1 items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${i === 0 ? 'bg-ink text-coral-300' : i === 1 ? 'bg-coral-400 text-ink' : 'bg-line text-muted'}`}
              aria-current={i === 1 ? 'step' : undefined}
            >
              {i === 0 ? '✓' : i + 1}
            </span>
            <span className={i === 2 ? 'text-muted' : 'text-ink'}>{step}</span>
            {i < 2 && <span className={`h-px flex-1 ${i === 0 ? 'bg-ink' : 'bg-line-strong'}`} />}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold sm:text-4xl">Checkout</h1>
        <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${left < 120000 ? 'bg-red-50 text-red-800' : 'bg-amber-50 text-amber-900'}`} role="timer" aria-live="off">
          <Timer className="h-4 w-4" /> Spot held for {mm}:{ss}
        </div>
      </div>

      <div className="card mt-6 divide-y divide-line">
        <div className="flex gap-4 p-5">
          <img src={typePhoto(cls.type, 200)} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
          <div className="min-w-0">
          <TypeBadge type={cls.type} />
          <h2 className="mt-2 text-lg font-semibold">{cls.title}</h2>
          <p className="text-sm text-muted">
            with {cls.trainer?.name} · {formatDateTime(cls.startTime)} · {cls.duration} min
          </p>
          </div>
        </div>
        <div className="space-y-2 p-5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Class fee</span>
            <span>{money(booking.amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Booking fee</span>
            <span>₹0</span>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{money(booking.amount)}</span>
          </div>
        </div>
        <div className="p-5 text-sm text-muted">
          Receipt will be emailed to <b className="text-ink-700">{user.email}</b>
        </div>
      </div>

      {config.mode === 'demo' && (
        <div className="mt-4 flex gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-800">
          <Info className="h-4 w-4 shrink-0" />
          Demo mode: no payment gateway keys are configured on the server, so this confirms the booking without charging.
        </div>
      )}

      <button className="btn-primary btn-lg mt-6 w-full" onClick={pay} disabled={paying}>
        <Lock className="h-4 w-4" /> {paying ? 'Processing…' : `Pay ${money(booking.amount)}`}
      </button>
      <p className="mt-3 text-center text-xs text-muted">
        Payments are processed securely by Razorpay. Free cancellation up to 2 hours before class.
      </p>
    </div>
  );
}
