import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    fitnessClass: { type: mongoose.Schema.Types.ObjectId, ref: 'FitnessClass', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 1000 },
    response: {
      text: { type: String, trim: true, maxlength: 1000 },
      respondedAt: Date,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ trainer: 1, createdAt: -1 });

/** Recomputes the trainer's average rating after a review is added. */
reviewSchema.statics.refreshTrainerRating = async function refreshTrainerRating(trainerUserId) {
  const [stats] = await this.aggregate([
    { $match: { trainer: new mongoose.Types.ObjectId(String(trainerUserId)) } },
    { $group: { _id: '$trainer', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await mongoose.model('TrainerProfile').updateOne(
    { user: trainerUserId },
    { ratingAvg: stats ? Math.round(stats.avg * 10) / 10 : 0, ratingCount: stats ? stats.count : 0 }
  );
};

export default mongoose.model('Review', reviewSchema);
