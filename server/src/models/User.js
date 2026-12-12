import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { CLASS_TYPES, GOALS } from '../config/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['user', 'trainer'], default: 'user' },
    phone: { type: String, trim: true },
    avatar: { type: String },
    fitnessGoals: [{ type: String, enum: GOALS }],
    preferences: {
      classTypes: [{ type: String, enum: CLASS_TYPES }],
      preferredTime: { type: String, enum: ['morning', 'afternoon', 'evening', 'any'], default: 'any' },
      maxDuration: { type: Number, min: 10, max: 240 },
      level: { type: String, enum: ['beginner', 'intermediate', 'advanced', 'any'], default: 'any' },
      weeklyGoal: { type: Number, min: 1, max: 14, default: 3 },
      notifyEmail: { type: Boolean, default: true },
      notifySms: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function matchPassword(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('User', userSchema);
