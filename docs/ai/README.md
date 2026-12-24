# StarSwap AI-assisted engineering

This directory describes how humans and coding agents collaborate in this repository. It is a **working agreement and documentation set**, not a running multi-agent orchestrator. No autonomous agent service, task queue, workspace manager, or approval engine is implemented by these documents.

## Start here

1. Humans: [Human guide](human-guide.md).
2. Any coding agent: repository [AGENTS.md](../../AGENTS.md).
3. For task execution: [Agent workflow](agent-workflow.md).
4. For role boundaries: [Agent roles](agent-roles.md) and [agent contracts](agent-contracts.md).
5. For architecture impact: [Change impact map](change-impact-map.md).
6. For safe execution: [Approval policy](approval-policy.md), [testing playbook](testing-playbook.md), and [handoffs](agent-handoffs.md).

## Reference documents

| Document | Use it when |
| --- | --- |
| [Task delegation](task-delegation.md) | Splitting a task into independent work |
| [Task specification template](task-spec-template.md) | Writing a bounded agent task |
| [Conflict resolution](conflict-resolution.md) | Multiple contributors touch related files |
| [Incident playbook](incident-playbook.md) | Diagnosing development or operational incidents |
| [Agent evaluation](agent-evaluation.md) | Reviewing agent output and improving the process |
| [Feature spec template](feature-spec-template.md) | Proposing a product or engineering feature |

## Authority and precedence

The checked-out code, Prisma schema and migrations, tests, and CI workflows define shipped behavior. Product and architecture docs describe intent and decisions. Agent instructions explain how to work safely; they do not override code, security policy, user approval, or repository permissions.

If guidance conflicts, stop and report the conflict rather than guessing. See [human guide](human-guide.md) for ownership and review responsibilities.
