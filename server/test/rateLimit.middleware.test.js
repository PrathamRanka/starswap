import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimitMiddleware } from '../src/middleware/rateLimit.core.js';

function response() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('Redis rate limiter allows requests within the limit', async () => {
  const client = { eval: async () => [2, 48] };
  const res = response();
  let nextCalled = false;
  await createRateLimitMiddleware(client, { limit: 5 })(
    { ip: '127.0.0.1', session: { userId: 'user-1' } },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, true);
  assert.equal(res.headers['RateLimit-Remaining'], '3');
});

test('Redis rate limiter returns 429 after the configured limit', async () => {
  const client = { eval: async () => [6, 48] };
  const res = response();
  let nextCalled = false;
  await createRateLimitMiddleware(client, { limit: 5 })(
    { ip: '127.0.0.1' },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 429);
});

test('Redis failures fail closed with a 503 error', async () => {
  const client = { eval: async () => { throw new Error('redis down'); } };
  const res = response();
  let nextError;
  await createRateLimitMiddleware(client)({ ip: '127.0.0.1' }, res, (error) => { nextError = error; });
  assert.equal(nextError.statusCode, 503);
  assert.equal(nextError.code, 'RATE_LIMIT_UNAVAILABLE');
});
