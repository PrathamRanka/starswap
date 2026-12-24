import cron from 'node-cron';
import prisma from '../config/prisma.js';
import redis from '../config/redis.js';
import swipeService from '../features/swipe/swipe.service.js';
import logger from '../utils/logger.js';

const CURSOR_KEY = 'jobs:stale-swipe-sync:last-user-id';
const BATCH_SIZE = 100;
let running = false;

export default function startStaleSwipeSyncJob() {
  cron.schedule('*/30 * * * *', async () => {
    if (running) return;
    running = true;
    try {
      const cursor = await redis.get(CURSOR_KEY);
      const users = await prisma.user.findMany({
        where: {
          accounts: { some: { provider: 'github' } },
          swipes: { some: { type: 'STAR' } }
        },
        select: { id: true },
        take: BATCH_SIZE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' }
      });

      if (users.length === 0) {
        await redis.del(CURSOR_KEY);
        return;
      }

      for (const user of users) {
        await swipeService.syncStaleSwipes(user.id);
      }

      if (users.length < BATCH_SIZE) {
        await redis.del(CURSOR_KEY);
      } else {
        await redis.set(CURSOR_KEY, users[users.length - 1].id);
      }
      logger.info('Completed stale swipe reconciliation batch', { usersProcessed: users.length });
    } catch (error) {
      try { await redis.del(CURSOR_KEY); } catch {}
      logger.error('Stale swipe reconciliation job failed', { error: error.message });
    } finally {
      running = false;
    }
  });
  logger.info('Stale swipe reconciliation job scheduled');
}
