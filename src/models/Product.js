import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
  type: { type: String, required: true, trim: true, maxlength: 120 },
  price: { type: Number, required: true, min: 1, max: 4999, validate: Number.isInteger },
  stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
  category: { type: String, required: true, enum: ['Watches', 'Wall clocks'] },
  tone: { type: String, enum: ['sand', 'stone', 'olive', 'clay'], default: 'sand' },
  badge: { type: String, trim: true, maxlength: 30, default: '' },
  image: { type: String, required: true, match: /^\/assets\/[\w.-]+\.(?:jpg|svg)$/ },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ name: 'text', type: 'text', sku: 'text' });

export default mongoose.model('Product', productSchema);
