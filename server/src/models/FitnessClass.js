import mongoose from 'mongoose';
import { CLASS_TYPES, LEVELS } from '../config/constants.js';

const fitnessClassSchema = new mongoose.Schema(
  {
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    trainerProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'TrainerProfile', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000 },
    type: { type: String, enum: CLASS_TYPES, required: true },
    level: { type: String, enum: LEVELS, default: 'all' },
    startTime: { type: Date, required: true },
    duration: { type: Number, required: true, min: 10, max: 240 }, // minutes
    capacity: { type: Number, required: true, min: 1, max: 200 },
    bookedCount: { type: Number, default: 0, min: 0 },
    price: { type: Number, required: true, min: 0 }, // INR
    mode: { type: String, enum: ['online', 'in_person'], default: 'online' },
    location: { type: String, trim: true }, // address or meeting link
    status: { type: String, enum: ['scheduled', 'cancelled', 'completed'], default: 'scheduled' },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

fitnessClassSchema.virtual('endTime').get(function endTime() {
  // Partial populates (e.g. only title/type) have no startTime: skip instead of crashing.
  if (!this.startTime || this.duration == null) return undefined;
  return new Date(this.startTime.getTime() + this.duration * 60000);
});

fitnessClassSchema.virtual('seatsLeft').get(function seatsLeft() {
  if (this.capacity == null) return undefined;
  return Math.max(0, this.capacity - (this.bookedCount || 0));
});

fitnessClassSchema.index({ startTime: 1, status: 1 });
fitnessClassSchema.index({ type: 1 });
fitnessClassSchema.index({ trainer: 1, startTime: 1 });

export default mongoose.model('FitnessClass', fitnessClassSchema);
