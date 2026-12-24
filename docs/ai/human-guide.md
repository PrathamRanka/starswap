# Human guide to AI-assisted work

This guide is for maintainers, contributors, reviewers, and product owners coordinating coding agents.

## What this repository supports today

StarSwap contains repository-level instructions and engineering documentation that help coding agents understand the product, architecture, conventions, and validation commands. A person can use those instructions with a coding agent in an editor or hosted coding environment.

**The repository does not currently ship an autonomous multi-agent runtime.** The role descriptions in this directory are responsibility boundaries that a human or an external agent platform may use. They are not deployed agents, background workers, or guarantees of automatic delegation.

## Human responsibilities

Humans retain responsibility for:
- Defining the problem, user impact, acceptance criteria, and scope.
- Choosing whether an agent may edit, run commands, access credentials, or open a PR.
- Reviewing security, privacy, data migrations, product behavior, and operational risk.
- Approving external side effects, releases, merges, and deployments.
- Checking that test evidence corresponds to the exact commit under review.

## Suggested working loop

1. Create or select an issue with a clear outcome.
2. Fill in [the task specification](task-spec-template.md).
3. Ask one agent to inspect the code and propose an implementation plan before editing.
4. If work is separable, delegate bounded tasks using [task delegation](task-delegation.md).
5. Keep each contributor on an isolated branch or worktree.
6. Require a handoff report and test evidence from each contributor.
7. Have a reviewer inspect the diff, not just the agent's summary.
8. Run required CI on the final PR head.
9. A human decides whether to merge or deploy.

## Review checklist

- [ ] Does the change solve the stated user or operational problem?
- [ ] Is the scope limited to the agreed files and behavior?
- [ ] Are authorization, privacy, abuse, and failure cases considered?
- [ ] Are schema changes accompanied by reviewed migrations?
- [ ] Are API and UI contracts compatible?
- [ ] Are tests meaningful and run against the final commit?
- [ ] Are docs, environment examples, and runbooks updated where needed?
- [ ] Are secrets, generated artifacts, unrelated formatting, and debug code absent?
- [ ] Are rollout and rollback/forward-recovery steps clear?
- [ ] Has a human explicitly approved any merge, release, or deployment?

## Safe defaults

- Read-only inspection before edits.
- No production credentials or production data in agent contexts.
- No direct commits to `master`.
- No destructive database commands.
- No external messages, GitHub mutations, deployments, or releases without explicit human approval.
- Stop and ask when requirements, ownership, or expected behavior are ambiguous.

See [approval policy](approval-policy.md) and [agent workflow](agent-workflow.md).
