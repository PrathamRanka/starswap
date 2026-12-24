# StarSwap FAQ

## What is StarSwap?

StarSwap is a GitHub-connected discovery platform for public open-source repositories. It lets signed-in developers browse a feed and STAR or SKIP projects.

## Do I need a GitHub account?

Yes. The current product uses GitHub OAuth for sign-in and GitHub repository data.

## Does STAR immediately star the repository on GitHub?

Not necessarily. STAR is first recorded in StarSwap's PostgreSQL database together with a durable outbox event. The background worker then calls GitHub. The UI message means the star was queued, not that GitHub has already confirmed completion.

## What is the difference between STAR and SKIP?

STAR records positive interest and queues a GitHub star operation. SKIP records that you passed on the repository. Both actions are persisted and prevent the same repository from being presented as unseen to that user.

## Can I STAR or SKIP my own repository?

No. The backend rejects self-swipes.

## Can I submit a private repository or a fork?

The submission service requires a public GitHub repository. The current profile page filters out forked repositories before displaying candidates for submission.

## What is a repository pitch?

A short explanation of why someone should look at a project. The current form limits it to 180 characters and asks for at least 10 non-whitespace characters. The current schema has no separate Pitch table; submitted text is stored in the repository description field when supplied.

## Who owns a submitted repository in StarSwap?

The repository owner is resolved from GitHub metadata. The account that submits a repository does not become its owner simply by submitting it.

## Can I edit a pitch?

The repository owner can update it. The current implementation clears the repository's historical swipe records when the pitch is updated so that the repository can reappear in discovery. This is an intentional, broad visibility reset in the current code.

## How does the leaderboard work?

StarSwap maintains local user score and repository engagement data, with Redis used for fast leaderboard projections and background reconciliation. Repository GitHub star counts are synchronized from GitHub and are not optimistically incremented by a STAR swipe.

## Why did my GitHub star not appear?

The outbox worker may still be processing the event, GitHub may be rate-limiting the request, or the stored token may have been revoked. Try reconnecting GitHub if the token is unavailable. A STAR response alone is not proof of remote completion.

## Is StarSwap a collection of microservices?

No. It is a modular monolith with two independently deployable runtime roles: the HTTP API and the background worker. They share the same codebase and PostgreSQL/Redis infrastructure.

## Does StarSwap use Redis as its primary database?

No. PostgreSQL is the durable source of truth. Redis stores sessions, caches, rate limits, projections, and coordination state.

## Is outbox delivery exactly once?

No. It is at-least-once. A worker can lose its lease after a remote operation succeeds but before the database records completion. A retry can therefore repeat the request. The current GitHub star operation is idempotent.

## Where do I report a bug or request a feature?

Use the repository's issue templates. Search existing issues first and include a minimal reproduction. Never attach secrets, OAuth tokens, session cookies, or production database dumps.

## Where can I learn more?

- [Getting started](../getting-started.md)
- [User guide](user-guide.md)
- [Product requirements](PRD.md)
- [Data model](../architecture/data-model.md)
- [Troubleshooting](../development/troubleshooting.md)
