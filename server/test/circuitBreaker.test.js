import test from 'node:test';
import assert from 'node:assert/strict';
import { createBulkhead, createCircuitBreaker } from '../src/utils/circuitBreaker.js';

test('circuit opens after consecutive failures and rejects calls', async () => {
  const breaker = createCircuitBreaker({ failureThreshold: 2 });
  await assert.rejects(breaker.execute(async () => { throw Error('offline'); }));
  await assert.rejects(breaker.execute(async () => { throw Error('offline'); }));
  assert.equal(breaker.state, 'OPEN');
  await assert.rejects(breaker.execute(async () => 'no'), { code: 'CIRCUIT_OPEN' });
});

test('circuit closes after a successful recovery probe', async () => {
  let time = 0;
  const breaker = createCircuitBreaker({ failureThreshold: 1, resetTimeoutMs: 10, now: () => time });
  await assert.rejects(breaker.execute(async () => { throw Error('offline'); }));
  time = 11;
  assert.equal(await breaker.execute(async () => 'ok'), 'ok');
  assert.equal(breaker.state, 'CLOSED');
});

test('bulkhead bounds active work and queue size', async () => {
  const bulkhead = createBulkhead({ maxConcurrent: 1, maxQueue: 1 });
  let release;
  const first = bulkhead.run(() => new Promise((resolve) => { release = resolve; }));
  const second = bulkhead.run(async () => 'second');
  await assert.rejects(bulkhead.run(async () => 'third'), { code: 'BULKHEAD_FULL' });
  release('first');
  assert.equal(await first, 'first');
  assert.equal(await second, 'second');
});
