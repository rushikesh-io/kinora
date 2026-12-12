import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB. Without MONGO_URI (local development only) it starts an
 * in-memory MongoDB so the app runs with zero setup. Returns true when in-memory.
 */
export async function connectDB() {
  let uri = process.env.MONGO_URI;
  let inMemory = false;

  if (!uri) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MONGO_URI must be set in production');
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('kinora');
    inMemory = true;
    console.log('No MONGO_URI set: using an in-memory MongoDB (data resets on restart).');
  }

  await mongoose.connect(uri);
  console.log('MongoDB connected');
  return inMemory;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
