import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CornerDownRight } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { Avatar, EmptyState, PageLoader, Stars } from '../../components/ui';
import { timeAgo } from '../../utils/format';

function ReviewItem({ review, onUpdated }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(review.response?.text || '');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch(`/reviews/${review._id}/respond`, { text });
      onUpdated(data.review);
      setOpen(false);
      toast.success('Response posted');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card p-5">
      <div className="flex items-center gap-3">
        <Avatar src={review.user?.avatar} name={review.user?.name} size="h-9 w-9" />
        <div className="flex-1">
          <p className="text-sm font-semibold">{review.user?.name}</p>
          <p className="text-xs text-muted">
            {review.fitnessClass?.title} · {timeAgo(review.createdAt)}
          </p>
        </div>
        <Stars value={review.rating} size="h-4 w-4" />
      </div>
      {review.comment && <p className="mt-3 text-sm text-ink-700">{review.comment}</p>}

      {review.response?.text && !open && (
        <div className="mt-3 flex gap-2 rounded-lg bg-canvas p-3 text-sm">
          <CornerDownRight className="h-4 w-4 shrink-0 text-muted" />
          <div className="flex-1">
            <p className="text-xs font-semibold text-ink-700">Your response</p>
            <p className="text-ink-700">{review.response.text}</p>
          </div>
          <button className="text-xs text-ink hover:underline" onClick={() => setOpen(true)}>
            Edit
          </button>
        </div>
      )}

      {!review.response?.text && !open && (
        <button className="btn-secondary mt-3" onClick={() => setOpen(true)}>
          Reply
        </button>
      )}

      {open && (
        <form onSubmit={submit} className="mt-3 space-y-2">
          <textarea className="input min-h-20" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Thank the member, or explain what you'll improve…" required />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn-primary" disabled={saving}>
              {saving ? 'Posting…' : 'Post response'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function TrainerReviews() {
  const [reviews, setReviews] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api
      .get('/reviews/me/received')
      .then(({ data }) => setReviews(data.reviews))
      .catch((err) => {
        toast.error(errMsg(err));
        setReviews([]);
      });
  }, []);

  if (!reviews) return <PageLoader />;
  if (reviews.length === 0) return <EmptyState icon="💬" title="No reviews yet">Members can review you after they complete one of your classes.</EmptyState>;

  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  const shown = reviews.filter((r) => (filter === 'unanswered' ? !r.response?.text : filter === 'low' ? r.rating <= 3 : true));

  return (
    <div className="max-w-3xl">
      <div className="card mb-5 flex flex-wrap items-center gap-6 p-5">
        <div>
          <p className="text-3xl font-bold">{avg.toFixed(1)}</p>
          <Stars value={avg} />
        </div>
        <p className="text-sm text-muted">
          {reviews.length} reviews · {reviews.filter((r) => !r.response?.text).length} awaiting your reply
        </p>
        <select className="input ml-auto w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All reviews</option>
          <option value="unanswered">Needs a reply</option>
          <option value="low">3★ and below</option>
        </select>
      </div>
      <div className="space-y-4">
        {shown.map((r) => (
          <ReviewItem key={r._id} review={r} onUpdated={(updated) => setReviews((list) => list.map((x) => (x._id === updated._id ? updated : x)))} />
        ))}
        {shown.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
      </div>
    </div>
  );
}
