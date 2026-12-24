import cron from 'node-cron';
import prisma from '../config/prisma.js';
import redis from '../config/redis.js';
import swipeService from '../features/swipe/swipe.service.js';
import logger from '../utils/logger.js';
import { withDistributedLease } from '../utils/distributedLease.js';

const CURSOR_KEY = 'jobs:stale-swipe-sync:last-user-id';
const BATCH_SIZE = 100;

export default function startStaleSwipeSyncJob() {
  cron.schedule('*/30 * * * *', async () => {
    await withDistributedLease('job:stale-swipe-sync', async () => {
      const cursor = await redis.get(CURSOR_KEY);
      const users = await prisma.user.findMany({
        where: { accounts: { some: { provider: 'github' } }, swipes: { some: { type: 'STAR' } } },
        select: { id: true }, take: BATCH_SIZE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' }
      });
      for (const user of users) await swipeService.syncStaleSwipes(user.id);
      if (!users.length || users.length < BATCH_SIZE) await redis.del(CURSOR_KEY);
      else await redis.set(CURSOR_KEY, users[users.length - 1].id);
      logger.info('Stale swipe reconciliation completed', { usersProcessed: users.length });
    }, { ttlMs: 10 * 60_000 });
  }, { noOverlap: true });
}
