import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/config/prisma.js';
import { createOutboxWorker } from '../src/jobs/outbox.job.js';

test('PostgreSQL outbox claims are concurrency-safe across worker instances', {
  skip: process.env.RUN_DB_INTEGRATION !== 'true'
}, async () => {
  const runId = `outbox-integration-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const created = await prisma.$transaction(Array.from({ length: 20 }, (_, index) =>
    prisma.outboxEvent.create({
      data: {
        type: 'INTEGRATION_TEST',
        payload: { runId, index },
        status: 'PENDING'
      }
    })
  ));
  const handled = [];
  const handler = async (event) => {
    handled.push(event.id);
    await new Promise((resolve) => setTimeout(resolve, 2));
  };

  try {
    const workerA = createOutboxWorker({ database: prisma, handler, workerId: `${runId}-a` });
    const workerB = createOutboxWorker({ database: prisma, handler, workerId: `${runId}-b` });
    const results = await Promise.all([workerA.processBatch(), workerB.processBatch()]);

    assert.equal(results.reduce((sum, result) => sum + result.processed, 0), 20);
    assert.equal(handled.length, 20);
    assert.equal(new Set(handled).size, 20);

    const completed = await prisma.outboxEvent.count({
      where: { id: { in: created.map((event) => event.id) }, status: 'COMPLETED' }
    });
    assert.equal(completed, 20);
  } finally {
    await prisma.outboxEvent.deleteMany({ where: { id: { in: created.map((event) => event.id) } } });
  }
});
