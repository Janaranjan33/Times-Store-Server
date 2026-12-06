import { Router } from 'express';
import Product from '../models/Product.js';
import { getDatabaseStatus } from '../config/database.js';

const router = Router();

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
    return response.json({ products: products.map((product) => ({ ...serializeProduct(product), id: String(product._id) })) });
  } catch (error) {
    return next(error);
  }
});

export default router;
