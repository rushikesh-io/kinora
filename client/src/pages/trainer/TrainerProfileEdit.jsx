import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Upload, X, Link as LinkIcon } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Field, PageLoader, Spinner } from '../../components/ui';
import AvatarPicker from '../../components/AvatarPicker';
import useValidation from '../../hooks/useValidation';
import { urlError, validateTrainerProfile } from '../../utils/validate';
import { CLASS_TYPES, isYouTube, typeMeta, youTubeEmbed } from '../../utils/format';

function ListEditor({ label, items, onChange, placeholder }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setDraft('');
  };
  return (
    <div>
      <span className="label">{label}</span>
      <div className="mb-2 flex flex-wrap gap-2">
        {items.map((it) => (
          <span key={it} className="chip gap-1 bg-canvas py-1 text-ink-700">
            {it}
            <button type="button" onClick={() => onChange(items.filter((x) => x !== it))} aria-label={`Remove ${it}`}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          className="input"
          value={draft}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn-secondary" onClick={add}>
          Add
        </button>
      </div>
    </div>
  );
}

export default function TrainerProfileEdit() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState(null);
  const [account, setAccount] = useState({ name: user.name, avatar: user.avatar || '', phone: user.phone || '' });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaError, setMediaError] = useState('');
  const v = useValidation({ ...account, experienceYears: form?.experienceYears }, validateTrainerProfile);
  const fileRef = useRef(null);

  useEffect(() => {
    api
      .get('/trainers/me/profile')
      .then(({ data }) => setForm(data.trainer))
      .catch((err) => toast.error(errMsg(err)));
  }, []);

  if (!form) return <PageLoader />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    if (!v.check(e.currentTarget)) return;
    setSaving(true);
    try {
      const fields = ['headline', 'bio', 'introMessage', 'qualifications', 'expertise', 'specializations', 'experienceYears', 'city', 'photos', 'videos'];
      const payload = Object.fromEntries(fields.map((f) => [f, form[f]]));
      const [{ data }] = await Promise.all([api.put('/trainers/me/profile', payload), updateProfile(account)]);
      setForm(data.trainer);
      toast.success('Profile saved');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError('');
    if (file.size > 50 * 1024 * 1024) {
      e.target.value = '';
      setMediaError('Files must be under 50 MB');
      return;
    }
    const body = new FormData();
    body.append('file', file);
    setUploading(true);
    try {
      const { data } = await api.post('/trainers/me/media', body);
      setForm((f) => ({ ...f, photos: data.trainer.photos, videos: data.trainer.videos }));
      toast.success(`${data.kind === 'videos' ? 'Video' : 'Photo'} uploaded`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addUrl = () => {
    const url = mediaUrl.trim();
    const problem = urlError(url);
    setMediaError(problem || '');
    if (problem) return;
    const isVideo = isYouTube(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url);
    setForm((f) => (isVideo ? { ...f, videos: [...f.videos, url] } : { ...f, photos: [...f.photos, url] }));
    setMediaUrl('');
  };

  const removeMedia = (url) => setForm((f) => ({ ...f, photos: f.photos.filter((p) => p !== url), videos: f.videos.filter((v) => v !== url) }));

  return (
    <form noValidate onSubmit={save} className="max-w-3xl space-y-6">
      <section className="card space-y-4 p-6">
        <h2 className="font-semibold">Basics</h2>
        <AvatarPicker value={account.avatar} name={account.name} onChange={(avatar) => setAccount((a) => ({ ...a, avatar }))} />
        <Field label="Display name" error={v.error('name')}>
          <input {...v.bind('name')} className="input" value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} />
        </Field>
        <Field label="Headline" hint="One line that appears under your name.">
          <input className="input" maxLength={120} value={form.headline || ''} onChange={set('headline')} placeholder="e.g. Certified yoga coach for beginners" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="City">
            <input className="input" value={form.city || ''} onChange={set('city')} />
          </Field>
          <Field label="Years of experience" error={v.error('experienceYears')}>
            <input type="number" {...v.bind('experienceYears')} min={0} max={60} className="input" value={form.experienceYears} onChange={set('experienceYears')} />
          </Field>
          <Field label="Phone" error={v.error('phone')}>
            <input type="tel" {...v.bind('phone')} className="input" value={account.phone} onChange={(e) => setAccount({ ...account, phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Intro message" hint="A short, friendly hello shown at the top of your profile.">
          <textarea className="input min-h-20" maxLength={500} value={form.introMessage || ''} onChange={set('introMessage')} />
        </Field>
        <Field label="Bio">
          <textarea className="input min-h-32" maxLength={2000} value={form.bio || ''} onChange={set('bio')} />
        </Field>
      </section>

      <section className="card space-y-5 p-6">
        <h2 className="font-semibold">Expertise</h2>
        <div>
          <span className="label">Specializations (class types you teach)</span>
          <div className="flex flex-wrap gap-2">
            {CLASS_TYPES.map((t) => {
              const active = form.specializations.includes(t);
              const Icon = typeMeta(t).icon;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setForm({ ...form, specializations: active ? form.specializations.filter((s) => s !== t) : [...form.specializations, t] })}
                  className={active ? 'chip-toggle-on' : 'chip-toggle'}
                >
                  <Icon className="h-4 w-4" /> {typeMeta(t).label}
                </button>
              );
            })}
          </div>
        </div>
        <ListEditor label="Qualifications & certifications" items={form.qualifications} onChange={(v) => setForm({ ...form, qualifications: v })} placeholder="e.g. ACE Certified Personal Trainer" />
        <ListEditor label="Areas of expertise" items={form.expertise} onChange={(v) => setForm({ ...form, expertise: v })} placeholder="e.g. Weight loss" />
      </section>

      <section className="card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Photos & videos</h2>
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />} Upload file
          </button>
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={upload} />
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <LinkIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-9" aria-label="Image or video link" aria-invalid={Boolean(mediaError)} placeholder="Or paste an image / YouTube / video URL" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} />
          </div>
          <button type="button" className="btn-secondary" onClick={addUrl}>
            Add
          </button>
        </div>
        {mediaError && (
          <p role="alert" className="field-error">
            {mediaError}
          </p>
        )}
        {form.photos.length + form.videos.length === 0 ? (
          <p className="text-sm text-muted">Profiles with photos and an intro video get more bookings.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {form.photos.map((p) => (
              <div key={p} className="group relative">
                <img src={p} alt="" className="aspect-square w-full rounded-lg object-cover" />
                <button type="button" onClick={() => removeMedia(p)} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white" aria-label="Remove photo">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {form.videos.map((v) => (
              <div key={v} className="relative col-span-2">
                {isYouTube(v) ? (
                  <iframe src={youTubeEmbed(v)} title="video" className="aspect-video w-full rounded-lg" />
                ) : (
                  <video src={v} controls className="aspect-video w-full rounded-lg bg-black" />
                )}
                <button type="button" onClick={() => removeMedia(v)} className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white" aria-label="Remove video">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="text-xs text-muted">Uploads are saved right away. Click “Save profile” to keep pasted links and removals.</p>
      </section>

      <div className="flex justify-end">
        <button className="btn-primary px-6" disabled={saving}>
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </div>
    </form>
  );
}
