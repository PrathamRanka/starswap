import 'dotenv/config';
import prisma from '../src/config/prisma.js';
import { replayFailedOutboxEvents } from '../src/jobs/outbox.job.js';
import logger from '../src/utils/logger.js';

const ids = process.argv.slice(2);
try {
  const result = await replayFailedOutboxEvents(ids);
  logger.info('Failed outbox events requeued', { count: result.count, selectedIds: ids.length });
} finally {
  await prisma.$disconnect();
}
