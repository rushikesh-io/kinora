export const CLASS_TYPES = ['yoga', 'strength', 'cardio', 'hiit', 'pilates', 'zumba', 'boxing', 'cycling'];

export const LEVELS = ['beginner', 'intermediate', 'advanced', 'all'];

export const GOALS = [
  'weight_loss',
  'muscle_gain',
  'flexibility',
  'endurance',
  'stress_relief',
  'general_fitness',
];

// Which class types serve which fitness goal (used by the recommendation engine)
export const GOAL_TYPE_MAP = {
  weight_loss: ['cardio', 'hiit', 'zumba', 'cycling', 'boxing'],
  muscle_gain: ['strength', 'hiit', 'boxing'],
  flexibility: ['yoga', 'pilates'],
  endurance: ['cardio', 'cycling', 'hiit', 'boxing'],
  stress_relief: ['yoga', 'pilates', 'zumba'],
  general_fitness: ['strength', 'cardio', 'yoga', 'hiit'],
};

// Hour ranges (in APP_TIMEZONE) for the time-slot filter
export const TIME_SLOTS = {
  morning: [5, 12],
  afternoon: [12, 17],
  evening: [17, 23],
};

export const TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

// Bookings can be cancelled with a refund / rescheduled up to this many hours before class
export const CHANGE_CUTOFF_HOURS = 2;
// Unpaid bookings hold a seat for this many minutes
export const PAYMENT_HOLD_MINUTES = 15;
