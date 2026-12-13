import { redis } from '../../lib/redis.js';

export const blackListToken = async (jti: string, exp: number): Promise<void> => {
    const currentTime = Math.floor(Date.now() / 1000);
    const remainingTime = exp - currentTime;

    if (remainingTime <= 0) {
        return;
    }
    await redis.set(`bl:${jti}`, 'revoked', 'EX', remainingTime);
};

export const isTokenBlacklisted = async (jti: string): Promise<boolean> => {
    const result = await redis.exists(`bl:${jti}`);
    return result === 1;
};
