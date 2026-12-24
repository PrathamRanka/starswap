# Coding-agent workflow

This workflow defines how a coding agent should handle a repository task from intake to handoff. It is a procedure for humans and agent platforms to follow, not an executable orchestration engine.

## Workflow

```mermaid
flowchart TD
  A[Issue or request] --> B[Clarify outcome and constraints]
  B --> C[Inspect code, docs, callers and tests]
  C --> D[Write impact and implementation plan]
  D --> E{Needs parallel work?}
  E -->|No| F[Implement in isolated branch]
  E -->|Yes| G[Create bounded task contracts]
  G --> H[Parallel isolated work]
  H --> I[Integrate and resolve conflicts]
  F --> J[Run targeted verification]
  I --> J
  J --> K[Review diff, security and docs]
  K --> L{Checks and acceptance criteria met?}
  L -->|No| M[Fix or report blocker]
  M --> J
  L -->|Yes| N[Prepare PR and handoff]
  N --> O[Human review and approval]
```

## 1. Intake

Identify:
- The user or operator problem.
- Expected observable outcome.
- Acceptance criteria and non-goals.
- Affected runtime, API, data, and user surfaces.
- Security, privacy, migration, compatibility, and rollback concerns.
- Whether the task requires external side effects or privileged access.

If a critical requirement is missing, ask one focused question. Do not invent product behavior.

## 2. Reconnaissance

Before editing:
1. Read [AGENTS.md](../../AGENTS.md) and the relevant product/architecture docs.
2. Inspect the current implementation, not just old PR descriptions.
3. Trace route/controller/service/repository/schema/tests and frontend callers as applicable.
4. Check git status and the target branch.
5. Identify adjacent tests and operational dependencies.

## 3. Plan

Write a short plan containing:
- Files expected to change.
- Data/API contract impact.
- Test plan.
- Failure and security cases.
- Migration and rollout/rollback notes.
- Unknowns and decisions requiring human input.

Prefer a small vertical slice. Do not refactor unrelated code.

## 4. Implementation

- Work on an isolated feature/fix/docs branch or worktree.
- Respect the task's allowed and forbidden paths.
- Keep public contracts backward-compatible unless explicitly approved.
- Add tests alongside behavior changes.
- Never access production secrets or data by default.
- Do not merge, deploy, publish, or perform external side effects without approval.

## 5. Verification and review

Run targeted checks first, then the relevant broader suite. Review the complete diff for unrelated edits, secrets, generated noise, authorization gaps, and documentation drift. Use [testing-playbook](testing-playbook.md).

## 6. Handoff

Use [agent handoff format](agent-handoffs.md). Report:
- Summary and rationale.
- Changed files and contracts.
- Commands run and exact outcomes.
- Checks not run and why.
- Risks, limitations, migration, rollout, and rollback notes.
- Commit/branch/PR references, if applicable.

Never say a check passed unless its result was observed for the commit being handed off.
