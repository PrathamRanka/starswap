# StarSwap

StarSwap is a social discovery platform for open-source developers. Discover GitHub repositories through a swipe-based feed, share a pitch for your projects, and compete on a community leaderboard.

![StarSwap Hero Interface](./client/public/hero-preview.png)

## Stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion
- **Backend:** Node.js, Express 5, Prisma
- **Data:** PostgreSQL and Redis
- **Authentication:** GitHub OAuth with server-side sessions
- **Deployment:** Docker Compose, Caddy, GitHub Actions

## Features

- GitHub OAuth authentication and session-backed user profiles
- Repository discovery feed with STAR / SKIP actions
- Repository pitches and profile repository management
- Community leaderboard and activity streaks
- Redis-backed sessions, rate limiting, and leaderboard data
- PostgreSQL persistence through Prisma

## Architecture

The browser talks to one public application origin. Caddy routes API and health requests to the Express backend and all other requests to the Next.js frontend. It rewrites the public `/api/*` prefix to the backend's versioned `/api/v1/*` routes. The backend connects to private PostgreSQL and Redis services on the Docker network.

```mermaid
flowchart TB
  Browser -->|HTTPS| Caddy
  Caddy -->|/api/* → /api/v1/* and /health/*| API[Express API]
  Caddy -->|Pages and assets| Web[Next.js]
  API --> Postgres[(PostgreSQL)]
  API --> Redis[(Redis)]
  API <-->|OAuth and repository data| GitHub[GitHub API]
```

## Run locally

### Requirements

- Node.js 22+
- Docker Engine and Docker Compose v2 (recommended)
- A GitHub OAuth application

### Start the full stack

```bash
git clone https://github.com/PrathamRanka/starswap.git
cd starswap
cp .env.example .env
```

Edit `.env`. Set a strong `SESSION_SECRET`, a GitHub OAuth client ID and secret, and keep `APP_DOMAIN=:80` and `FRONTEND_URL=http://localhost`. Set the GitHub OAuth callback to `http://localhost/api/auth/github/callback`.

Then start the stack:

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f backend
```

Open [http://localhost](http://localhost). The backend applies committed Prisma migrations before it starts serving traffic.

To stop the stack:

```bash
docker compose down
```

Persistent database and Redis data are stored in named Docker volumes. Do not use `docker compose down -v` unless you intentionally want to delete local data.

### Run services without Docker

See [local development](./docs/development.md) for separate frontend/backend setup and environment variables.

## Deployment

The same Docker Compose stack is designed for a single Linux VM, including AWS EC2 and Oracle Cloud Infrastructure Compute. Caddy provisions and renews HTTPS certificates automatically once DNS points to the VM and ports 80/443 are reachable.

- [AWS EC2 and Oracle Cloud deployment guide](./docs/deployment/aws-ec2-oracle-cloud.md)
- [Deployment reference and environment variables](./DEPLOYMENT.md)
- [Operations, backups and upgrades](./docs/operations/runbook.md)
- [Production topology](./docs/architecture/production-topology.md)

## Health endpoints

- `GET /health/live`: process liveness
- `GET /health/ready`: PostgreSQL and Redis readiness

## CI

GitHub Actions validates the Prisma schema, generates Prisma Client, runs frontend lint/build, and builds both production Docker images on pushes and pull requests.

## Contributing

Open an issue to discuss a bug or proposed change before submitting a pull request.
