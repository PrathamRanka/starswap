# Evaluating coding-agent work

Evaluate outcomes, not how confident or verbose an agent sounds. This is a review rubric, not a benchmark result or automated scoring service.

## Review dimensions

| Dimension | Review question |
| --- | --- |
| Correctness | Does the implementation meet acceptance criteria and handle edge cases? |
| Scope control | Did it avoid unrelated edits and unnecessary abstractions? |
| Architecture fit | Does it follow StarSwap's modular-monolith boundaries and data ownership? |
| Security | Are authorization, validation, secrets, privacy, and abuse cases handled? |
| Reliability | Are retries, idempotency, concurrency, and failure modes correct where relevant? |
| Tests | Are tests meaningful, deterministic, and run on the final commit? |
| Maintainability | Is the code readable and consistent with existing conventions? |
| Documentation | Are canonical docs, diagrams, and operational instructions accurate? |
| Handoff quality | Can another engineer reproduce, review, and continue the work? |

## Suggested review outcome

- **Accept:** all acceptance criteria met, no unresolved high-severity findings, required checks pass.
- **Request changes:** fixable gaps in behavior, tests, security, documentation, or scope.
- **Block:** unsafe permissions, unresolved critical/high security issue, destructive migration risk, unverifiable behavior, or missing human decision.

## Track process quality carefully

If a team chooses to collect metrics, prefer task-level operational measures:
- First-pass acceptance rate.
- Defect or regression rate after merge.
- Rework time.
- Percentage of claimed checks backed by recorded results.
- Scope drift and conflict frequency.
- Time waiting on unclear requirements or dependencies.

Define denominators and time windows before comparing results. Do not rank agents on raw output volume, lines changed, or number of commits. Avoid collecting user content or personal data for agent evaluation.

## Calibration

Periodically review accepted and rejected examples with engineers. Update role contracts and task templates when recurring failure modes appear. Do not turn a heuristic score into an automatic merge decision.
