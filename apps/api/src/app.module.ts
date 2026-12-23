import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { HealthController } from './health/health.controller';
import {
  DEFAULT_DATABASE_URL,
  POSTGRES_UUID_OPTIONS,
} from './database/database.config';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ContactsModule } from './contacts/contacts.module';
import { DiscountCodesModule } from './discount-codes/discount-codes.module';
import { UploadsModule } from './uploads/uploads.module';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres' as const,
        url: configService.get<string>('DATABASE_URL', DEFAULT_DATABASE_URL),
        ...POSTGRES_UUID_OPTIONS,
        autoLoadEntities: true,
        synchronize: false,
        migrations: [join(__dirname, 'database', 'migrations', '*.{ts,js}')],
        migrationsRun:
          configService.get<string>('DB_MIGRATIONS_RUN', 'true') === 'true',
      }),
    }),
    // Per-IP request budget; sensitive routes tighten it with @Throttle.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    RedisModule,
    AuthModule,
    UsersModule,
    ProductsModule,
    OrdersModule,
    ContactsModule,
    NotificationsModule,
    DiscountCodesModule,
    UploadsModule,
  ],
  controllers: [HealthController],
  providers: [
    // First, so floods are rejected before any auth work.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
