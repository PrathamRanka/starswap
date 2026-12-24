const counters = new Map();
const gauges = new Map();
const histograms = new Map();
const DEFAULT_BUCKETS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

const safe = (value) => String(value)
  .replace(/\\/g, '\\\\')
  .replace(/\n/g, '\\n')
  .replace(/"/g, '\\"');
const keyFor = (name, labels) => JSON.stringify([name, Object.entries(labels).sort()]);
const renderLabels = (labels, extra = {}) => {
  const all = { ...labels, ...extra };
  const entries = Object.entries(all);
  return entries.length
    ? `{${entries.map(([key, value]) => `${key}="${safe(value)}"`).join(',')}}`
    : '';
};

export function incrementMetric(name, labels = {}, amount = 1) {
  if (!Number.isFinite(amount) || amount < 0) return;
  const key = keyFor(name, labels);
  const entry = counters.get(key) || { name, labels, value: 0 };
  entry.value += amount;
  counters.set(key, entry);
}

export function setGauge(name, labels = {}, value = 0) {
  if (!Number.isFinite(Number(value))) return;
  gauges.set(keyFor(name, labels), { name, labels, value: Number(value) });
}

export function observeMetric(name, labels = {}, value = 0, buckets = DEFAULT_BUCKETS) {
  const observation = Number(value);
  if (!Number.isFinite(observation)) return;
  const key = keyFor(name, labels);
  const sortedBuckets = [...new Set(buckets.map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
  const entry = histograms.get(key) || {
    name,
    labels,
    buckets: sortedBuckets,
    counts: sortedBuckets.map(() => 0),
    count: 0,
    sum: 0
  };
  entry.count += 1;
  entry.sum += observation;
  entry.buckets.forEach((bound, index) => {
    if (observation <= bound) entry.counts[index] += 1;
  });
  histograms.set(key, entry);
}

export function renderRuntimeMetrics() {
  const memory = process.memoryUsage();
  setGauge('starswap_process_resident_memory_bytes', {}, memory.rss);
  setGauge('starswap_process_heap_used_bytes', {}, memory.heapUsed);
  setGauge('starswap_process_heap_total_bytes', {}, memory.heapTotal);
  setGauge('starswap_process_external_memory_bytes', {}, memory.external);
  setGauge('starswap_process_uptime_seconds', {}, process.uptime());

  const lines = [];
  const metricTypes = new Map();
  const add = (name, type, line) => {
    if (!metricTypes.has(name)) {
      metricTypes.set(name, type);
      lines.push(`# TYPE ${name} ${type}`);
    }
    lines.push(line);
  };

  for (const entry of counters.values()) {
    add(entry.name, 'counter', `${entry.name}${renderLabels(entry.labels)} ${entry.value}`);
  }
  for (const entry of gauges.values()) {
    add(entry.name, 'gauge', `${entry.name}${renderLabels(entry.labels)} ${entry.value}`);
  }
  for (const entry of histograms.values()) {
    entry.buckets.forEach((bound, index) => {
      add(entry.name, 'histogram', `${entry.name}_bucket${renderLabels(entry.labels, { le: bound })} ${entry.counts[index]}`);
    });
    add(entry.name, 'histogram', `${entry.name}_bucket${renderLabels(entry.labels, { le: '+Inf' })} ${entry.count}`);
    add(entry.name, 'histogram', `${entry.name}_sum${renderLabels(entry.labels)} ${entry.sum.toFixed(3)}`);
    add(entry.name, 'histogram', `${entry.name}_count${renderLabels(entry.labels)} ${entry.count}`);
  }

  for (const entry of gauges.values()) {
    if (metricTypes.has(entry.name)) continue;
    add(entry.name, 'gauge', `${entry.name}${renderLabels(entry.labels)} ${entry.value}`);
  }
  return lines.length ? `${lines.join('\n')}\n` : '';
}

export function resetMetricsForTests() {
  counters.clear();
  gauges.clear();
  histograms.clear();
}
