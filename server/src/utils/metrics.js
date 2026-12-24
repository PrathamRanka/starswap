const counters = new Map();
const gauges = new Map();
const observations = new Map();
const safe = (value) => String(value).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"');
const keyFor = (name, labels) => JSON.stringify([name, Object.entries(labels).sort()]);

export function incrementMetric(name, labels = {}, amount = 1) {
  const key = keyFor(name, labels);
  const entry = counters.get(key) || { name, labels, value: 0 };
  entry.value += amount;
  counters.set(key, entry);
}

export function setGauge(name, labels = {}, value = 0) {
  gauges.set(keyFor(name, labels), { name, labels, value });
}

export function observeMetric(name, labels = {}, value = 0) {
  const key = keyFor(name, labels);
  const entry = observations.get(key) || { name, labels, count: 0, sum: 0 };
  entry.count += 1;
  entry.sum += value;
  observations.set(key, entry);
}

export function renderRuntimeMetrics() {
  const lines = [];
  for (const entry of [...counters.values(), ...gauges.values()]) {
    const labels = Object.entries(entry.labels).map(([k, v]) => `${k}="${safe(v)}"`).join(',');
    lines.push(`${entry.name}{${labels}} ${entry.value}`);
  }
  for (const entry of observations.values()) {
    const labels = Object.entries(entry.labels).map(([k, v]) => `${k}="${safe(v)}"`).join(',');
    lines.push(`${entry.name}_sum{${labels}} ${entry.sum.toFixed(3)}`);
    lines.push(`${entry.name}_count{${labels}} ${entry.count}`);
  }
  return lines.length ? `${lines.join('\n')}\n` : '';
}
