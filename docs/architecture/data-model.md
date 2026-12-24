# Data model and persistence

This document explains the current Prisma schema and the responsibilities of PostgreSQL and Redis. The Prisma schema and committed migrations are authoritative. If this guide disagrees with `server/prisma/schema.prisma`, follow the schema and update this document.

## Persistence boundaries

- **PostgreSQL** is the durable source of truth for users, linked GitHub accounts, sessions, repositories, swipes, streaks, abuse records, and outbox events.
- **Redis** stores operational state such as session storage, feed caches and cache generations, rate-limit counters, leaderboard projections, and distributed-job leases.
- **GitHub** remains authoritative for upstream repository metadata and actual GitHub stars. StarSwap stores a local snapshot that can be refreshed.

Redis data is not a replacement for durable application records. A Redis loss may invalidate sessions and temporarily remove cache/projection state, but PostgreSQL remains the source of truth for application entities.

## Entity relationship diagram

```mermaid
erDiagram
  User ||--o{ Account : links
  User ||--o{ Session : owns
  User ||--o{ Repo : owns
  User ||--o{ SwipeAction : performs
  Repo ||--o{ SwipeAction : receives
  User ||--o| ActivityStreak : tracks
  User ||--o{ AbuseLog : accumulates
  OutboxEvent }o..o{ User : "references userId in JSON"
  OutboxEvent }o..o{ Repo : "references repoFullName in JSON"

  User {
    string id PK
    string githubId UK
    string username
    float leaderboardScore
    boolean isBlocked
    enum role
  }
  Account {
    string id PK
    string userId FK
    string provider
    string providerAccountId
    string accessToken "encrypted"
  }
  Session {
    string id PK
    string userId FK
    string sessionToken UK
    datetime expires
  }
  Repo {
    string id PK
    string githubId UK
    string ownerId FK
    string fullName
    int githubStars
    float engagementScore
    float visibilityScore
  }
  SwipeAction {
    string id PK
    string userId FK
    string repoId FK
    enum type
    string idempotencyKey
  }
  ActivityStreak {
    string id PK
    string userId FK_UK
    int current
    int longest
  }
  AbuseLog {
    string id PK
    string userId FK
    string reason
    float severity
  }
  OutboxEvent {
    string id PK
    string type
    string status
    json payload
    int attempts
    string dedupeKey UK
  }
```

The outbox's `userId` and `repoFullName` live inside JSON payload data, so they are not declared Prisma foreign-key relations. The diagram uses dotted conceptual links to make that distinction visible.

## Tables and responsibilities

### User

A StarSwap identity keyed by an internal UUID. `githubId` is unique and identifies the GitHub account. The row also stores profile fields, STAR counters, streak/score fields, trust score, block state, and role.

Indexes:
- Unique primary key on `id`.
- Unique constraint on `githubId` (the schema also declares an explicit index on it).
- Index on `leaderboardScore`.

### Account

Stores a linked provider account and its OAuth token material. `(provider, providerAccountId)` is unique and `userId` is indexed. The application encrypts GitHub OAuth access tokens before persistence. Treat this table as secret-bearing data.

### Session

Stores server-side session records. `sessionToken` is unique and `userId` is indexed. User deletion cascades to linked accounts and sessions.

### Repo

Represents a GitHub repository in StarSwap. `githubId` is unique, `ownerId` references the GitHub owner represented by a User row, and the row stores the upstream GitHub star/fork/watcher snapshot plus local engagement and visibility scores.

Indexes support owner lookup, score lookups, and active-feed ordering by visibility, stars, language, and creation time. Review the schema for the exact compound index definitions.

There is no separate Pitch table or pitch column in the current schema. Repository submission stores supplied pitch text in `Repo.description`; if no pitch is supplied, the service falls back to the GitHub description.

### SwipeAction

Stores one STAR or SKIP action. Both `userId` and `repoId` are foreign keys with cascade delete behavior. Unique constraints enforce:
- One action per `(userId, repoId)`.
- One use of a non-null `(userId, idempotencyKey)`.

The model also records action weight, timestamps, trust score, and request metadata. IP address and user agent are potentially sensitive operational data and should not be exposed in user-facing responses or logs without a clear need.

### ActivityStreak

One optional streak row per user, enforced by unique `userId`. It tracks current/longest streak and last activity date.

### AbuseLog

Stores user-linked abuse signals with reason, severity, and creation time. It is indexed by `userId` and cascades when its user is deleted.

### OutboxEvent

Stores durable asynchronous work. Current fields include event type, JSON payload, status, attempts, next eligible run time, last error, lease owner/expiry, optional unique dedupe key, and timestamps. An index on `(status, nextRunAt)` supports due-event lookup.

The current event type used by STAR is `GITHUB_STAR`. Status values are stored as strings rather than a Prisma enum. The worker uses `PENDING`, `PROCESSING`, `COMPLETED`, and `FAILED`.

## Important invariants

1. PostgreSQL unique constraints, not only application checks, protect repository uniqueness and swipe idempotency.
2. A swipe and its corresponding GitHub side-effect outbox row are committed in the same transaction.
3. GitHub API calls happen after the database transaction, in the worker.
4. Outbox delivery is at-least-once. A lease prevents concurrent ownership under normal operation, but a remote success followed by a worker crash can still result in a retry.
5. Redis leaderboard/cache values are projections. Background reconciliation can rebuild or refresh them from PostgreSQL.
6. GitHub star counts are synchronized from GitHub. They are not incremented optimistically when a user presses STAR.

## Lifecycle: STAR

```mermaid
flowchart TD
  A[Authenticated STAR request] --> B{Existing swipe or idempotency replay?}
  B -->|Yes| C[Return replay or conflict]
  B -->|No| D[PostgreSQL transaction]
  D --> E[Insert SwipeAction]
  E --> F[Update local scores and counters]
  F --> G[Insert GITHUB_STAR OutboxEvent]
  G --> H[Commit]
  H --> I[Return accepted response]
  I --> J[Worker claims event]
  J --> K[Call GitHub API]
  K -->|Success| L[Mark COMPLETED]
  K -->|Transient failure| M[Backoff and retry]
  K -->|Permanent or exhausted| N[Mark FAILED]
```

## Redis key families

Redis key names are implementation details and may change. Current code uses families including:

| Purpose | Key family / example |
| --- | --- |
| Feed cache | `feed:cache:...` |
| Feed cache generation | `feed:version` |
| Per-user feed generation | `feed:user:<userId>:version` |
| Swipe velocity | `swipe:velocity:<userId>` |
| Repository sync limiter | `rate:sync:<repoId>` |
| Leaderboard projection | `leaderboard` |
| Distributed scheduled-job leases | Job-specific lease keys |

The Redis session key prefix is configured in the session adapter. Avoid treating any Redis key as a public API.

## Schema change checklist

- Update the Prisma schema and add a committed migration.
- Inspect generated SQL for locks, table rewrites, defaults, and nullability.
- Preserve existing unique constraints and indexes unless a deliberate migration replaces them.
- Consider old application versions during rolling deploys.
- Back up PostgreSQL before production schema changes.
- Update tests, this document, and relevant sequence diagrams.
- Use `prisma migrate deploy` in deployment. Do not use `prisma db push` in production.
