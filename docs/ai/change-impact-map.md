# Change impact map

Use this map to identify likely callers, dependencies, and verification needs before editing. It is a navigation aid, not a substitute for searching the current codebase.

## Common change paths

| Change area | Inspect alongside | Likely verification |
| --- | --- | --- |
| Feed ranking / repository query | Repo route, controller, service, repository, ranking strategy, client service/store, pagination | Ranking unit tests, API tests, cursor/filter regression |
| STAR / SKIP behavior | Swipe route/controller/service/repository, schema constraints, idempotency, outbox, leaderboard updates | Replay/conflict tests, transaction and outbox tests |
| GitHub OAuth / sessions | Auth routes/controller/service, OAuth state, session config, CSRF/origin middleware, user profile | OAuth-state, session, CSRF, authorization tests |
| Repository submission / pitch | Repo validation, GitHub client, repository persistence, ownership checks, abuse controls | Validation, duplicate, authorization, external API failure tests |
| Leaderboard / streak | Swipe scoring, leaderboard repository/service, Redis projection, recalculation job | Deterministic scoring, projection rebuild, cache behavior |
| Outbox / worker | Outbox schema, job, worker entrypoint, leases, retry policy, GitHub client, metrics | Claim/lease/retry/idempotency/dead-letter tests |
| Redis behavior | Config, cache helpers, rate limiter, sessions, leases, feature fallback policy | Redis available/unavailable and timeout tests |
| Prisma schema | All repositories using changed models, migrations, seed/test fixtures, deployment migration workflow | Prisma validate/generate, migration SQL review, integration tests |
| API response contract | Backend validation/controller/service, client service/types, consuming components | Contract and browser tests |
| Frontend route/component | App Router layout, component callers, hooks, stores, typed services, E2E | Lint, build, relevant Playwright journey |
| CI / deployment | Workflow triggers/permissions, Dockerfiles, Compose, Caddy, env docs, ops scripts | Workflow review, Compose/Caddy validation, shell syntax |
| Security-sensitive change | Authn/authz, validation, CSRF, rate limits, logging, secrets, data retention | Abuse/negative tests and independent security review |

## Cross-cutting dependency diagrams

### API request path

```mermaid
flowchart LR
  UI[Next.js UI] --> SVC[Typed client service]
  SVC --> ROUTE[Express route]
  ROUTE --> CTRL[Controller and validation]
  CTRL --> SERVICE[Feature service]
  SERVICE --> REPO[Feature repository]
  REPO --> PG[(PostgreSQL)]
  SERVICE -. cache / coordination .-> REDIS[(Redis)]
```

### Durable external side effect

```mermaid
flowchart TD
  REQ[User request] --> TX[PostgreSQL transaction]
  TX --> STATE[Durable application state]
  TX --> OUTBOX[Outbox event]
  OUTBOX --> WORKER[Worker claims event]
  WORKER --> GH[GitHub API]
  GH --> RESULT{Delivery result}
  RESULT -->|Success| ACK[Mark delivered]
  RESULT -->|Retryable failure| RETRY[Schedule retry]
  RESULT -->|Terminal failure| DLQ[Failed / dead-letter state]
```

The outbox is at-least-once. Review idempotency and duplicate delivery whenever its consumers change.

## Before editing checklist

- [ ] Find all references and callers, including frontend consumers.
- [ ] Inspect schema and migration history if persistence is involved.
- [ ] Identify authorization and untrusted input boundaries.
- [ ] Identify cache invalidation, async jobs, retries, and side effects.
- [ ] Identify compatibility and pagination implications.
- [ ] Add the smallest relevant tests.
- [ ] Update the canonical doc and linked index.
