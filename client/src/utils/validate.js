/**
 * Form rules. Each validator takes the form's values and returns { fieldName: message }
 * for the fields that are wrong. The API checks the same things again; these exist so the
 * person sees the problem next to the field, before anything is sent.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const blank = (v) => String(v ?? '').trim() === '';

const emailError = (v) => {
  if (blank(v)) return 'Enter your email address';
  return EMAIL_RE.test(v.trim()) ? undefined : 'Enter a valid email, like name@example.com';
};

const nameError = (v) => {
  if (blank(v)) return 'Enter your name';
  return v.trim().length < 2 ? 'Name must be at least 2 characters' : undefined;
};

/** Optional: only checked when something was typed. */
const phoneError = (v) => {
  if (blank(v)) return undefined;
  const digits = v.replace(/\D/g, '').length;
  const ok = /^\+?[\d\s()-]+$/.test(v.trim()) && digits >= 10 && digits <= 15;
  return ok ? undefined : 'Enter 10 to 15 digits, like +91 98765 43210';
};

const newPasswordError = (v) => {
  if (!v) return 'Choose a password';
  return v.length < 6 ? `Use at least 6 characters (${v.length} so far)` : undefined;
};

export const urlError = (v) =>
  /^https?:\/\/\S+\.\S+/.test(String(v).trim()) ? undefined : 'Enter a full link starting with https://';

const wholeNumberError = (v, min, max, label) => {
  const n = Number(v);
  if (blank(v)) return `Enter ${label}`;
  if (!Number.isInteger(n)) return 'Use a whole number';
  if (n < min) return `Must be ${min} or more`;
  if (n > max) return `Must be ${max} or less`;
  return undefined;
};

export const validateLogin = (f) => ({
  email: emailError(f.email),
  password: f.password ? undefined : 'Enter your password',
});

export const validateRegister = (f) => ({
  name: nameError(f.name),
  email: emailError(f.email),
  phone: phoneError(f.phone),
  password: newPasswordError(f.password),
});

export const validateProfile = (f) => ({
  name: nameError(f.name),
  phone: blank(f.phone) && f.preferences?.notifySms ? 'Add a phone number to get SMS reminders' : phoneError(f.phone),
});

export const validatePasswordChange = (f) => ({
  currentPassword: f.currentPassword ? undefined : 'Enter your current password',
  newPassword:
    newPasswordError(f.newPassword) ||
    (f.newPassword === f.currentPassword ? 'The new password must be different from the current one' : undefined),
});

export const validateTrainerProfile = (f) => ({
  name: nameError(f.name),
  phone: phoneError(f.phone),
  experienceYears: wholeNumberError(f.experienceYears, 0, 60, 'your years of experience'),
});

const titleError = (v) => {
  if (blank(v)) return 'Give your class a title';
  return v.trim().length < 3 ? 'Title must be at least 3 characters' : undefined;
};

const startTimeError = (v) => {
  const start = new Date(v);
  if (blank(v) || Number.isNaN(start.getTime())) return 'Pick a date and time';
  return start <= new Date() ? 'Pick a time in the future' : undefined;
};

/** `bookedCount` is passed when editing: capacity cannot drop below the seats already booked. */
const capacityError = (v, bookedCount) => {
  if (!blank(v) && Number(v) < bookedCount) return `${bookedCount} seat${bookedCount === 1 ? ' is' : 's are'} already booked`;
  return wholeNumberError(v, 1, 200, 'how many people can join');
};

export const validateClass = (f, { bookedCount = 0 } = {}) => ({
  title: titleError(f.title),
  startTime: startTimeError(f.startTime),
  capacity: capacityError(f.capacity, bookedCount),
  price: wholeNumberError(f.price, 0, 100000, 'a price, or 0 for a free class'),
  location: f.mode === 'in_person' && blank(f.location) ? 'Enter the address for an in-person class' : undefined,
});
