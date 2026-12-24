# StarSwap agent instructions

Read this file before changing the repository. For product intent and engineering context, also read [the PRD](docs/product/PRD.md), [the codebase map](docs/architecture/codebase-map.md), and [the agent system prompt](docs/ai/agent-system-prompt.md). For human/agent collaboration, follow the [AI-assisted engineering handbook](docs/ai/README.md), especially its [workflow](docs/ai/agent-workflow.md), [role contracts](docs/ai/agent-contracts.md), [approval policy](docs/ai/approval-policy.md), and [testing playbook](docs/ai/testing-playbook.md).

## Project invariants

- StarSwap is a modular monolith, not a microservices system. API and worker are separate runtime processes in one codebase.
- PostgreSQL is the durable source of truth. Redis is for sessions, rate limits, cache/projections, and coordination. Do not move durable business state into Redis.
- Keep feature code grouped under `server/src/features/<feature>`. Keep shared middleware, configuration, jobs, validations, and utilities in their existing top-level areas.
- The API process is `server/src/server.js`; the background worker is `server/src/worker.js`. Do not start scheduled jobs in the API process.
- Remote GitHub side effects must not be performed as part of a user-facing database transaction. Use the transactional outbox for asynchronous side effects.
- Outbox delivery is at-least-once. Never claim exactly-once processing.
- Keep worker metrics on private port 5001. Do not publish or proxy this unauthenticated endpoint.
- Preserve existing API response contracts unless a change is explicitly required and documented.
- Do not add infrastructure, services, datastores, dependencies, or abstractions without a concrete requirement and documented trade-off.

## Before editing

1. Inspect the relevant route/controller, service, repository, validation, schema, tests, and callers.
2. Check existing conventions and current docs. Do not assume an old PR description is the current implementation.
3. Identify compatibility, security, failure, migration, and rollback implications.
4. Prefer focused changes. Do not reorganize unrelated files or rename stable modules just for aesthetics.

## Implementation rules

- Validate untrusted input on the server. Authentication is not authorization.
- Keep Prisma access in feature repositories where practical; services coordinate business rules.
- Keep controllers thin: parse/validate input, call services, and map responses/errors.
- Keep pure scoring, parsing, and decision logic deterministic and independently testable.
- Add tests for normal behavior, edge cases, invalid input, concurrency/replay, and failure paths as relevant.
- Use structured logging. Never log credentials, OAuth codes, cookies, raw tokens, or sensitive user data.
- Add Prisma migrations for schema changes. Review generated SQL and preserve expand-and-contract compatibility.
- Keep environment examples synchronized with actual configuration. Never add real secrets.
- Update the root README, relevant docs, API docs, and PRD only when the change affects those contracts or product behavior.

## Validation

Run the checks relevant to the change:

```bash
# Backend
cd server
npm ci
npm test
npx prisma validate
npx prisma generate

# Frontend
cd client
npm ci
npm run lint
npm run build
npm run test:e2e

# From repository root
docker compose config --quiet
bash -n ops/backup-postgres.sh
bash -n ops/restore-postgres.sh
```

Use CI as the final source of truth for the configured environment. Report checks that were not run. Never claim tests passed without executing them or seeing authoritative CI results.

## Pull requests

- Branch from current `master`; use `feat/`, `fix/`, `docs/`, or `chore/`.
- Keep one coherent concern per PR.
- Include problem, approach, scope/non-goals, tests, risks, migration notes, rollout, and rollback.
- Do not merge, close, or deploy a PR unless the user explicitly asks.
