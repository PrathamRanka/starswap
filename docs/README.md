# StarSwap documentation

This directory contains the maintained product, engineering, deployment, operations, and AI-assisted engineering documentation. The root [README](../README.md) is the project overview.

## Start here

| If you want to... | Read |
| --- | --- |
| Get the app running and complete your first login | [Getting started](getting-started.md) |
| Set up local Node processes or Docker Compose | [Development setup](development/setup.md) |
| Understand how StarSwap works as a product | [Product user guide](product/user-guide.md) |
| Understand current user journeys | [Product user flows](product/user-flows.md) |
| Understand goals and requirements | [Product requirements](product/PRD.md) |
| See candidate product directions | [Product roadmap](product/roadmap.md) |
| Find answers to common questions | [Product and technical FAQ](product/faq.md) |
| Find code and module ownership | [Codebase map](architecture/codebase-map.md) |
| Understand external systems and boundaries | [System context](architecture/system-context.md) |
| Understand PostgreSQL and Redis ownership | [Data model](architecture/data-model.md) |
| Follow OAuth, STAR, SKIP, and outbox flows | [Sequence diagrams](architecture/sequence-diagrams.md) |
| Understand security controls and trust boundaries | [Security model](architecture/security-model.md) |
| Follow an API request through the backend | [API lifecycle](architecture/api-lifecycle.md) |
| Understand deployed components | [Production topology](architecture/production-topology.md) |
| Understand runtime roles, patterns, and scaling | [Runtime architecture and scaling](architecture/runtime-and-scaling.md) |
| Diagnose common local failures | [Troubleshooting](development/troubleshooting.md) |
| Debug a request or background job | [Debugging guide](development/debugging.md) |
| Review a contribution | [Code review guide](contributing/code-review-guide.md) |
| Write or update project documentation | [Documentation guide](contributing/documentation-guide.md) |
| Prepare a human-controlled release | [Release checklist](operations/release-checklist.md) |
| Operate, back up, and restore | [Operations runbook](operations/runbook.md) |
| Understand security, reliability, and release engineering | [Reliability and release engineering](operations/reliability-security-release.md) |
| Configure deployment | [Configuration reference](deployment/configuration.md) |
| Deploy to a VM | [AWS / Oracle Cloud guide](deployment/aws-ec2-oracle-cloud.md) |
| Configure monitoring | [Monitoring guide](../ops/monitoring/README.md) |
| Run staging load checks | [Performance checks](../ops/performance/README.md) |
| Follow the engineering lifecycle | [SDLC](process/sdlc.md) |
| Record an architecture decision | [ADR process](process/architecture-decisions.md) |

## AI-assisted engineering

The [AI engineering handbook](ai/README.md) covers human/agent workflows, role responsibilities, contracts, task delegation, handoffs, conflict resolution, approval policy, testing, incident handling, and evaluation.

It documents working agreements. It does not mean StarSwap contains an autonomous multi-agent runtime, automated delegation service, or approval engine.

## Architecture documentation map

- **Codebase map** describes the current frontend, backend, feature modules, and where new code belongs.
- **System context** explains external dependencies, system boundaries, and trust boundaries.
- **Data model** documents Prisma entities, relationships, constraints, indexes, and PostgreSQL/Redis responsibilities.
- **Sequence diagrams** describe OAuth, discovery, STAR/SKIP, repository submission, and asynchronous delivery.
- **API lifecycle** explains middleware order and the route/controller/service/repository responsibilities.
- **Production topology** explains deployed components, network boundaries, the API/worker split, and scaling limits.
- **Runtime architecture and scaling** explains patterns such as Redis leases, transactional outbox, retries, circuit breaker, bulkhead, observability, and performance testing.

## Maintenance rules

- Code, schema, migrations, tests, and CI workflows are the source of truth for shipped behavior.
- Keep one maintained reference per subject. Link instead of duplicating.
- Mark planned behavior as proposed and distinguish targets from measured results.
- Update docs in the same PR as code, API, configuration, security, or operational changes.
- Verify commands and links against the current repository.
- Keep agent instructions aligned with actual architecture and scripts.
- Remove obsolete instructions rather than leaving conflicting copies.
