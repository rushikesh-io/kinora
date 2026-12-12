import Review from '../models/Review.js';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import HttpError from '../utils/httpError.js';
import { notifyUser } from '../services/notify.js';
import { templates } from '../services/emailTemplates.js';

/** POST /api/reviews  body: { bookingId, rating, comment } — only after the class is completed */
export async function createReview(req, res) {
  const { bookingId, comment } = req.body;
  const rating = Number(req.body.rating);
  if (!(rating >= 1 && rating <= 5)) throw new HttpError(400, 'Rating must be between 1 and 5');

  const booking = await Booking.findById(bookingId);
  if (!booking) throw new HttpError(404, 'Booking not found');
  if (String(booking.user) !== String(req.user._id)) throw new HttpError(403, 'This is not your booking');
  if (booking.status !== 'completed') throw new HttpError(400, 'You can review a trainer after the class is completed');
  if (booking.reviewed) throw new HttpError(409, 'You already reviewed this class');

  const review = await Review.create({
    user: req.user._id,
    trainer: booking.trainer,
    booking: booking._id,
    fitnessClass: booking.fitnessClass,
    rating,
    comment,
  });
  booking.reviewed = true;
  await booking.save();
  await Review.refreshTrainerRating(booking.trainer);

  const trainer = await User.findById(booking.trainer);
  if (trainer) notifyUser(trainer, templates.newReviewForTrainer(trainer, review));
  res.status(201).json({ review });
}

/** GET /api/reviews/trainer/:trainerUserId */
export async function trainerReviews(req, res) {
  const reviews = await Review.find({ trainer: req.params.trainerUserId })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('user', 'name avatar')
    .populate('fitnessClass', 'title type');
  res.json({ reviews });
}

/** GET /api/reviews/me/received (trainer) */
export async function myReceivedReviews(req, res) {
  const reviews = await Review.find({ trainer: req.user._id })
    .sort({ createdAt: -1 })
    .populate('user', 'name avatar')
    .populate('fitnessClass', 'title type startTime');
  res.json({ reviews });
}

/** GET /api/reviews/me/written (member) */
export async function myWrittenReviews(req, res) {
  const reviews = await Review.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate('trainer', 'name avatar')
    .populate('fitnessClass', 'title type startTime');
  res.json({ reviews });
}

/** PATCH /api/reviews/:id/respond  body: { text } (trainer who received it) */
export async function respondToReview(req, res) {
  const text = String(req.body.text || '').trim();
  if (!text) throw new HttpError(400, 'Response text is required');
  const review = await Review.findById(req.params.id);
  if (!review) throw new HttpError(404, 'Review not found');
  if (String(review.trainer) !== String(req.user._id)) throw new HttpError(403, 'You can only respond to your own reviews');
  review.response = { text, respondedAt: new Date() };
  await review.save();
  await review.populate([
    { path: 'user', select: 'name avatar' },
    { path: 'fitnessClass', select: 'title type startTime' },
  ]);
  res.json({ review });
}
