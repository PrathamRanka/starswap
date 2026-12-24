# Product roadmap

This page records areas for product discovery and future planning. It is not a promise that a feature is scheduled or committed. The [PRD](PRD.md), current application, and accepted issues define shipped scope.

## Product direction

StarSwap's core loop is:

1. A developer signs in with GitHub.
2. They discover public repositories through a feed.
3. They STAR or SKIP projects.
4. Repository owners can publish a short pitch for an original public project.
5. Community activity contributes to repository and user ranking signals.

The product should make it easier to find interesting open-source work without pretending that a popularity score is the same thing as project quality.

## Shipped capabilities to preserve

- GitHub OAuth sign-in and server-side sessions.
- Repository discovery with trending, popular, recent, language, and minimum-star filtering.
- Backend personalized ranking capability based on bounded candidate/history data.
- STAR and SKIP persistence with duplicate protection and idempotency.
- Asynchronous GitHub star delivery through a transactional outbox.
- Repository submission and owner-controlled pitch editing.
- Repository leaderboard and user score fields.
- Abuse/rate-limit controls, background reconciliation, and operational metrics.

The frontend does not currently expose every backend capability. For example, the API supports personalized feed sorting, while the current swipe-page selector exposes Trending, Most stars, and Newest.

## Candidate areas for future discovery

These are ideas to validate with users, not approved commitments.

### Discovery quality

- Explain why a repository appears in a feed without overstating ranking certainty.
- Improve language and topic preference controls.
- Balance established projects with newer repositories that have little GitHub history.
- Add clearer filters for project activity, maintenance signals, and repository size where reliable data is available.

### Project presentation

- Improve repository pitch guidance and examples.
- Show clearer repository-owner identity and project context.
- Add better feedback for repositories that are unavailable, archived, or no longer public.
- Improve profile views and the path from discovery to project contribution.

### Trust and community health

- Make STAR/SKIP consequences understandable.
- Review ranking incentives for spam, reciprocal engagement, and automated abuse.
- Add transparent moderation/reporting flows only with clear operational ownership.
- Keep privacy and data minimization central to analytics decisions.

### Reliability and developer experience

- Improve user-facing visibility into queued GitHub actions without exposing internal outbox data.
- Make GitHub token reconnection flows clearer.
- Improve staging smoke tests and release confidence.
- Keep setup, API, data-model, and operational documentation aligned with shipped behavior.

## Open product questions

- What does a useful discovery session look like for a developer?
- Which signals predict a repository is worth exploring, beyond star count and language?
- How should the feed balance relevance, novelty, and diversity?
- What should a user see when GitHub rejects or delays a star request?
- Which profile details genuinely help a project earn attention?
- What anti-abuse signals can be used fairly and transparently?
- Which product analytics are necessary, and can they be collected with minimal tracking?

## How to propose roadmap work

A roadmap proposal should include:

1. The user problem and evidence that it exists.
2. The target user and affected journey.
3. A concrete outcome and acceptance criteria.
4. Non-goals and abuse/privacy considerations.
5. Data, API, security, and operational impact.
6. A low-risk experiment or validation plan.
7. How success will be measured using real instrumentation.

Do not add metric targets or claim current performance without measured evidence. See the PRD's success-measure section for candidate metrics and instrumentation caveats.
