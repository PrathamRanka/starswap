import { randomUUID } from 'node:crypto';
import logger from './logger.js';
import { incrementMetric, observeMetric } from './metrics.js';

const RELEASE = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";
const RENEW = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('PEXPIRE', KEYS[1], ARGV[2]) else return 0 end";

export async function withDistributedLease(name, task, { ttlMs = 60_000, renewEveryMs = Math.floor(ttlMs / 3), client } = {}) {
  const redis = client || (await import('../config/redis.js')).default;
  const key = `lease:${name}`;
  const owner = randomUUID();
  if (!await redis.set(key, owner, { NX: true, PX: ttlMs })) {
    incrementMetric('starswap_job_lease_total', { job: name, result: 'skipped' });
    return { acquired: false };
  }
  incrementMetric('starswap_job_lease_total', { job: name, result: 'acquired' });
  const started = Date.now();
  let leaseLost = false;
  let renewing = false;
  const heartbeat = setInterval(async () => {
    if (renewing || leaseLost) return;
    renewing = true;
    try {
      leaseLost = Number(await redis.eval(RENEW, { keys: [key], arguments: [owner, String(ttlMs)] })) !== 1;
    } catch (error) {
      leaseLost = true;
      logger.error('Distributed lease renewal failed', { name, error: error.message });
    } finally { renewing = false; }
  }, renewEveryMs);
  heartbeat.unref?.();
  let outcome = 'success';
  try {
    const result = await task({ owner, isLeaseLost: () => leaseLost });
    if (leaseLost) {
      outcome = 'lease_lost';
      logger.error('Distributed lease lost during task', { name });
    }
    return { acquired: true, result, leaseLost };
  } catch (error) {
    outcome = 'error';
    throw error;
  } finally {
    clearInterval(heartbeat);
    observeMetric('starswap_job_duration_ms', { job: name, outcome }, Date.now() - started);
    incrementMetric('starswap_job_runs_total', { job: name, outcome });
    try { await redis.eval(RELEASE, { keys: [key], arguments: [owner] }); }
    catch (error) { logger.error('Distributed lease release failed', { name, error: error.message }); }
  }
}
