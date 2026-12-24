# Operations runbook

## Service status

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 caddy
curl -fsS https://YOUR_HOST/health/live
curl -fsS https://YOUR_HOST/health/ready
```

The readiness endpoint returns HTTP 503 if PostgreSQL or Redis is unavailable.

## PostgreSQL backup

Create a compressed custom-format backup:

```bash
mkdir -p backups
docker compose exec -T database sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "backups/starswap-$(date +%Y%m%d-%H%M%S).dump"
```

Copy backups off the VM to encrypted object storage or another protected location. A backup stored only on the same VM does not protect against VM or disk loss. Define and test a retention policy.

## PostgreSQL restore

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
