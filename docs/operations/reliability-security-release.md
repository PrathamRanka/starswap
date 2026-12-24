# Reliability, security and release engineering

This guide describes the reliability and security controls added to StarSwap and how to operate them.

## Authentication and request security

- GitHub OAuth uses a cryptographically random, session-bound `state` value and constant-time comparison on callback.
- The authenticated session is regenerated after OAuth login to mitigate session fixation.
- Production cookies use the `__Host-` prefix, HTTPS-only, HttpOnly, SameSite=Lax and path=/.
- Unsafe browser requests with an `Origin` header must match `FRONTEND_URL` or `FRONTEND_URLS`.
- Helmet security headers are enabled and JSON/form request bodies are size-limited.
- Blocked accounts are rejected by the shared authentication middleware.
- Admin authorization uses the shared Prisma client and rejects blocked users.
- GitHub OAuth access tokens are encrypted with AES-256-GCM. The key is `ENCRYPTION_KEY` when configured, otherwise `SESSION_SECRET`.

**Key rotation warning:** changing the encryption key makes existing encrypted GitHub tokens unreadable. Plan a token re-encryption migration or require users to reconnect GitHub before changing it. If `ENCRYPTION_KEY` is not set, changing `SESSION_SECRET` also changes the token encryption key and invalidates sessions.

## Idempotent swipe operations

The database unique constraint on `(userId, repoId)` is the source of truth. Repeating the same STAR or SKIP returns the existing swipe with `replayed: true`. Trying the opposite action for a repository that has already been swiped returns HTTP 409. The same rule is applied after a concurrent unique-constraint race.

The Redis velocity limiter uses one Lua operation to increment and set the expiry atomically. It fails closed with HTTP 503 if Redis is unavailable.

## Durable GitHub side effects

A STAR action writes a `GITHUB_STAR` event into the PostgreSQL outbox in the same transaction as the local swipe and score updates. The worker claims events, calls GitHub outside the request path, and retries transient failures with exponential backoff. Invalid events and permanently unauthorized/not-found requests are marked failed. Completed and failed events older than 30 days are pruned.

The local swipe response means the action was accepted and queued. It does not promise that GitHub has already completed the remote star operation.

## Repository discovery filters

`GET /api/v1/repository/feed` supports:

| Query | Meaning |
| --- | --- |
| `limit` | 1 to 20, default 10 |
| `cursor` | Cursor returned by the previous page. Cursor format depends on the selected sort mode. |
| `language` | Exact language match, case-insensitive |
| `minStars` | Minimum upstream GitHub star count |
| `sort` | `trending`, `popular`, `recent`, or `personalized` |

The personalized mode uses a `p:<offset>` cursor and a bounded candidate pool. Other modes use repository-ID cursors. Feed cache keys include selected filters, page size, user, and cursor so one filter combination cannot receive another combination's cached response.

## Observability

Every response receives `X-Request-Id` and `X-Trace-Id` headers. Safe caller-supplied request IDs are preserved; invalid IDs are replaced. Structured logs carry request context and operational fields. The trace context is propagated within the Node.js process, but StarSwap does not currently export OpenTelemetry spans to a collector.

The API Prometheus endpoint is:

```text
GET /metrics
Authorization: Bearer <METRICS_TOKEN>
```

Set a long random `METRICS_TOKEN` to enable it. If the token is unset, the endpoint returns 404. API metrics include response totals by method, normalized route and status, plus request-duration histograms with cumulative buckets, sum and count. Process memory and uptime gauges are exported by both API and worker processes.

The worker exposes its own `/metrics` endpoint on internal port 5001. It includes outbox outcomes and state counts, scheduled-job lease outcomes and durations. This endpoint has no bearer-token middleware and must remain private on the application network. Do not publish port 5001 or proxy it through Caddy.

See [monitoring setup and starter SLOs](../../ops/monitoring/README.md) for Prometheus scrape configuration, alert examples, metric families, and initial thresholds. Those thresholds are operational starting points, not evidence of achieved production SLOs.

## Automated tests

Backend unit tests use Node's built-in test runner and need no additional test dependency:

```bash
cd server
npm ci
npm test
```

Frontend browser smoke tests use Playwright:

```bash
cd client
npm ci
npm install --no-save @playwright/test
npx playwright install chromium
npm run build
npm run test:e2e
```

The CI browser suite verifies the public landing page, unauthenticated access, a mocked signed-in discovery session, filter requests, a STAR swipe request, and leaderboard rendering. The mocked browser tests validate frontend journeys, not the real GitHub OAuth exchange or production database. Run a staging smoke test with real OAuth credentials before release.

## PostgreSQL backups

Create a compressed, verified backup:

```bash
bash ops/backup-postgres.sh
```

Optional environment settings:

- `BACKUP_DIR`: local backup directory, defaults to `./backups`.
- `RETENTION_DAYS`: local retention, defaults to 14 days.
- `BACKUP_S3_URI`: optional S3 destination. The script uses AWS CLI and server-side AES256 encryption for uploads.

For an automatic daily schedule on an Ubuntu VM, install the supplied systemd service and timer. The service assumes the repository is at `/opt/starswap` and the deployment account is `ubuntu`. Adjust those two values in `ops/starswap-backup.service` if your VM differs.

```bash
sudo mkdir -p /etc/starswap
sudo install -m 600 ops/backup.env.example /etc/starswap/backup.env
# Edit /etc/starswap/backup.env and set BACKUP_S3_URI if off-host upload is wanted.
sudo cp ops/starswap-backup.service ops/starswap-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now starswap-backup.timer
sudo systemctl start starswap-backup.service
systemctl list-timers starswap-backup.timer
sudo journalctl -u starswap-backup.service --no-pager -n 100
```

The Ubuntu deployment user must be able to run Docker Compose and write to the backup directory. Grant the VM an IAM role with narrowly scoped S3 write access rather than storing long-lived AWS keys where possible. Configure an S3 lifecycle rule for remote retention because local retention does not delete remote objects.

Restore requires an explicit typed confirmation:

```bash
bash ops/restore-postgres.sh backups/starswap-postgres-YYYYMMDDTHHMMSSZ.dump.gz
```

Keep off-host copies and periodically test restores. Local backups contain database data and must be protected with filesystem permissions and encrypted storage.

## Container publishing and VM deployment

Pushing a version tag such as `v1.2.0` first reruns backend tests, Prisma validation, frontend lint/build and Playwright browser tests, validates Compose/Caddy and backup scripts, and only then publishes the backend and frontend images to GHCR. Both images are tagged with the release tag and an immutable `sha-<commit>` tag.

The `Deploy VM` workflow can run after a successful image publish when the repository variable `AUTO_DEPLOY=true` is set. Without that variable, automatic deployment is skipped. It can also be started manually. Configure these GitHub Actions repository secrets to enable SSH deployment:

| Secret | Description |
| --- | --- |
| `DEPLOY_HOST` | VM hostname or IP |
| `DEPLOY_USER` | SSH deployment user |
| `DEPLOY_PATH` | Absolute path containing the checked-out Compose project |
| `DEPLOY_SSH_KEY` | Private key for the deployment user |
| `DEPLOY_KNOWN_HOSTS` | Verified SSH host-key line(s), not output blindly trusted from an unverified scan |
| `GHCR_READ_TOKEN` | Fine-grained/classic token with package read access |

The workflow logs in to GHCR, pulls the selected frontend/backend images, restarts the Compose stack without rebuilding on the VM, and checks backend readiness. If deployment secrets are absent, the workflow fails with a clear configuration message. Keep the deployment user restricted to the application directory and Docker operations.

For manual deployment, use the `Deploy VM` workflow dispatch input to select an already-published image tag. The VM's `.env` should set `GHCR_OWNER` and the image tag is supplied by the workflow.
