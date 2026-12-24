# Product user flows

This page summarizes the main user journeys visible in the current StarSwap application. For detailed behavior and constraints, see the [user guide](user-guide.md).

## Sign in

```mermaid
flowchart TD
  A[Open StarSwap] --> B[Choose GitHub sign-in]
  B --> C[Redirect to GitHub OAuth]
  C --> D{User authorizes?}
  D -->|No| E[Show authorization failure]
  D -->|Yes| F[Validate session-bound state]
  F --> G[Exchange code and fetch GitHub profile]
  G --> H[Upsert local user/account]
  H --> I[Regenerate authenticated session]
  I --> J[Redirect to user page]
```

## Discover and react

```mermaid
flowchart TD
  A[Open discovery page] --> B[Load feed with selected filters]
  B --> C{Repositories available?}
  C -->|No| D[Show empty state]
  C -->|Yes| E[Render repository card]
  E --> F{User action}
  F -->|STAR| G[Persist STAR and outbox event]
  F -->|SKIP| H[Persist SKIP]
  G --> I[Show queued confirmation]
  H --> J[Continue feed]
  I --> J
  J --> K[Load next page when cursor exists]
```

## Publish a project

```mermaid
flowchart TD
  A[Open user page] --> B[Load public GitHub repositories]
  B --> C[Filter out forks]
  C --> D[Choose a repository]
  D --> E[Write pitch <= 180 characters]
  E --> F[Submit owner/repo]
  F --> G[Server fetches GitHub repo and owner]
  G --> H{Repository valid and not already submitted?}
  H -->|No| I[Show validation or conflict error]
  H -->|Yes| J[Persist repository]
  J --> K[Invalidate feed generation]
  K --> L[Show published confirmation]
```

## Update a pitch

```mermaid
flowchart TD
  A[Edit published repository pitch] --> B[PATCH pitch endpoint]
  B --> C[Server loads repository]
  C --> D{Caller is repository owner?}
  D -->|No| E[Return forbidden]
  D -->|Yes| F[Update repository description]
  F --> G[Delete historical swipes for repository]
  G --> H[Invalidate feed generation]
  H --> I[Return success]
```

The current implementation's pitch update resets historical swipe records for that repository. This behavior should be revisited explicitly if product requirements change; do not describe it as a simple metadata-only update.

## Leaderboard

The signed-in leaderboard page loads the top repositories and displays rank, owner, language, and GitHub star count. Backend routes also expose top-user and individual-rank data. Redis is used as a fast projection, while durable application records remain in PostgreSQL.

## Current UI vs API capabilities

The current swipe UI exposes trending, most-stars, newest, language, and minimum-star filters. The backend feed API also accepts a personalized sort mode. The UI does not currently expose that mode in its sort selector.

The current user page is for the signed-in account. Do not assume the public profile endpoint is anonymously accessible: the user router currently applies authentication middleware to all its routes.
