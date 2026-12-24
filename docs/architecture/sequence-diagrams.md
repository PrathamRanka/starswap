# Sequence diagrams

These diagrams describe the current implementation at a conceptual level. Route handlers, services, repositories, schema, and tests remain authoritative when behavior changes.

## GitHub OAuth login

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant Caddy
  participant API as Express API
  participant Session
  participant GitHub
  participant DB as PostgreSQL

  User->>Browser: Select GitHub sign-in
  Browser->>Caddy: GET /api/auth/github
  Caddy->>API: GET /api/v1/auth/github
  API->>Session: Generate and save OAuth state
  API-->>Browser: Redirect to GitHub authorize URL
  Browser->>GitHub: Authorize application
  GitHub-->>Browser: Redirect with code and state
  Browser->>Caddy: GET /api/auth/github/callback
  Caddy->>API: GET /api/v1/auth/github/callback
  API->>Session: Compare callback state
  API->>GitHub: Exchange code for access token
  API->>GitHub: Fetch authenticated profile
  API->>DB: Upsert User, Account, ActivityStreak
  API->>Session: Regenerate session and save user identity
  API-->>Browser: Redirect to /user
```

The state value is stored in the session and compared on callback. The session is regenerated after successful login. OAuth client secrets and access tokens must never be logged.

## Discovery feed

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant API
  participant Redis
  participant RepoService
  participant DB as PostgreSQL

  User->>Browser: Open discovery page / change filters
  Browser->>API: GET /api/v1/repository/feed
  API->>API: Authenticate session and validate query
  API->>Redis: Read cache generation and feed cache
  alt Cache hit
    Redis-->>API: Cached repository page
  else Cache miss
    API->>RepoService: Generate feed page
    RepoService->>DB: Query eligible repositories and swipe history
    DB-->>RepoService: Ordered candidate repositories
    RepoService->>Redis: Cache page with short TTL
    RepoService-->>API: Feed and next cursor
  end
  API-->>Browser: Feed items and nextCursor
  Browser-->>User: Render swipe cards
```

The API supports trending, popular, recent, and personalized sort modes. The current UI exposes trending, most stars, and newest filters.

## STAR / SKIP and asynchronous GitHub star

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant API
  participant DB as PostgreSQL
  participant Redis
  participant Worker
  participant GitHub

  User->>Browser: STAR or SKIP repository
  Browser->>API: POST /api/v1/swipe with repoId and type
  API->>API: Authenticate, rate-limit, validate, check replay
  API->>DB: Begin transaction and verify repository
  API->>DB: Insert SwipeAction
  alt STAR
    API->>DB: Update counters and score
    API->>DB: Insert GITHUB_STAR OutboxEvent
  else SKIP
    Note over API,DB: Persist swipe only
  end
  API->>DB: Commit transaction
  API-->>Browser: Accepted response
  opt STAR event
    Worker->>DB: Claim due event with lease
    Worker->>DB: Load encrypted GitHub account token
    Worker->>GitHub: PUT user/starred/{owner}/{repo}
    alt GitHub returns success
      Worker->>DB: Mark event COMPLETED
    else Retryable error
      Worker->>DB: Return to PENDING with nextRunAt
    else Permanent or exhausted error
      Worker->>DB: Mark event FAILED
    end
  end
```

The browser's immediate response does not wait for GitHub. A completed remote action is represented by the worker finishing the event. Delivery is at-least-once.

## Repository submission and pitch update

```mermaid
sequenceDiagram
  actor User
  participant Browser
  participant API
  participant GitHub
  participant DB as PostgreSQL
  participant Redis

  User->>Browser: Select own public repository and enter pitch
  Browser->>API: POST /api/v1/repository
  API->>API: Authenticate and validate owner/repo + pitch
  API->>GitHub: Fetch repository metadata
  API->>GitHub: Fetch repository owner profile
  API->>DB: Upsert owner User and create Repo
  API->>Redis: Increment feed cache generation
  API-->>Browser: repositoryId
  Note over User,Browser: Owner may later edit pitch
  Browser->>API: PATCH /api/v1/repository/pitch
  API->>DB: Verify repository owner and update Repo description
  API->>DB: Delete historical swipes for that repository
  API->>Redis: Increment feed cache generation
  API-->>Browser: Updated repository
```

The backend uses the GitHub repository owner as `Repo.ownerId`. Editing a pitch is owner-authorized and currently clears swipe history for that repository so it can re-enter discovery.

## Leaderboard reconciliation

```mermaid
sequenceDiagram
  participant Worker
  participant DB as PostgreSQL
  participant Redis
  participant Browser
  participant API

  Worker->>DB: Recalculate scores from durable user/repository state
  Worker->>Redis: Refresh leaderboard projection
  Browser->>API: Request leaderboard
  API->>Redis: Read cached/projection data
  API->>DB: Query fallback/current records as implemented
  API-->>Browser: Ranked repositories/users
```

See the leaderboard service and scheduled job before changing the exact reconciliation cadence or query path.
