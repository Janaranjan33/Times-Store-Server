import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  address: { type: String, trim: true, maxlength: 400, default: '' },
  contactNumber: { type: String, trim: true, maxlength: 32, default: '' },
  role: { type: String, enum: ['customer', 'admin'], default: 'customer', required: true },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
