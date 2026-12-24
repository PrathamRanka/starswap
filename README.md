# StarSwap

StarSwap is a social discovery platform for open-source developers. Discover GitHub repositories through a swipe-based feed, share project pitches, and compete on a community leaderboard.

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
- Community leaderboard and activity streaks
- Redis-backed sessions, rate limiting, and leaderboard data
- Transactional outbox for asynchronous GitHub star synchronization
- Idempotent swipe actions and request-level observability
- Language, minimum-star, and ranking filters

## Architecture

The browser uses one public application origin. Caddy routes API and health requests to Express and other requests to Next.js. The backend connects to private PostgreSQL and Redis services on the Docker network.

```mermaid
flowchart TB
  Browser -->|HTTPS| Caddy
  Caddy -->|API and health| API[Express API]
  Caddy -->|Pages and assets| Web[Next.js]
  API --> Postgres[(PostgreSQL)]
  API --> Redis[(Redis)]
  API <-->|OAuth and repository data| GitHub[GitHub API]
```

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

For separate frontend/backend development, see [Local development](docs/development.md).

## Deployment

- [AWS EC2 / Oracle Cloud deployment](docs/deployment/aws-ec2-oracle-cloud.md)
- [Runtime configuration reference](docs/deployment/configuration.md)
- [Operations runbook](docs/operations/runbook.md)
- [Reliability, security and release engineering](docs/operations/reliability-security-release.md)
- [Production topology](docs/architecture/production-topology.md)

## Health and observability

- GET /health/live: process liveness
- GET /health/ready: PostgreSQL and Redis readiness
- GET /metrics: protected Prometheus metrics when METRICS_TOKEN is configured
- Responses include X-Request-Id for log correlation

## Tests and CI

Backend tests: cd server && npm test. Frontend browser tests: cd client && npm run test:e2e. CI validates Prisma, backend tests, frontend lint/build, Playwright, Compose/Caddy configuration, and production image builds. Version tags publish images to GHCR. Optional VM deployment requires repository secrets.

## Documentation and contribution

Start at the [documentation index](docs/README.md). Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Security issues should follow [SECURITY.md](SECURITY.md).

## License

No open-source license has been selected. See [LICENSE](LICENSE) before reusing or redistributing this code.
