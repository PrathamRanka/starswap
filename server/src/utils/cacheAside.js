import { randomUUID } from 'node:crypto';

const RELEASE_LOCK_SCRIPT = `
  if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
  end
  return 0
`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function readCachedValue(redis, key) {
  try {
    const raw = await redis.get(key);
    if (raw === null || raw === undefined) return { hit: false };
    return { hit: true, value: JSON.parse(raw) };
  } catch {
    return { hit: false };
  }
}

/**
 * Cache-aside with a short Redis lease to coalesce concurrent cache misses.
 * Redis remains an optimisation: callers still get a database result if Redis
 * is unavailable or another request holds the refresh lease for too long.
 */
export async function getOrLoadWithStampedeProtection({
  redis,
  key,
  load,
  ttlSeconds = 60,
  ttlJitterSeconds = 15,
  lockTtlMs = 5_000,
  waitMs = 150,
  pollMs = 25,
  random = Math.random,
  wait = sleep
}) {
  const cached = await readCachedValue(redis, key);
  if (cached.hit) return cached.value;

  const lockKey = `cache:refresh:${key}`;
  const lockToken = randomUUID();
  let ownsLock = false;

  try {
    ownsLock = (await redis.set(lockKey, lockToken, {
      NX: true,
      PX: lockTtlMs
    })) === 'OK';
  } catch {
    return load();
  }

  if (!ownsLock) {
    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      await wait(Math.min(pollMs, Math.max(0, deadline - Date.now())));
      const refreshed = await readCachedValue(redis, key);
      if (refreshed.hit) return refreshed.value;
    }
    // Do not let a slow cache refresh turn into unbounded request queuing.
    return load();
  }

  try {
    // Another request may have populated the value between our first GET and SET.
    const refreshed = await readCachedValue(redis, key);
    if (refreshed.hit) return refreshed.value;

    const value = await load();
    const ttl = ttlSeconds + Math.floor(random() * (ttlJitterSeconds + 1));
    try {
      await redis.set(key, JSON.stringify(value), { EX: ttl });
    } catch {
      // The database result is still valid when Redis cannot store it.
    }
    return value;
  } finally {
    try {
      await redis.eval(RELEASE_LOCK_SCRIPT, {
        keys: [lockKey],
        arguments: [lockToken]
      });
    } catch {
      // The lock has a short expiry, so a failed release cannot strand the key.
    }
  }
}
