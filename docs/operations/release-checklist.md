# Release checklist

This is a human-controlled checklist for preparing and operating a StarSwap release. A release is not complete merely because an image was built or a deployment command returned successfully.

The current deployment baseline is a single Linux VM running Docker Compose. The API applies committed Prisma migrations at startup. Read [deployment configuration](../deployment/configuration.md), the [operations runbook](runbook.md), and [reliability and release engineering](reliability-security-release.md) before a production rollout.

## 1. Before creating a release

### Scope and readiness

- [ ] Confirm the release scope and intended commit.
- [ ] Confirm all included PRs are merged to `master`.
- [ ] Review open incidents, known regressions, and unresolved security issues.
- [ ] Check the changelog and user-facing documentation.
- [ ] Confirm environment-variable changes are documented in `.env.example` and deployment references.
- [ ] Confirm the release does not depend on an unmerged migration, secret, manual database edit, or unpublished artifact.

### Code and CI

- [ ] Required GitHub Actions checks pass for the release commit.
- [ ] Backend tests pass.
- [ ] Prisma schema validation and migration checks pass.
- [ ] Frontend lint and production build pass.
- [ ] Browser smoke tests pass.
- [ ] Docker Compose and Caddy configuration validation pass.
- [ ] Backup/restore scripts and operational checks pass when relevant.
- [ ] Review the exact commit SHA and workflow run associated with the release.

Do not treat a local check as a substitute for required CI. Record the run URL and commit SHA.

## 2. Database and migration review

For every schema change:

- [ ] Review `server/prisma/schema.prisma`.
- [ ] Review the committed SQL under `server/prisma/migrations`.
- [ ] Confirm migrations use the deployment path `prisma migrate deploy`.
- [ ] Identify locks, table rewrites, data backfills, non-null constraints, and destructive operations.
- [ ] Check compatibility between the old application version, migration, and new application version.
- [ ] Define a forward-recovery plan. Do not assume a destructive migration can be rolled back safely.
- [ ] Take a verified PostgreSQL backup and confirm where the off-host copy is stored.
- [ ] Confirm the operator knows the restore procedure and maintenance-window implications.

Redis is used for sessions, caches, rate limits, projections, and leases. PostgreSQL is the durable source of truth. Do not treat a Redis snapshot as a substitute for a PostgreSQL backup.

## 3. Build and image verification

The release workflow publishes frontend and backend images to GitHub Container Registry (GHCR) after its validation steps. The release tag and immutable `sha-<commit>` tag identify the images.

- [ ] Confirm the publish workflow completed successfully for the intended tag.
- [ ] Confirm both frontend and backend images exist.
- [ ] Confirm the image SHA tag corresponds to the intended source commit.
- [ ] Confirm the deployment owner/tag values are correct.
- [ ] Avoid deploying an unverified mutable `latest` tag when a release-specific tag is available.

Do not build or publish from an unreviewed working tree.

## 4. Deployment authorization and pre-flight

- [ ] A named human operator owns the release.
- [ ] Production access and deployment approval are explicit.
- [ ] Confirm target VM, deployment path, and selected image tag.
- [ ] Confirm free disk space, memory headroom, and Docker health.
- [ ] Confirm required GitHub Actions deployment secrets are configured.
- [ ] Confirm the VM's `.env` contains correct OAuth callback/origin values and image owner/tag.
- [ ] Confirm PostgreSQL and Redis are healthy.
- [ ] Confirm the latest backup completed and its checksum/verification succeeded.
- [ ] Announce any expected user impact and maintenance window.

Never expose database or Redis ports publicly. Worker metrics port 5001 must remain private because it has no authentication middleware.

## 5. Deploy

Use the reviewed **Deploy VM** GitHub Actions workflow or the documented manual procedure. The deployment workflow pulls the selected images, restarts the Compose stack, and checks backend readiness.

After deployment:

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 worker
docker compose logs --tail=200 frontend
curl -fsS https://YOUR_HOST/health/live
curl -fsS https://YOUR_HOST/health/ready
```

Replace `YOUR_HOST` with the actual deployment hostname. Do not copy production credentials into terminal history or PR comments.

## 6. Post-deployment smoke checks

- [ ] Frontend loads over HTTPS.
- [ ] GitHub OAuth login and callback work.
- [ ] Session survives a page refresh.
- [ ] Discovery feed loads and pagination works.
- [ ] STAR and SKIP requests behave correctly in a controlled test account.
- [ ] A STAR creates an outbox event and the worker processes it.
- [ ] Leaderboard renders.
- [ ] API readiness remains healthy.
- [ ] Backend and worker logs show no sustained error loop.
- [ ] API metrics are available only with the configured bearer token.
- [ ] Worker metrics remain internal and are not publicly reachable.
- [ ] Monitoring shows expected API, worker, database, and Redis behavior.

A browser test using mocked authentication is not proof that the real OAuth exchange works. Perform a staging or controlled production smoke test with a real GitHub account.

## 7. Rollback and forward recovery

### Application-only regression

1. Stop further rollout and record the deployed commit/image tag.
2. Check whether the issue is application-only or caused by a schema/data change.
3. If the schema remains backward-compatible, redeploy the previously verified frontend/backend image tags.
4. Verify health endpoints and critical user journeys.
5. Record the incident, affected versions, and follow-up work.

### Migration or data regression

Do not blindly roll back the application if the new version has already applied a schema change. First determine compatibility. Prefer a tested forward fix when the migration is irreversible or old code cannot safely use the new schema.

If restore is required, use the guarded restore procedure in the [operations runbook](runbook.md), confirm the target database, and communicate expected data loss since the backup. A restore may replace database objects and requires an explicit maintenance plan.

### Closeout

- [ ] Record final image tags and commit SHA.
- [ ] Record deployment time and operator.
- [ ] Record migration and backup identifiers.
- [ ] Confirm alerts are clear and monitoring is stable.
- [ ] Update the changelog and incident notes.
- [ ] Create follow-up issues for defects or manual steps discovered.

No autonomous release, merge, rollback, or production mutation is implied by this checklist. A human operator remains accountable for approval and execution.
