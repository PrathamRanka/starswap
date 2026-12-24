import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSwipeReplay } from '../src/features/swipe/swipe.idempotency.js';

test('repeating the same swipe returns the original action', () => {
  const swipe = { id: 'swipe-1', type: 'STAR' };
  assert.deepEqual(resolveSwipeReplay(swipe, 'STAR'), { swipe, replayed: true });
});

test('a different action for an already-swiped repository is a conflict', () => {
  assert.throws(
    () => resolveSwipeReplay({ id: 'swipe-1', type: 'STAR' }, 'SKIP'),
    (error) => error.statusCode === 409 && error.code === 'SWIPE_CONFLICT'
  );
});

test('a first swipe proceeds to creation', () => {
  assert.equal(resolveSwipeReplay(null, 'STAR'), null);
});
