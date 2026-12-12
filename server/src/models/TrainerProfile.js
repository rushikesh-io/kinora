import mongoose from 'mongoose';
import { CLASS_TYPES } from '../config/constants.js';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const availabilitySchema = new mongoose.Schema(
  {
    day: { type: Number, min: 0, max: 6, required: true }, // 0 = Sunday
    start: { type: String, match: HHMM, required: true },
    end: { type: String, match: HHMM, required: true },
  },
  { _id: false }
);

const trainerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, trim: true, maxlength: 120 },
    bio: { type: String, trim: true, maxlength: 2000 },
    introMessage: { type: String, trim: true, maxlength: 500 },
    qualifications: [{ type: String, trim: true }],
    expertise: [{ type: String, trim: true }],
    specializations: [{ type: String, enum: CLASS_TYPES }],
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    city: { type: String, trim: true },
    photos: [{ type: String }],
    videos: [{ type: String }],
    availability: [availabilitySchema],
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

trainerProfileSchema.index({ specializations: 1 });
trainerProfileSchema.index({ ratingAvg: -1 });

export default mongoose.model('TrainerProfile', trainerProfileSchema);
