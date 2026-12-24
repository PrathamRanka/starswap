# Testing and verification playbook

Use this guide to choose checks based on the change. Commands are examples from the repository's documented toolchain; inspect package scripts and CI before assuming a command exists.

## Test selection matrix

| Change | Minimum targeted checks | Broader checks |
| --- | --- | --- |
| Pure backend logic | Relevant Node test file, syntax check | Backend test suite |
| API route/service | Route/service tests, validation and auth cases | Backend suite and API/browser smoke tests |
| Swipe/idempotency/outbox | Replay, conflict, transaction, retry and duplicate-delivery tests | Backend suite and worker tests |
| Ranking/feed | Deterministic ranking tests, tie-break, filters and cursor behavior | Backend suite and feed E2E |
| Prisma schema/migration | Prisma validate/generate, inspect migration SQL | Integration tests against disposable database |
| Redis/leases/cache | Available/unavailable, expiry, contention and fallback tests | Backend suite with test Redis |
| Frontend component/page | Component tests if present, lint, loading/error/empty states | Build and relevant Playwright journey |
| API contract | Backend response tests and client type/service checks | Frontend build and E2E |
| CI/Compose/Caddy | Workflow syntax/permissions review, Compose config, Caddy validation | CI workflow and image build |
| Docs-only | Link/path check, command and claim review | Markdown lint/link checker if configured |

## Repository baseline commands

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

# Root configuration
docker compose config --quiet
bash -n ops/backup-postgres.sh
bash -n ops/restore-postgres.sh
```

Run commands from the correct directory and check the actual package scripts first. E2E and integration tests may need local services and environment variables.

## Test design expectations

- Test expected behavior and important negative paths.
- Validate authorization at the server boundary.
- Test duplicate requests, replay, concurrency, timeouts, and retries where relevant.
- Keep pure ranking/scoring tests deterministic with a fixed clock and explicit fixtures.
- Test cursor pagination and stable ordering when ranking or filtering changes.
- Test Redis failure behavior according to each feature's explicit policy.
- For migrations, inspect generated SQL and test forward application on a disposable database.
- Avoid tests that depend on production services or real user data.

## Evidence rules

Report exact commands and results. Use `PASS`, `FAIL`, `NOT RUN`, or `BLOCKED`. Include relevant failure output and environment limitations. A successful local test does not prove deployment health. CI is authoritative for configured CI checks on the exact PR commit.

## Docs-only verification

- Check every relative Markdown link and image path.
- Confirm Mermaid diagrams render in GitHub Markdown.
- Check that planned capabilities are labelled planned.
- Check command names against package scripts/workflows.
- Search for stale architecture claims, secrets, and duplicated instructions.
