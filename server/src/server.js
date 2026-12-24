import 'dotenv/config';
import app from './app.js';
import startGithubSyncJob from './jobs/githubSync.job.js';
import startAbuseMonitorJob from './jobs/abuseMonitor.job.js';
import startLeaderboardRecalcJob from './jobs/leaderboardRecalc.job.js';
import startOutboxWorker from './jobs/outbox.job.js';
import startStaleSwipeSyncJob from './jobs/staleSwipeSync.job.js';
import prisma from './config/prisma.js';
import redisClient from './config/redis.js';
import logger from './utils/logger.js';

const PORT = Number(process.env.PORT || 5000);
const server = app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);

  startGithubSyncJob();
  startAbuseMonitorJob();
  startLeaderboardRecalcJob();
  startOutboxWorker();
  startStaleSwipeSyncJob();
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}. Starting graceful shutdown.`);

  const forceExit = setTimeout(() => {
    logger.error('Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async (error) => {
    if (error) logger.error(`HTTP server close failed: ${error.message}`);

    try {
      await Promise.allSettled([
        prisma.$disconnect(),
        redisClient.isOpen ? redisClient.quit() : Promise.resolve()
      ]);
      clearTimeout(forceExit);
      process.exit(error ? 1 : 0);
    } catch (shutdownError) {
      logger.error(`Shutdown cleanup failed: ${shutdownError.message}`);
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
