import mongoose from 'mongoose';
import TrainerProfile from '../models/TrainerProfile.js';
import FitnessClass from '../models/FitnessClass.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import HttpError, { pick } from '../utils/httpError.js';
import { toMinutes } from '../utils/time.js';
import { storeFile } from '../services/media.js';

const USER_PUBLIC = 'name avatar';

/** GET /api/trainers?q=&specialization=&minRating=&sort=rating|experience|reviews */
export async function listTrainers(req, res) {
  const { q, specialization, minRating, sort = 'rating' } = req.query;
  const match = {};
  if (specialization) match.specializations = { $in: String(specialization).split(',') };
  if (minRating) match.ratingAvg = { $gte: Number(minRating) };

  const sortBy = { rating: { ratingAvg: -1, ratingCount: -1 }, experience: { experienceYears: -1 }, reviews: { ratingCount: -1 } }[sort] || { ratingAvg: -1 };

  const pipeline = [
    { $match: match },
    { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'user', pipeline: [{ $project: { name: 1, avatar: 1 } }] } },
    { $unwind: '$user' },
  ];
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    pipeline.push({ $match: { $or: [{ 'user.name': rx }, { headline: rx }, { expertise: rx }, { city: rx }] } });
  }
  pipeline.push({ $sort: sortBy }, { $project: { availability: 0, videos: 0 } });

  res.json({ trainers: await TrainerProfile.aggregate(pipeline) });
}

/** GET /api/trainers/:id  (trainer profile id) */
export async function getTrainer(req, res) {
  const profile = await TrainerProfile.findById(req.params.id).populate('user', USER_PUBLIC);
  if (!profile) throw new HttpError(404, 'Trainer not found');

  const [classes, reviews, ratingBreakdown] = await Promise.all([
    FitnessClass.find({ trainer: profile.user._id, status: 'scheduled', startTime: { $gt: new Date() } })
      .sort({ startTime: 1 })
      .limit(20),
    Review.find({ trainer: profile.user._id }).sort({ createdAt: -1 }).limit(30).populate('user', USER_PUBLIC).populate('fitnessClass', 'title type'),
    Review.aggregate([
      { $match: { trainer: profile.user._id } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  res.json({ trainer: profile, classes, reviews, ratingBreakdown });
}

async function myProfile(userId) {
  const profile = await TrainerProfile.findOne({ user: userId }).populate('user', 'name avatar email phone');
  if (!profile) throw new HttpError(404, 'Trainer profile not found');
  return profile;
}

export async function getMyProfile(req, res) {
  res.json({ trainer: await myProfile(req.user._id) });
}

/** PUT /api/trainers/me/profile */
export async function updateMyProfile(req, res) {
  const profile = await myProfile(req.user._id);
  const fields = pick(req.body, [
    'headline',
    'bio',
    'introMessage',
    'qualifications',
    'expertise',
    'specializations',
    'experienceYears',
    'city',
    'photos',
    'videos',
  ]);
  for (const listField of ['qualifications', 'expertise', 'photos', 'videos']) {
    if (Array.isArray(fields[listField])) fields[listField] = fields[listField].map((s) => String(s).trim()).filter(Boolean);
  }
  Object.assign(profile, fields);
  await profile.save();
  res.json({ trainer: profile });
}

/** PUT /api/trainers/me/availability  body: { availability: [{ day, start, end }] } */
export async function updateAvailability(req, res) {
  const slots = Array.isArray(req.body.availability) ? req.body.availability : [];
  for (const slot of slots) {
    if (!(slot.day >= 0 && slot.day <= 6)) throw new HttpError(400, 'Each slot needs a day between 0 (Sun) and 6 (Sat)');
    if (!/^\d{2}:\d{2}$/.test(slot.start || '') || !/^\d{2}:\d{2}$/.test(slot.end || '')) throw new HttpError(400, 'Times must be HH:MM');
    if (toMinutes(slot.start) >= toMinutes(slot.end)) throw new HttpError(400, 'Each slot must end after it starts');
  }
  // reject overlapping slots on the same day
  const byDay = {};
  for (const s of slots) (byDay[s.day] ||= []).push(s);
  for (const daySlots of Object.values(byDay)) {
    daySlots.sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    for (let i = 1; i < daySlots.length; i += 1) {
      if (toMinutes(daySlots[i].start) < toMinutes(daySlots[i - 1].end)) throw new HttpError(400, 'Availability slots on the same day overlap');
    }
  }

  const profile = await myProfile(req.user._id);
  profile.availability = slots.map(({ day, start, end }) => ({ day: Number(day), start, end }));
  await profile.save();
  res.json({ availability: profile.availability });
}

/** POST /api/trainers/me/media  multipart: file, kind=photo|video */
export async function uploadMedia(req, res) {
  if (!req.file) throw new HttpError(400, 'No file uploaded');
  const kind = req.file.mimetype.startsWith('video/') ? 'videos' : 'photos';
  const url = await storeFile(req.file, req);
  const profile = await myProfile(req.user._id);
  profile[kind].push(url);
  await profile.save();
  res.status(201).json({ url, kind, trainer: profile });
}

/** DELETE /api/trainers/me/media  body: { url } */
export async function removeMedia(req, res) {
  const profile = await myProfile(req.user._id);
  profile.photos = profile.photos.filter((u) => u !== req.body.url);
  profile.videos = profile.videos.filter((u) => u !== req.body.url);
  await profile.save();
  res.json({ trainer: profile });
}

/** GET /api/trainers/me/stats */
export async function myStats(req, res) {
  const trainerId = new mongoose.Types.ObjectId(String(req.user._id));
  const now = new Date();
  const [upcomingClasses, bookingAgg, profile, pendingReplies] = await Promise.all([
    FitnessClass.countDocuments({ trainer: trainerId, status: 'scheduled', startTime: { $gt: now } }),
    Booking.aggregate([
      { $match: { trainer: trainerId, status: { $in: ['confirmed', 'completed'] } } },
      { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: '$amount' }, students: { $addToSet: '$user' } } },
    ]),
    TrainerProfile.findOne({ user: trainerId }).select('ratingAvg ratingCount'),
    Review.countDocuments({ trainer: trainerId, 'response.text': { $in: [null, ''] } }),
  ]);
  const agg = bookingAgg[0] || { count: 0, revenue: 0, students: [] };
  res.json({
    upcomingClasses,
    totalBookings: agg.count,
    revenue: agg.revenue,
    uniqueStudents: agg.students.length,
    ratingAvg: profile?.ratingAvg || 0,
    ratingCount: profile?.ratingCount || 0,
    pendingReplies,
  });
}
