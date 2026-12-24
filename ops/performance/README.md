# StarSwap performance checks

Run k6 against staging. The default target is the liveness endpoint and does not mutate data.

    BASE_URL=https://staging.example.com k6 run ops/performance/k6-smoke.js

Tune arrival rate and duration:

    BASE_URL=https://staging.example.com RATE=25 DURATION=5m k6 run ops/performance/k6-smoke.js

For an authenticated read-only route, set TARGET_PATH and SESSION_COOKIE using a dedicated staging account. Never run write benchmarks against production accounts.

## Starter thresholds

The k6 smoke script currently uses guardrails of failures below 2%, p95 below 1 second, and p99 below 2 seconds. These are smoke-test thresholds, not the proposed service objectives in the monitoring guide. The initial monitoring alert objective is aggregate API p95 below 750 ms and 5xx ratio below 2%. Tune both only after observing representative staging and production traffic.

The current scenario validates HTTP availability and latency only. It does not establish feed, database, outbox, or write-path capacity.

## Benchmark progression

1. Liveness baseline.
2. Authenticated feed reads with 1k, 10k, and 100k repository fixtures.
3. Redis rate limiting under multi-replica traffic.
4. Swipe writes using disposable test users and repositories.
5. Outbox drain throughput with a deterministic fake GitHub handler.

For every run, record the commit SHA, instance type, CPU/memory limits, dataset size, arrival rate, duration, and the k6 summary. Capture p50/p95/p99 and error rate. Compare runs only when the environment and dataset are sufficiently similar.

Never run write benchmarks against production accounts. Use disposable staging users and repositories for mutation tests. See [Monitoring and starter SLOs](../monitoring/README.md) for the metrics and alerting context.
