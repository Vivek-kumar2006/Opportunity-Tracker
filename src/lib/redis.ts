import 'dotenv/config';
import { Redis } from 'ioredis';

export const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

export const redisConnectionOptions = {
    url: REDIS_URL,
    maxRetriesPerRequest: null,
};

let redisClient: Redis | null = null;

export function getRedisClient(): Redis {
    if (!redisClient) {
        redisClient = new Redis(REDIS_URL, {
            maxRetriesPerRequest: null,
            lazyConnect: true,
        });

        redisClient.on('error', (err) => {
            console.error('[Redis] Connection error:', err.message);
        });

        redisClient.on('connect', () => {
            console.log('[Redis] Connected successfully to', REDIS_URL);
        });
    }
    return redisClient;
}

export const redis = getRedisClient();

