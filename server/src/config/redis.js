import { createClient } from 'redis';
import logger from '../utils/logger.js';

if (!process.env.REDIS_URL) {
  throw new Error('REDIS_URL environment variable is required.');
}

const redisClient = createClient({
  url: process.env.REDIS_URL,
  socket: {
    connectTimeout: 5_000,
    reconnectStrategy(retries) {
      if (retries > 10) {
        logger.error('Redis reconnect limit reached', { retries });
        return new Error('Redis reconnect limit reached');
      }
      return Math.min(retries * 250, 3_000);
    }
  }
});

redisClient.on('error', (error) => {
  logger.error('Redis client error', { error: error.message });
});

await redisClient.connect();
logger.info('Redis connected');

export default redisClient;
