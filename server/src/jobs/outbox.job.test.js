import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutboxWorker } from './outbox.job.js';

function createDatabase(events) {
  return {
    async $transaction(callback) {
      return callback({
        async $queryRawUnsafe() { return events; }
      });
    },
    outboxEvent: {
      async updateMany() { return { count: 1 }; }
    }
  };
}

test('outbox processes a claimed batch with bounded concurrency', async () => {
  const events = Array.from({ length: 8 }, (_, index) => ({
    id: `event-${index}`, attempts: 1
  }));
  let active = 0;
  let maxActive = 0;
  const worker = createOutboxWorker({
    database: createDatabase(events),
    handler: async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 8));
      active -= 1;
    },
    workerId: 'worker-test'
  });

  const result = await worker.processBatch();
  assert.equal(result.processed, 8);
  assert.equal(result.claimed, 8);
  assert.ok(maxActive > 1, 'expected more than one event to run concurrently');
  assert.ok(maxActive <= 3, 'worker exceeded its concurrency limit');
});

test('worker drain waits for active work and rejects new batches', async () => {
  let release;
  let started;
  const startedPromise = new Promise((resolve) => { started = resolve; });
  const handlerGate = new Promise((resolve) => { release = resolve; });
  const worker = createOutboxWorker({
    database: createDatabase([{ id: 'event-drain', attempts: 1 }]),
    handler: async () => {
      started();
      await handlerGate;
    },
    workerId: 'worker-drain'
  });

  const batch = worker.processBatch();
  await startedPromise;
  worker.stopAccepting();
  let drained = false;
  const drain = worker.waitForIdle().then(() => { drained = true; });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(drained, false);

  release();
  await Promise.all([batch, drain]);
  assert.equal(drained, true);
  const rejected = await worker.processBatch();
  assert.equal(rejected.skipped, true);
  assert.equal(rejected.reason, 'stopping');
});
