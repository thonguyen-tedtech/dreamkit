import { resolve } from 'node:path';
import { config } from 'dotenv';
import * as bcrypt from 'bcrypt';
import mongoose from 'mongoose';

config({ path: resolve(__dirname, '../.env') });

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@dreamkit.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'admin1234';
const ADMIN_NAME = 'admin';
const MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/dreamkit';
const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    password: { type: String, required: true },
    role: { type: String, required: true, enum: ['user', 'admin'] },
    address: { type: String, required: true },
    phone: { type: String, required: true },
    isEmailVerified: { type: Boolean, default: false },
  },
  { timestamps: true },
);

async function seedAdmin() {
  console.log(`Connecting to MongoDB...`);
  await mongoose.connect(MONGODB_URI);
  const User = mongoose.model('User', userSchema);

  const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_SALT_ROUNDS);

  await User.findOneAndUpdate(
    { email: ADMIN_EMAIL },
    {
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      password: hashedPassword,
      role: 'admin',
      address: 'System',
      phone: '000-000-0000',
      isEmailVerified: true,
    },
    { upsert: true, returnDocument: 'after' },
  );

  console.log(`Admin seeded: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  await mongoose.disconnect();
}

seedAdmin().catch((error: unknown) => {
  console.error('Failed to seed admin', error);
  process.exit(1);
});
