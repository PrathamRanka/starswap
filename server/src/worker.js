import 'dotenv/config';
import cron from 'node-cron';
import http from 'node:http';
import prisma from './config/prisma.js';
import redisClient from './config/redis.js';
import logger from './utils/logger.js';
import { renderRuntimeMetrics } from './utils/metrics.js';
import startGithubSyncJob from './jobs/githubSync.job.js';
import startAbuseMonitorJob from './jobs/abuseMonitor.job.js';
import startLeaderboardRecalcJob from './jobs/leaderboardRecalc.job.js';
import startOutboxWorker, { stopOutboxWorker } from './jobs/outbox.job.js';
import startStaleSwipeSyncJob from './jobs/staleSwipeSync.job.js';

startGithubSyncJob();
startAbuseMonitorJob();
startLeaderboardRecalcJob();
startOutboxWorker();
startStaleSwipeSyncJob();

const metricsPort = Number(process.env.WORKER_METRICS_PORT || 5001);
const metricsServer = http.createServer((req, res) => {
  if (req.url !== '/metrics') { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
  res.end(renderRuntimeMetrics());
});
metricsServer.listen(metricsPort, '0.0.0.0', () => logger.info('Worker metrics endpoint listening', { port: metricsPort }));
logger.info('Background workers started', { role: 'worker', scheduledJobs: 5 });

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('Worker shutdown started', { signal });
  for (const task of cron.getTasks().values()) task.stop();
  const forceExit = setTimeout(() => { logger.error('Worker graceful shutdown timed out'); process.exit(1); }, 15_000);
  forceExit.unref();
  await new Promise((resolve) => metricsServer.close(resolve));
  await stopOutboxWorker();
  await Promise.allSettled([prisma.$disconnect(), redisClient.isOpen ? redisClient.quit() : Promise.resolve()]);
  clearTimeout(forceExit);
  process.exit(0);
}
process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));