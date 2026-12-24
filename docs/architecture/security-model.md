# Security model

This is a practical description of current security controls and boundaries, not a formal third-party audit or guarantee that the application is vulnerability-free. Report suspected vulnerabilities through [SECURITY.md](../../SECURITY.md).

## Assets to protect

- GitHub OAuth client secret and user access tokens.
- Session identifiers and authenticated user identity.
- PostgreSQL user, account, repository, swipe, and operational records.
- Redis session and coordination state.
- Deployment secrets, SSH keys, GHCR credentials, and backup archives.
- Internal metrics and operational endpoints.

## Actors and trust boundaries

| Actor / boundary | Trust assumption | Required control |
| --- | --- | --- |
| Anonymous browser | Untrusted | No protected action without authenticated session |
| Signed-in user | Authenticated, but input remains untrusted | Server-side validation and resource authorization |
| GitHub | External dependency | Handle failures, rate limits, token revocation, and response validation |
| API process | Trusted application runtime | Least privilege, safe logging, input validation |
| Worker process | Trusted runtime with GitHub token access | Private network, bounded concurrency, leases, retries |
| Database / Redis | Internal infrastructure | Private network, credentials, backups, bounded access |
| Operator / CI | Privileged | Explicit authorization, protected secrets, auditable release process |

## Authentication and session controls

Current implementation:

- GitHub OAuth uses a random session-bound `state` value.
- Callback state is compared using a timing-safe comparison helper.
- The API exchanges the authorization code server-side.
- The authenticated session is regenerated after login.
- Sessions are stored server-side using Redis.
- Production cookies use the `__Host-` prefix, HttpOnly, Secure, SameSite=Lax, and path=/.
- Logout destroys the server-side session and clears the cookie.

Do not put access tokens in browser local storage or return them in API responses.

## Authorization and request validation

- Protected feature routes use shared authentication middleware.
- Admin routes use the admin authorization middleware.
- Repository pitch updates verify that the caller is the actual repository owner in StarSwap's model.
- Users cannot swipe their own repository.
- Zod schemas validate repository identifiers, pitch length, and swipe payloads.
- Request body size is bounded.
- Browser origins are restricted using the configured frontend origin allowlist and origin guard.
- Rate limits exist at global/API and endpoint/business-operation layers.

Client-side checks improve usability but never replace API-side authorization.

## Token and secret handling

GitHub OAuth access tokens are encrypted before persistence using AES-256-GCM. The encryption key is `ENCRYPTION_KEY` when configured, otherwise `SESSION_SECRET`.

**Rotation warning:** changing the encryption key makes existing encrypted tokens unreadable unless they are re-encrypted. If `ENCRYPTION_KEY` is unset, changing `SESSION_SECRET` also changes the token encryption key and invalidates existing sessions. Plan a controlled rotation or require users to reconnect GitHub.

Never commit `.env`, expose tokens in logs, or include secrets in screenshots and issue reports. Restrict production environment-file permissions.

## Data and infrastructure protection

- PostgreSQL and Redis are not host-published in the baseline Compose topology.
- Only Caddy publishes public HTTP/HTTPS ports.
- API metrics require a bearer token when enabled.
- Worker metrics on port 5001 are unauthenticated and must remain private.
- PostgreSQL backups should be verified and copied off-host to protected storage.
- Do not run destructive restore or volume-removal commands without explicit authorization and a verified recovery plan.

## Abuse and availability controls

- Swipe endpoint rate limiting and per-user velocity checks reduce automated abuse.
- High swipe velocity can reduce trust score and create an AbuseLog record.
- Repository sync is rate-limited per repository.
- Redis-backed limits are shared across API replicas.
- External GitHub calls are subject to timeouts, bounded concurrency, and circuit-breaker behavior.
- Outbox work is leased and retried; permanent/exhausted events become failed/dead-lettered records.

These controls reduce specific risks; they do not eliminate scraping, Sybil behavior, compromised accounts, or upstream outages.

## Threat review checklist for changes

- What untrusted input crosses a new boundary?
- Can a user access another user's record or mutate a resource they do not own?
- Are OAuth/session invariants preserved?
- Can secrets or personal data leak through logs, errors, metrics, or responses?
- Can an attacker trigger unbounded work, expensive queries, or external API calls?
- Does the change create a new public port, endpoint, webhook, or privileged operation?
- Are retry and idempotency semantics safe under concurrency?
- Does a migration expose, duplicate, or destroy sensitive data?
- Are operational and recovery procedures updated?

## Known documentation boundary

This document records controls visible in the repository. It is not a substitute for dependency scanning, penetration testing, infrastructure review, privacy assessment, or a formal threat-model workshop. Mark unverified controls as open work rather than assuming they exist.
