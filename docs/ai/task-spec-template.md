# Agent task specification template

Copy this template into an issue or task tracker. Remove sections that do not apply, but keep scope, acceptance criteria, and verification explicit.

```yaml
task_id: PROJECT-000
title: Short outcome-oriented title
status: proposed
owner_role: backend # orchestrator, frontend, data, qa, security, sre, docs
problem: What user or operational problem is being solved?
desired_outcome: Observable result

context:
  - docs/ai/README.md
  - Link relevant issue, PRD section, API contract, or ADR

scope:
  allowed_paths:
    - server/src/features/example/**
    - server/test/example/**
  forbidden_paths:
    - server/src/server.js

acceptance_criteria:
  - Given ..., when ..., then ...
  - Authorization and failure behavior are defined

non_goals:
  - Explicitly excluded work

dependencies:
  - task-id-or-none

contracts:
  api: No change | describe request/response compatibility
  data: No change | migration proposal
  config: No change | env/config changes
  events: No change | async side effects

constraints:
  - No production credentials or data
  - No direct commits to master
  - No unapproved external side effects

verification:
  - command: cd server && npm test
    expected: relevant tests pass

risks:
  - Compatibility, security, privacy, migration, operational risks

approval_required:
  - Human decisions or privileged actions

deliverables:
  - Implementation or proposal
  - Tests and exact results
  - Handoff report
```

## Authoring guidance

- Write acceptance criteria as observable behavior.
- Name exact allowed and forbidden paths after reconnaissance.
- Do not assign dependent tasks until their shared contract is agreed.
- Keep secrets and production data out of task descriptions.
- A task with unknown requirements should begin as an investigation, not an implementation assignment.
