# ADR 0001: Modular monolith with separate runtime roles

- **Status:** Accepted
- **Date:** 2026-12-25
- **Decision owners:** StarSwap maintainers

## Context

StarSwap needs to serve browser/API traffic and run scheduled maintenance plus asynchronous GitHub side effects. These workloads have different lifecycle and scaling needs, but the product does not currently justify independent microservices, separate data ownership, or a dedicated message broker.

The existing feature modules share one PostgreSQL data model and one application codebase. GitHub side effects are persisted through a PostgreSQL transactional outbox. Redis is already used for sessions, rate limits, caching, and distributed coordination.

## Decision

Keep StarSwap as a modular monolith with two independently deployable runtime roles:

- Express API process: HTTP routes, authentication, request middleware, and API metrics.
- Background worker process: scheduled jobs, outbox delivery, and worker metrics.

Keep feature modules cohesive under `server/src/features/`. PostgreSQL remains the durable source of truth. Redis remains an infrastructure dependency for ephemeral state and coordination. Use the transactional outbox for asynchronous external side effects.

## Alternatives considered

### Split each feature into a microservice

Rejected for now. This would introduce network boundaries, deployment units, service authentication, distributed transactions/consistency concerns, and operational overhead without demonstrated independent scaling or ownership needs.

### Run scheduled jobs inside every API process

Rejected. Scaling API replicas would multiply scheduled work and make job ownership harder to reason about.

### Add Kafka or another broker

Rejected for now. PostgreSQL outbox claiming with `FOR UPDATE SKIP LOCKED`, bounded worker concurrency, retries, and dead-letter state meet the current requirements. Reconsider only with measured throughput or independent consumer/replay requirements that justify another stateful system.

## Consequences

- API and worker can be scaled independently while sharing the same codebase and data model.
- Scheduled jobs use Redis owner-token leases; outbox rows use database ownership and expiring leases.
- Outbox delivery is at-least-once. Consumers must be idempotent or deduplicated.
- The worker metrics endpoint remains private because it does not have bearer-token authentication.
- Feature boundaries must be maintained through code ownership and dependency direction rather than network isolation.
- The single-VM Docker Compose deployment is a baseline, not a highly available architecture.

## Revisit when

Revisit this decision if measured workload requires independent feature deployment, separate data ownership, independent consumer groups, stronger fault isolation, or a message broker. Any change should include operational cost, migration, security, and rollback analysis.
