# API request lifecycle

This guide follows a typical browser request through the current Express API. The implementation in `server/src/app.js`, feature route modules, middleware, controllers, services, and repositories is authoritative.

## High-level lifecycle

```mermaid
flowchart TD
  A[Browser request via Caddy] --> B[Request and trace context]
  B --> C[Helmet security headers]
  C --> D[CORS origin policy]
  D --> E[Body parsing and size limits]
  E --> F[Health and metrics routes]
  F --> G[Global Redis rate limit]
  G --> H[Session middleware]
  H --> I[Origin / CSRF guard]
  I --> J[Versioned feature router]
  J --> K[Authentication / authorization]
  K --> L[Controller parses request]
  L --> M[Service applies business rules]
  M --> N[Repository / Prisma / Redis / GitHub]
  N --> O[Controller serializes response]
  O --> P[Structured error middleware if needed]
```

Middleware ordering matters. Health and metrics routes are registered before the global rate limiter and session middleware. Feature routes are mounted under `/api/v1`.

## Route groups

| Prefix | Purpose | Access notes |
| --- | --- | --- |
| `/api/v1/auth` | GitHub OAuth start/callback and logout | OAuth start/callback are public; logout uses the current session |
| `/api/v1/swipe` | Record STAR or SKIP | Authenticated and rate-limited |
| `/api/v1/leaderboard` | Top users, user rank, top repositories | Routes currently do not attach the shared auth middleware in this router |
| `/api/v1/repository` | Submit repository, update pitch, sync repository, feed | Router applies shared authentication middleware |
| `/api/v1/user` | Current user, own repositories, profile lookup | Router currently applies shared authentication middleware to all routes |
| `/api/v1/admin` | Administrative operations | Uses admin authorization controls |

Caddy rewrites public browser paths from `/api/*` to the API's `/api/v1/*` routes in the bundled deployment. Do not confuse the public browser path with the internal Express mount path.

## Responsibilities by layer

### Application middleware

- Adds request/trace context and security headers.
- Applies CORS with credentials and configured origin allowlist.
- Parses bounded JSON and URL-encoded bodies.
- Serves liveness/readiness and protected API metrics.
- Applies a shared Redis-backed global rate limit.
- Establishes server-side sessions and checks unsafe request origins.

### Router and middleware

Routers define HTTP methods and mount paths. Shared authentication middleware reads the session identity. Admin middleware checks privileged role and blocked-account status. Endpoint-specific middleware adds tighter limits where required.

### Controller

Controllers translate HTTP input into application calls. They should:
- Parse and validate query/body/headers.
- Return the documented status and response envelope.
- Translate known domain errors to HTTP responses.
- Avoid owning persistence or long-running external side effects.

### Service

Services enforce business invariants and orchestrate transactions, repository calls, caches, and external integrations. Keep transaction boundaries explicit. Remote calls should not be held inside a database transaction unless there is a compelling, documented reason.

### Repository and infrastructure adapters

Repositories encapsulate Prisma queries. Redis and GitHub clients are infrastructure dependencies. Keep query details and external transport behavior out of controllers.

## Example: swipe request

1. The router applies authentication and the swipe rate limiter.
2. The controller validates `repoId` and `type`, then reads the optional `Idempotency-Key`.
3. The service checks for an existing idempotency replay and an existing user/repository swipe.
4. Redis enforces a per-user velocity limit.
5. A PostgreSQL transaction validates the repository and ownership restriction, creates the swipe, and for STAR updates local counters/scores and creates an outbox event.
6. The API returns an accepted response. GitHub delivery happens later in the worker.

## Response and error conventions

Successful feature responses generally use a `success: true` envelope with `data`. Feed responses also include `meta.nextCursor`. Error responses use `success: false` with an error code/message; the not-found handler includes a request ID.

Use stable, actionable error codes. Do not expose raw database errors, stack traces, access tokens, or internal secrets.

## Health and metrics

- `GET /health/live`: confirms the API process responds.
- `GET /health/ready`: checks PostgreSQL and Redis and returns 503 if either is unavailable.
- `GET /metrics`: returns API Prometheus metrics only when `METRICS_TOKEN` is configured and the bearer token matches.
- Worker metrics are served separately on internal port 5001 and are not authenticated. Keep them private.

## Adding or changing an endpoint

1. Define the public behavior, authorization, validation, status codes, and error cases.
2. Add/update the feature route.
3. Keep the controller thin and parse all untrusted input.
4. Put business invariants in the service.
5. Put Prisma access in the repository or clearly scoped service transaction.
6. Add tests for success, invalid input, unauthorized/forbidden access, duplicates, concurrency, and dependency failures.
7. Update this document, the user guide if user-facing, and sequence diagrams if the request flow changes.
