import cron from 'node-cron';
import prisma from '../config/prisma.js';
import logger from '../utils/logger.js';
import { withDistributedLease } from '../utils/distributedLease.js';

export default function startAbuseMonitorJob() {
  cron.schedule('0 0 * * *', async () => {
    await withDistributedLease('job:abuse-monitor', async () => {
      const users = await prisma.user.findMany({
        where: { streakCount: { gt: 10 }, reposOwned: { none: {} }, starsReceived: 0, trustScore: { gt: 0.5 } },
        take: 50
      });
      for (const user of users) {
        const trustScore = Math.max(0.1, user.trustScore * 0.9);
        await prisma.$transaction([
          prisma.user.update({ where: { id: user.id }, data: { trustScore } }),
          prisma.abuseLog.create({
            data: { userId: user.id, reason: 'Automated abuse monitor: Bot-like streak detected', severity: 0.1 }
          })
        ]);
      }
      logger.info('Abuse monitor completed', { flaggedUsers: users.length });
    }, { ttlMs: 60 * 60_000 });
  }, { noOverlap: true });
}
