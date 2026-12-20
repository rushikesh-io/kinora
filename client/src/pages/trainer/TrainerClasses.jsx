import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Users, Ban, CalendarPlus } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { Avatar, EmptyState, Field, Modal, PageLoader, Segmented, StatusBadge, TypeBadge } from '../../components/ui';
import useValidation from '../../hooks/useValidation';
import { validateClass } from '../../utils/validate';
import { CLASS_TYPES, LEVELS, formatDateTime, labelize, money, toLocalInput, typeMeta } from '../../utils/format';

const EMPTY = { title: '', description: '', type: 'yoga', level: 'all', startTime: '', duration: 60, capacity: 10, price: 299, mode: 'online', location: '', repeatWeeks: 0 };
const REPEATS = [0, 1, 2, 3, 4, 6, 8, 12];

/** Everything but the date, so a trainer can publish the same class at another time. */
const copyDetails = ({ title, description, type, level, duration, capacity, price, mode, location }) => ({
  title,
  description: description || '',
  type,
  level,
  duration,
  capacity,
  price,
  mode,
  location: location || '',
});

function ClassForm({ initial, onClose, onSaved }) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState({ ...EMPTY, ...initial, startTime: initial?.startTime ? toLocalInput(initial.startTime) : '' });
  const v = useValidation(form, (f) => validateClass(f, { bookedCount: editing ? initial.bookedCount : 0 }));
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!v.check(e.currentTarget)) return;
    setSaving(true);
    const repeatWeeks = Number(form.repeatWeeks);
    const payload = {
      title: form.title,
      description: form.description,
      type: form.type,
      level: form.level,
      startTime: new Date(form.startTime).toISOString(),
      duration: Number(form.duration),
      capacity: Number(form.capacity),
      price: Number(form.price),
      mode: form.mode,
      location: form.location,
    };
    try {
      if (editing) await api.put(`/classes/${initial._id}`, payload);
      else await api.post('/classes', { ...payload, repeatWeeks });
      if (editing) toast.success('Class updated');
      else toast.success(repeatWeeks ? `${repeatWeeks + 1} weekly classes published` : 'Class published');
      onSaved();
      onClose();
    } catch (err) {
      if (/availability|overlap|start time/i.test(errMsg(err))) v.reject('startTime', errMsg(err));
      else toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <Field label="Title" hint="Members can reschedule between classes that share the same title." error={v.error('title')}>
        <input {...v.bind('title')} className="input" maxLength={120} value={form.title} onChange={set('title')} placeholder="e.g. Sunrise Vinyasa Flow" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type">
          <select className="input" value={form.type} onChange={set('type')}>
            {CLASS_TYPES.map((t) => (
              <option key={t} value={t}>
                {typeMeta(t).label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Level">
          <select className="input" value={form.level} onChange={set('level')}>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l === 'all' ? 'All levels' : labelize(l)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Start time" hint="Must fall inside your availability." error={v.error('startTime')}>
          <input {...v.bind('startTime')} type="datetime-local" className="input" value={form.startTime} onChange={set('startTime')} min={toLocalInput(new Date())} />
        </Field>
        <Field label="Duration (minutes)">
          <select className="input" value={form.duration} onChange={set('duration')}>
            {[30, 45, 60, 75, 90].map((d) => (
              <option key={d} value={d}>
                {d} min
              </option>
            ))}
          </select>
        </Field>
      </div>
      {!editing && (
        <Field label="Repeat weekly" hint="Publishes the same class at this time every week, so members can pick another date.">
          <select className="input" value={form.repeatWeeks} onChange={set('repeatWeeks')}>
            {REPEATS.map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Does not repeat' : `For ${n} more week${n === 1 ? '' : 's'}`}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Capacity" error={v.error('capacity')}>
          <input {...v.bind('capacity')} type="number" min={Math.max(1, initial?.bookedCount || 1)} max={200} className="input" value={form.capacity} onChange={set('capacity')} />
        </Field>
        <Field label="Price (₹)" hint={editing && initial.bookedCount > 0 ? 'Locked: people have booked.' : '0 for a free class.'} error={v.error('price')}>
          <input {...v.bind('price')} type="number" min={0} className="input" value={form.price} onChange={set('price')} disabled={editing && initial.bookedCount > 0} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Format">
          <select className="input" value={form.mode} onChange={set('mode')}>
            <option value="online">Online</option>
            <option value="in_person">In person</option>
          </select>
        </Field>
        <Field label={form.mode === 'online' ? 'Meeting link' : 'Address'} hint="Shown to members after they book." error={v.error('location')}>
          <input {...v.bind('location')} className="input" value={form.location} onChange={set('location')} placeholder={form.mode === 'online' ? 'https://meet…' : 'Studio address'} />
        </Field>
      </div>
      <Field label="Description">
        <textarea className="input min-h-24" maxLength={2000} value={form.description} onChange={set('description')} placeholder="What will members do? What should they bring?" />
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Publish class'}
        </button>
      </div>
    </form>
  );
}

export default function TrainerClasses() {
  const [scope, setScope] = useState('upcoming');
  const [classes, setClasses] = useState(null);
  const [editing, setEditing] = useState(null); // {} for new
  const [attendees, setAttendees] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const load = useCallback(() => {
    setClasses(null);
    api
      .get('/classes/mine', { params: { scope } })
      .then(({ data }) => setClasses(data.classes))
      .catch((err) => {
        toast.error(errMsg(err));
        setClasses([]);
      });
  }, [scope]);
  useEffect(load, [load]);

  const openAttendees = async (cls) => {
    try {
      const { data } = await api.get(`/classes/${cls._id}/attendees`);
      setAttendees(data);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const confirmCancel = async () => {
    try {
      const { data } = await api.delete(`/classes/${cancelTarget._id}`);
      toast.success(`Class cancelled. ${data.cancelledBookings} member(s) notified and refunded.`);
      setCancelTarget(null);
      load();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented options={['upcoming', 'past']} value={scope} onChange={setScope} />
        <button className="btn-primary" onClick={() => setEditing({})}>
          <Plus className="h-4 w-4" /> New class
        </button>
      </div>

      {!classes ? (
        <PageLoader />
      ) : classes.length === 0 ? (
        <EmptyState
          title={scope === 'upcoming' ? 'No upcoming classes' : 'No past classes'}
          action={scope === 'upcoming' && <button className="btn-primary" onClick={() => setEditing({})}>Create a class</button>}
        >
          {scope === 'upcoming' && 'Publish a class inside your availability and members can book it right away.'}
        </EmptyState>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-muted">
              <tr>
                <th className="p-3">Class</th>
                <th className="p-3">When</th>
                <th className="p-3">Booked</th>
                <th className="p-3">Price</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {classes.map((c) => (
                <tr key={c._id}>
                  <td className="p-3">
                    <p className="font-medium">{c.title}</p>
                    <TypeBadge type={c.type} />
                  </td>
                  <td className="whitespace-nowrap p-3 text-ink-700">
                    {formatDateTime(c.startTime)}
                    <span className="block text-xs text-muted">{c.duration} min</span>
                  </td>
                  <td className="p-3">
                    {c.bookedCount}/{c.capacity}
                  </td>
                  <td className="p-3">{money(c.price)}</td>
                  <td className="p-3">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <button className="btn-ghost px-2" title="Attendees" onClick={() => openAttendees(c)}>
                        <Users className="h-4 w-4" />
                      </button>
                      <button className="btn-ghost px-2" title="Add another time" aria-label={`Add another time for ${c.title}`} onClick={() => setEditing(copyDetails(c))}>
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                      {c.status === 'scheduled' && new Date(c.startTime) > new Date() && (
                        <>
                          <button className="btn-ghost px-2" title="Edit" onClick={() => setEditing(c)}>
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button className="btn-ghost px-2 text-red-600" title="Cancel class" onClick={() => setCancelTarget(c)}>
                            <Ban className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?._id ? 'Edit class' : 'New class'} wide>
        {editing && <ClassForm initial={editing} onClose={() => setEditing(null)} onSaved={load} />}
      </Modal>

      <Modal open={Boolean(attendees)} onClose={() => setAttendees(null)} title={`Attendees: ${attendees?.class.title || ''}`}>
        {attendees &&
          (attendees.bookings.length === 0 ? (
            <p className="text-sm text-muted">No bookings yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {attendees.bookings.map((b) => (
                <li key={b._id} className="flex items-center gap-3 py-3">
                  <Avatar src={b.user?.avatar} name={b.user?.name} size="h-9 w-9" />
                  <div className="flex-1 text-sm">
                    <p className="font-medium">{b.user?.name}</p>
                    <p className="text-muted">{b.user?.email}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          ))}
      </Modal>

      <Modal open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Cancel this class?">
        {cancelTarget && (
          <>
            <p className="text-sm text-ink-700">
              <b>{cancelTarget.title}</b> on {formatDateTime(cancelTarget.startTime)}.
              {cancelTarget.bookedCount > 0 && ` ${cancelTarget.bookedCount} member(s) will be emailed and fully refunded.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setCancelTarget(null)}>
                Keep class
              </button>
              <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={confirmCancel}>
                Cancel class
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
