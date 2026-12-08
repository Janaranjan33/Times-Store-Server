import { Router } from 'express';
import Product from '../models/Product.js';
import { getDatabaseStatus } from '../config/database.js';

const router = Router();

// ---- Simple in-memory cache ----
const CACHE_TTL_MS = 60 * 1000; // 1 minute
const MAX_CACHE_ENTRIES = 50;
const cache = new Map(); // key -> { payload, time }

// Call this after any product or stock change so visitors see fresh data
export const clearProductCache = () => cache.clear();

const serializeProduct = (product) => ({
  id: product.id,
  name: product.name,
  slug: product.slug,
  sku: product.sku,
  type: product.type,
  price: product.price,
  stock: product.stock,
  category: product.category,
  tone: product.tone,
  badge: product.badge,
  image: product.image,
});

router.get('/', async (request, response, next) => {
  if (getDatabaseStatus() !== 'connected') {
    return response.status(503).json({ message: 'Product catalog is temporarily unavailable because MongoDB is disconnected.' });
  }

  // Serve from cache if we have a fresh copy for this exact query
  const cacheKey = JSON.stringify({ category: request.query.category, q: request.query.q });
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
    response.set('Cache-Control', 'public, max-age=30');
    return response.json(cached.payload);
  }

  try {
    const filter = { isActive: true };
    if (['Watches', 'Wall clocks'].includes(request.query.category)) filter.category = request.query.category;
    if (typeof request.query.q === 'string' && request.query.q.trim()) {
      const term = request.query.q.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { type: { $regex: term, $options: 'i' } },
        { sku: { $regex: term, $options: 'i' } },
      ];
    }
    const products = await Product.find(filter).sort({ createdAt: 1 }).lean();
    const payload = { products: products.map((product) => ({ ...serializeProduct(product), id: String(product._id) })) };

    if (cache.size >= MAX_CACHE_ENTRIES) cache.clear(); // keeps memory bounded
    cache.set(cacheKey, { payload, time: Date.now() });

    response.set('Cache-Control', 'public, max-age=30');
    return response.json(payload);
  } catch (error) {
    return next(error);
  }
});

export default router;