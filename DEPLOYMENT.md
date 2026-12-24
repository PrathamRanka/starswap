# Deployment reference

StarSwap supports a self-hosted single-VM deployment using Docker Compose. The same stack runs on AWS EC2, Oracle Cloud Infrastructure Compute, or another Linux VM.

Start with the [AWS EC2 / Oracle Cloud deployment guide](./docs/deployment/aws-ec2-oracle-cloud.md). This file is the reference for configuration and runtime behavior.

## Services

| Service | Container | Exposure | Purpose |
| --- | --- | --- | --- |
| Caddy | `caddy:2-alpine` | Public 80/443 | HTTPS, reverse proxy |
| Frontend | Next.js standalone | Docker network only | Browser UI |
| Backend | Express / Node.js | Docker network only | API, sessions, scheduled jobs |
| PostgreSQL | `postgres:16-alpine` | Internal data network | Durable data |
| Redis | `redis:7-alpine` | Internal data network | Sessions, cache, rate limiting |

Only Caddy publishes host ports. The frontend and backend share a single public origin. Caddy forwards `/api/*`, `/health/*`, and `/metrics` to the backend and all other requests to Next.js. It rewrites the public API prefix to the backend's `/api/v1/*` route prefix. This keeps session cookies first-party.

## Environment variables

All deployment variables are configured in the root `.env` file. Start from `.env.example`.

| Variable | Required | Description |
| --- | --- | --- |
| `APP_DOMAIN` | Yes | Public hostname, without scheme. Use `:80` for local HTTP. |
| `FRONTEND_URL` | Yes | Exact browser origin allowed by backend CORS |
| `FRONTEND_URLS` | No | Comma-separated additional origins; when set it replaces `FRONTEND_URL` as the CORS allowlist |
| `BACKEND_ORIGIN` | No | Frontend rewrite destination, baked into the Next.js image at build time. Defaults to the internal Compose backend URL. |
| `GITHUB_CLIENT_ID` | Yes | GitHub OAuth application client ID |
| `GITHUB_CLIENT_SECRET` | Yes | GitHub OAuth application client secret |
| `GITHUB_CALLBACK_URL` | Yes | Public OAuth callback URL, same origin as the frontend |
| `GITHUB_TOKEN` | No | Optional token for higher GitHub REST API limits |
| `SESSION_SECRET` | Yes | At least 32 characters; signs sessions and is the fallback token encryption key |
| `ENCRYPTION_KEY` | No | Separate token-encryption key. Changing it requires a token re-encryption plan. |
| `METRICS_TOKEN` | No | Bearer token that enables the protected Prometheus `/metrics` endpoint |
| `GHCR_OWNER` | No | Lowercase GHCR owner; defaults to `prathamranka` |
| `IMAGE_TAG` | No | Prebuilt image tag; defaults to `latest` |
| `POSTGRES_USER` | No | Database user; defaults to `starswap` |
| `POSTGRES_PASSWORD` | Yes | Strong database password |
| `POSTGRES_DB` | No | Database name; defaults to `starswap` |

The compose file injects internal service URLs for PostgreSQL and Redis. Do not set those services to public IP addresses. For managed external services, change the backend `DATABASE_URL` and `REDIS_URL` environment configuration and review firewall/TLS settings before deployment.

## Build and startup

```bash
docker compose config
docker compose up --build -d
docker compose ps
```

The backend container runs `npm start`, which applies committed Prisma migrations using `prisma migrate deploy` before launching the API. Do not use `prisma db push` or `prisma migrate dev` in production.

## Health checks

- `GET /health/live`: liveness only
- `GET /health/ready`: checks PostgreSQL and Redis and returns 503 if either is unavailable

Docker Compose uses backend readiness and service health checks to sequence startup. It also applies per-container memory/CPU ceilings and rotates JSON logs at 10 MB per file (five files retained). Caddy handles public TLS certificates and renewals. Keep ports 80 and 443 reachable for certificate issuance and renewal.

## Frontend-only or split deployments

The Next.js configuration supports `BACKEND_ORIGIN` for a deployment where Next.js rewrites `/api/*` to a separately hosted backend. Set it as a Docker build argument or in the root `.env` before rebuilding the frontend image. The default self-hosted Compose topology does not require a browser-visible backend hostname. If you split frontend and backend across different public sites, revisit cookie `SameSite` / `Secure` settings, CORS, OAuth callback behavior, and trusted proxy configuration before going live.

## CI, tests and release checks

GitHub Actions runs backend unit tests, Prisma validation/generation, frontend lint/build, Playwright browser smoke tests, Compose/Caddy validation, and both Docker image builds. Pushing a `v*` tag publishes versioned and immutable SHA-tagged images to GHCR. The optional Deploy VM workflow can pull those images over SSH after a successful publish. Configure its repository secrets as documented in [reliability and release engineering](./docs/operations/reliability-security-release.md). CI does not provision cloud resources or verify external OAuth credentials, DNS, firewall rules, managed database connectivity, or live TLS issuance.

## Operations

The API supports a protected `/metrics` endpoint when `METRICS_TOKEN` is configured. See the [operations runbook](./docs/operations/runbook.md) for backup and restore commands, and [reliability and release engineering](./docs/operations/reliability-security-release.md) for OAuth/CSRF controls, outbox retries, tests, metrics and CI/CD setup. See [production topology](./docs/architecture/production-topology.md) for network boundaries and scaling notes.
