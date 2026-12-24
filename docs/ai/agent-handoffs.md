# Agent handoffs

A handoff makes work reviewable by the next contributor. Use this format in an issue comment, task tracker, or PR description.

## Required handoff

```markdown
## Handoff
- Task:
- Owner / role:
- Status: review | blocked | done
- Branch / commit:
- Summary:

## Contracts
- API / schema / config changes:
- Compatibility notes:
- Files changed:

## Verification
| Command | Result | Notes |
| --- | --- | --- |
| `npm test` | PASS / FAIL / NOT RUN | |

## Risks and follow-up
- Known limitations:
- Migration / rollout:
- Rollback or forward recovery:
- Open questions:
- Next owner / action:
```

## Handoff rules

- Include exact commit SHA when possible.
- Distinguish pass, fail, skipped, and not applicable.
- Include relevant logs or failure excerpts, but redact secrets and personal data.
- State if tests ran before or after the final edit.
- Do not transfer ownership without identifying remaining work.
- The receiving contributor should inspect the diff and independently verify high-risk claims.

## Blocked handoff

A blocked handoff must state the blocker, evidence, attempted resolution, decision needed, and safe next step. Do not silently make a product or security decision to unblock yourself.
