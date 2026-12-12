import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, Copy } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { PageLoader } from '../../components/ui';
import { DAYS } from '../../utils/format';

// Display Monday first
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export default function TrainerAvailability() {
  const [slots, setSlots] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/trainers/me/profile')
      .then(({ data }) => setSlots(data.trainer.availability))
      .catch((err) => toast.error(errMsg(err)));
  }, []);

  if (!slots) return <PageLoader />;

  const daySlots = (day) => slots.map((s, i) => ({ ...s, i })).filter((s) => s.day === day);
  const add = (day) => setSlots([...slots, { day, start: '09:00', end: '12:00' }]);
  const remove = (i) => setSlots(slots.filter((_, idx) => idx !== i));
  const change = (i, key, value) => setSlots(slots.map((s, idx) => (idx === i ? { ...s, [key]: value } : s)));
  const copyToWeekdays = (day) => {
    const source = slots.filter((s) => s.day === day);
    const others = slots.filter((s) => s.day === day || ![1, 2, 3, 4, 5].includes(s.day));
    const copies = [1, 2, 3, 4, 5].filter((d) => d !== day).flatMap((d) => source.map((s) => ({ ...s, day: d })));
    setSlots([...others, ...copies]);
    toast.success('Copied to Monday–Friday');
  };

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api.put('/trainers/me/availability', { availability: slots });
      setSlots(data.availability);
      toast.success('Availability saved');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <p className="mb-5 text-sm text-muted">
        Set the weekly hours when you can teach. New classes must start and end inside one of these windows. Leave every day empty
        to allow any time.
      </p>
      <div className="card divide-y divide-line">
        {ORDER.map((day) => {
          const list = daySlots(day);
          return (
            <div key={day} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
              <div className="w-28 pt-2 font-medium">{DAYS[day]}</div>
              <div className="flex-1 space-y-2">
                {list.length === 0 && <p className="pt-2 text-sm text-muted">Unavailable</p>}
                {list.map((s) => (
                  <div key={s.i} className="flex items-center gap-2">
                    <input type="time" className="input w-32" value={s.start} onChange={(e) => change(s.i, 'start', e.target.value)} aria-label="Start time" />
                    <span className="text-muted">to</span>
                    <input type="time" className="input w-32" value={s.end} onChange={(e) => change(s.i, 'end', e.target.value)} aria-label="End time" />
                    <button className="btn-ghost px-2 text-muted" onClick={() => remove(s.i)} aria-label="Remove slot">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-1">
                <button className="btn-ghost px-2" onClick={() => add(day)} title="Add time window">
                  <Plus className="h-4 w-4" />
                </button>
                {list.length > 0 && [1, 2, 3, 4, 5].includes(day) && (
                  <button className="btn-ghost px-2" onClick={() => copyToWeekdays(day)} title="Copy to all weekdays">
                    <Copy className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex justify-end">
        <button className="btn-primary px-6" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save availability'}
        </button>
      </div>
    </div>
  );
}
