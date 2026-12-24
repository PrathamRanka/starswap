# Deployment

## Backend

Deploy the `server` directory using the included `Dockerfile`, or run it directly with Node.js 20+.

Required environment variables:

- `DATABASE_URL`: PostgreSQL connection string used by Prisma.
- `REDIS_URL`: Redis connection string. Use `rediss://` when the provider requires TLS.
- `SESSION_SECRET`: Long, random secret used to sign session cookies.
- `FRONTEND_URL`: Primary frontend origin, for example `https://starswap.vercel.app`.
- `FRONTEND_URLS` (optional): Comma-separated exact list of allowed browser origins. When set, this replaces `FRONTEND_URL` as the CORS allowlist.

Optional:

- `PORT`: HTTP port. Defaults to `5000`.
- `NODE_ENV`: Set to `production` in production.

The production start command is `npm start`. It applies committed Prisma migrations with `prisma migrate deploy` before starting the API. Do not use `prisma migrate dev` in production.

## Frontend

Set `BACKEND_ORIGIN` to the backend's origin, without an `/api/v1` suffix. For example:

```env
BACKEND_ORIGIN=https://your-api.example.com
```

The Next.js rewrite forwards `/api/*` requests to `BACKEND_ORIGIN/api/v1/*`. If the variable is omitted, production currently falls back to the existing Railway deployment URL and development uses `http://localhost:5000`.

## Health checks

- `GET /health/live`: process liveness check.
- `GET /health/ready`: checks PostgreSQL and Redis and returns HTTP 503 if either dependency is unavailable.

The Docker image health check uses the liveness endpoint. Configure your hosting provider's readiness probe to use `/health/ready` if it supports separate probes.

## Security and operations

- Never print database or Redis connection strings to application logs.
- Keep `SESSION_SECRET` and all provider credentials in the hosting provider's secret manager.
- Configure the host to send SIGTERM during shutdown. The server stops accepting requests and closes Prisma and Redis connections.
- The CORS allowlist is exact-match only. Add every production frontend origin explicitly.
