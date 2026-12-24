# System context

This document defines StarSwap's external dependencies, system boundary, and major trust relationships. For container-level deployment detail, see [production topology](production-topology.md).

## System boundary

StarSwap is a web application for discovering public GitHub repositories. It owns user interaction state, repository discovery records, swipe history, local reputation data, and asynchronous work records. GitHub remains authoritative for GitHub identities, public repository metadata, and actual GitHub stars.

```mermaid
flowchart LR
  Developer[Open-source developer] -->|Browser session| StarSwap[StarSwap web application]
  StarSwap <-->|OAuth authorization and profile| GitHub[GitHub]
  StarSwap <-->|Repository metadata and star operation| GitHub
  StarSwap --> PG[(PostgreSQL)]
  StarSwap --> Redis[(Redis)]
  Operator[Human operator] -->|Deploy, monitor, recover| StarSwap
  Monitoring[Prometheus / monitoring] -->|Scrape protected API metrics| API[Express API]
  Monitoring -->|Private network scrape| Worker[Background worker]
  StarSwap --- API
  StarSwap --- Worker
```

## External systems

| System | Direction | Purpose | Authority |
| --- | --- | --- | --- |
| GitHub OAuth | StarSwap redirects out; GitHub redirects back | User authorization and login | GitHub authorizes identity |
| GitHub REST API | API and worker call GitHub | Profile lookup, repository metadata, GitHub star operation | GitHub owns upstream state |
| PostgreSQL | StarSwap reads/writes | Durable application records | StarSwap source of truth |
| Redis | StarSwap reads/writes | Sessions, cache, rate limits, leaderboard projection, leases | Ephemeral/derived operational state |
| Prometheus-compatible monitoring | Scrapes metrics | Operational visibility | Observability, not application state |
| Docker host / VM | Runs containers | Deployment and runtime boundary | Operator-managed infrastructure |

## Internal components

- **Next.js frontend:** renders landing, discovery, user, and leaderboard experiences. It communicates with the API through the same browser origin in the bundled deployment.
- **Express API:** authenticates requests, validates input, enforces authorization/rate limits, coordinates feature services, and persists application state.
- **Background worker:** performs scheduled synchronization, reconciliation, and outbox delivery outside the request path.
- **PostgreSQL:** stores users, accounts, sessions, repositories, swipes, streaks, abuse logs, and outbox events.
- **Redis:** provides fast session/cache/limiter/projection state and distributed job coordination.

## Trust boundaries

1. **Browser to application edge:** all browser input is untrusted. Caddy terminates TLS and forwards requests to the frontend/API.
2. **Application to API:** the API must enforce session authentication, server-side authorization, validation, rate limits, and origin protections. A hidden UI control is not a security boundary.
3. **Application to GitHub:** OAuth credentials and user tokens are secrets. External API calls can fail, time out, or be rate limited.
4. **API/worker to PostgreSQL:** database credentials and data are sensitive. Use parameterized queries and transaction/constraint guarantees.
5. **API/worker to Redis:** Redis is an internal dependency. Its loss affects sessions, rate limits, caches, and leases; it must not become a source of durable business truth.
6. **Monitoring boundary:** API metrics require a bearer token. Worker metrics on port 5001 have no authentication middleware and must be private.
7. **Operator boundary:** production deployment, backups, restores, secret rotation, and incident response require human authorization.

## Key system guarantees and limits

- A STAR action and its outbox event are committed in one PostgreSQL transaction.
- GitHub calls are performed asynchronously by the worker.
- Outbox delivery is at-least-once, not exactly-once.
- Redis projections can be rebuilt/reconciled from durable records.
- The bundled Compose stack is a single-VM baseline, not a highly available cluster.
- StarSwap currently does not export OpenTelemetry spans to an external tracing backend.

## Related documents

- [Data model](data-model.md)
- [Sequence diagrams](sequence-diagrams.md)
- [Security model](security-model.md)
- [API request lifecycle](api-lifecycle.md)
- [Production topology](production-topology.md)
