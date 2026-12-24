import test from 'node:test';
import assert from 'node:assert/strict';

function classify(existing, requestedType) {
  if (!existing) return { replayed: false };
  if (existing.type !== requestedType) return { replayed: false, conflict: true };
  return { replayed: true, swipe: existing };
}

test('repeating the same swipe is an idempotent replay', () => {
  const swipe = { id: 'swipe-1', type: 'STAR' };
  assert.deepEqual(classify(swipe, 'STAR'), { replayed: true, swipe });
});

test('a different action for an already-swiped repository is a conflict', () => {
  assert.deepEqual(classify({ id: 'swipe-1', type: 'STAR' }, 'SKIP'), { replayed: false, conflict: true });
});

test('a first swipe is not a replay', () => {
  assert.deepEqual(classify(null, 'STAR'), { replayed: false });
});
