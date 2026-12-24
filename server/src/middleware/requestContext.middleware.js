import { randomUUID } from 'node:crypto';

const counters = new Map();
const durations = new Map();

const label = (value) => String(value).replace(/[^a-zA-Z0-9_]/g, '_');

export function requestContext(req, res, next) {
  const supplied = req.get('x-request-id');
  req.requestId = supplied && /^[a-zA-Z0-9._-]{1,100}$/.test(supplied)
    ? supplied
    : randomUUID();
  res.setHeader('X-Request-Id', req.requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const route = req.route?.path
      ? `${req.baseUrl || ''}${req.route.path}`
      : req.path.startsWith('/health/') ? req.path : 'unmatched';
    const key = `${label(req.method)},${label(route)},${res.statusCode}`;
    counters.set(key, (counters.get(key) || 0) + 1);
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const duration = durations.get(key) || { count: 0, sum: 0 };
    duration.count += 1;
    duration.sum += elapsedMs;
    durations.set(key, duration);
  });
  next();
}

export function renderPrometheusMetrics() {
  const lines = [
    '# HELP starswap_http_requests_total Total HTTP responses.',
    '# TYPE starswap_http_requests_total counter'
  ];
  for (const [key, value] of counters) {
    const [method, route, status] = key.split(',');
    lines.push(`starswap_http_requests_total{method="${method}",route="${route}",status="${status}"} ${value}`);
  }
  lines.push(
    '# HELP starswap_http_request_duration_ms_sum Sum of HTTP request durations in milliseconds.',
    '# TYPE starswap_http_request_duration_ms_sum counter',
    '# HELP starswap_http_request_duration_ms_count Number of HTTP request durations.',
    '# TYPE starswap_http_request_duration_ms_count counter'
  );
  for (const [key, value] of durations) {
    const [method, route, status] = key.split(',');
    const labels = `method="${method}",route="${route}",status="${status}"`;
    lines.push(`starswap_http_request_duration_ms_sum{${labels}} ${value.sum.toFixed(3)}`);
    lines.push(`starswap_http_request_duration_ms_count{${labels}} ${value.count}`);
  }
  return `${lines.join('\n')}\n`;
}

export function resetMetricsForTests() {
  counters.clear();
  durations.clear();
}
