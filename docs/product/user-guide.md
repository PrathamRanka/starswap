# StarSwap user guide

StarSwap helps open-source developers discover public GitHub repositories through a swipe-style feed. A signed-in user can browse projects, STAR or SKIP them, publish a short pitch for an original public repository, and see repository rankings.

This guide describes the behavior currently visible in the application and implemented by the API. It does not describe planned features as if they already exist.

## 1. Sign in with GitHub

StarSwap uses GitHub OAuth. Choose the GitHub sign-in action and approve the requested access. The app uses the GitHub identity to create or update your StarSwap account and keep a server-side session.

If sign-in fails, see [OAuth troubleshooting](../development/troubleshooting.md#github-oauth-and-login).

## 2. Discover repositories

Open the discovery/swipe page after signing in. StarSwap requests a paginated feed from the API. The feed supports:

- **Trending**: the default feed ordering.
- **Most stars**: orders by the repository's GitHub star count.
- **Newest**: orders by repository creation time.
- **Language**: optional exact language filter (case-insensitive).
- **Minimum stars**: optional lower bound for upstream GitHub stars.

The API accepts page sizes from 1 to 20 and the frontend currently requests 10 at a time. A cursor returned by the API is used to load the next page. Feed responses are cached briefly in Redis, with cache-generation keys used to invalidate stale results.

The backend also supports a `personalized` sort mode. It ranks a bounded candidate pool using the user's recent STAR/SKIP history and repository metadata. The current swipe-page selector exposes Trending, Most stars, and Newest; personalized is an API capability, not currently a visible selector in that page.

## 3. STAR vs SKIP

The swipe card provides two actions:

- **STAR**: records that you want to endorse the repository. StarSwap updates local engagement/reputation data and queues a GitHub star operation for background delivery.
- **SKIP**: records that you have seen and passed on the repository. It does not queue a GitHub star operation.

A repository cannot be swiped by its own owner. A user's first action for a given repository is stored in PostgreSQL. The database enforces one swipe per user/repository pair. Repeating the same action is treated as a replay; attempting the opposite action for an already-swiped repository returns a conflict.

The API also accepts an optional `Idempotency-Key` header so a client can safely retry a request after a network timeout without creating a second logical action.

## 4. What happens after STAR?

A successful STAR is accepted locally before the GitHub API call happens. The flow is:

1. The API validates the request and checks replay/idempotency conditions.
2. A PostgreSQL transaction writes the swipe, updates relevant local counters/scores, and creates a `GITHUB_STAR` outbox event.
3. The API responds that the action was accepted.
4. The background worker claims the outbox event and calls GitHub using the user's stored GitHub token.
5. On success, the event becomes `COMPLETED`. Transient failures are retried with backoff. Permanent or exhausted failures move to `FAILED`.

**Important:** the immediate success message means the GitHub star was queued. It does not prove that GitHub has already applied the star. If the token is revoked or unavailable, the user may need to reconnect GitHub. Delivery is at-least-once, not exactly-once.

A SKIP is persisted as a swipe but does not change the repository's GitHub star count.

## 5. Publish a repository and write a pitch

The user page lists public repositories from your GitHub account and filters out forks. Choose an original repository and write a short pitch explaining why someone should check it out.

Current form/API constraints:

- Repository identifier uses the `owner/repo` format.
- The repository must exist on GitHub and be public.
- A pitch can contain up to 180 characters.
- The form asks for at least 10 non-whitespace characters before submission.
- A repository already published on StarSwap cannot be submitted again as a duplicate.

The server fetches repository metadata and owner information from GitHub before storing the repository. The repository's GitHub owner is represented as the owner in StarSwap's data model. This is important when someone submits a repository they do not own: the submitter does not become the repository owner.

### Editing a published pitch

The repository owner can update the pitch. The service checks ownership before allowing the edit. The current implementation clears the repository's historical swipe records so that the repository can reappear in discovery. This is a broad reset of swipe history for that repository, not merely a text update.

The current Prisma schema does not define a separate Pitch entity or pitch column. Submitted pitch text is stored in the repository description field when provided; otherwise the GitHub description is used.

## 6. Profiles

The signed-in user page shows the connected GitHub identity and the user's leaderboard score. It also loads the user's public, non-forked GitHub repositories and checks which are already published on StarSwap.

The profile experience is currently centered on the signed-in user's page. Do not assume that every public profile route is anonymously accessible: the current user API router applies authentication middleware to its routes.

## 7. Leaderboard

The leaderboard page displays top repositories, including rank, repository name, owner, language, and GitHub star count. The API also exposes user-ranking endpoints. The leaderboard is not simply a count of STAR actions in the UI: server-side scoring and background reconciliation maintain the ranking data.

## 8. Things to know

- StarSwap stores its own swipe and reputation records. These are distinct from GitHub's upstream star count.
- GitHub repository metadata can change independently of StarSwap and is synchronized from GitHub.
- Feed ordering and cached results can change as repository metadata and user activity change.
- The product currently requires GitHub sign-in for discovery and user features.
- Do not interpret a queued GitHub action as a completed remote action.

For architecture and persistence details, read the [data model](../architecture/data-model.md) and [sequence diagrams](../architecture/sequence-diagrams.md).
