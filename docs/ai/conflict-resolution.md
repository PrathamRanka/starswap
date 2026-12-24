# Parallel work and conflict resolution

Parallel contributors can conflict through overlapping files, incompatible assumptions, or competing changes to shared contracts.

## Prevention

- Use isolated branches or worktrees.
- Assign one active writer per file.
- Agree API/schema contracts before splitting dependent work.
- Declare shared files such as lockfiles, Prisma schema, central route registries, and CI workflows as integration-owned.
- Keep commits focused and rebase/merge only with a clear integration owner.

## Conflict types

| Conflict | Response |
| --- | --- |
| Same-line Git conflict | Integration owner resolves with both task contracts and tests open |
| Different edits to same file | Stop parallel writes; designate one owner to integrate |
| API contract disagreement | Pause UI/backend integration; agree contract with human owner |
| Schema/migration overlap | Serialize changes and review final migration order/SQL |
| Lockfile/generated file conflict | Regenerate using the repository's pinned toolchain; do not hand-edit |
| Contradictory requirements | Escalate to product owner; do not choose silently |
| Tests pass separately but fail together | Reproduce on integrated branch and isolate shared state/order assumptions |

## Resolution procedure

1. Freeze additional edits to the conflicting area.
2. Identify each contributor's intended behavior and acceptance criteria.
3. Select an integration owner.
4. Resolve against the current target branch, not stale snapshots.
5. Run focused tests for both changes, then the broader relevant suite.
6. Record any behavior trade-off in the PR.
7. Update task ownership and handoff status.

Never discard another contributor's work simply to make a merge conflict disappear.
