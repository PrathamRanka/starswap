import test from 'node:test';
import assert from 'node:assert/strict';
import { createOriginGuard } from '../src/middleware/csrf.middleware.js';

function invoke(guard, { method = 'POST', origin, fetchSite } = {}) {
  const req = { method, get: (name) => name.toLowerCase() === 'origin' ? origin : name.toLowerCase() === 'sec-fetch-site' ? fetchSite : undefined };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  let nextCalled = false;
  guard(req, res, () => { nextCalled = true; });
  return { res, nextCalled };
}

test('origin guard allows configured same-origin mutations', () => {
  const result = invoke(createOriginGuard(['https://starswap.example']), { origin: 'https://starswap.example' });
  assert.equal(result.nextCalled, true);
});

test('origin guard rejects cross-origin mutations', () => {
  const result = invoke(createOriginGuard(['https://starswap.example']), { origin: 'https://evil.example' });
  assert.equal(result.nextCalled, false);
  assert.equal(result.res.statusCode, 403);
  assert.equal(result.res.body.error.code, 'ORIGIN_NOT_ALLOWED');
});

test('origin guard allows safe methods and non-browser clients without Origin', () => {
  const guard = createOriginGuard(['https://starswap.example']);
  assert.equal(invoke(guard, { method: 'GET', origin: 'https://evil.example' }).nextCalled, true);
  assert.equal(invoke(guard, { method: 'POST' }).nextCalled, true);
});

test('origin guard rejects cross-site fetch metadata even without Origin', () => {
  const result = invoke(createOriginGuard(['https://starswap.example']), { fetchSite: 'cross-site' });
  assert.equal(result.nextCalled, false);
  assert.equal(result.res.statusCode, 403);
});
