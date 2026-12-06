import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { requireUser } from '../middleware/auth.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';

const router = Router();

router.post('/', requireUser, async (request, response, next) => {
  const { items, shippingAddress } = request.body;
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    return response.status(400).json({ message: 'Your bag must contain between 1 and 30 products.' });
  }
  if (typeof shippingAddress !== 'string' || shippingAddress.trim().length < 8 || shippingAddress.trim().length > 400) {
    return response.status(400).json({ message: 'Enter a complete delivery address (8–400 characters).' });
  }

  const quantities = new Map();
  for (const item of items) {
    if (!item || !mongoose.isValidObjectId(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
      return response.status(400).json({ message: 'One or more bag items are invalid.' });
    }
    quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  }
  if ([...quantities.values()].some((quantity) => quantity > 10)) {
    return response.status(400).json({ message: 'Maximum quantity is 10 per product.' });
  }

  const stockReserved = [];
  try {
    const products = await Product.find({ _id: { $in: [...quantities.keys()] }, isActive: true }).lean();
    if (products.length !== quantities.size) return response.status(409).json({ message: 'A product in your bag is no longer available. Please refresh your bag.' });

    const orderItems = [];
    for (const product of products) {
      const quantity = quantities.get(String(product._id));
      const updated = await Product.findOneAndUpdate(
        { _id: product._id, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true },
      );
      if (!updated) {
        for (const reserved of stockReserved) await Product.updateOne({ _id: reserved.id }, { $inc: { stock: reserved.quantity } });
        return response.status(409).json({ message: `${product.name} has insufficient stock. Please refresh your bag.` });
      }
      stockReserved.push({ id: product._id, quantity });
      orderItems.push({ product: product._id, name: product.name, sku: product.sku, image: product.image, quantity, unitPrice: product.price });
    }

    const total = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const order = await Order.create({
      orderNumber: `MOM-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`,
      user: request.user.id,
      status: 'pending',
      total,
      currency: 'INR',
      paymentMethod: 'cash_on_delivery',
      paymentStatus: 'due',
      shippingAddress: shippingAddress.trim(),
      items: orderItems,
    });
    return response.status(201).json({ order: { id: String(order._id), orderNumber: order.orderNumber, total: order.total, currency: order.currency, status: order.status, paymentMethod: order.paymentMethod } });
  } catch (error) {
    for (const reserved of stockReserved) await Product.updateOne({ _id: reserved.id }, { $inc: { stock: reserved.quantity } }).catch(() => {});
    return next(error);
  }
});

export default router;
