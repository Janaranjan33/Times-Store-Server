import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { requireUser } from '../middleware/auth.js';
import { getDatabaseStatus } from '../config/database.js';

const router = Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please try again in a few minutes.' },
});
const registerLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many accounts were created from this connection. Please try later.' },
});

const safeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  address: user.address || '',
  contactNumber: user.contactNumber || '',
  role: user.role,
});

const requireDatabase = (_request, response, next) => {
  if (getDatabaseStatus() !== 'connected') {
    return response.status(503).json({ message: 'Account service is temporarily unavailable because MongoDB is disconnected.' });
  }
  return next();
};

router.post('/register', registerLimit, requireDatabase, async (request, response, next) => {
  try {
    const { name, email, password, address = '', contactNumber = '' } = request.body;
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
      return response.status(400).json({ message: 'Enter a name between 2 and 100 characters.' });
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) {
      return response.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return response.status(400).json({ message: 'Use a password between 12 and 128 characters.' });
    }
    if (typeof address !== 'string' || address.length > 400 || typeof contactNumber !== 'string' || contactNumber.length > 32) {
      return response.status(400).json({ message: 'Please check your address and contact number.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
      return response.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      address: address.trim(),
      contactNumber: contactNumber.trim(),
      role: 'customer',
    });

    await new Promise((resolve, reject) => request.session.regenerate((error) => error ? reject(error) : resolve()));
    request.session.userId = user.id;
    return response.status(201).json({ user: safeUser(user) });
  } catch (error) {
    if (error?.code === 11000) return response.status(409).json({ message: 'An account with this email already exists.' });
    return next(error);
  }
});

router.post('/login', loginLimit, requireDatabase, async (request, response, next) => {
  try {
    const { email, password } = request.body;
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 128) {
      return response.status(400).json({ message: 'Enter your email and password.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    const passwordMatches = user && await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) return response.status(401).json({ message: 'The email or password is incorrect.' });

    await new Promise((resolve, reject) => request.session.regenerate((error) => error ? reject(error) : resolve()));
    request.session.userId = user.id;
    return response.json({ user: safeUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', (request, response, next) => {
  if (!request.session?.userId) return response.json({ user: null });
  return requireUser(request, response, next);
}, (request, response) => response.json({ user: safeUser(request.user) }));

router.patch('/profile', requireUser, async (request, response, next) => {
  try {
    const { name, address, contactNumber } = request.body;
    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100)) {
      return response.status(400).json({ message: 'Enter a name between 2 and 100 characters.' });
    }
    if (address !== undefined && (typeof address !== 'string' || address.length > 400)) {
      return response.status(400).json({ message: 'Address must be 400 characters or fewer.' });
    }
    if (contactNumber !== undefined && (typeof contactNumber !== 'string' || contactNumber.length > 32)) {
      return response.status(400).json({ message: 'Contact number must be 32 characters or fewer.' });
    }

    if (name !== undefined) request.user.name = name.trim();
    if (address !== undefined) request.user.address = address.trim();
    if (contactNumber !== undefined) request.user.contactNumber = contactNumber.trim();
    await request.user.save();
    return response.json({ user: safeUser(request.user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/orders', requireUser, async (request, response, next) => {
  try {
    const orders = await Order.find({ user: request.user.id }).sort({ createdAt: -1 }).select('orderNumber status total currency items createdAt');
    return response.json({ orders });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', requireUser, (request, response, next) => {
  request.session.destroy((error) => {
    if (error) return next(error);
    response.clearCookie('aurel.sid', { path: '/' });
    return response.status(204).end();
  });
});

export default router;
