# StarSwap

StarSwap is a social discovery platform for open-source developers. Discover public GitHub repositories through a swipe-based feed, share project pitches, and participate in a community leaderboard.

![StarSwap Hero Interface](./client/public/hero-preview.png)

## Stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion
- **Backend:** Node.js, Express 5, Prisma
- **Data:** PostgreSQL and Redis
- **Authentication:** GitHub OAuth with server-side sessions
- **Deployment:** Docker Compose, Caddy, GitHub Actions

## Features

- GitHub OAuth authentication and session-backed profiles
- Repository discovery with STAR / SKIP actions
- Repository pitches and profile repository management
- Trending, popular, recent, and personalized feed ranking modes
- Language and minimum-star feed filters
- Community leaderboard and activity streaks
- Redis-backed sessions, rate limiting, cache generations, and leaderboard projection
- Transactional outbox for asynchronous GitHub star synchronization
- Idempotent swipe actions and request-level observability

The personalized ranking mode is currently exposed by the feed API and typed client service. It uses existing swipe history and repository metadata, not a trained ML model. A visible UI selector should be checked separately before describing personalized mode as a user-facing control.

## Architecture

StarSwap is a **modular monolith** with separate API and background-worker processes. The API handles HTTP traffic. The worker runs scheduled jobs and delivers outbox events. PostgreSQL stores durable application state and outbox events, while Redis provides shared sessions, rate limiting, caching, and scheduler leases.

```mermaid
flowchart TB
  Browser -->|HTTPS| Caddy
  Caddy -->|API and health| API[Express API]
  Caddy -->|Pages and assets| Web[Next.js]
  API --> PostgreSQL[(PostgreSQL)]
  API --> Redis[(Redis)]
  API <-->|OAuth and repository data| GitHub[GitHub API]
  API -->|Swipe transaction writes event| Outbox[(Transactional Outbox)]
  Worker[Background Worker] -->|SKIP LOCKED claims, retries| Outbox
  Worker -->|Scheduled jobs and GitHub delivery| GitHub
  Worker -->|Distributed leases| Redis
```

The outbox provides at-least-once delivery, not exactly-once processing. The worker uses database row ownership and expiring leases; scheduled jobs use Redis owner-token leases. GitHub calls are protected by bounded concurrency and a circuit breaker.

For component topology, failure semantics, and scaling constraints, see [Production architecture](docs/architecture/production-topology.md) and [Runtime architecture and scaling](docs/architecture/runtime-and-scaling.md).

## Run locally

Requirements: Node.js 22+, Docker Engine with Compose v2, and a GitHub OAuth application.

```bash
git clone https://github.com/PrathamRanka/starswap.git
cd starswap
cp .env.example .env
```

Set a strong SESSION_SECRET, GitHub OAuth client ID and secret, APP_DOMAIN=:80, FRONTEND_URL=http://localhost, and callback URL http://localhost/api/auth/github/callback. Then run:

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f backend
```

Open http://localhost. The backend applies committed Prisma migrations before serving traffic. Stop with docker compose down. Avoid docker compose down -v unless you intend to delete local data.

**New contributors:** follow the detailed [Getting started guide](docs/getting-started.md) for OAuth app setup, environment variables, first login, direct local development, and common setup errors.

## Deployment

- [AWS EC2 / Oracle Cloud deployment](docs/deployment/aws-ec2-oracle-cloud.md)
- [Runtime configuration reference](docs/deployment/configuration.md)
- [Operations runbook](docs/operations/runbook.md)
- [Release checklist](docs/operations/release-checklist.md)
- [Reliability, security and release engineering](docs/operations/reliability-security-release.md)
- [Production topology](docs/architecture/production-topology.md)
- [Runtime architecture and scaling](docs/architecture/runtime-and-scaling.md)
- [Monitoring and starter SLOs](ops/monitoring/README.md)
- [Staging performance checks](ops/performance/README.md)

## Health and observability

- `GET /health/live`: process liveness
- `GET /health/ready`: PostgreSQL and Redis readiness
- `GET /metrics`: protected API Prometheus metrics when `METRICS_TOKEN` is configured
- Worker metrics: internal Prometheus endpoint on port 5001, private network only
- Responses include `X-Request-Id` and `X-Trace-Id` for log correlation

HTTP latency is exported as a Prometheus histogram with cumulative buckets. API and worker process metrics include memory and uptime gauges. The worker metrics endpoint is not authenticated, so never publish port 5001 or route it through Caddy.

The current trace implementation propagates request/trace context into structured logs. It does not export OpenTelemetry spans to a tracing backend. See [Monitoring and starter SLOs](ops/monitoring/README.md) for metric families, Prometheus configuration, and alert examples.

## Tests and CI

- Backend: `cd server && npm ci && npm test`
- Prisma: `cd server && npx prisma validate && npx prisma generate`
- Frontend lint/build: `cd client && npm ci && npm run lint && npm run build`
- Browser smoke tests: `cd client && npm run test:e2e`
- Compose: `docker compose config --quiet`

CI validates Prisma, backend tests, frontend lint/build, Playwright, Compose/Caddy configuration, and production image builds. Version tags publish images to GHCR. Manual k6 checks are intended for staging; no production throughput or latency claims are made without representative benchmark evidence.

## Documentation and contribution

Start with the [documentation index](docs/README.md). Key entry points:

- [Getting started](docs/getting-started.md)
- [Product user guide](docs/product/user-guide.md)
- [Data model](docs/architecture/data-model.md)
- [Troubleshooting](docs/development/troubleshooting.md)
- [Code review guide](docs/contributing/code-review-guide.md)
- [Documentation guide](docs/contributing/documentation-guide.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [AGENTS.md](AGENTS.md)

Security issues should follow [SECURITY.md](SECURITY.md).

## License

No open-source license has been selected. See [LICENSE](LICENSE) before reusing or redistributing this code.
