import 'dotenv/config';
import app from './app.js';
import prisma from './config/prisma.js';
import redisClient from './config/redis.js';
import logger from './utils/logger.js';

const PORT = Number(process.env.PORT || 5000);
const server = app.listen(PORT, () => {
  logger.info('API server listening', { port: PORT, role: 'api' });
});

server.on('error', (error) => {
  logger.error('HTTP server failed', { error: error.message });
  process.exitCode = 1;
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('API shutdown started', { signal });

  const forceExit = setTimeout(() => {
    logger.error('API graceful shutdown timed out');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async (error) => {
    if (error) logger.error('HTTP server close failed', { error: error.message });
    await Promise.allSettled([
      prisma.$disconnect(),
      redisClient.isOpen ? redisClient.quit() : Promise.resolve()
    ]);
    clearTimeout(forceExit);
    process.exit(error ? 1 : 0);
  });
}

process.once('SIGTERM', () => void shutdown('SIGTERM'));
process.once('SIGINT', () => void shutdown('SIGINT'));
