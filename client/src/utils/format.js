import { Activity, Bike, Dumbbell, Flower2, HeartPulse, Music, Target, Zap } from 'lucide-react';

export const CLASS_TYPES =['yoga', 'strength', 'cardio', 'hiit', 'pilates', 'zumba', 'boxing', 'cycling'];
export const GOALS = ['weight_loss', 'muscle_gain', 'flexibility', 'endurance', 'stress_relief', 'general_fitness'];
export const LEVELS = ['beginner', 'intermediate', 'advanced', 'all'];
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Class-type palette. Each type has one icon and one hue, used as:
 *  - `soft`:  tinted background + dark text (badges, icon tiles) — passes 4.5:1
 *  - `dot`:   solid swatch for small markers
 */
export const TYPE_META = {
  yoga: { label: 'Yoga', icon: Flower2, soft: 'bg-violet-100 text-violet-800', photo: '1544367567-0f2fcb009e0b', dot: 'bg-violet-500' },
  strength: { label: 'Strength', icon: Dumbbell, soft: 'bg-orange-100 text-orange-800', photo: '1517836357463-d25dfeac3438', dot: 'bg-orange-500' },
  cardio: { label: 'Cardio', icon: HeartPulse, soft: 'bg-rose-100 text-rose-800', photo: '1538805060514-97d9cc17730c', dot: 'bg-rose-500' },
  hiit: { label: 'HIIT', icon: Zap, soft: 'bg-amber-100 text-amber-900', photo: '1599058917212-d750089bc07e', dot: 'bg-amber-500' },
  pilates: { label: 'Pilates', icon: Activity, soft: 'bg-sky-100 text-sky-800', photo: '1518611012118-696072aa579a', dot: 'bg-sky-500' },
  zumba: { label: 'Zumba', icon: Music, soft: 'bg-fuchsia-100 text-fuchsia-800', photo: '1518310383802-640c2de311b2', dot: 'bg-fuchsia-500' },
  boxing: { label: 'Boxing', icon: Target, soft: 'bg-red-100 text-red-800', photo: '1549719386-74dfcbf7dbed', dot: 'bg-red-500' },
  cycling: { label: 'Cycling', icon: Bike, soft: 'bg-teal-100 text-teal-800', photo: '1540497077202-7c8a3999166f', dot: 'bg-teal-500' },
};

/** Unsplash photo URL (hotlinking is how Unsplash asks to be used). */
export const unsplash = (id, w = 800) => `https://images.unsplash.com/photo-${id}?w=${w}&q=70&auto=format&fit=crop`;

/** A real photo for a class type, sized for where it is shown. */
export const typePhoto = (type, w = 800) => unsplash(TYPE_META[type]?.photo || '1517836357463-d25dfeac3438', w);

export const typeMeta = (type) => TYPE_META[type] || { label: labelize(type || ''), icon: Activity, soft: 'bg-zinc-100 text-zinc-800', dot: 'bg-zinc-500' };

export const labelize = (s = '') => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const money = (n) => (Number(n) === 0 ? 'Free' : `₹${Number(n).toLocaleString('en-IN')}`);

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export const formatTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export const formatDateTime = (d) => `${formatDate(d)}, ${formatTime(d)}`;

export const timeAgo = (d) => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [name, secs] of units) {
    const n = Math.floor(s / secs);
    if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
  }
  return 'just now';
};

/** "2026-12-14T07:30" value for <input type="datetime-local"> in the browser's timezone */
export const toLocalInput = (d) => {
  const date = new Date(d);
  const off = date.getTimezoneOffset();
  return new Date(date.getTime() - off * 60000).toISOString().slice(0, 16);
};

// Status = soft background + dark text + a dot, so meaning never relies on color alone (the label is always shown)
export const STATUS_STYLES = {
  confirmed: { className: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-500' },
  pending_payment: { className: 'bg-amber-50 text-amber-900 ring-amber-200', dot: 'bg-amber-500' },
  cancelled: { className: 'bg-zinc-100 text-zinc-700 ring-zinc-200', dot: 'bg-zinc-400' },
  completed: { className: 'bg-sky-50 text-sky-800 ring-sky-200', dot: 'bg-sky-500' },
  scheduled: { className: 'bg-emerald-50 text-emerald-800 ring-emerald-200', dot: 'bg-emerald-500' },
};

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/** "Today", "Tomorrow" or "Mon 14 Dec" */
export const dayLabel = (d) => {
  const diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return formatDate(d);
};

/** "in 3 h", "in 2 days" */
export const timeUntil = (d) => {
  const mins = Math.round((new Date(d) - Date.now()) / 60000);
  if (mins < 60) return `in ${Math.max(mins, 0)} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `in ${hours} h`;
  const days = Math.round(hours / 24);
  return `in ${days} day${days > 1 ? 's' : ''}`;
};

/** YYYY-MM-DD in the browser's timezone */
export const toDateKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const isYouTube = (url) => /youtube\.com|youtu\.be/.test(url);
export const youTubeEmbed = (url) => {
  const m = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : url;
};
