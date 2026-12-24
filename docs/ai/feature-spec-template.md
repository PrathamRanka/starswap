# Feature specification template

Use this template before implementing a product or engineering feature. Keep the document proportionate to the change.

## Summary

- **Feature name:**
- **Status:** Proposed
- **Owner:**
- **Related issue:**

## Problem and users

What problem exists today? Who experiences it? What evidence supports the problem?

## Desired outcome

Describe the observable user or operational outcome.

## User stories

- As a [persona], I want [capability], so that [benefit].

## Requirements

### Functional
- [ ] ...

### Quality attributes
- Security and authorization:
- Privacy and data handling:
- Reliability and failure behavior:
- Performance and accessibility:
- Observability:

## UX and API

- Entry points and user journey:
- Loading, empty, error, and retry states:
- API request/response/status/pagination:
- Compatibility requirements:

## Data and architecture

- Existing modules involved:
- Schema/migration impact:
- Redis/cache/outbox/job impact:
- External integrations:
- ADR required? Why or why not?

## Acceptance criteria

Use Given / When / Then statements.

## Non-goals

Explicitly state what will not be built.

## Test plan

- Unit:
- Integration:
- Browser:
- Security/abuse:
- Migration/rollback:

## Rollout and rollback

Describe feature flag or staged rollout if applicable, monitoring, rollback, and forward recovery for irreversible data changes.

## Open questions and decisions

Record owner and resolution. Do not treat assumptions as approved requirements.
