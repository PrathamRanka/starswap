const MAX_CANDIDATES = 500;
const HISTORY_LIMIT = 100;
const MAX_CONSECUTIVE_LANGUAGE = 2;

function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function normalizedLanguage(value) {
  return typeof value === 'string' && value.trim()
    ? value.trim().toLowerCase()
    : null;
}

export function buildLanguagePreferences(history = []) {
  const signals = new Map();
  for (const action of history) {
    const language = normalizedLanguage(action.repo?.language);
    if (!language) continue;
    const current = signals.get(language) || 0;
    signals.set(language, current + (action.type === 'STAR' ? 1 : action.type === 'SKIP' ? -0.35 : 0));
  }
  const maxSignal = Math.max(1, ...[...signals.values()].map(Math.abs));
  return new Map([...signals].map(([language, signal]) => [
    language,
    Math.max(0, Math.min(1, 0.5 + signal / (2 * maxSignal)))
  ]));
}

function scoreRepository(repo, preferences, now) {
  const language = normalizedLanguage(repo.language);
  const languageAffinity = language ? (preferences.get(language) ?? 0.35) : 0.2;
  const popularity = Math.log1p(Math.max(0, finite(repo.githubStars))) / Math.log1p(100_000);
  const engagement = Math.log1p(Math.max(0, finite(repo.engagementScore))) / Math.log1p(1_000);
  const ageDays = Math.max(0, (now - new Date(repo.createdAt).getTime()) / 86_400_000);
  const freshness = Number.isFinite(ageDays) ? Math.exp(-ageDays / 180) : 0;
  return languageAffinity * 0.55
    + Math.min(1, popularity) * 0.20
    + Math.min(1, engagement) * 0.15
    + freshness * 0.10;
}

export function rankRepositories(candidates, history = [], options = {}) {
  const now = options.now ?? Date.now();
  const preferences = buildLanguagePreferences(history);
  const ranked = candidates
    .map((repo) => ({ repo, score: scoreRepository(repo, preferences, now) }))
    .sort((a, b) => b.score - a.score || a.repo.id.localeCompare(b.repo.id));

  // Greedy diversity pass: avoid showing more than two consecutive repos
  // in the same language when another language is available.
  const result = [];
  const remaining = [...ranked];
  while (remaining.length) {
    const previousLanguage = normalizedLanguage(result.at(-1)?.language);
    const previousCount = previousLanguage
      ? result.slice().reverse().findIndex((repo) => normalizedLanguage(repo.language) !== previousLanguage)
      : -1;
    const consecutive = previousLanguage
      ? (previousCount === -1 ? result.length : previousCount)
      : 0;
    let nextIndex = remaining.findIndex(({ repo }) =>
      consecutive < MAX_CONSECUTIVE_LANGUAGE
      || normalizedLanguage(repo.language) !== previousLanguage
    );
    if (nextIndex < 0) nextIndex = 0;
    result.push(remaining.splice(nextIndex, 1)[0].repo);
  }
  return result;
}

export const personalizedFeedLimits = Object.freeze({
  candidates: MAX_CANDIDATES,
  history: HISTORY_LIMIT
});
