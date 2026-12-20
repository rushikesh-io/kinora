import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { errMsg } from '../api/client';
import { Modal, StarInput } from './ui';

export default function ReviewModal({ booking, onClose, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMissing(!rating);
    if (!rating) return;
    setSaving(true);
    try {
      await api.post('/reviews', { bookingId: booking._id, rating, comment });
      toast.success('Thanks for your feedback!');
      onDone?.();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const cls = booking?.fitnessClass;
  return (
    <Modal open={Boolean(booking)} onClose={onClose} title="Rate your class">
      {cls && (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-ink-700">
            How was <b>{cls.title}</b> with <b>{cls.trainer?.name || 'your trainer'}</b>?
          </p>
          <div>
            <StarInput value={rating} onChange={setRating} />
            {missing && !rating && (
              <p role="alert" className="field-error">
                Pick a star rating
              </p>
            )}
          </div>
          <textarea
            className="input min-h-28"
            placeholder="What did you like? What could be better?"
            value={comment}
            maxLength={1000}
            onChange={(e) => setComment(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Later
            </button>
            <button className="btn-primary" disabled={saving}>
              {saving ? 'Submitting…' : 'Submit review'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
