import cron from 'node-cron';
import { randomUUID } from 'node:crypto';
import prisma from '../config/prisma.js';
import { decrypt } from '../utils/crypto.js';
import logger from '../utils/logger.js';
import { incrementMetric, observeMetric, setGauge } from '../utils/metrics.js';

const MAX_ATTEMPTS = 8;
const BATCH_SIZE = 10;
const LEASE_MS = 60_000;
const HEARTBEAT_MS = 15_000;

async function processEvent(event) {
  const payload = event.payload || {};
  if (event.type !== 'GITHUB_STAR' || !payload.userId || !payload.repoFullName) {
    const error = new Error('Unsupported or invalid event payload.');
    error.permanent = true;
    throw error;
  }
  const account = await prisma.account.findFirst({
    where: { userId: payload.userId, provider: 'github' }, select: { accessToken: true }
  });
  const token = decrypt(account?.accessToken);
  if (!token) {
    const error = new Error('GitHub account token is unavailable. User must reconnect GitHub.');
    error.permanent = true;
    throw error;
  }
  const response = await fetch(
    `https://api.github.com/user/starred/${encodeURIComponent(payload.repoFullName).replace('%2F', '/')}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'StarSwap-App', 'Content-Length': '0'
      },
      signal: AbortSignal.timeout(10_000)
    }
  );
  if (response.status !== 204) {
    const error = new Error(`GitHub star request failed with HTTP ${response.status}`);
    error.retryAfterSeconds = Number(response.headers.get('retry-after')) || null;
    error.permanent = response.status === 401 || response.status === 404;
    throw error;
  }
}

async function claimBatch(database, workerId, now) {
  return database.$transaction((tx) => tx.$queryRawUnsafe(
    `WITH candidates AS (
       SELECT "id" FROM "OutboxEvent"
       WHERE ("status" = 'PENDING' AND "nextRunAt" <= $1)
          OR ("status" = 'PROCESSING' AND "leaseUntil" <= $1)
       ORDER BY "createdAt" ASC LIMIT $2 FOR UPDATE SKIP LOCKED
     )
     UPDATE "OutboxEvent" AS event
     SET "status" = 'PROCESSING', "lockedBy" = $3,
         "leaseUntil" = $1 + ($4::int * INTERVAL '1 millisecond'),
         "attempts" = event."attempts" + 1, "updatedAt" = $1
     FROM candidates WHERE event."id" = candidates."id"
     RETURNING event.*`,
    now, BATCH_SIZE, workerId, LEASE_MS
  ));
}

const retryDelaySeconds = (error, attempts) => {
  const retryAfter = Number(error.retryAfterSeconds);
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(3600, retryAfter);
  return Math.min(3600, 5 * (2 ** Math.min(attempts, 10)));
};

export function createOutboxWorker({ database = prisma, handler = processEvent, workerId = randomUUID(), clock = () => new Date() } = {}) {
  let running = false;
  return {
    async processBatch() {
      if (running) return { skipped: true, processed: 0 };
      running = true;
      let processed = 0;
      try {
        const events = await claimBatch(database, workerId, clock());
        for (const event of events) {
          const started = Date.now();
          let leaseLost = false;
          let renewing = false;
          const heartbeat = setInterval(async () => {
            if (renewing || leaseLost) return;
            renewing = true;
            try {
              const result = await database.outboxEvent.updateMany({
                where: { id: event.id, status: 'PROCESSING', lockedBy: workerId },
                data: { leaseUntil: new Date(clock().getTime() + LEASE_MS) }
              });
              leaseLost = result.count !== 1;
            } catch (error) {
              leaseLost = true;
              logger.error('Outbox lease heartbeat failed', { eventId: event.id, error: error.message });
            } finally { renewing = false; }
          }, HEARTBEAT_MS);
          heartbeat.unref?.();
          try {
            await handler(event);
            if (leaseLost) continue;
            const result = await database.outboxEvent.updateMany({
              where: { id: event.id, status: 'PROCESSING', lockedBy: workerId },
              data: { status: 'COMPLETED', lockedBy: null, leaseUntil: null, lastError: null }
            });
            if (result.count === 1) {
              processed += 1;
              incrementMetric('starswap_outbox_events_total', { outcome: 'completed' });
            }
          } catch (error) {
            if (leaseLost) continue;
            const deadLettered = Boolean(error.permanent) || event.attempts >= MAX_ATTEMPTS;
            const result = await database.outboxEvent.updateMany({
              where: { id: event.id, status: 'PROCESSING', lockedBy: workerId },
              data: {
                status: deadLettered ? 'FAILED' : 'PENDING', lockedBy: null, leaseUntil: null,
                nextRunAt: new Date(clock().getTime() + retryDelaySeconds(error, event.attempts) * 1000),
                lastError: String(error.message || error).slice(0, 500)
              }
            });
            if (result.count === 1) {
              incrementMetric('starswap_outbox_events_total', { outcome: deadLettered ? 'dead_lettered' : 'retry' });
              logger.warn('Outbox event processing failed', { eventId: event.id, attempts: event.attempts, deadLettered, error: error.message });
            }
          } finally {
            clearInterval(heartbeat);
            observeMetric('starswap_outbox_event_duration_ms', {}, Date.now() - started);
          }
        }
        return { skipped: false, processed, claimed: events.length };
      } catch (error) {
        logger.error('Outbox worker batch failed', { error: error.message });
        return { skipped: false, processed, error };
      } finally { running = false; }
    }
  };
}

const worker = createOutboxWorker();

async function updateQueueMetrics() {
  const counts = await prisma.outboxEvent.groupBy({
    by: ['status'],
    _count: { _all: true }
  });
  for (const status of ['PENDING', 'PROCESSING', 'FAILED']) {
    const row = counts.find((entry) => entry.status === status);
    setGauge('starswap_outbox_events', { status: status.toLowerCase() }, row?._count?._all || 0);
  }
}

export async function processOutboxBatch() {
  const result = await worker.processBatch();
  await updateQueueMetrics();
  return result;
}

async function cleanupCompletedEvents() {
  const result = await prisma.outboxEvent.deleteMany({
    where: { status: 'COMPLETED', updatedAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }
  });
  logger.info('Outbox retention cleanup completed', { deleted: result.count });
}

export async function replayFailedOutboxEvents(ids = []) {
  return prisma.outboxEvent.updateMany({
    where: { status: 'FAILED', ...(ids.length ? { id: { in: ids } } : {}) },
    data: { status: 'PENDING', attempts: 0, nextRunAt: new Date(), lastError: null, lockedBy: null, leaseUntil: null }
  });
}

export default function startOutboxWorker() {
  cron.schedule('*/5 * * * * *', () => void processOutboxBatch(), { noOverlap: true });
  cron.schedule('0 3 * * *', () => void cleanupCompletedEvents(), { noOverlap: true });
  logger.info('Outbox worker scheduled', { batchSize: BATCH_SIZE, leaseMs: LEASE_MS });
}
