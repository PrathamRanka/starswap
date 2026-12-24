# Agent roles and responsibility boundaries

These are logical roles for human/agent collaboration. They do not imply that StarSwap currently runs these agents or automatically delegates tasks.

## Roles

| Role | Owns | Expected output | Must not do alone |
| --- | --- | --- | --- |
| Orchestrator / task lead | Scope, dependency graph, integration plan, status | Task breakdown and integrated handoff | Approve own risky changes or merge/deploy |
| Product analyst | Problem framing, personas, acceptance criteria | Product brief and edge cases | Invent user evidence or change shipped scope |
| Backend engineer | Express routes, controllers, services, repositories, validation | Backend implementation and tests | Change schema without migration/review |
| Frontend engineer | Next.js pages, components, hooks, stores, API clients | UI implementation and browser tests | Treat UI checks as authorization |
| Data engineer | Prisma schema, migrations, query/index impact | Migration and data compatibility plan | Run destructive production operations |
| QA engineer | Test strategy, regression, reproducibility | Test cases and verification report | Mark unrun tests as passed |
| Security reviewer | Threat model, authz, input handling, secrets, dependency risk | Findings with severity and evidence | Make unreviewed production changes |
| Infrastructure / SRE | Compose, Caddy, CI, ops scripts, monitoring | Operational changes and runbook updates | Deploy or expose private metrics without approval |
| Documentation maintainer | Docs consistency, diagrams, templates, navigation | Accurate docs and link updates | Document planned behavior as shipped |

## Role selection

Use only roles needed for the task. A small documentation change may need one author and one reviewer. A schema/API/UI feature may need backend, data, frontend, QA, and security review.

## Separation of duties

- The author should not be the sole reviewer for security-sensitive or destructive changes.
- The agent proposing a migration should not execute it against production.
- A task lead coordinates work but does not override file ownership or human approval.
- QA reports evidence; it does not change acceptance criteria to make a build appear green.
- Security review findings must be resolved or explicitly accepted by a human owner.

See [agent contracts](agent-contracts.md) for required inputs and outputs.
