# StarSwap documentation

This directory contains maintained product, engineering, deployment, operations, and AI-agent documentation. The root README is the project entry point.

## Start here

| Need | Document |
| --- | --- |
| Understand product goals and requirements | [Product requirements document](product/PRD.md) |
| Find code and module ownership | [Codebase map](architecture/codebase-map.md) |
| Work as a coding agent | [Agent system prompt](ai/agent-system-prompt.md) and repository [AGENTS.md](../AGENTS.md) |
| Coordinate humans and coding agents | [AI-assisted engineering handbook](ai/README.md) and [human guide](ai/human-guide.md) |
| Follow agent workflow and role contracts | [Agent workflow](ai/agent-workflow.md), [roles](ai/agent-roles.md), and [contracts](ai/agent-contracts.md) |
| Delegate tasks and resolve parallel work | [Task delegation](ai/task-delegation.md) and [conflict resolution](ai/conflict-resolution.md) |
| Review changes safely | [Approval policy](ai/approval-policy.md), [testing playbook](ai/testing-playbook.md), and [handoff format](ai/agent-handoffs.md) |
| Diagnose incidents or evaluate agent output | [Incident playbook](ai/incident-playbook.md) and [agent evaluation](ai/agent-evaluation.md) |
| Specify a task or feature | [Task specification](ai/task-spec-template.md) and [feature specification](ai/feature-spec-template.md) |
| Set up local development | [Development](development.md) |
| Understand deployed components | [Production architecture](architecture/production-topology.md) |
| Understand runtime roles, patterns and scaling | [Runtime architecture and scaling](architecture/runtime-and-scaling.md) |
| Configure deployment | [Configuration reference](deployment/configuration.md) |
| Deploy to a VM | [AWS / Oracle Cloud guide](deployment/aws-ec2-oracle-cloud.md) |
| Operate, back up and restore | [Operations runbook](operations/runbook.md) |
| Understand security and releases | [Reliability and release engineering](operations/reliability-security-release.md) |
| Configure monitoring | [Monitoring guide](../ops/monitoring/README.md) |
| Run staging load checks | [Performance checks](../ops/performance/README.md) |
| Follow engineering lifecycle | [SDLC](process/sdlc.md) |
| Record architecture decisions | [ADR process](process/architecture-decisions.md) |

## Architecture documentation map

- **Codebase map** describes the current frontend, backend, feature modules, data ownership, and where new code belongs.
- **Production topology** explains deployed components, network boundaries, the API/worker split, and the operational scaling boundary.
- **Runtime architecture and scaling** explains the modular-monolith structure, repository/strategy/adapter patterns, Redis leases, transactional outbox, retries, circuit breaker, bulkhead, observability, and performance-testing approach.
- **Monitoring** documents Prometheus scrape setup, metric families, alert examples, and proposed SLO thresholds.
- **Performance checks** describes safe staging benchmarks and the evidence to record. The current smoke test is not a production capacity benchmark.

## Maintenance rules

- Code, schema, migrations, and CI workflows are the source of truth for shipped behavior.
- Keep one maintained reference per subject. Link instead of duplicating.
- Mark planned behavior as planned and distinguish targets from measured results.
- Update docs in the same PR as code, API, configuration, security, or operational changes.
- Keep agent instructions aligned with actual architecture and scripts.
- Remove obsolete instructions rather than leaving conflicting copies.
