import '../config/loadEnv.js';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { getMongoUri } from '../config/env.js';

const terminal = readline.createInterface({ input, output });

try {
  const mongoUri = getMongoUri();
  if (!mongoUri) throw new Error('Set MONGO_URI in server/.env first.');
  await mongoose.connect(mongoUri);
  const name = (await terminal.question('Admin name: ')).trim();
  const email = (await terminal.question('Admin email: ')).trim().toLowerCase();
  const password = await terminal.question('Admin password (12+ characters): ');
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
    throw new Error('Provide a valid name and email, and a password between 12 and 128 characters.');
  }
  if (await User.exists({ email })) throw new Error('That email already has an account; admin was not created.');

  const passwordHash = await bcrypt.hash(password, 12);
  await User.create({ name, email, passwordHash, role: 'admin' });
  console.log(`Admin account created for ${email}.`);
} catch (error) {
  console.error(`Admin setup failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  terminal.close();
  await mongoose.disconnect();
}
