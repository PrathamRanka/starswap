# Production topology

StarSwap is a modular monolith with two independently deployable runtime roles: the HTTP API and a background worker. The bundled Docker Compose deployment runs both roles on one Linux VM. AWS EC2, Oracle Cloud Infrastructure Compute, and other Linux VMs can use the same provider-neutral stack.

```mermaid
flowchart TB
  Browser -->|HTTPS| Caddy
  Caddy -->|API and health| API[Express API :5000]
  Caddy -->|Pages and assets| Web[Next.js :3000]

  API -->|Durable application data| PG[(PostgreSQL)]
  API -->|Sessions, rate limits, cache| Redis[(Redis)]
  API <-->|OAuth and repository data| GitHub[GitHub API]

  API -->|Same transaction as swipe| Outbox[(PostgreSQL Outbox)]
  Worker[Background Worker] -->|Claim due rows with SKIP LOCKED| Outbox
  Worker -->|GitHub star delivery and sync| GitHub
  Worker -->|Scheduler leases and shared coordination| Redis
  Worker -->|Internal metrics :5001| Metrics[Prometheus scrape]
```

## Runtime responsibilities

- **Express API:** handles browser/API requests, authentication, feature routes, request context, rate limiting, health checks, and the protected HTTP metrics endpoint.
- **Background worker:** runs GitHub repository sync, abuse monitoring, leaderboard recalculation, stale-swipe reconciliation, and transactional outbox delivery. It exposes worker metrics on port 5001, reachable only inside the application network.
- **PostgreSQL:** is the durable source of truth for users, repositories, swipes, and outbox events.
- **Redis:** stores sessions and cache/rate-limit state, and coordinates scheduled jobs through owner-token leases.
- **GitHub API:** is accessed by the API and worker through bounded client-side concurrency and circuit-breaker protection.

The worker is a separate process, not a separate microservice with its own datastore. Feature modules remain in one codebase and deployable unit.

## Network boundaries

- Caddy is the only service publishing host ports.
- Frontend, backend, and worker ports are available only on Docker networks.
- PostgreSQL and Redis have no host-published ports and are reachable only on the internal data network.
- Caddy terminates TLS and forwards traffic to the application containers.
- The browser uses one origin. Caddy rewrites public `/api/*` requests to the backend's versioned `/api/v1/*` routes and sends `/health/*` directly to Express. This keeps session cookies first-party.
- The GitHub OAuth callback URL is the public `/api/auth/github/callback` path. Caddy maps it to the backend's `/api/v1/auth/github/callback` route.

## Startup and health

Compose waits for PostgreSQL and Redis health before starting the backend. The backend runs `prisma migrate deploy` as part of `npm start`. The worker starts after the backend migration/startup dependency is healthy.

The API exposes:

- `/health/live`: process liveness
- `/health/ready`: PostgreSQL and Redis readiness
- `/metrics`: protected Prometheus metrics when `METRICS_TOKEN` is configured

The worker exposes its own `/metrics` endpoint on internal port 5001. It is not published on the host.

## Background work and delivery guarantees

Scheduled jobs use Redis owner-token leases with heartbeat renewal and compare-and-delete release to reduce duplicate execution across worker replicas. The outbox uses PostgreSQL row locking with `FOR UPDATE SKIP LOCKED`, per-event ownership, expiring leases, and conditional state updates.

A swipe and its GitHub side-effect event are persisted in the same PostgreSQL transaction. The worker performs the remote GitHub operation outside the request path and retries transient failures with backoff. Failed or exhausted events enter the `FAILED` dead-letter state and can be inspected or replayed with the outbox replay command.

Outbox delivery is **at-least-once**, not exactly-once. A remote operation may succeed just before a worker loses its lease, so a retry can repeat the request. The current GitHub star operation is idempotent. Future non-idempotent consumers need their own idempotency/deduplication strategy.

## Runtime guardrails

Compose applies per-container memory/CPU ceilings, caps Redis at 192 MB with volatile-key eviction, and rotates JSON logs (10 MB per file, five files retained). Tune these values against real VM memory and traffic before increasing concurrency.

The API and worker emit Prometheus metrics for their respective runtime activity. HTTP request duration is a histogram, while process memory and uptime are gauges. The API metrics endpoint requires a bearer token. The worker metrics endpoint on port 5001 has no authentication middleware and must remain private. See [Monitoring and starter SLOs](../../ops/monitoring/README.md) for scrape configuration, metric names, and alert examples.

Responses include `X-Request-Id` and `X-Trace-Id` for log correlation. Request/trace context is propagated within the Node.js process, but the current implementation does not export OpenTelemetry spans to a tracing backend.

## Scaling boundary

The bundled Compose file is a single-VM baseline, not a highly available cluster. For a multi-instance deployment:

1. Move PostgreSQL and Redis to appropriately sized managed services.
2. Run multiple stateless API instances behind a load balancer.
3. Scale worker replicas separately, retaining scheduler leases and PostgreSQL outbox ownership.
4. Keep database connection pools bounded as API and worker replicas increase.
5. Monitor outbox age, retries and dead letters, worker/job duration, Redis availability, database pool saturation, and HTTP p95/p99.
6. Test Redis loss, worker termination, lease expiry, and database failover before treating the topology as highly available.

Do not add Kafka or split feature modules into microservices without measured throughput, independent consumer requirements, or operational needs that justify the added system complexity.

For implementation details and the design patterns in use, see [Runtime architecture and scaling](runtime-and-scaling.md).
