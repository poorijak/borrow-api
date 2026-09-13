import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    this.client = new Redis({
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: Number(this.configService.get('REDIS_PORT', 6379)),
    });
  }

  onModuleDestroy() {
    this.client.disconnect();
  }

  async get<T = any>(key: string): Promise<T | null> {
    const data = await this.client.get(key);
    return data ? (JSON.parse(data) as T) : null;
  }

  async set(key: string, value: any, ttlSeconds = 300): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async delPattern(pattern: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const stream = this.client.scanStream({ match: pattern });

      stream.on('data', (keys: string[]) => {
        if (keys.length > 0) {
          stream.pause();
          const pipeline = this.client.pipeline();
          keys.forEach((key) => pipeline.del(key));
          pipeline
            .exec()
            .then(() => {
              stream.resume();
            })
            .catch((error) => {
              stream.destroy(error as Error);
              reject(error);
            });
        }
      });

      stream.on('error', (err) => reject(err));
      stream.on('end', () => resolve());
    });
  }
}
