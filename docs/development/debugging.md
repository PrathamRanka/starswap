# Debugging guide

This guide is for investigating a behavior locally before changing code. Start with a reproducible symptom, trace one request across layers, and verify the fix with a focused test.

## 1. Establish the runtime

Determine whether you are using Docker Compose or direct local processes. Their hostnames, environment files, callback URLs, and ports differ.

For Compose:

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 worker
docker compose logs --tail=200 frontend
```

For direct development, inspect the terminal output for the API, worker, and Next.js processes separately.

## 2. Trace a browser request

1. Open browser developer tools and select the Network tab.
2. Reproduce the action once.
3. Record the method, URL, status, response body, and timing.
4. Record `X-Request-Id` and `X-Trace-Id` when present.
5. Search backend logs for the same request ID.
6. Follow the route into the controller, service, repository, and downstream dependency.
7. Check whether the response is coming from Redis cache or PostgreSQL.

Do not include cookies, Authorization headers, OAuth codes, or tokens when sharing a HAR file or screenshots.

## 3. Find the owning layer

| Symptom | First place to inspect |
| --- | --- |
| Wrong URL, 404, CORS | Caddyfile, Next.js rewrite, `server/src/app.js` |
| Request rejected before controller | Session, origin guard, auth/rate-limit middleware |
| Wrong response validation/status | Feature controller and Zod schema |
| Incorrect business behavior | Feature service |
| Missing or duplicated records | Repository, Prisma schema, migrations, transaction |
| Stale feed or leaderboard | Redis cache generation, projection, reconciliation job |
| GitHub action delayed | Outbox worker, event row, GitHub API response |
| Background job runs twice or not at all | Distributed lease and worker logs |

Use the [codebase map](../architecture/codebase-map.md) to locate modules.

## 4. Inspect PostgreSQL safely

Use a local development database whenever possible. Prefer Prisma Studio or read-only SQL for diagnosis. Avoid manually changing production rows to make a symptom disappear.

Useful commands:

```bash
cd server
npx prisma validate
npx prisma migrate status
```

For SQL investigations, query only the columns needed and avoid exporting tokens, emails, IP addresses, or other personal data. Never share raw production dumps in issues.

## 5. Inspect Redis safely

Check availability first:

```bash
docker compose exec redis redis-cli ping
```

Use narrow key inspection in a local environment. Avoid running `KEYS *` against a production Redis instance. Redis holds sessions and operational state; deleting keys can sign users out or reset rate-limit/cache/lease state.

When diagnosing cache bugs, identify the exact key inputs, TTL, cache-generation value, and invalidation path. Confirm whether the observed data is stale cache or stale PostgreSQL state.

## 6. Debug the outbox

For a missing GitHub star:

1. Confirm the swipe row exists.
2. Confirm the same transaction created a `GITHUB_STAR` outbox event.
3. Inspect event status, attempts, nextRunAt, lease owner/expiry, and lastError.
4. Check worker logs around the event.
5. Check whether the user's GitHub token is available and valid without printing it.
6. Check GitHub response status and rate-limit/Retry-After behavior.

Do not mark events completed manually. Do not replay a whole failed queue without understanding the failure. Outbox delivery is at-least-once.

## 7. Reproduce concurrency bugs

For idempotency, uniqueness, and lease issues:

- Write a test that starts competing operations at the same time.
- Assert the durable database invariant, not only the HTTP response.
- Include retries after simulated timeouts.
- Simulate worker lease loss or process restart where practical.
- Verify that repeated work cannot create duplicate durable records.

Avoid relying on arbitrary sleeps when a deterministic barrier or injected clock can be used.

## 8. Add a regression test

A useful bug fix includes:
- A failing test that captures the original behavior.
- A focused change at the owning layer.
- A test for the relevant failure/boundary case.
- A broader suite appropriate to the changed surface.
- Documentation updates if setup, API, product, security, or operations behavior changed.

## 9. Useful references

- [Troubleshooting](troubleshooting.md)
- [API lifecycle](../architecture/api-lifecycle.md)
- [Data model](../architecture/data-model.md)
- [Sequence diagrams](../architecture/sequence-diagrams.md)
- [Operations runbook](../operations/runbook.md)
