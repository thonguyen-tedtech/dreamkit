import { resolve } from 'path';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './database.config';

config({ path: resolve(__dirname, '../../.env'), quiet: true });

/** DataSource for the TypeORM CLI (`migration:*` scripts) and seed scripts. */
const AppDataSource = new DataSource(
  buildDataSourceOptions(process.env.DATABASE_URL),
);

export default AppDataSource;
