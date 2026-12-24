import { randomUUID } from 'node:crypto';
import { renderRuntimeMetrics } from '../utils/metrics.js';
import { createTraceContext, runWithTraceContext } from '../utils/traceContext.js';

const counters = new Map();
const durations = new Map();
const escapeLabel = (value) => String(value).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"');

export function requestContext(req, res, next) {
  const supplied = req.get('x-request-id');
  req.requestId = supplied && /^[a-zA-Z0-9._-]{1,100}$/.test(supplied) ? supplied : randomUUID();
  const trace = createTraceContext(req.get('traceparent'), req.requestId);
  req.traceId = trace.traceId;
  res.setHeader('X-Request-Id', req.requestId);
  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const route = req.route?.path ? `${req.baseUrl || ''}${req.route.path}` : req.path.startsWith('/health/') ? req.path : 'unmatched';
    const key = JSON.stringify([req.method, route, res.statusCode]);
    counters.set(key, (counters.get(key) || 0) + 1);
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const duration = durations.get(key) || { count: 0, sum: 0 };
    duration.count += 1;
    duration.sum += elapsedMs;
    durations.set(key, duration);
  });
  runWithTraceContext(trace, next);
}

export function renderPrometheusMetrics() {
  const lines = [
    '# HELP starswap_http_requests_total Total HTTP responses.',
    '# TYPE starswap_http_requests_total counter',
    '# HELP starswap_http_request_duration_ms HTTP request duration summary in milliseconds.',
    '# TYPE starswap_http_request_duration_ms summary'
  ];
  for (const [key, value] of counters) {
    const [method, route, status] = JSON.parse(key);
    const labels = `method="${escapeLabel(method)}",route="${escapeLabel(route)}",status="${escapeLabel(status)}"`;
    lines.push(`starswap_http_requests_total{${labels}} ${value}`);
  }
  for (const [key, value] of durations) {
    const [method, route, status] = JSON.parse(key);
    const labels = `method="${escapeLabel(method)}",route="${escapeLabel(route)}",status="${escapeLabel(status)}"`;
    lines.push(`starswap_http_request_duration_ms_sum{${labels}} ${value.sum.toFixed(3)}`);
    lines.push(`starswap_http_request_duration_ms_count{${labels}} ${value.count}`);
  }
  return `${lines.join('\n')}\n${renderRuntimeMetrics()}`;
}

export function resetMetricsForTests() {
  counters.clear();
  durations.clear();
}
