import AppDataSource from '../src/database/data-source';
import { PRODUCT_TYPE_LABELS } from '../src/common/enums/product-type.enum';
import { Product } from '../src/products/entities/product.entity';
import { PRODUCT_SEED_DATA } from './data/products.seed';

// data-source.ts has already loaded apps/api/.env.
const UPLOADS_BASE_URL = process.env.UPLOADS_BASE_URL ?? '/uploads';
const DEFAULT_STOCK = Number(process.env.PRODUCT_SEED_STOCK ?? 50);

async function seedProducts() {
  console.log('Connecting to PostgreSQL...');
  await AppDataSource.initialize();

  await AppDataSource.getRepository(Product).upsert(
    PRODUCT_SEED_DATA.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      category: PRODUCT_TYPE_LABELS[item.type],
      colors: item.colors,
      primaryColor: item.primaryColor,
      image: `${UPLOADS_BASE_URL}${item.imagePath}`,
      type: item.type,
      isNew: item.isNew,
      stock: item.stock ?? DEFAULT_STOCK,
    })),
    { conflictPaths: ['id'] },
  );

  console.log(`Seeded ${PRODUCT_SEED_DATA.length} products`);
  await AppDataSource.destroy();
}

seedProducts().catch((error: unknown) => {
  console.error('Failed to seed products', error);
  process.exit(1);
});
