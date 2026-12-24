import test from 'node:test';
import assert from 'node:assert/strict';
import { createTraceContext, getTraceContext, runWithTraceContext } from '../src/utils/traceContext.js';

test('trace context preserves a valid W3C trace ID and creates a child span', () => {
  const trace = createTraceContext('00-0123456789abcdef0123456789abcdef-0123456789abcdef-01', 'request-1');
  assert.equal(trace.traceId, '0123456789abcdef0123456789abcdef');
  assert.equal(trace.parentSpanId, '0123456789abcdef');
  assert.equal(trace.requestId, 'request-1');
  assert.equal(trace.spanId.length, 16);
});

test('invalid traceparent values get a fresh trace ID', () => {
  const trace = createTraceContext('invalid', 'request-2');
  assert.equal(trace.traceId.length, 32);
  assert.equal(trace.parentSpanId, null);
});

test('trace context survives asynchronous work', async () => {
  const trace = createTraceContext(null, 'request-3');
  await runWithTraceContext(trace, async () => {
    await Promise.resolve();
    assert.equal(getTraceContext().requestId, 'request-3');
  });
});
