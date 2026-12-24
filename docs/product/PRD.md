# StarSwap product requirements document

- **Status:** Living product specification
- **Product:** StarSwap
- **Last reviewed:** 2026-12-25
- **Source of truth:** Current application code and database schema for shipped behavior; this document defines product intent and explicitly labels future work.

## 1. Product summary

StarSwap helps developers discover public open-source repositories through a lightweight, swipe-based discovery experience. Developers can STAR or SKIP repositories, read project pitches, submit repositories, and participate in a community leaderboard. GitHub OAuth connects identity and supports GitHub-side star synchronization.

The product's core loop is:

1. Discover a repository.
2. Understand what it does from its metadata and pitch.
3. STAR or SKIP it.
4. Continue discovering projects.
5. See community participation reflected in profiles and leaderboard activity.

## 2. Problem

Developers often discover repositories through noisy feeds, social timelines, trending lists, and word of mouth. Those channels can make it hard to find smaller or less obvious projects that match a developer's interests.

StarSwap aims to make repository discovery more deliberate and interactive while keeping the underlying GitHub project and developer visible.

## 3. Goals

- Make public open-source projects easier and more engaging to discover.
- Give repository owners a place to explain the value of their project with a short pitch.
- Keep discovery actions simple and responsive.
- Build a community signal around participation without presenting leaderboard rank as a measure of engineering quality.
- Improve discovery relevance using existing interaction and repository metadata, while retaining transparent, testable behavior.
- Keep the product operable with a modest infrastructure footprint.

## 4. Non-goals

- Replacing GitHub as the source of repository metadata or source code.
- Hosting Git repositories or running user-submitted code.
- Promising that a STAR action has completed on GitHub before the asynchronous outbox worker confirms it.
- Treating repository star count as a complete measure of project quality.
- Building a microservices platform, event-streaming platform, or general-purpose recommendation SaaS.
- Using paid LLM APIs or external embedding services as a requirement for core discovery.
- Claiming production-scale availability or capacity without representative operational evidence.

## 5. Users and primary jobs

### Developer discovering projects

- Find public repositories worth exploring.
- Filter by programming language and minimum GitHub stars.
- STAR or SKIP a repository without repeatedly seeing it in the same feed.
- Understand why a project might be relevant.

### Repository owner

- Submit a public GitHub repository.
- Add or update a concise project pitch.
- Reach developers who may be interested in the project.

### Community participant

- See participation and activity reflected in profile and leaderboard surfaces.
- Understand that the leaderboard represents product activity and scoring rules, not a definitive quality ranking.

## 6. Functional requirements

### Authentication and profile

- Users authenticate through GitHub OAuth.
- Authenticated sessions are server-managed.
- Users can view profile information and their repository activity.
- Blocked users must not access authenticated product actions.

### Repository submission and management

- Authenticated users can submit public GitHub repositories.
- Repository metadata is sourced from GitHub and persisted locally.
- Repository owners can update the StarSwap pitch for their repository.
- Repository submission must reject duplicates and private/nonexistent repositories.

### Discovery feed

- Authenticated users can request a paginated repository feed.
- Feed candidates exclude the current user's own repositories and repositories that user has already swiped.
- Supported filters include language and minimum GitHub star count.
- Supported sort modes are trending, popular, recent, and personalized.
- The personalized API ranking uses existing STAR/SKIP history and repository metadata. Its candidate pool is bounded; it is not a trained ML recommender.
- The existing response envelope and cursor-based pagination contract must remain stable for each sort mode.

**Current UI boundary:** the backend/client service API supports the personalized sort value. A visible selector in the swipe UI is not specified as shipped by this PRD and should be verified in the current UI before being described as available.

### Swipe actions

- Users can STAR or SKIP eligible repositories.
- A user cannot swipe on their own repository.
- Repeating the same action is replay-safe; conflicting actions for the same user/repository are rejected.
- STAR creates a durable outbox event for asynchronous GitHub synchronization.
- User-facing responses must distinguish an accepted local action from completed remote GitHub delivery.

### Community

- Users can view leaderboard and profile activity.
- Streak and score behavior must follow the implemented server-side rules.
- Abuse prevention must not rely on client-side checks.

## 7. Quality attributes

- **Correctness:** database constraints and transactions protect durable state.
- **Resilience:** transient GitHub failures are retried asynchronously; Redis-backed behavior follows explicit fallback/fail-closed policies.
- **Security:** OAuth state, server-side sessions, origin/CSRF protection, authorization, request validation, and secret encryption are maintained.
- **Observability:** request IDs, trace-context logs, Prometheus metrics, worker/outbox metrics, and operational runbooks support diagnosis.
- **Maintainability:** feature modules remain cohesive inside the modular monolith.
- **Cost awareness:** no paid external inference service is required for the core product.

## 8. Product and system constraints

- GitHub remains authoritative for upstream repository metadata and actual GitHub stars.
- PostgreSQL is the durable application source of truth.
- Redis is used for ephemeral coordination, sessions, caches, rate limiting, and projections.
- Background GitHub side effects are delivered at least once through the outbox.
- Worker metrics are private-only.
- The current Docker Compose deployment is a single-VM baseline, not a highly available cluster.

## 9. Success measures to instrument

These are proposed product measures, not current measured results:

- Discovery engagement: feed impressions, STAR rate, SKIP rate, and swipe completion.
- Relevance: repository detail/open-through rate after a feed impression, if product instrumentation is added with appropriate privacy controls.
- Diversity: distribution of languages and repository sizes in served feeds.
- Retention: returning active discoverers over a defined period.
- Submission quality: percentage of submitted repositories that remain valid and active.
- Reliability: API error rate/latency, feed load latency, outbox age, retry and dead-letter rates.

Do not add event collection or claim metric values without a documented privacy review and actual instrumentation.

## 10. Acceptance criteria for future product changes

A product change is ready when:
- The user problem and target persona are clear.
- Acceptance criteria and non-goals are explicit.
- Authorization and abuse cases are covered.
- Loading, empty, error, and retry states are considered.
- API and data changes are backward-compatible or have a documented migration plan.
- Tests cover core behavior and failure cases.
- Documentation reflects shipped behavior and clearly labels planned work.

## 11. Open questions

- What signals should count as meaningful relevance beyond language and repository metadata?
- Should users be able to explicitly tune interests, or should preferences remain inferred from swipes?
- What is the right way to expose recommendation explanations without overstating model certainty?
- Which product analytics can be collected with minimal user tracking?
- How should the product balance popular repositories with newer and lower-star projects?

Resolve these questions with user evidence and small experiments rather than assumptions.
