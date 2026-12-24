# Operations runbook

## Service status

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 worker
docker compose logs --tail=200 caddy
curl -fsS https://YOUR_HOST/health/live
curl -fsS https://YOUR_HOST/health/ready
```

The readiness endpoint returns HTTP 503 if PostgreSQL or Redis is unavailable.

## Metrics and alert response

Follow [Monitoring and starter SLOs](../../ops/monitoring/README.md) to configure Prometheus. The API metrics endpoint requires the bearer token configured by METRICS_TOKEN. The worker metrics endpoint on port 5001 is unauthenticated and must stay on the private app network.

When an alert fires:

1. Check `docker compose ps` and recent backend/worker logs.
2. For elevated API 5xx or latency, compare the affected route, response status, per-instance memory, and database/Redis readiness.
3. For outbox backlog, inspect pending/processing/failed counts and worker logs. Check GitHub API errors, retry-after responses, and lease/worker health.
4. For dead-letter events, inspect `OutboxEvent.lastError` and the event payload. Resolve the cause before replaying failed events.
5. Record the deployed commit SHA and time window before changing worker concurrency or container limits.

Do not use a dashboard alert threshold as proof of an achieved SLO. The thresholds in the example rules are initial operational guardrails and should be tuned from observed traffic.

## PostgreSQL backup

Use the maintained backup script, which verifies the compressed archive, writes a checksum, prunes old local backups, and optionally uploads to S3. A daily systemd timer is provided in `ops/starswap-backup.timer` and `ops/starswap-backup.service`.

```bash
bash ops/backup-postgres.sh
```

Set `BACKUP_S3_URI=s3://YOUR_BUCKET/starswap` and configure AWS CLI credentials for off-host encrypted uploads. Schedule it with cron or a systemd timer as described in [reliability and release engineering](./reliability-security-release.md).

Manual custom-format backup command:

```bash
mkdir -p backups
docker compose exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "backups/starswap-$(date +%Y%m%d-%H%M%S).dump"
```

Copy backups off the VM to encrypted object storage or another protected location. A backup stored only on the same VM does not protect against VM or disk loss. Define and test a retention policy.

## PostgreSQL restore

Prefer the guarded restore script, which validates gzip integrity and requires typing RESTORE before replacing database objects:

```bash
bash ops/restore-postgres.sh backups/FILE.dump.gz
```

Restore into a fresh database or a planned maintenance window. The following command drops and recreates objects in the target database, so verify the target before running it:

```bash
cat backups/FILE.dump | docker compose exec -T database sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists'
```

After restore, restart the backend and verify readiness and critical application flows:

```bash
docker compose restart backend
docker compose ps
curl -fsS https://YOUR_HOST/health/ready
```

Redis contains sessions and cache/leaderboard data. Its named volume persists across container restarts, but PostgreSQL is the source of durable application records. A Redis data loss may require users to sign in again and application caches to repopulate.

## Deploy an update

```bash
git pull --ff-only
docker compose up --build -d
docker compose ps
docker compose logs --tail=200 backend
```

The backend runs `prisma migrate deploy` at startup. Take a PostgreSQL backup before deploying schema changes. Read migration SQL before production rollout, especially for table rewrites, column drops, or non-null constraints.

## Restart and stop

```bash
docker compose restart
docker compose down
```

Do not use `docker compose down -v` in production. The `-v` flag removes named volumes and can permanently delete database and Redis data.

## Security checklist

- Keep `.env` readable only by the deployment user (`chmod 600 .env`).
- Restrict SSH to trusted source IPs and use SSH keys.
- Expose only 80/443 publicly, plus restricted SSH.
- Keep PostgreSQL and Redis private on Docker networks.
- Back up PostgreSQL off-host and test restores.
- Monitor free disk space, memory, container restarts, TLS renewal, and health endpoints.
- Rotate GitHub OAuth credentials and `SESSION_SECRET` if exposed. Rotating the session secret invalidates existing sessions.
- Configure host-level Docker log rotation and OS security updates.

## Container resource and log limits

The Compose baseline applies memory/CPU ceilings to each container, caps Redis at 192 MB with volatile-key eviction, and rotates Docker JSON logs at 10 MB per file with five files retained. Inspect current usage with `docker stats` and `docker system df`. If the VM is smaller than the documented baseline, lower limits carefully and avoid building images on a memory-constrained production VM. Increase limits only after checking host memory and swap pressure.

## Scheduled jobs

The backend runs the durable GitHub star outbox worker every 10 seconds, the GitHub repository sync every five minutes, the leaderboard reconciliation hourly, and stale swipe reconciliation every 30 minutes. Inspect backend logs for `Outbox event processing failed`, `Outbox worker batch failed`, and reconciliation job failures. Persistent failed outbox events require the user to reconnect GitHub or an operator to inspect the recorded `lastError` in the `OutboxEvent` table.
