# Code review guide

A review should establish that a change solves the stated problem without introducing correctness, security, data-integrity, or operational regressions. Review the behavior and evidence, not only the diff's style.

## 1. Start with the change contract

Before reading implementation details:

- Read the PR description, linked issue, acceptance criteria, and non-goals.
- Identify user-visible behavior and affected API contracts.
- Identify schema, migration, configuration, dependency, and deployment changes.
- Check whether the PR changes the modular-monolith boundary or runtime responsibilities.
- Confirm the change is appropriately scoped and does not include unrelated refactors.

Ask for a clearer problem statement when the intended behavior cannot be determined from the PR.

## 2. Correctness and maintainability

- Follow the request from route/controller through service/repository to persistence or external dependency.
- Check validation at the server boundary. Client-side validation is not authorization.
- Check empty, malformed, duplicate, concurrent, timeout, and retry cases.
- Confirm errors use appropriate HTTP status and stable error codes.
- Look for N+1 queries, unbounded result sets, unnecessary network calls, and blocking work in request handlers.
- Check that cache keys include all inputs that affect the response and invalidation is correct.
- Ensure logs are useful but do not expose credentials, tokens, cookies, or unnecessary personal data.
- Prefer the existing feature/module patterns unless the PR explains why a different structure is needed.

## 3. Security checklist

- [ ] Authentication is required for protected operations.
- [ ] Authorization is checked server-side for the specific resource and action.
- [ ] Input is parsed/validated with the server schema.
- [ ] No secrets or sensitive values are committed, logged, or returned to the browser.
- [ ] OAuth state, session handling, cookie flags, and origin/CSRF protections remain intact.
- [ ] Rate limits cover abuse-prone endpoints and fail behavior is understood.
- [ ] SQL is parameterized. Raw SQL has a clear reason and safe parameter binding.
- [ ] External URLs, repository identifiers, and user-controlled values cannot become SSRF or injection paths.
- [ ] Error messages do not leak internal stack traces or database details.
- [ ] Admin-only paths enforce the shared authorization middleware.
- [ ] Metrics and internal operational endpoints remain private or authenticated.

For a suspected vulnerability, follow [SECURITY.md](../../SECURITY.md) rather than disclosing exploit details in a public issue.

## 4. API compatibility

- Check route, method, request body, query parameters, status codes, response shape, and error codes.
- Consider older frontend clients and in-flight deployments.
- Keep pagination cursor semantics stable or document the migration.
- Check CORS/origin behavior and cookie credentials.
- Ensure new API capabilities are actually exposed by the UI before describing them as user-facing features.
- Update API documentation and tests in the same PR.

## 5. Database and migration review

- [ ] Prisma schema and migration SQL agree.
- [ ] Migration is committed and deployable with `prisma migrate deploy`.
- [ ] Unique constraints and foreign-key behavior preserve application invariants.
- [ ] New indexes match real query predicates and sort order.
- [ ] Large table rewrites, long locks, column drops, and non-null additions are considered.
- [ ] Migration is safe with the currently deployed application version.
- [ ] Rollback or forward-recovery plan is explicit. A destructive migration may not have a safe down migration.
- [ ] PostgreSQL backup is taken before production schema changes.

Read the [data model](../architecture/data-model.md) and inspect the generated migration SQL. Never assume that changing the Prisma schema alone updates a deployed database.

## 6. Transaction, concurrency, and async work

For swipes and outbox changes, pay special attention to:

- Database uniqueness as the final idempotency guard.
- Swipe and outbox event being committed in the same transaction.
- Remote GitHub calls staying outside the database transaction.
- Worker lease ownership, expiry, heartbeat, and conditional state updates.
- Retry classification, backoff, permanent failures, and dead-letter handling.
- At-least-once delivery semantics. Do not claim exactly-once behavior.
- Redis cache/projection failures and reconciliation paths.

A retryable operation should be safe to repeat or have a documented deduplication strategy.

## 7. Test expectations

Tests should match the risk and behavior changed.

| Change | Evidence expected |
| --- | --- |
| Validation/controller | Invalid input, status codes, response shape |
| Service/business logic | Success, failure, boundary conditions |
| Persistence | Constraints, transactions, migration validation |
| Swipe/idempotency | Duplicate request, concurrent write, replay/conflict |
| Outbox/worker | Retry, permanent failure, lease loss, replay |
| Feed/cache | Filters, cursors, cache isolation/invalidation |
| Auth/security | Unauthorized, forbidden, OAuth state/origin behavior |
| Frontend | Loading, empty, error, signed-in journey |
| Deployment/config | Compose/Caddy validation, health checks |

Record commands and actual outcomes in the PR. Do not say a check passed if it was not run. If a test cannot run locally, explain why and identify the CI check that will provide evidence.

## 8. Operational and documentation review

- Does the change add environment variables? Update `.env.example` and deployment docs.
- Does it change a scheduled job, worker, health check, or metrics endpoint? Update runbooks and topology docs.
- Does it change user-visible behavior? Update the user guide.
- Does it change a schema, API, security control, or runtime boundary? Update architecture docs and sequence diagrams.
- Are logs, metrics, alerts, backup, recovery, and rollout implications understood?

## 9. Review outcomes

Use **Approve** when the behavior, tests, and risk are acceptable.

Use **Request changes** when there is a correctness, security, data integrity, compatibility, or material operational issue. State the exact file/behavior, why it matters, and the expected resolution.

Use a **Comment** for non-blocking questions or suggestions. Distinguish required fixes from optional cleanup.

Before approval, confirm required CI checks are green and unresolved review conversations are addressed. A reviewer should not merge or deploy unless they have the appropriate repository permission and explicit responsibility.
