import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAdmin, requireUser } from '../middleware/auth.js';
import Product from '../models/Product.js';
import { clearProductCache } from './products.js';

const router = Router();
router.use(requireUser, requireAdmin);

const serializeProduct = (product) => ({
  id: String(product._id),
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
  isActive: product.isActive,
});

function normalizeProduct(body, { partial = false } = {}) {
  const fields = ['name', 'sku', 'type', 'price', 'stock', 'category', 'tone', 'badge', 'image', 'isActive'];
  const data = {};
  for (const field of fields) {
    if (Object.hasOwn(body, field)) data[field] = body[field];
  }

  if (!partial || Object.hasOwn(body, 'name') || Object.hasOwn(body, 'slug')) {
    const slugSource = typeof body.slug === 'string' ? body.slug : data.name;
    if (typeof slugSource !== 'string') return { error: 'A product name is required.' };
    data.slug = slugSource.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  if (!partial) {
    for (const field of ['name', 'sku', 'type', 'price', 'stock', 'category', 'image']) {
      if (!Object.hasOwn(data, field)) return { error: `${field} is required.` };
    }
  }

  if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim().length < 2 || data.name.trim().length > 120)) return { error: 'Product name must be between 2 and 120 characters.' };
  if (data.sku !== undefined && (typeof data.sku !== 'string' || !/^[A-Za-z0-9_-]{2,40}$/.test(data.sku.trim()))) return { error: 'SKU must be 2 to 40 letters, numbers, dashes, or underscores.' };
  if (data.type !== undefined && (typeof data.type !== 'string' || data.type.trim().length < 2 || data.type.trim().length > 120)) return { error: 'Product description must be between 2 and 120 characters.' };
  for (const field of ['price', 'stock']) {
    if (data[field] !== undefined && (!Number.isInteger(Number(data[field])) || Number(data[field]) < 0)) return { error: `${field === 'price' ? 'Price' : 'Stock'} must be a non-negative whole number.` };
    if (data[field] !== undefined) data[field] = Number(data[field]);
  }
  if (data.price !== undefined && (data.price < 1 || data.price > 4999)) return { error: 'Product prices must be between ₹1 and ₹4,999.' };
  if (data.category !== undefined && !['Watches', 'Wall clocks'].includes(data.category)) return { error: 'Choose Watches or Wall clocks as the category.' };
  if (data.tone !== undefined && !['sand', 'stone', 'olive', 'clay'].includes(data.tone)) return { error: 'Choose a valid product card tone.' };
  if (data.badge !== undefined && (typeof data.badge !== 'string' || data.badge.length > 30)) return { error: 'Badge must be 30 characters or fewer.' };
  if (data.image !== undefined && (typeof data.image !== 'string' || !/^\/assets\/[\w.-]+\.(?:jpg|svg)$/.test(data.image))) return { error: 'Image must point to a .jpg or .svg file in the storefront assets folder.' };
  if (data.isActive !== undefined && typeof data.isActive !== 'boolean') return { error: 'isActive must be true or false.' };
  if (data.slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug)) return { error: 'Product name must contain letters or numbers.' };

  for (const field of ['name', 'sku', 'type', 'badge']) if (typeof data[field] === 'string') data[field] = data[field].trim();
  return { data };
}

router.get('/access', (_request, response) => response.json({ authorized: true }));

router.get('/products', async (_request, response, next) => {
  try {
    const products = await Product.find().sort({ createdAt: 1 }).lean();
    return response.json({ products: products.map(serializeProduct) });
  } catch (error) {
    return next(error);
  }
});

router.post('/products', async (request, response, next) => {
  const { data, error } = normalizeProduct(request.body || {});
  if (error) return response.status(400).json({ message: error });
  try {
    const product = await Product.create(data);
    return response.status(201).json({ product: serializeProduct(product) });
  } catch (createError) {
    if (createError.code === 11000) return response.status(409).json({ message: 'A product with this name or SKU already exists.' });
    return next(createError);
  }
});

router.patch('/products/:id', async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ message: 'Invalid product id.' });
  const { data, error } = normalizeProduct(request.body || {}, { partial: true });
  if (error) return response.status(400).json({ message: error });
  try {
    const product = await Product.findByIdAndUpdate(request.params.id, data, { new: true, runValidators: true });
    if (!product) return response.status(404).json({ message: 'Product not found.' });
    return response.json({ product: serializeProduct(product) });
  } catch (updateError) {
    if (updateError.code === 11000) return response.status(409).json({ message: 'A product with this name or SKU already exists.' });
    return next(updateError);
  }
});

router.delete('/products/:id', async (request, response, next) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(400).json({ message: 'Invalid product id.' });
  try {
    const product = await Product.findByIdAndUpdate(request.params.id, { isActive: false }, { new: true });
    if (!product) return response.status(404).json({ message: 'Product not found.' });
    return response.json({ product: serializeProduct(product) });
  } catch (error) {
    return next(error);
  }
});

export default router;
