import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { startScheduler } from './jobs/scheduler.js';
import { seedDatabase } from './utils/seedData.js';
import User from './models/User.js';

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    console.error('JWT_SECRET must be set in production');
    process.exit(1);
  }
  process.env.JWT_SECRET = 'dev-only-secret';
}

const PORT = process.env.PORT || 5000;

try {
  const inMemory = await connectDB();
  if (inMemory && (await User.countDocuments()) === 0) {
    await seedDatabase();
  }
  createApp().listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
  startScheduler();
} catch (err) {
  console.error('Failed to start server:', err);
  process.exit(1);
}
