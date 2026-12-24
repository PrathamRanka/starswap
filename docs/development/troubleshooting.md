# Troubleshooting

Start with the failing process and its logs. For the Compose topology, the service names are `frontend`, `backend`, `worker`, `database`, `redis`, and `caddy`.

## First checks

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 frontend
docker compose logs --tail=200 worker
docker compose logs --tail=200 database
docker compose logs --tail=200 redis
docker compose config
```

For direct local development, check the terminal running the affected Node process and verify that its `.env` file is in the expected directory.

## GitHub OAuth and login

**Symptoms:** GitHub reports a callback error, the API returns `OAUTH_NOT_CONFIGURED`, callback returns `OAUTH_STATE_INVALID`, or login returns to the app without a session.

Check:

1. `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` are set in the API environment.
2. `GITHUB_CALLBACK_URL` exactly matches the callback registered in the GitHub OAuth App.
3. For Docker Compose, the callback is `http://localhost/api/auth/github/callback`.
4. For direct API development, the callback is `http://localhost:5000/api/v1/auth/github/callback`.
5. The browser origin matches `FRONTEND_URL` / `FRONTEND_URLS`.
6. The OAuth flow is started in the same browser session so the session-bound state cookie is available on callback.
7. Browser cookies are enabled and the app is accessed using the same host consistently. Do not mix `localhost` and `127.0.0.1`.

Useful commands:

```bash
docker compose logs --tail=200 backend
docker compose logs --tail=200 caddy
```

Do not paste OAuth codes, access tokens, cookies, or client secrets into logs or bug reports.

## Prisma and PostgreSQL

**Symptoms:** backend fails during startup, `P1001` connection errors, migration errors, or Prisma Client cannot find generated artifacts.

Check:

- Is PostgreSQL healthy? `docker compose ps database`
- Does the API use the correct hostname? Inside Compose it is `database`, not `localhost`.
- Do `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` match the Compose database and the generated `DATABASE_URL`?
- Has the backend image installed dependencies and generated Prisma Client?
- Is the migration present under `server/prisma/migrations`?

Commands:

```bash
docker compose logs --tail=200 database
docker compose logs --tail=200 backend
docker compose exec database pg_isready -U starswap -d starswap
cd server
npx prisma validate
npx prisma migrate status
```

Use `npx prisma migrate deploy` to apply committed migrations in a development environment. Do not use `prisma db push` as a substitute for a migration in production. Inspect migration SQL before applying destructive changes.

## Redis connection failures

**Symptoms:** readiness returns 503, session operations fail, feed caching or rate limiting logs errors.

Check:

- Compose hostname is `redis` from backend/worker containers.
- The Redis container is healthy and has not exceeded its memory limit.
- `REDIS_URL` points to the correct host and port.
- A direct local process uses `redis://localhost:6379`, not the Compose hostname.

Commands:

```bash
docker compose ps redis
docker compose logs --tail=200 redis
docker compose exec redis redis-cli ping
```

Expected response: `PONG`. PostgreSQL remains the durable source of truth, but Redis loss can interrupt sessions, rate limiting, caches, and coordination.

## Docker networking and ports

**Symptoms:** frontend cannot reach backend, OAuth callback returns 404, or a service works inside a container but not from the browser.

- Browser traffic enters through Caddy at port 80/443 in the Compose setup.
- The frontend uses the internal backend service through `BACKEND_ORIGIN=http://backend:5000`.
- The API, worker, PostgreSQL, and Redis are not published as host ports in the baseline Compose file.
- Inside a container, `localhost` means that container itself. Use Compose service DNS names to reach other containers.
- Check Caddy routing and the exact public URL before changing backend route paths.

Commands:

```bash
docker compose ps
docker compose logs --tail=200 caddy
docker compose exec frontend sh
```

Do not publish PostgreSQL, Redis, or worker metrics port 5001 to solve a connectivity problem.

## Frontend/API connectivity

**Symptoms:** page loads but API calls fail, browser shows CORS errors, or requests return 404.

1. Check `FRONTEND_URL` and `FRONTEND_URLS` against the exact browser origin.
2. Check the frontend rewrite destination. In Compose it is the internal backend service.
3. Inspect browser Network tools for the requested URL and response.
4. Inspect Caddy and backend logs for the same request.
5. Confirm the route is mounted under `/api/v1`. Public `/api/*` paths are rewritten by Caddy in the bundled topology.
6. Check `X-Request-Id` and `X-Trace-Id` response headers to correlate a request with structured logs.

A CORS failure is not fixed by disabling browser security. Correct the allowed origin.

## Worker and outbox debugging

**Symptoms:** STAR appears accepted but GitHub is not starred, pending events accumulate, or events move to `FAILED`.

Check:

- Worker process is running: `docker compose ps worker`.
- Worker logs show startup and outbox processing.
- The user's GitHub account still has a usable stored token. A revoked/missing token requires reconnecting GitHub.
- GitHub API failures, rate limits, and Retry-After responses are handled by retry/backoff.
- Inspect `OutboxEvent.status`, `attempts`, `nextRunAt`, and `lastError` in PostgreSQL before replaying an event.

Useful commands:

```bash
docker compose logs --tail=300 worker
docker compose logs --tail=200 backend
```

Do not blindly reset every failed event. Fix the underlying cause first, then replay only the affected event(s) through the maintained replay mechanism. Outbox delivery is at-least-once, so a retry can repeat a remote request.

**Metrics warning:** worker metrics listen on port 5001 and have no authentication middleware. Keep that endpoint private on the application network. Do not publish it or proxy it through Caddy.

## Still stuck?

Create a focused issue with:
- The exact command and working directory.
- The relevant error message with secrets removed.
- Which services are healthy.
- Whether you use Docker Compose or direct local development.
- The smallest reproduction you can provide.

Never attach `.env`, database dumps, OAuth tokens, session cookies, or production user data.
