# Agent contracts

A contract defines the boundaries and handoff expected from a role. Contracts are useful whether work is performed by one agent, multiple agents, or humans.

## Common contract

Every task must state:
- Task ID and desired outcome.
- Context and authoritative references.
- Allowed paths and forbidden paths.
- Dependencies and expected interfaces.
- Constraints, non-goals, and approval requirements.
- Acceptance criteria and verification commands.
- Output format and escalation conditions.

## Role-specific contracts

### Orchestrator
**Input:** issue, constraints, repository state, acceptance criteria.  
**Output:** dependency-aware task plan, ownership map, integration sequence, open questions.  
**Escalate:** overlapping file ownership, unclear product decisions, unavailable dependencies, risky external side effects.

### Backend engineer
**Input:** API behavior, authorization rules, data contract, allowed backend paths.  
**Output:** implementation, unit/integration tests, API contract notes, migration dependency.  
**Escalate:** schema changes, new dependencies, public contract changes, concurrency or idempotency uncertainty.

### Frontend engineer
**Input:** UX states, API contract, accessibility expectations, allowed client paths.  
**Output:** UI implementation, loading/empty/error states, typed API integration, relevant E2E tests.  
**Escalate:** API mismatch, missing authorization semantics, design/product ambiguity.

### Data engineer
**Input:** data requirements, current Prisma schema, compatibility constraints.  
**Output:** schema/migration proposal, SQL review notes, index/locking implications, forward-recovery plan.  
**Escalate:** destructive migration, data backfill, production data access, uncertain rollback.

### QA engineer
**Input:** acceptance criteria, changed files, risk areas.  
**Output:** test matrix, commands and results, uncovered cases, reproducible defects.  
**Escalate:** inability to reproduce, environment mismatch, flaky tests, insufficient test data.

### Security reviewer
**Input:** threat surface, authn/authz requirements, data flows, diff.  
**Output:** findings ranked by severity with evidence, exploit preconditions, remediation suggestions.  
**Escalate:** credential exposure, privilege escalation, sensitive data leakage, public endpoint exposure.

### Infrastructure / SRE
**Input:** runtime topology, deployment constraints, availability/observability needs.  
**Output:** config/workflow changes, operational impact, health checks, rollout and rollback.  
**Escalate:** secret or permission changes, public port changes, production deployment.

### Documentation maintainer
**Input:** approved behavior and source references.  
**Output:** docs and diagrams aligned with implementation; stale claims flagged.  
**Escalate:** conflict between docs and code or unclear status of planned functionality.

## Completion rule

A role is complete only when its deliverable and verification evidence are handed off. A narrative summary without artifacts or test evidence is not completion.
