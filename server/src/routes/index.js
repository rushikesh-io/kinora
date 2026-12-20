import { Router } from 'express';
import multer from 'multer';
import { protect, optionalAuth, authorize } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';
import * as trainers from '../controllers/trainerController.js';
import * as classes from '../controllers/classController.js';
import * as bookings from '../controllers/bookingController.js';
import * as payments from '../controllers/paymentController.js';
import * as reviews from '../controllers/reviewController.js';
import * as users from '../controllers/userController.js';
import { IMAGE_EXTENSIONS } from '../services/media.js';
import HttpError from '../utils/httpError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/');
    cb(ok ? null : new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'Only images and videos are allowed'), ok);
  },
});

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_EXTENSIONS[file.mimetype]) cb(null, true);
    else cb(new HttpError(400, 'Use a JPG, PNG or WebP photo'));
  },
});

const trainerOnly = [protect, authorize('trainer')];
const memberOnly = [protect, authorize('user')];

const router = Router();

router.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
router.get('/meta', users.meta);

// Auth & profile
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', protect, auth.me);
router.put('/auth/me', protect, auth.updateMe);
router.put('/auth/me/password', protect, auth.changePassword);

router.post('/users/me/avatar', protect, avatarUpload.single('file'), auth.uploadAvatar);

// Member dashboard & recommendations
router.get('/users/me/dashboard', ...memberOnly, users.dashboard);
router.get('/recommendations', ...memberOnly, users.recommendations);

// Trainers ("me" routes before ":id")
router.get('/trainers', trainers.listTrainers);
router.get('/trainers/me/profile', ...trainerOnly, trainers.getMyProfile);
router.put('/trainers/me/profile', ...trainerOnly, trainers.updateMyProfile);
router.put('/trainers/me/availability', ...trainerOnly, trainers.updateAvailability);
router.post('/trainers/me/media', ...trainerOnly, upload.single('file'), trainers.uploadMedia);
router.delete('/trainers/me/media', ...trainerOnly, trainers.removeMedia);
router.get('/trainers/me/stats', ...trainerOnly, trainers.myStats);
router.get('/trainers/:id', trainers.getTrainer);

// Classes
router.get('/classes', classes.listClasses);
router.get('/classes/mine', ...trainerOnly, classes.myClasses);
router.post('/classes', ...trainerOnly, classes.createClass);
router.get('/classes/:id', optionalAuth, classes.getClass);
router.put('/classes/:id', ...trainerOnly, classes.updateClass);
router.delete('/classes/:id', ...trainerOnly, classes.cancelClass);
router.get('/classes/:id/attendees', ...trainerOnly, classes.classAttendees);

// Bookings
router.post('/bookings', ...memberOnly, bookings.createBooking);
router.get('/bookings/me', ...memberOnly, bookings.myBookings);
router.get('/bookings/trainer', ...trainerOnly, bookings.trainerBookings);
router.get('/bookings/:id', protect, bookings.getBooking);
router.patch('/bookings/:id/cancel', protect, bookings.cancelMyBooking);
router.patch('/bookings/:id/reschedule', protect, bookings.rescheduleBooking);
router.get('/bookings/:id/reschedule-options', protect, bookings.rescheduleOptions);

// Payments
router.get('/payments/config', payments.paymentConfig);
router.post('/payments/order', ...memberOnly, payments.createOrder);
router.post('/payments/verify', ...memberOnly, payments.verifyPayment);

// Reviews & trainer feedback
router.post('/reviews', ...memberOnly, reviews.createReview);
router.get('/reviews/me/received', ...trainerOnly, reviews.myReceivedReviews);
router.get('/reviews/me/written', ...memberOnly, reviews.myWrittenReviews);
router.get('/reviews/trainer/:trainerUserId', reviews.trainerReviews);
router.patch('/reviews/:id/respond', ...trainerOnly, reviews.respondToReview);

export default router;
