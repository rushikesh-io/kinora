import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, MapPin, GraduationCap, MessageSquareQuote, CornerDownRight } from 'lucide-react';
import api, { errMsg } from '../api/client';
import ClassCard from '../components/ClassCard';
import { Avatar, EmptyState, PageLoader, Stars, TypeBadge } from '../components/ui';
import { isYouTube, youTubeEmbed, timeAgo, typePhoto } from '../utils/format';

export default function TrainerDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(null);

  useEffect(() => {
    api
      .get(`/trainers/${id}`)
      .then(({ data: d }) => setData(d))
      .catch((err) => setError(errMsg(err)));
  }, [id]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-12"><EmptyState icon="😕" title="Trainer not found">{error}</EmptyState></div>;
  if (!data) return <PageLoader />;

  const { trainer, classes, reviews, ratingBreakdown } = data;
  const user = trainer.user;
  const breakdown = Object.fromEntries(ratingBreakdown.map((r) => [r._id, r.count]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/trainers" className="inline-flex min-h-10 items-center text-sm font-semibold text-muted hover:text-ink">
        ← All trainers
      </Link>

      {/* Header */}
      <div className="card mt-2 overflow-hidden p-0">
        <div className="relative h-36 bg-sage-200 sm:h-52" aria-hidden="true">
          {(trainer.photos?.[1] || trainer.specializations?.[0]) && (
            <img src={trainer.photos?.[1] || typePhoto(trainer.specializations[0], 1200)} alt="" className="h-full w-full object-cover animate-fade" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-ink/40 to-transparent" />
        </div>
      <div className="flex flex-col gap-6 px-6 pb-6 md:flex-row md:items-end">
        <Avatar src={user.avatar || trainer.photos?.[0]} name={user.name} size="h-28 w-28" className="-mt-14 ring-4 ring-surface sm:-mt-16" />
        <div className="flex-1">
          <h1 className="text-3xl font-semibold sm:text-4xl">{user.name}</h1>
          <p className="text-muted">{trainer.headline}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-700">
            <Stars value={trainer.ratingAvg} showValue count={trainer.ratingCount} />
            {trainer.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4" /> {trainer.city}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Award className="h-4 w-4" /> {trainer.experienceYears} years experience
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {trainer.specializations.map((s) => (
              <TypeBadge key={s} type={s} />
            ))}
          </div>
        </div>
        <a href="#classes" className="btn-primary self-start md:self-end">
          See classes ({classes.length})
        </a>
      </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {trainer.introMessage && (
            <div className="card flex gap-3 border-coral-200 bg-coral-50 p-5">
              <MessageSquareQuote className="h-6 w-6 shrink-0 text-ink" />
              <p className="italic text-ink">“{trainer.introMessage}”</p>
            </div>
          )}

          {trainer.bio && (
            <div className="card p-6">
              <h2 className="mb-2 font-semibold">About</h2>
              <p className="whitespace-pre-line text-ink-700">{trainer.bio}</p>
            </div>
          )}

          {(trainer.photos.length > 0 || trainer.videos.length > 0) && (
            <div className="card p-6">
              <h2 className="mb-4 font-semibold">Photos & videos</h2>
              {trainer.videos.length > 0 && (
                <div className="mb-4 grid gap-4 sm:grid-cols-2">
                  {trainer.videos.map((v) =>
                    isYouTube(v) ? (
                      <iframe key={v} src={youTubeEmbed(v)} title="Trainer video" className="aspect-video w-full rounded-lg" allowFullScreen />
                    ) : (
                      <video key={v} src={v} controls className="aspect-video w-full rounded-lg bg-black" />
                    )
                  )}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                {trainer.photos.map((p) => (
                  <button key={p} onClick={() => setPhoto(p)} className="overflow-hidden rounded-lg">
                    <img src={p} alt="" className="aspect-square w-full object-cover transition hover:scale-105" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div id="classes" className="scroll-mt-20">
            <h2 className="mb-4 text-xl font-semibold">Upcoming classes</h2>
            {classes.length === 0 ? (
              <EmptyState title="No upcoming classes">Check back soon, new classes are added every week.</EmptyState>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {classes.map((c) => (
                  <ClassCard key={c._id} cls={{ ...c, trainer: null }} />
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-6">
          {(trainer.qualifications.length > 0 || trainer.expertise.length > 0) && (
            <div className="card p-6">
              {trainer.qualifications.length > 0 && (
                <>
                  <h2 className="mb-3 font-semibold">Qualifications</h2>
                  <ul className="space-y-2">
                    {trainer.qualifications.map((q) => (
                      <li key={q} className="flex gap-2 text-sm text-ink-700">
                        <GraduationCap className="h-4 w-4 shrink-0 text-ink" /> {q}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {trainer.expertise.length > 0 && (
                <>
                  <h2 className="mb-3 mt-5 font-semibold">Areas of expertise</h2>
                  <div className="flex flex-wrap gap-2">
                    {trainer.expertise.map((e) => (
                      <span key={e} className="chip bg-canvas text-ink-700">
                        {e}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="card p-6">
            <h2 className="font-semibold">Reviews</h2>
            <div className="mt-3 flex items-center gap-3">
              <span className="text-4xl font-bold">{trainer.ratingAvg ? trainer.ratingAvg.toFixed(1) : '–'}</span>
              <div>
                <Stars value={trainer.ratingAvg} />
                <p className="text-sm text-muted">{trainer.ratingCount} reviews</p>
              </div>
            </div>
            <div className="mt-4 space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = breakdown[star] || 0;
                const pct = trainer.ratingCount ? (count / trainer.ratingCount) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-xs text-ink-700">
                    <span className="w-6">{star}★</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-6 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Review list */}
      <section className="mt-8">
        <h2 className="mb-4 text-xl font-semibold">What members say</h2>
        {reviews.length === 0 ? (
          <EmptyState icon="💬" title="No reviews yet">Reviews appear after members complete a class.</EmptyState>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <div key={r._id} className="card p-5">
                <div className="flex items-center gap-3">
                  <Avatar src={r.user?.avatar} name={r.user?.name} size="h-9 w-9" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{r.user?.name}</p>
                    <p className="text-xs text-muted">
                      {r.fitnessClass?.title} · {timeAgo(r.createdAt)}
                    </p>
                  </div>
                  <Stars value={r.rating} size="h-3.5 w-3.5" />
                </div>
                {r.comment && <p className="mt-3 text-sm text-ink-700">{r.comment}</p>}
                {r.response?.text && (
                  <div className="mt-3 flex gap-2 rounded-lg bg-canvas p-3 text-sm">
                    <CornerDownRight className="h-4 w-4 shrink-0 text-muted" />
                    <div>
                      <p className="text-xs font-semibold text-ink-700">Response from {user.name.split(' ')[0]}</p>
                      <p className="text-ink-700">{r.response.text}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {photo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setPhoto(null)}>
          <img src={photo} alt="" className="max-h-[85vh] max-w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}
