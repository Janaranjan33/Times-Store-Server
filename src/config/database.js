import mongoose from 'mongoose';
import { getMongoUri } from './env.js';

export async function connectDatabase() {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error('MONGO_URI is not configured. Add it to server/.env.');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  console.log('Connected to MongoDB.');
}

export function getDatabaseStatus() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
