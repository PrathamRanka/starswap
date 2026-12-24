import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutboxWorker } from '../src/jobs/outbox.job.js';

function databaseWith(events) {
  const updates = [];
  return {
    updates,
    async $transaction(callback) {
      return callback({
        $queryRawUnsafe: async (query) => {
          assert.match(query, /FOR UPDATE SKIP LOCKED/);
          return events;
        }
      });
    },
    outboxEvent: {
      updateMany: async (args) => { updates.push(args); return { count: 1 }; }
    }
  };
}

test('outbox worker claims and completes events with an ownership check', async () => {
  const database = databaseWith([{
    id: 'event-1', type: 'GITHUB_STAR', payload: {}, attempts: 1
  }]);
  const worker = createOutboxWorker({ database, handler: async () => {}, workerId: 'worker-a' });
  const result = await worker.processBatch();
  assert.equal(result.processed, 1);
  assert.equal(database.updates[0].where.lockedBy, 'worker-a');
  assert.equal(database.updates[0].data.status, 'COMPLETED');
  assert.equal(database.updates[0].data.leaseUntil, null);
});

test('outbox worker dead-letters permanent failures', async () => {
  const database = databaseWith([{
    id: 'event-2', type: 'GITHUB_STAR', payload: {}, attempts: 1
  }]);
  const worker = createOutboxWorker({
    database,
    handler: async () => { const error = Error('invalid payload'); error.permanent = true; throw error; },
    workerId: 'worker-b'
  });
  const result = await worker.processBatch();
  assert.equal(result.claimed, 1);
  assert.equal(database.updates[0].data.status, 'FAILED');
  assert.equal(database.updates[0].data.lockedBy, null);
});

test('outbox worker refuses to complete an event after losing ownership', async () => {
  const database = databaseWith([{
    id: 'event-3', type: 'GITHUB_STAR', payload: {}, attempts: 1
  }]);
  database.outboxEvent.updateMany = async () => ({ count: 0 });
  const worker = createOutboxWorker({ database, handler: async () => {}, workerId: 'worker-c' });
  const result = await worker.processBatch();
  assert.equal(result.processed, 0);
});
