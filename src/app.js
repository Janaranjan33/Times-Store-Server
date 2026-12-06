import cors from 'cors';
import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { getDatabaseStatus } from './config/database.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import productRoutes from './routes/products.js';
import orderRoutes from './routes/orders.js';
import { getMongoUri } from './config/env.js';

const mongoUri = getMongoUri();

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('Set a random SESSION_SECRET of at least 32 characters in server/.env.');
}
if (!mongoUri) {
  throw new Error('Set MONGO_URI in server/.env before starting the API.');
}

const app = express();
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.get('/', (_request, response) => {
  response.json({
    name: 'Momentum API',
    status: 'running',
    endpoints: ['/api/health', '/api/products'],
  });
});

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5175',
  'https://momentumstore.netlify.app',
  'https://momentumstore.vercel.app',
  'https://momentumstore-ecru.vercel.app',
  ...(process.env.CLIENT_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean),
]);
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true,
}));
app.use(express.json({ limit: '10kb' }));
app.use(session({
  name: 'aurel.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: mongoUri, collectionName: 'sessions' }),
  cookie: {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
},
}));

app.get('/api/health', (_request, response) => {
  const database = getDatabaseStatus();
  response.status(database === 'connected' ? 200 : 503).json({
    express: 'running',
    mongodb: database,
  });
});

store: MongoStore.create({
  mongoUrl: mongoUri,
  collectionName: 'sessions',
  mongoOptions: { serverSelectionTimeoutMS: 8000 },
}),

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_request, response) => response.status(404).json({ message: 'API route not found.' }));

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ message: 'Something went wrong. Please try again.' });
});

export default app;
