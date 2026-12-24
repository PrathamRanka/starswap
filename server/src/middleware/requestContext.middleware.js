import { randomUUID } from 'node:crypto';
import { incrementMetric, observeMetric, renderRuntimeMetrics, resetMetricsForTests as resetRuntimeMetrics } from '../utils/metrics.js';
import { createTraceContext, runWithTraceContext } from '../utils/traceContext.js';

export function requestContext(req, res, next) {
  const supplied = req.get('x-request-id');
  req.requestId = supplied && /^[a-zA-Z0-9._-]{1,100}$/.test(supplied) ? supplied : randomUUID();
  const trace = createTraceContext(req.get('traceparent'), req.requestId);
  req.traceId = trace.traceId;
  res.setHeader('X-Request-Id', req.requestId);
  res.setHeader('X-Trace-Id', trace.traceId);

  const startedAt = process.hrtime.bigint();
  res.once('finish', () => {
    // Use Express's matched route template, never raw path parameters, to keep
    // metric cardinality bounded and avoid putting user identifiers in labels.
    const route = req.route?.path
      ? `${req.baseUrl || ''}${req.route.path}`
      : req.path.startsWith('/health/') ? req.path : 'unmatched';
    const labels = {
      method: req.method,
      route: String(route),
      status: String(res.statusCode)
    };
    incrementMetric('starswap_http_requests_total', labels);
    observeMetric(
      'starswap_http_request_duration_ms',
      { method: labels.method, route: labels.route },
      Number(process.hrtime.bigint() - startedAt) / 1e6,
      [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
    );
  });

  runWithTraceContext(trace, next);
}

export function renderPrometheusMetrics() {
  return renderRuntimeMetrics();
}

export function resetMetricsForTests() {
  resetRuntimeMetrics();
}
