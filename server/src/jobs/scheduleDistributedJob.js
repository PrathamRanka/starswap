import cron from 'node-cron';
import logger from '../utils/logger.js';
import { withDistributedLease } from '../utils/distributedLease.js';

export function scheduleDistributedJob(name, expression, task, { ttlMs = 60_000 } = {}) {
  return cron.schedule(expression, () => {
    void withDistributedLease(name, task, { ttlMs }).catch((error) => {
      logger.error('Scheduled job execution failed', { job: name, error: error.message });
    });
  }, { noOverlap: true });
}
