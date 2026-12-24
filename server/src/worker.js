import 'dotenv/config';
import cron from 'node-cron';
import prisma from './config/prisma.js';
import redisClient from './config/redis.js';
import logger from './utils/logger.js';
import startGithubSyncJob from './jobs/githubSync.job.js';
import startAbuseMonitorJob from './jobs/abuseMonitor.job.js';
import startLeaderboardRecalcJob from './jobs/leaderboardRecalc.job.js';
import startOutboxWorker from './jobs/outbox.job.js';
import startStaleSwipeSyncJob from './jobs/staleSwipeSync.job.js';

// Scheduled work runs in a dedicated process, never in every API replica.
startGithubSyncJob();
startAbuseMonitorJob();
startLeaderboardRecalcJob();
startOutboxWorker();
startStaleSwipeSyncJob();

logger.info('Background workers started', { role: 'worker', scheduledJobs: 5 });

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('Worker shutdown started', { signal });

  // Stop future ticks. In-flight callbacks are allowed to settle before clients close.
  for (const task of cron.getTasks().values()) task.stop();

  const forceExit = setTimeout(() => {
    logger.error('Worker graceful shutdown timed out');
    process.exit(1);
  }, 15_000);
  forceExit.unref();

  await Promise.allSettled([
    prisma.$disconnect(),
    redisClient.isOpen ? redisClient.quit() : Promise.resolve()
  ]);
  clearTimeout(forceExit);
  process.exit(0);
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));
