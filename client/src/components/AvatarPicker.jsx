import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, Trash2 } from 'lucide-react';
import { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Avatar, Field, Spinner } from './ui';
import { urlError } from '../utils/validate';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_MB = 5;

/** Profile photo for members and trainers: upload a file, paste a link, or remove it. Saved right away. */
export default function AvatarPicker({ value, name, onChange }) {
  const { uploadAvatar, updateProfile } = useAuth();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState('');

  const run = async (save, message) => {
    setBusy(true);
    setError('');
    try {
      const user = await save();
      onChange(user.avatar || '');
      toast.success(message);
      return true;
    } catch (err) {
      setError(errMsg(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setError('Use a JPG, PNG or WebP photo');
    } else if (file.size > MAX_MB * 1024 * 1024) {
      setError(`That photo is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_MB} MB.`);
    } else {
      run(() => uploadAvatar(file), 'Profile photo updated');
    }
  };

  const saveLink = async () => {
    const problem = urlError(link);
    if (problem) {
      setError(problem);
      return;
    }
    if (await run(() => updateProfile({ avatar: link.trim() }), 'Profile photo updated')) {
      setLink('');
      setLinkOpen(false);
    }
  };

  return (
    <div>
      <span className="label">Profile photo</span>
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <Avatar src={value} name={name} size="h-20 w-20" />
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-surface/70">
              <Spinner className="h-5 w-5" />
            </span>
          )}
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
              <Camera className="h-4 w-4" /> {busy ? 'Saving…' : value ? 'Change photo' : 'Upload photo'}
            </button>
            {value && (
              <button type="button" className="btn-ghost" disabled={busy} onClick={() => run(() => updateProfile({ avatar: '' }), 'Profile photo removed')}>
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">
            JPG, PNG or WebP, up to {MAX_MB} MB.{' '}
            <button type="button" className="font-semibold text-ink underline" aria-expanded={linkOpen} onClick={() => setLinkOpen(!linkOpen)}>
              Use a link instead
            </button>
          </p>
          <input ref={fileRef} type="file" accept={TYPES.join(',')} className="hidden" aria-label="Choose a profile photo" onChange={pickFile} />
        </div>
      </div>
      {linkOpen && (
        <div className="mt-3 flex items-end gap-2">
          <div className="flex-1">
            <Field label="Photo link">
              <input
                className="input"
                inputMode="url"
                placeholder="https://…"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    saveLink();
                  }
                }}
              />
            </Field>
          </div>
          <button type="button" className="btn-secondary" disabled={busy} onClick={saveLink}>
            Use link
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
