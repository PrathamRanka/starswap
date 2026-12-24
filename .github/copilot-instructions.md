# GitHub Copilot instructions for StarSwap

Follow the repository-wide instructions in [AGENTS.md](../AGENTS.md). Before substantial changes, read:

- [Product requirements](../docs/product/PRD.md)
- [Codebase map](../docs/architecture/codebase-map.md)
- [Agent system prompt](../docs/ai/agent-system-prompt.md)

Key constraints:
- StarSwap is a modular monolith with separate API and worker processes, not microservices.
- PostgreSQL is durable source of truth; Redis is coordination/cache/session infrastructure.
- Keep feature code under `server/src/features/<feature>`; do not move files for aesthetics.
- Preserve server-side validation, authorization, idempotency, and transactional outbox semantics.
- GitHub side effects run asynchronously through the outbox and are at-least-once.
- Keep unauthenticated worker metrics private on port 5001.
- Add tests and update docs for behavior/API/schema/configuration changes.
- Never claim checks passed unless they were run or CI confirms them.
- Never merge or deploy without explicit user authorization.
