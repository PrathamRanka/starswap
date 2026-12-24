import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveIdempotencyReplay, resolveSwipeReplay } from '../src/features/swipe/swipe.idempotency.js';

test('same idempotency key and payload replays the original swipe', () => {
  const swipe = { id: 'swipe-1', repoId: 'repo-1', type: 'STAR' };
  assert.deepEqual(resolveIdempotencyReplay(swipe, 'repo-1', 'STAR'), { swipe, replayed: true });
});

test('reusing an idempotency key for another payload is rejected', () => {
  const swipe = { id: 'swipe-1', repoId: 'repo-1', type: 'STAR' };
  assert.throws(
    () => resolveIdempotencyReplay(swipe, 'repo-2', 'STAR'),
    (error) => error.statusCode === 409 && error.code === 'IDEMPOTENCY_KEY_REUSED'
  );
});

test('same repository and swipe type is naturally idempotent', () => {
  const swipe = { id: 'swipe-1', repoId: 'repo-1', type: 'SKIP' };
  assert.deepEqual(resolveSwipeReplay(swipe, 'SKIP'), { swipe, replayed: true });
});

test('changing swipe type for an already swiped repository conflicts', () => {
  const swipe = { id: 'swipe-1', repoId: 'repo-1', type: 'STAR' };
  assert.throws(
    () => resolveSwipeReplay(swipe, 'SKIP'),
    (error) => error.statusCode === 409 && error.code === 'SWIPE_CONFLICT'
  );
});
