import test from 'node:test';
import assert from 'node:assert/strict';
import { withDistributedLease } from '../src/utils/distributedLease.js';

test('lease skips work if another owner holds it', async () => {
  let called = false;
  const result = await withDistributedLease('unit', async () => { called = true; }, { client: { set: async () => null } });
  assert.equal(result.acquired, false);
  assert.equal(called, false);
});

test('lease releases only its owner token', async () => {
  const calls = [];
  const client = { set: async () => 'OK', eval: async (_script, args) => { calls.push(args.arguments[0]); return 1; } };
  const result = await withDistributedLease('unit', async () => 'ok', { client, ttlMs: 1000, renewEveryMs: 5000 });
  assert.equal(result.result, 'ok');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].length, 36);
});
