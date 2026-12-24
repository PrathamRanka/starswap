# StarSwap documentation

This directory contains maintained product, engineering, deployment, and operations documentation. The root README is the project entry point.

| Topic | Document |
| --- | --- |
| Local setup | [Development](development.md) |
| System topology | [Production architecture](architecture/production-topology.md) |
| Runtime roles, design patterns and scaling | [Runtime architecture and scaling](architecture/runtime-and-scaling.md) |
| VM deployment | [AWS / Oracle Cloud guide](deployment/aws-ec2-oracle-cloud.md) |
| Runtime configuration | [Configuration reference](deployment/configuration.md) |
| Backups, restore and alert response | [Operations runbook](operations/runbook.md) |
| Security and releases | [Reliability and release engineering](operations/reliability-security-release.md) |
| Monitoring, metrics and starter SLOs | [Monitoring guide](../ops/monitoring/README.md) |
| Staging load checks | [Performance checks](../ops/performance/README.md) |
| Engineering lifecycle | [SDLC](process/sdlc.md) |
| Architecture decisions | [ADR process](process/architecture-decisions.md) |

## Architecture documentation map

- **Production topology** explains the deployed components, network boundaries, API/worker split, and operational scaling boundary.
- **Runtime architecture and scaling** explains the modular-monolith structure, repository/strategy/adapter patterns, Redis leases, transactional outbox, retries, circuit breaker, bulkhead, observability, and performance-testing approach.
- **Monitoring** documents Prometheus scrape setup, metric families, alert examples, and proposed SLO thresholds.
- **Performance checks** describes safe staging benchmarks and the evidence to record. The current smoke test is not a production capacity benchmark.

## Maintenance rules

- Code, schema, migrations, and CI workflows are the source of truth.
- Keep one maintained reference per subject. Link instead of duplicating.
- Mark planned behavior as planned and distinguish targets from measured results.
- Update docs in the same PR as code, API, configuration, security, or operational changes.
- Remove obsolete instructions rather than leaving conflicting copies.
