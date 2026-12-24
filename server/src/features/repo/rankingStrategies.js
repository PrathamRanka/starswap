const strategies = Object.freeze({
  trending: [{ visibilityScore: 'desc' }, { id: 'desc' }],
  popular: [{ githubStars: 'desc' }, { id: 'desc' }],
  recent: [{ createdAt: 'desc' }, { id: 'desc' }]
});
export function resolveRankingStrategy(name) { return strategies[name] || strategies.trending; }
export const rankingStrategyNames = Object.freeze(Object.keys(strategies));
