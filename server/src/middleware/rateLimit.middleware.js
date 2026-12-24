import redis from '../config/redis.js';
import { createRateLimitMiddleware } from './rateLimit.core.js';

export { createRateLimitMiddleware };
export default (limit = 30, windowSeconds = 60) =>
  createRateLimitMiddleware(redis, { limit, windowSeconds });
