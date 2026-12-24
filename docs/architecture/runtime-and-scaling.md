# Runtime architecture and operating model

StarSwap uses a modular-monolith application model with two runtime roles:

- **API** handles HTTP requests and owns no scheduled background work.
- **Worker** runs scheduled reconciliation, GitHub synchronization, leaderboard maintenance, abuse monitoring, and the transactional outbox dispatcher.

Both roles use the same feature modules, Prisma database, and Redis instance. This keeps domain logic in one codebase while allowing API and background capacity to scale independently.

## Request path

1. Express applies request context, security headers, CORS, payload limits, and the shared Redis rate limiter.
2. Session middleware loads the Redis-backed session.
3. Feature routers validate and dispatch requests to feature services.
4. Prisma transactions own durable state changes. External GitHub side effects are represented by outbox records.
5. Redis is used for shared, ephemeral coordination and cache/projection data. PostgreSQL remains the source of truth.

The global rate limiter uses an atomic Lua increment-with-expiry operation. This avoids the race between separate `INCR` and `EXPIRE` calls and shares the limit across API replicas. The existing stricter swipe-specific Redis limiter remains in place.

## Patterns and boundaries

| Pattern | Current application |
| --- | --- |
| Modular monolith | Feature folders keep auth, swipe, repository, user, leaderboard, and admin code cohesive. |
| Transactional outbox | Swipe persistence and the requested GitHub side effect are committed together. |
| Repository boundary | Feature repositories encapsulate Prisma query details where they already exist. |
| Middleware composition | Cross-cutting HTTP concerns are applied once at the application boundary. |
| Worker process separation | Scheduled work is isolated from API replicas. |
| Redis atomic operations | Shared rate-limit counters are incremented with TTL in one Lua execution. |

Do not introduce a second abstraction for a helper that already exists. New shared utilities should be created only when multiple callers have the same semantics and lifecycle.

## Operational commands

Run the API:

```bash
cd server
npm start
```

Run background jobs separately:

```bash
cd server
npm run start:worker
```

The Docker Compose stack starts one worker service alongside the API. Keep the worker at one replica until the outbox and each scheduled job have database-backed leases or equivalent distributed ownership. The process-local overlap guards are not a multi-worker coordination mechanism.

## Scaling and delivery guarantees

- API replicas can share Redis-backed rate limiting and Redis-backed sessions.
- The worker is independently deployable and restartable.
- The outbox provides durable at-least-once delivery. External operations must remain idempotent because a worker can crash after a remote side effect succeeds but before the database records completion.
- Do not scale the worker horizontally until event claims use expiring leases, ownership tokens, and conditional completion updates, and every scheduled reconciliation job has distributed coordination.
- Kafka is intentionally not part of this topology. Add a broker only when measured throughput, independent consumer groups, replay requirements, or event-retention needs exceed the PostgreSQL outbox model.

## Next hardening gates

Before multi-worker production scaling:

1. Replace stale-processing timestamp recovery with explicit `leaseUntil`, `lockedBy`, and ownership-checked completion.
2. Claim outbox batches atomically with PostgreSQL row locking (`FOR UPDATE SKIP LOCKED`) and add a bounded dead-letter inspection/replay workflow.
3. Add distributed leases to GitHub sync, leaderboard recalculation, and stale-swipe reconciliation.
4. Add concurrency tests for duplicate delivery, lease expiry, worker termination, and Redis/PostgreSQL outages.
5. Add OpenTelemetry traces and export request, queue-age, retry, and worker-duration metrics to a Prometheus-compatible collector.
6. Add ranking strategies only where product requirements expose genuinely different ranking policies. Keep the current scoring functions as the shared policy implementation until then.

These are explicit scale gates, not claims that a single-process deployment already provides multi-worker guarantees.
