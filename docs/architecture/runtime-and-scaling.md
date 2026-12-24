# Runtime architecture and scaling

StarSwap is a modular monolith with independently deployable API and worker processes. The API owns HTTP traffic. The worker owns scheduled maintenance and outbox delivery. PostgreSQL is the durable source of truth; Redis provides shared sessions, rate limits, cache generations, and short-lived coordination.

## Runtime roles

- API: request context, security middleware, Redis-backed global rate limiting, sessions, feature routes, health checks, and HTTP metrics.
- Worker: GitHub repository sync, abuse monitoring, leaderboard recalculation, stale-swipe reconciliation, outbox delivery, and an internal Prometheus metrics endpoint on port 5001.
- PostgreSQL: user and repository state, swipe transactions, and durable outbox events.
- Redis: shared session storage, atomic rate-limit windows, feed cache generation, and owner-token scheduler leases.

The worker starts after the API has completed Prisma migrations in the Compose topology. The metrics port is internal to the application network and is not published on the host.

## Patterns in use

| Pattern | Implementation |
| --- | --- |
| Modular monolith | Existing feature modules remain cohesive and deploy together. |
| Repository pattern | Feature repositories encapsulate Prisma query details. |
| Strategy pattern | Feed ranking resolves trending, popular, and recent orderings through one strategy registry. |
| Dependency injection | Outbox worker accepts database, handler, worker identity, and clock dependencies for deterministic tests. |
| Ports/adapters boundary | GitHub API access is isolated behind the GitHub client adapter. |
| Transactional outbox | The swipe transaction persists the remote GitHub operation for asynchronous delivery. |
| Lease-based coordination | Scheduled jobs acquire owner-token Redis leases with renewal and compare-and-delete release. |
| Queue claiming | PostgreSQL row locking with SKIP LOCKED atomically claims due outbox rows across workers. |
| Circuit breaker | GitHub read requests open after repeated network, 429, or 5xx failures and allow a recovery probe. |
| Bulkhead | GitHub API calls have bounded concurrency and a bounded waiting queue. |

Shared helpers are introduced only for repeated semantics. Avoid wrapping simple one-off code in extra abstractions.

## Outbox lifecycle

PENDING -> PROCESSING -> COMPLETED

Transient failures return to PENDING with exponential backoff and optional Retry-After support. Permanent failures and exhausted retries move to FAILED, which is the dead-letter state. Claims carry lockedBy and leaseUntil. A worker renews its lease while processing and only updates an event while it still owns the claim.

Delivery is at-least-once. GitHub star PUT is idempotent, but any future non-idempotent consumer must add an idempotency key or deduplication record. A worker can lose its lease after a remote request has succeeded, so a retry may repeat the remote operation.

Inspect failed events with a query selecting id, type, attempts, lastError, and createdAt from OutboxEvent where status is FAILED. Replay all failed events or selected IDs with:

    cd server
    npm run outbox:replay
    npm run outbox:replay -- event-id-1 event-id-2

Replay only after checking why the event failed. The command resets attempts and schedules selected failed events for immediate retry.

## Scheduler leases

Every scheduled job uses a Redis lease with a random owner token. Heartbeats extend the lease, and release uses compare-and-delete so one process cannot release another process's lock. This protects overlapping worker replicas under normal Redis operation.

If Redis becomes unavailable long enough for a lease to expire, a second worker may begin the same job. Job operations should therefore remain idempotent. The outbox has stronger database row ownership and conditional completion because it is the critical delivery path.

## Redis and failure policy

The global HTTP rate limiter uses one Lua operation for increment plus TTL. This prevents the INCR/EXPIRE race and shares a fixed window across API replicas. Redis failures fail closed with HTTP 503 for rate-limited traffic, preserving the existing security policy.

Redis is not a source of truth. Feed cache and leaderboard projections can be rebuilt from PostgreSQL. Do not add Kafka until measured outbox throughput, independent consumer groups, replay requirements, or event-retention needs justify operating another stateful system.

## Observability

The API /metrics endpoint reports HTTP response totals and request-duration histograms, including cumulative buckets for latency quantiles. Both API and worker expose process-local memory and uptime gauges. The worker endpoint on port 5001 also exposes outbox outcomes, queue-state gauges, scheduled-job lease outcomes, and job durations.

API metrics require the METRICS_TOKEN bearer token. The worker metrics listener is unauthenticated and must remain reachable only on the private application network. Scrape each replica separately so per-process metrics retain an instance label. See [monitoring setup and starter SLOs](../../ops/monitoring/README.md) for Prometheus configuration, alert rules, metric names, and operating thresholds.

Responses include X-Request-Id and X-Trace-Id for log correlation. The trace context is propagated within the Node.js process. StarSwap does not currently export OpenTelemetry spans to a collector, so this is not end-to-end distributed tracing.

## Performance testing

See [performance checks](../../ops/performance/README.md). The k6 workflow is manual and targets staging. It starts with a non-mutating health check, and can be pointed at a read-only authenticated route with a dedicated staging cookie.

Record the commit SHA, machine/container limits, dataset size, arrival rate, duration, and p50/p95/p99 before comparing results. Do not infer production capacity from the liveness benchmark.

## Scaling guidance

- Scale API replicas independently. Redis sessions and global rate limiting are shared.
- Scale worker replicas only with scheduler lease and outbox ownership protections enabled.
- Keep PostgreSQL connection pools bounded as replicas increase.
- Monitor HTTP error ratio and latency histograms, outbox pending/failed counts, job duration, Redis availability, DB pool saturation, and per-instance CPU/memory.
- Keep Kafka out until measured workload and consumer requirements warrant it.
