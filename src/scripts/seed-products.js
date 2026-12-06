import '../config/loadEnv.js';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import initialProducts from '../data/initialProducts.js';
import { getMongoUri } from '../config/env.js';

try {
  const mongoUri = getMongoUri();
  if (!mongoUri) throw new Error('Set MONGO_URI in server/.env first.');
  await mongoose.connect(mongoUri);
  const results = await Promise.all(initialProducts.map((product) => Product.updateOne(
    { slug: product.slug },
    { $set: product },
    { upsert: true, runValidators: true },
  )));
  const added = results.filter((result) => result.upsertedCount).length;
  console.log(`Catalog sync complete: ${added} inserted, ${results.length - added} updated.`);
} catch (error) {
  console.error(`Product seeding failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
