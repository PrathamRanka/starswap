import test from 'node:test';
import assert from 'node:assert/strict';
import {
  incrementMetric,
  observeMetric,
  renderRuntimeMetrics,
  resetMetricsForTests,
  setGauge
} from '../src/utils/metrics.js';

test('renders counters with escaped labels and cumulative histogram buckets', () => {
  resetMetricsForTests();
  incrementMetric('starswap_test_requests_total', { route: '/items/:id', result: 'ok' }, 2);
  observeMetric('starswap_test_duration_ms', { route: '/items/:id' }, 7, [5, 10]);
  observeMetric('starswap_test_duration_ms', { route: '/items/:id' }, 12, [5, 10]);
  const output = renderRuntimeMetrics();
  assert.match(output, /# TYPE starswap_test_requests_total counter/);
  assert.match(output, /starswap_test_requests_total\{route="\/items\/:id",result="ok"\} 2/);
  assert.match(output, /starswap_test_duration_ms_bucket\{route="\/items\/:id",le="5"\} 0/);
  assert.match(output, /starswap_test_duration_ms_bucket\{route="\/items\/:id",le="10"\} 1/);
  assert.match(output, /starswap_test_duration_ms_bucket\{route="\/items\/:id",le="\+Inf"\} 2/);
  assert.match(output, /starswap_test_duration_ms_count\{route="\/items\/:id"\} 2/);
  assert.match(output, /starswap_process_resident_memory_bytes/);
});

test('renders gauges and ignores non-finite values', () => {
  resetMetricsForTests();
  setGauge('starswap_test_queue_depth', { queue: 'outbox' }, 4);
  setGauge('starswap_test_invalid', {}, Number.NaN);
  observeMetric('starswap_test_invalid_duration', {}, Number.POSITIVE_INFINITY);
  const output = renderRuntimeMetrics();
  assert.match(output, /# TYPE starswap_test_queue_depth gauge/);
  assert.match(output, /starswap_test_queue_depth\{queue="outbox"\} 4/);
  assert.doesNotMatch(output, /starswap_test_invalid/);
  assert.doesNotMatch(output, /starswap_test_invalid_duration/);
});
