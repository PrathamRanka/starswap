import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { requestContext, renderPrometheusMetrics, resetMetricsForTests } from '../src/middleware/requestContext.middleware.js';

test('request context preserves a safe request id and emits metrics on finish', () => {
  resetMetricsForTests();
  const req = {
    method: 'GET',
    path: '/health/live',
    headers: { 'x-request-id': 'test-request-42' },
    get(name) { return this.headers[name.toLowerCase()]; }
  };
  const res = new EventEmitter();
  res.headers = {};
  res.statusCode = 200;
  res.setHeader = (key, value) => { res.headers[key] = value; };
  let nextCalled = false;

  requestContext(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.requestId, 'test-request-42');
  assert.equal(res.headers['X-Request-Id'], 'test-request-42');
  res.emit('finish');

  const metrics = renderPrometheusMetrics();
  assert.match(metrics, /starswap_http_requests_total/);
  assert.match(metrics, /route="\\/health\\/live"/);
});

test('request context replaces malformed request ids', () => {
  resetMetricsForTests();
  const req = {
    method: 'GET',
    path: '/',
    headers: { 'x-request-id': 'bad id' },
    get(name) { return this.headers[name.toLowerCase()]; }
  };
  const res = new EventEmitter();
  res.setHeader = () => {};
  res.statusCode = 200;

  requestContext(req, res, () => {});
  assert.notEqual(req.requestId, 'bad id');
  assert.match(req.requestId, /^[0-9a-f-]{36}$/);

  res.emit('finish');
});
