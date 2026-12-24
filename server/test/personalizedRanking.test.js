import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLanguagePreferences, rankRepositories } from '../src/features/repo/personalizedRanking.js';

const now = Date.parse('2026-12-25T12:00:00.000Z');
const repo = (id, language, stars = 100, daysOld = 10) => ({
  id,
  language,
  githubStars: stars,
  engagementScore: 10,
  createdAt: new Date(now - daysOld * 86_400_000)
});

test('language preferences learn from STAR and SKIP history', () => {
  const preferences = buildLanguagePreferences([
    { type: 'STAR', repo: { language: 'TypeScript' } },
    { type: 'STAR', repo: { language: 'TypeScript' } },
    { type: 'SKIP', repo: { language: 'Python' } }
  ]);
  assert.ok(preferences.get('typescript') > 0.5);
  assert.ok(preferences.get('python') < 0.5);
});

test('ranking prioritizes a preferred language over a more popular alternative', () => {
  const history = [
    { type: 'STAR', repo: { language: 'Rust' } },
    { type: 'STAR', repo: { language: 'Rust' } },
    { type: 'STAR', repo: { language: 'Rust' } }
  ];
  const ranked = rankRepositories([
    repo('a', 'Python', 100_000, 1),
    repo('b', 'Rust', 100, 30)
  ], history, { now });
  assert.equal(ranked[0].id, 'b');
});

test('ranking is deterministic for equal candidates', () => {
  const candidates = [repo('z', 'Go'), repo('a', 'Go')];
  assert.deepEqual(
    rankRepositories(candidates, [], { now }).map(({ id }) => id),
    rankRepositories(candidates, [], { now }).map(({ id }) => id)
  );
});

test('diversity pass avoids long same-language runs when alternatives exist', () => {
  const ranked = rankRepositories([
    repo('a', 'TypeScript'), repo('b', 'TypeScript'),
    repo('c', 'TypeScript'), repo('d', 'Python')
  ], [
    { type: 'STAR', repo: { language: 'TypeScript' } },
    { type: 'STAR', repo: { language: 'TypeScript' } }
  ], { now });
  const languages = ranked.map(({ language }) => language);
  assert.notDeepEqual(languages.slice(0, 3), ['TypeScript', 'TypeScript', 'TypeScript']);
});
