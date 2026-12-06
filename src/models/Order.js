import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  status: { type: String, enum: ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'], default: 'pending' },
  total: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'INR', uppercase: true },
  paymentMethod: { type: String, enum: ['cash_on_delivery'], default: 'cash_on_delivery' },
  paymentStatus: { type: String, enum: ['due', 'paid', 'refunded'], default: 'due' },
  shippingAddress: { type: String, required: true, maxlength: 400 },
  items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, name: String, sku: String, image: String, quantity: { type: Number, min: 1 }, unitPrice: { type: Number, min: 0 } }],
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);
