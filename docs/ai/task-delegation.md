# Task delegation and dependency planning

Use delegation only when work can be separated without creating more integration cost than it saves.

## Decompose by outcome

Good task boundaries are independently reviewable deliverables, for example:
- API contract and backend implementation.
- UI integration against an agreed contract.
- Migration design and compatibility review.
- Test plan and regression coverage.
- Documentation for an approved behavior.

Avoid splitting one tightly coupled function across multiple agents.

## Dependency graph

```mermaid
flowchart TD
  R[Requirements and acceptance criteria] --> C[Agree API and data contracts]
  C --> DB[Schema and migration]
  C --> BE[Backend implementation]
  DB --> BE
  C --> FE[Frontend implementation]
  BE --> QA[Integration and regression tests]
  FE --> QA
  QA --> SEC[Security and diff review]
  SEC --> HUMAN[Human approval]
```

The diagram is a common pattern, not a mandatory sequence. If no schema change is needed, omit that task. Frontend work may proceed against a reviewed contract or mock, but integration must verify the real API.

## Delegation rules

1. Create a task contract using [task-spec-template.md](task-spec-template.md).
2. Assign one accountable owner per file at a time.
3. Declare dependencies and shared interfaces before parallel work.
4. Give each contributor an isolated branch/worktree.
5. Avoid two contributors editing the same file concurrently.
6. Integrate in dependency order and run tests after integration.
7. Keep the human task owner responsible for acceptance and final review.

## When not to parallelize

- Small changes with fewer than a few independent files.
- Unclear requirements or rapidly changing interfaces.
- Shared schema, lockfile, central config, or generated files with overlapping edits.
- Security incident response where a single coordinated owner is safer.
- Work that requires sequential discovery before its scope is known.

## Status vocabulary

Use: `proposed`, `ready`, `in_progress`, `blocked`, `review`, `done`, `cancelled`. A task is not `done` until its artifact is integrated and its acceptance criteria verified.
