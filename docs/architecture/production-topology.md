# Production topology

StarSwap can run on one Linux virtual machine. The deployment is intentionally provider-neutral: AWS EC2, Oracle Cloud Infrastructure Compute, and other Linux VMs can use the same Docker Compose stack.

```mermaid
flowchart TB
  Internet -->|TCP 80/443| Caddy
  Caddy -->|/api/* rewritten to /api/v1/*; /health/*| Backend[Express API :5000]
  Caddy -->|Pages and assets| Frontend[Next.js :3000]
  Backend -->|Private Docker network| PostgreSQL[(PostgreSQL)]
  Backend -->|Private Docker network| Redis[(Redis)]
  Backend -->|Transactional outbox| Outbox[(PostgreSQL Outbox)]
  Outbox -->|Retrying worker| GitHub
  Backend <-->|HTTPS outbound| GitHub[GitHub OAuth / REST API]
```

## Network boundaries

- Caddy is the only service publishing host ports.
- Frontend and backend expose ports only to Docker networks.
- PostgreSQL and Redis have no host-published ports and are reachable only on the internal data network.
- Caddy terminates TLS and forwards traffic to the application containers.
- The browser uses one origin. Caddy rewrites public `/api/*` requests to the backend's versioned `/api/v1/*` routes and sends `/health/*` directly to Express. This keeps session cookies first-party.
- The GitHub OAuth callback URL is the public `/api/auth/github/callback` path. Caddy maps it to the backend's `/api/v1/auth/github/callback` route.
- The backend uses Redis for sessions and Redis-backed application features, and PostgreSQL for durable application data.

## Startup and health

Compose waits for PostgreSQL and Redis health before starting the backend. The backend runs `prisma migrate deploy` as part of `npm start`, then exposes:

- `/health/live`: process liveness
- `/health/ready`: PostgreSQL and Redis readiness

Compose checks backend readiness and waits for it before starting the frontend and proxy.

## Runtime guardrails

Compose applies per-container memory/CPU ceilings, caps Redis at 192 MB with volatile-key eviction, and rotates JSON logs (10 MB per file, five files retained). Tune these values against real VM memory and traffic before increasing concurrency. The backend emits request metrics at `/metrics` when a bearer token is configured and correlates errors through `X-Request-Id`.

GitHub star writes are persisted in a PostgreSQL outbox within the swipe transaction and processed asynchronously with retry/backoff. A separate scheduled job reconciles recent STAR actions against GitHub rather than performing that work during feed requests.

## Scaling boundary

The bundled Compose file is a single-VM baseline, not a highly available cluster. For a multi-instance deployment, move PostgreSQL and Redis to managed services, run multiple stateless frontend/backend instances behind a load balancer, and separate scheduled/background jobs so only one scheduler runs. Review session storage, job duplication, database connection limits, and Redis persistence before scaling horizontally.
