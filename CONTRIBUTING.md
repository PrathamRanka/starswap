# Contributing to StarSwap

Thanks for considering a contribution. Search existing issues and PRs first. For substantial changes, open an issue to agree on scope.

Before changing code, read [AGENTS.md](AGENTS.md), the [codebase map](docs/architecture/codebase-map.md), and the relevant product/architecture documentation. Coding agents should also follow the [agent system prompt](docs/ai/agent-system-prompt.md).

## Workflow

1. Branch from current master using feat/, fix/, docs/, or chore/.
2. Keep changes focused and reviewable. Avoid broad file moves without a concrete maintenance reason.
3. Add tests for behavior changes and regressions.
4. Update docs and configuration examples with code changes.
5. Run relevant checks: backend npm test, Prisma validate, frontend lint/build, Playwright E2E, Docker Compose and Caddy validation where available.
6. Open a PR against master with motivation, implementation, test evidence, risks, migrations, rollout and rollback.
7. Address review feedback and wait for required CI checks before merge.

Never commit secrets, tokens, session cookies, production data, or local environment files. Client validation is not authorization. Validate untrusted input on the server.

## Commit messages

Use concise imperative messages, preferably conventional prefixes: feat:, fix:, docs:, test:, chore:.

## Security

Do not report exploitable vulnerabilities publicly. Follow SECURITY.md.
