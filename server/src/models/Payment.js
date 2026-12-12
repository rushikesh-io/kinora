import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    provider: { type: String, enum: ['razorpay', 'demo'], required: true },
    orderId: { type: String, required: true, index: true },
    paymentId: String,
    amount: { type: Number, required: true }, // INR (not paise)
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created' },
    refundId: String,
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
