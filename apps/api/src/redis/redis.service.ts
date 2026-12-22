import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly client: Redis;

  constructor(configService: ConfigService) {
    const url = configService.get<string>(
      'REDIS_URL',
      'redis://localhost:16379',
    );
    this.client = new Redis(url, {
      maxRetriesPerRequest: 1,
      retryStrategy: (times) => Math.min(times * 200, 2000),
    });
    this.client.on('error', (error: Error) => {
      this.logger.warn(`Redis connection error: ${error.message}`);
    });
  }

  async getJson<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      return value ? (JSON.parse(value) as T) : null;
    } catch (error) {
      this.logger.warn(
        `Redis GET failed for key "${key}": ${(error as Error).message}`,
      );
      return null;
    }
  }

  async mgetJson<T>(keys: string[]): Promise<(T | null)[]> {
    if (!keys.length) {
      return [];
    }

    try {
      const values = await this.client.mget(keys);
      return values.map((value) => (value ? (JSON.parse(value) as T) : null));
    } catch (error) {
      this.logger.warn(`Redis MGET failed: ${(error as Error).message}`);
      return keys.map(() => null);
    }
  }

  async setJson(
    key: string,
    value: unknown,
    ttlSeconds: number,
  ): Promise<void> {
    try {
      await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      this.logger.warn(
        `Redis SET failed for key "${key}": ${(error as Error).message}`,
      );
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (!keys.length) {
      return;
    }

    try {
      await this.client.del(...keys);
    } catch (error) {
      this.logger.warn(`Redis DEL failed: ${(error as Error).message}`);
    }
  }

  async deleteByPrefix(prefix: string): Promise<void> {
    try {
      const keys: string[] = [];
      let cursor = '0';

      do {
        const [nextCursor, foundKeys] = await this.client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100,
        );
        cursor = nextCursor;
        keys.push(...foundKeys);
      } while (cursor !== '0');

      if (keys.length) {
        await this.client.del(...keys);
      }
    } catch (error) {
      this.logger.warn(
        `Redis SCAN failed for prefix "${prefix}": ${(error as Error).message}`,
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit().catch(() => undefined);
  }
}
