import * as bcrypt from 'bcrypt';
import AppDataSource from '../src/database/data-source';
import { UserRole } from '../src/common/enums/user-role.enum';
import { User } from '../src/users/entities/user.entity';

// data-source.ts has already loaded apps/api/.env.
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@dreamkit.local';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'admin1234';
const ADMIN_NAME = 'admin';
const BCRYPT_SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

async function seedAdmin() {
  console.log('Connecting to PostgreSQL...');
  await AppDataSource.initialize();

  const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_SALT_ROUNDS);

  await AppDataSource.getRepository(User).upsert(
    {
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      password: hashedPassword,
      role: UserRole.Admin,
      address: 'System',
      phone: '000-000-0000',
      isEmailVerified: true,
    },
    { conflictPaths: ['email'] },
  );

  console.log(`Admin seeded: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  await AppDataSource.destroy();
}

seedAdmin().catch((error: unknown) => {
  console.error('Failed to seed admin', error);
  process.exit(1);
});
