# Codebase map and module boundaries

This document describes the current repository layout. It is a navigation guide, not a target directory tree. The current layout is intentionally retained: it keeps the modular monolith understandable without a broad file-move refactor.

## Repository root

| Path | Responsibility |
| --- | --- |
| `client/` | Next.js web application |
| `server/` | Express API, worker, Prisma schema, migrations, and backend tests |
| `ops/` | Backup/restore, monitoring, and staging performance assets |
| `docs/` | Product, architecture, development, deployment, operations, and process docs |
| `.github/` | CI/release/deploy workflows, issue templates, and PR template |
| `docker-compose.yml`, `Caddyfile` | Local/single-VM topology and reverse proxy |

## Frontend: `client/`

| Directory | Responsibility |
| --- | --- |
| `app/` | App Router pages and layouts |
| `components/` | Shared and feature UI components |
| `components/ui/` | Reusable UI primitives and visual components |
| `hooks/` | React hooks |
| `providers/` | App-wide React providers |
| `services/` | Typed HTTP clients grouped by API domain |
| `store/` | Client-side state, including the feed store |
| `types/` | API and domain types |
| `e2e/` | Playwright browser smoke tests |
| `public/` | Static assets |

**Dependency direction:** pages/components call hooks, services, and stores as needed. Services own HTTP request construction. Keep API response types in sync with the backend contract. Avoid moving fetch logic into page components.

## Backend: `server/`

| Directory | Responsibility |
| --- | --- |
| `src/server.js` | HTTP API process entry point |
| `src/worker.js` | Background worker process entry point |
| `src/app.js` | Express app composition, middleware, health/metrics, and route mounting |
| `src/config/` | Prisma, Redis, session, and environment configuration |
| `src/features/<feature>/` | Feature routes, controllers, services, repositories, and feature-local pure logic |
| `src/middleware/` | Cross-cutting HTTP middleware |
| `src/validations/` | Zod input schemas |
| `src/jobs/` | Scheduled jobs, distributed scheduling, and outbox worker |
| `src/utils/` | Shared infrastructure and pure utility modules |
| `scripts/` | Operator scripts such as outbox replay |
| `prisma/schema.prisma` | Current data model |
| `prisma/migrations/` | Ordered, committed database migrations |
| `test/` | Central Node test-runner unit and integration suite |

### Feature module convention

A feature folder may contain:

- `*.routes.js`: route registration and middleware composition.
- `*.controller.js`: HTTP boundary, input parsing, status and response mapping.
- `*.service.js`: business workflow and orchestration.
- `*.repository.js`: Prisma query and persistence boundary.
- Pure helper modules that are specific to that feature. Put their tests in `server/test/`.

Not every feature needs every file. Do not create empty layers just to satisfy a template. Keep shared cross-feature behavior in the existing middleware/config/jobs/utils/validations areas.

### Request flow

```text
HTTP request
  -> server.js
  -> app.js middleware and route mount
  -> feature route
  -> controller (parse/validate)
  -> service (business rules)
  -> repository (database access)
  -> PostgreSQL / Redis / external adapter
  -> controller response
```

### Background work

```text
API transaction
  -> PostgreSQL business state + OutboxEvent
  -> worker claims due event with row ownership
  -> GitHub API call
  -> conditional completion, retry, or FAILED dead-letter state
```

## Data and infrastructure ownership

- PostgreSQL: durable users, repositories, swipe actions, activity state, abuse records, and outbox events.
- Redis: session storage, rate limits, feed cache generations, leaderboard projection, and scheduler leases.
- GitHub: upstream repository metadata, OAuth identity, and remote star state.
- Caddy: public HTTP/TLS entry point in the Compose topology.
- Prometheus: optional scraper for API/worker metrics; not required for core product execution.

## Existing module map

- `auth`: GitHub OAuth and authenticated identity.
- `repo`: repository submission, pitch updates, feed queries, and ranking.
- `swipe`: STAR/SKIP actions, replay/idempotency, and swipe-related score updates.
- `leaderboard`: leaderboard reads and ranking presentation data.
- `user`: user profile and activity reads.
- `admin`: administrative operations and authorization.

## Where to put a change

- New endpoint or feature behavior: existing feature folder first.
- New cross-cutting HTTP behavior: `middleware/`.
- New scheduled task: `jobs/`, started only by `worker.js`.
- New request schema: `validations/`.
- Shared Redis/Prisma/session setup: `config/`.
- Shared infrastructure helper: `utils/`, only when multiple modules need it.
- Product requirements: `docs/product/`.
- Architecture decisions: `docs/decisions/`.
- Agent guidance: root `AGENTS.md` and `docs/ai/`.

## Organization policy

Do not reorganize folders only to make the tree look more layered. Move code only when current ownership is unclear, dependencies are inverted, or repeated behavior has become a real maintenance problem. Keep file moves separate from behavior changes where possible.
