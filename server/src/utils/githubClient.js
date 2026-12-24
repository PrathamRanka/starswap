import logger from './logger.js';
import { createBulkhead, createCircuitBreaker } from './circuitBreaker.js';

const bulkhead = createBulkhead({ maxConcurrent: 5, maxQueue: 20 });
const breaker = createCircuitBreaker({
  failureThreshold: 5,
  resetTimeoutMs: 30_000,
  shouldTrip: (error) => !error.response || error.response.status === 429 || error.response.status >= 500
});

async function request(endpoint) {
  const url = new URL(endpoint, 'https://api.github.com');
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'Starswap-Backend' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) {
    const error = new Error(`GitHub API Error: ${response.statusText}`);
    error.response = { status: response.status };
    error.retryAfterSeconds = Number(response.headers.get('retry-after')) || null;
    throw error;
  }
  return { data: await response.json() };
}

export default {
  get(endpoint) {
    if (!process.env.GITHUB_TOKEN) logger.warn('No GITHUB_TOKEN provided. GitHub API uses the unauthenticated rate limit.');
    return bulkhead.run(() => breaker.execute(() => request(endpoint)));
  },
  diagnostics() {
    return { circuitState: breaker.state, activeRequests: bulkhead.active, queuedRequests: bulkhead.queued };
  }
};
