import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes, randomUUID } from 'node:crypto';

const storage = new AsyncLocalStorage();

export function createTraceContext(traceparent, requestId) {
  const match = typeof traceparent === 'string'
    ? traceparent.match(/^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i)
    : null;
  const traceId = match && !/^0+$/.test(match[1]) ? match[1].toLowerCase() : randomUUID().replace(/-/g, '');
  const parentSpanId = match && !/^0+$/.test(match[2]) ? match[2].toLowerCase() : null;
  return {
    traceId,
    spanId: randomBytes(8).toString('hex'),
    parentSpanId,
    requestId
  };
}

export function runWithTraceContext(context, callback) {
  return storage.run(context, callback);
}

export function getTraceContext() {
  return storage.getStore() || {};
}
