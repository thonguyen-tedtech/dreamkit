import { resolve } from 'node:path';
import { config } from 'dotenv';
import mongoose from 'mongoose';
import { PRODUCT_SEED_DATA } from './data/products.seed';

config({ path: resolve(__dirname, '../.env') });

const MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/dreamkit';
const UPLOADS_BASE_URL = process.env.UPLOADS_BASE_URL ?? '/uploads';
const DEFAULT_STOCK = Number(process.env.PRODUCT_SEED_STOCK ?? 50);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, required: true },
    category: { type: String, required: true },
    colors: { type: [String], required: true, default: [] },
    primaryColor: { type: String, required: true },
    image: { type: String, required: true },
    collar: { type: String, required: true, enum: ['regular', 'polo'] },
    type: {
      type: String,
      required: true,
      enum: ['set', 'jersey', 'polo-shirt'],
    },
    isNew: { type: Boolean, default: false },
    stock: { type: Number, required: true, default: 0 },
  },
  { timestamps: true, suppressReservedKeysWarning: true },
);

async function seedProducts() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  const Product = mongoose.model('Product', productSchema);

  for (const item of PRODUCT_SEED_DATA) {
    await Product.findOneAndUpdate(
      { _id: item._id },
      {
        name: item.name,
        price: item.price,
        category: item.category,
        colors: item.colors,
        primaryColor: item.primaryColor,
        image: `${UPLOADS_BASE_URL}${item.imagePath}`,
        collar: item.collar,
        type: item.type,
        isNew: item.isNew,
        stock: item.stock ?? DEFAULT_STOCK,
      },
      { upsert: true, returnDocument: 'after' },
    );
  }

  console.log(`Seeded ${PRODUCT_SEED_DATA.length} products`);
  await mongoose.disconnect();
}

seedProducts().catch((error: unknown) => {
  console.error('Failed to seed products', error);
  process.exit(1);
});
