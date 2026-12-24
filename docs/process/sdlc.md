# Software development lifecycle

This lightweight workflow applies to feature, bug-fix, security, and infrastructure changes.

## 1. Requirements

Describe the user or operational problem, target user, acceptance criteria, scope, non-goals, dependencies, and failure modes. For product changes, check the [PRD](../product/PRD.md). Consider authentication, authorization, abuse, privacy, and data handling. Open an issue for substantial work.

## 2. Design

Inspect existing routes, schema, tests, and patterns. Use the [codebase map](../architecture/codebase-map.md) to find the right module. Follow [AGENTS.md](../../AGENTS.md) when using coding agents. Write an ADR for decisions that affect architecture, persistence, security boundaries, or operations. Plan migrations and rollout order. Prefer backward-compatible changes and expand-and-contract migrations.

## 3. Implementation

Use a focused branch and reviewable commits. Validate untrusted input on the server. Never log secrets, OAuth codes, cookies, or sensitive user data. Add tests for new behavior, regressions, edge cases, and failure paths. Update docs and environment examples alongside code.

## 4. Verification

| Area | Baseline checks |
| --- | --- |
| Backend | Node test suite and syntax checks |
| Database | Prisma validation, client generation, SQL migration review |
| Frontend | ESLint and production build |
| Browser | Playwright E2E tests |
| Runtime config | Docker Compose and Caddy validation |
| Operations | Shell syntax checks and safe manual review |

Passing CI does not prove live OAuth, GitHub integration, DNS/TLS, backups, S3, or VM deployment. These need environment-specific smoke tests.

## 5. Review and merge

Open a PR against master. Explain motivation, implementation, test evidence, risks, migrations, configuration changes, rollout, and rollback. Required CI must pass and review feedback must be addressed before merge.

## 6. Release and deploy

Release from a reviewed commit. Publish versioned images from a version tag. Verify image identity and deployment health. Apply committed migrations with the documented production command. Run health checks and critical user journeys. Record shipped changes and known limitations.

## 7. Operations and incidents

Use request IDs and structured logs to investigate. Check health, metrics, resources, database, Redis, and outbox backlog. Follow the operations runbook. For security incidents, restrict access, preserve evidence, rotate exposed credentials, and document follow-up actions.

## Change-specific requirements

- Database: include Prisma migration; review locking and destructive SQL; back up before risky production migrations; document forward recovery if rollback is unsafe.
- API: document request, response, status, pagination, and idempotency behavior; test invalid, unauthorized, conflict, and retry cases.
- Security: include threat assessment and allowed/denied tests; keep internal details out of client errors.
- Infrastructure: document permissions, secrets, ports, health checks, backup impact, and rollback.
