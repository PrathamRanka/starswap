import cron from 'node-cron';
import prisma from '../config/prisma.js';
import { decrypt } from '../utils/crypto.js';
import logger from '../utils/logger.js';

const MAX_ATTEMPTS = 8;
let running = false;

async function processEvent(event) {
  const payload = event.payload || {};
  if (event.type !== 'GITHUB_STAR' || !payload.userId || !payload.repoFullName) {
    const invalid = new Error('Unsupported or invalid event payload.');
    invalid.permanent = true;
    throw invalid;
  }

  const account = await prisma.account.findFirst({
    where: { userId: payload.userId, provider: 'github' },
    select: { accessToken: true }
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
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'StarSwap-App',
        'Content-Length': '0'
      },
      signal: AbortSignal.timeout(10000)
    }
  );

  if (response.status !== 204) {
    const retryAfter = response.headers.get('retry-after');
    const error = new Error(`GitHub star request failed with HTTP ${response.status}`);
    error.retryAfterSeconds = Number(retryAfter) || null;
    error.permanent = response.status === 401 || response.status === 404;
    throw error;
  }
}

export async function processOutboxBatch() {
  if (running) return;
  running = true;
  try {
    await prisma.outboxEvent.deleteMany({
      where: { status: { in: ['COMPLETED', 'FAILED'] }, updatedAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }
    });
    const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
    await prisma.outboxEvent.updateMany({
      where: { status: 'PROCESSING', updatedAt: { lt: staleBefore } },
      data: { status: 'PENDING' }
    });

    const events = await prisma.outboxEvent.findMany({
      where: { status: 'PENDING', nextRunAt: { lte: new Date() } },
      orderBy: { createdAt: 'asc' },
      take: 20
    });

    for (const event of events) {
      const claimed = await prisma.outboxEvent.updateMany({
        where: { id: event.id, status: 'PENDING' },
        data: { status: 'PROCESSING', attempts: { increment: 1 } }
      });
      if (claimed.count !== 1) continue;

      try {
        await processEvent(event);
        await prisma.outboxEvent.update({
          where: { id: event.id },
          data: { status: 'COMPLETED', lastError: null }
        });
      } catch (error) {
        const attempts = event.attempts + 1;
        const permanentlyFailed = error.permanent || attempts >= MAX_ATTEMPTS;
        const delaySeconds = error.retryAfterSeconds || Math.min(3600, 2 ** attempts * 5);
        await prisma.outboxEvent.update({
          where: { id: event.id },
          data: {
            status: permanentlyFailed ? 'FAILED' : 'PENDING',
            nextRunAt: new Date(Date.now() + delaySeconds * 1000),
            lastError: String(error.message).slice(0, 500)
          }
        });
        logger.warn('Outbox event processing failed', {
          eventId: event.id,
          eventType: event.type,
          attempts,
          willRetry: !permanentlyFailed,
          error: error.message
        });
      }
    }
  } catch (error) {
    logger.error('Outbox worker batch failed', { error: error.message });
  } finally {
    running = false;
  }
}

export default function startOutboxWorker() {
  cron.schedule('*/10 * * * * *', () => {
    void processOutboxBatch();
  });
  logger.info('Outbox worker scheduled');
}
