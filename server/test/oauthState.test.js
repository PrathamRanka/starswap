import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesOAuthState } from '../src/features/auth/oauthState.js';

test('accepts an exact OAuth state match', () => {
  assert.equal(matchesOAuthState('a'.repeat(64), 'a'.repeat(64)), true);
});

test('rejects mismatched and missing OAuth state values', () => {
  assert.equal(matchesOAuthState('a'.repeat(64), 'b'.repeat(64)), false);
  assert.equal(matchesOAuthState('short', 'longer'), false);
  assert.equal(matchesOAuthState(undefined, 'state'), false);
  assert.equal(matchesOAuthState('state', undefined), false);
});
