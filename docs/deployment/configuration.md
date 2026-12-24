# Deployment configuration reference

The supported baseline is a single Linux VM running the root Docker Compose stack. Use the [VM deployment guide](aws-ec2-oracle-cloud.md) for provisioning and rollout.

## Services and exposure

| Service | Exposure | Purpose |
| --- | --- | --- |
| Caddy | TCP 80/443 | TLS and reverse proxy |
| Frontend | Internal Docker network | Next.js UI |
| Backend | Internal Docker network | Express API |
| Worker | Internal application network | Scheduled jobs, outbox delivery, and private worker metrics |
| PostgreSQL | Internal data network | Durable application records |
| Redis | Internal data network | Sessions, cache, rate limiting, leaderboard data, and scheduler leases |

Only Caddy should publish public application ports. Keep PostgreSQL and Redis private. Do not publish worker port 5001; its metrics endpoint has no authentication middleware.

## Environment

Start from the root `.env.example`. Store production values in an untracked `.env` file with restrictive permissions.

| Variable | Required | Purpose |
| --- | --- | --- |
| APP_DOMAIN | Yes | Public hostname, or :80 for local HTTP |
| FRONTEND_URL | Yes | Exact browser origin |
| FRONTEND_URLS | No | Comma-separated origin allowlist; when set, it replaces the single FRONTEND_URL fallback |
| BACKEND_ORIGIN | No | Next.js rewrite destination, baked into frontend image |
| GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET | Yes | GitHub OAuth credentials |
| GITHUB_CALLBACK_URL | Yes | OAuth callback URL |
| GITHUB_TOKEN | No | Optional GitHub API token |
| SESSION_SECRET | Yes | Strong session signing secret, at least 32 characters |
| ENCRYPTION_KEY | No | Separate token key; defaults to SESSION_SECRET |
| METRICS_TOKEN | No | Bearer token enabling protected API Prometheus metrics |
| GHCR_OWNER / IMAGE_TAG | No | Image owner and tag |
| POSTGRES_USER / POSTGRES_DB | No | Database identity and name |
| POSTGRES_PASSWORD | Yes | Strong database password |

Changing SESSION_SECRET invalidates sessions. If ENCRYPTION_KEY is unset, it also changes the token encryption key. Changing the encryption key can make stored tokens unreadable. Plan re-encryption or user reconnection before rotation.

## Startup and migrations

Run `docker compose config`, then `docker compose up -d` and `docker compose ps`. The backend applies committed Prisma migrations with `prisma migrate deploy` at startup. The worker starts after backend readiness. Do not use `prisma db push` or `prisma migrate dev` in production.

## Health endpoints

- `GET /health/live`: process liveness.
- `GET /health/ready`: PostgreSQL and Redis readiness.
- `GET /metrics`: protected API metrics when configured.
- Worker `GET /metrics`: private-only endpoint on port 5001.

See the [operations runbook](../operations/runbook.md) for backup, restore, upgrades, and diagnosis.
