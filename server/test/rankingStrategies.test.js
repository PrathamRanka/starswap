import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRankingStrategy, rankingStrategyNames } from '../src/features/repo/rankingStrategies.js';

test('ranking strategies preserve current feed ordering and fallback safely', () => {
  assert.deepEqual(rankingStrategyNames, ['trending', 'popular', 'recent']);
  assert.deepEqual(resolveRankingStrategy('popular'), [{ githubStars: 'desc' }, { id: 'desc' }]);
  assert.deepEqual(resolveRankingStrategy('recent'), [{ createdAt: 'desc' }, { id: 'desc' }]);
  assert.deepEqual(resolveRankingStrategy('invalid'), [{ visibilityScore: 'desc' }, { id: 'desc' }]);
});
