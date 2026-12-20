import User from '../models/User.js';
import TrainerProfile from '../models/TrainerProfile.js';
import { signToken } from '../middleware/auth.js';
import HttpError, { pick } from '../utils/httpError.js';
import { storeFile } from '../services/media.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function authPayload(user) {
  const payload = { token: signToken(user), user };
  if (user.role === 'trainer') {
    const profile = await TrainerProfile.findOne({ user: user._id }).select('_id');
    payload.trainerProfileId = profile?._id;
  }
  return payload;
}

export async function register(req, res) {
  const { name, email, password, role, phone } = req.body;
  if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email');
  if (typeof password !== 'string' || password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  if (await User.exists({ email: email.toLowerCase() })) throw new HttpError(409, 'An account with this email already exists');

  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: role === 'trainer' ? 'trainer' : 'user',
  });
  if (user.role === 'trainer') await TrainerProfile.create({ user: user._id });

  res.status(201).json(await authPayload(user));
}

export async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Email and password are required');
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(String(password)))) throw new HttpError(401, 'Invalid email or password');
  res.json(await authPayload(user));
}

export async function me(req, res) {
  res.json(await authPayload(req.user));
}

export async function updateMe(req, res) {
  const updates = pick(req.body, ['name', 'phone', 'avatar', 'fitnessGoals']);
  Object.assign(req.user, updates);
  if (req.body.preferences) {
    const prefs = pick(req.body.preferences, [
      'classTypes',
      'preferredTime',
      'maxDuration',
      'level',
      'weeklyGoal',
      'notifyEmail',
      'notifySms',
    ]);
    if (prefs.maxDuration === '' || prefs.maxDuration === null) prefs.maxDuration = undefined;
    for (const [key, value] of Object.entries(prefs)) req.user.set(`preferences.${key}`, value);
  }
  await req.user.save();
  res.json({ user: req.user });
}

/** POST /api/users/me/avatar  multipart: file (JPG, PNG or WebP, up to 5 MB). Members and trainers. */
export async function uploadAvatar(req, res) {
  if (!req.file) throw new HttpError(400, 'Choose a photo to upload');
  let url;
  try {
    url = await storeFile(req.file, req, { avatar: true });
  } catch (err) {
    console.error('Avatar upload failed:', err.message);
    throw new HttpError(502, 'We could not save that photo. Please try another one.');
  }
  req.user.avatar = url;
  await req.user.save();
  res.status(201).json({ url, user: req.user });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(String(currentPassword || '')))) throw new HttpError(400, 'Current password is incorrect');
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated' });
}
