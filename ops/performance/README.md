# StarSwap performance checks

Run k6 against staging. The default target is the liveness endpoint and does not mutate data.

    BASE_URL=https://staging.example.com k6 run ops/performance/k6-smoke.js

Tune arrival rate and duration:

    BASE_URL=https://staging.example.com RATE=25 DURATION=5m k6 run ops/performance/k6-smoke.js

For an authenticated read-only route, set TARGET_PATH and SESSION_COOKIE using a dedicated staging account. Never run write benchmarks against production accounts.

The starter thresholds are failures below 2%, p95 below 1 second, and p99 below 2 seconds. They are guardrails, not measured production SLOs. Record commit SHA, deployment size, dataset size, arrival rate, duration, and the k6 summary for every comparison.

Recommended progression:
1. Liveness baseline.
2. Authenticated feed reads with 1k, 10k, and 100k repository fixtures.
3. Redis rate limiting under multi-replica traffic.
4. Swipe writes using disposable test users and repositories.
5. Outbox drain throughput with a deterministic fake GitHub handler.

The current smoke scenario validates HTTP availability and latency only. It does not establish feed, database, or write-path capacity.