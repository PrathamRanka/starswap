# Engineering incident playbook

This guide supports diagnosis by maintainers and coding agents. It does not authorize production access or changes. Follow the human approval policy before inspecting sensitive systems or taking action.

## First response

1. Confirm the affected environment and user-visible symptom.
2. Establish incident owner and severity with a human.
3. Capture timestamps, request IDs, deployment/commit identity, and relevant non-sensitive symptoms.
4. Check health endpoints, application logs, resource saturation, PostgreSQL, Redis, and worker/outbox health using approved access.
5. Avoid destructive recovery steps until evidence and backups are understood.
6. Communicate status and record decisions.

Never paste secrets, cookies, OAuth tokens, personal data, or raw production records into an agent prompt.

## Symptom guide

| Symptom | Inspect | Safe initial checks |
| --- | --- | --- |
| API unavailable | API container/process, health endpoint, recent deploy, DB connectivity | Health/log review, resource and restart history |
| PostgreSQL connection errors | DB health, pool exhaustion, network, credentials rotation status | Connection counts, saturation, recent config changes |
| Redis unavailable | Redis health, network, memory, timeout logs | Determine each feature's documented fallback/fail-closed behavior |
| Feed slow or stale | Feed query, cache generation, DB query plans, Redis | Compare cache hit/miss and query latency; avoid speculative index changes |
| GitHub sync delayed | Worker health, outbox age, retry counts, GitHub rate limits | Inspect aggregate queue state and worker logs |
| Outbox backlog / failed events | Claim leases, retry schedule, error classes, worker concurrency | Preserve event rows; do not bulk reset or replay without approval |
| Worker metrics missing | Worker process, private metrics listener, scrape target | Keep port 5001 private; verify local network/scrape config |
| Deployment unhealthy | Image SHA, env/config, migration status, health checks | Compare deployed commit and last known good release |

## Outbox-specific caution

Delivery is at-least-once. Before replaying or resetting events:
- Identify the event type and idempotency/deduplication behavior.
- Determine whether the external side effect may already have happened.
- Preserve the original failure evidence.
- Obtain human approval for replay or data mutation.
- Use the documented operator script only after reviewing its options and target environment.

## Recovery and follow-up

- Prefer reversible mitigations.
- Record exact commands and approver for privileged actions.
- Verify the critical user journey after recovery.
- Create a timeline and root-cause hypothesis, distinguishing evidence from assumptions.
- Add tests, alerts, runbook updates, or architecture follow-ups.
- Do not claim resolution until the owner confirms service health.
