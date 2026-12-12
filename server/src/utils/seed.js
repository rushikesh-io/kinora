// Usage: npm run seed   (wipes and refills the database in MONGO_URI with demo data)
import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

if (!process.env.MONGO_URI) {
  console.error('Set MONGO_URI in server/.env first. (Without it, `npm run dev` seeds an in-memory DB automatically.)');
  process.exit(1);
}

try {
  await connectDB();
  await seedDatabase();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
