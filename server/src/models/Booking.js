import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fitnessClass: { type: mongoose.Schema.Types.ObjectId, ref: 'FitnessClass', required: true },
    status: {
      type: String,
      enum: ['pending_payment', 'confirmed', 'cancelled', 'completed'],
      default: 'pending_payment',
    },
    amount: { type: Number, required: true, min: 0 },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    holdExpiresAt: { type: Date }, // seat hold for unpaid bookings
    reminderSent: { type: Boolean, default: false },
    reviewed: { type: Boolean, default: false },
    cancelledAt: Date,
    cancelReason: String,
    refundStatus: { type: String, enum: ['none', 'refunded', 'not_eligible', 'failed'], default: 'none' },
    rescheduleHistory: [
      {
        from: { type: mongoose.Schema.Types.ObjectId, ref: 'FitnessClass' },
        to: { type: mongoose.Schema.Types.ObjectId, ref: 'FitnessClass' },
        at: { type: Date, default: Date.now },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, status: 1 });
bookingSchema.index({ trainer: 1, status: 1 });
bookingSchema.index({ fitnessClass: 1, status: 1 });

export default mongoose.model('Booking', bookingSchema);
