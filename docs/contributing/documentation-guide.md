# Documentation contribution guide

Documentation is part of the product and engineering interface. Keep it accurate, navigable, and tied to shipped behavior.

## 1. Choose the canonical home

Before creating a page, search the docs tree for an existing source on the same topic. Prefer extending the canonical page over creating a second guide with overlapping instructions.

| Subject | Canonical location |
| --- | --- |
| First-time contributor setup | [Getting started](../getting-started.md) |
| Direct local development details | [Development setup](../development/setup.md) |
| User-facing product behavior | [User guide](../product/user-guide.md) |
| Product goals and requirements | [PRD](../product/PRD.md) |
| Schema and persistence | [Data model](../architecture/data-model.md) |
| Request and module ownership | [Codebase map](../architecture/codebase-map.md) |
| Request flow | [API lifecycle](../architecture/api-lifecycle.md) |
| Cross-component flows | [Sequence diagrams](../architecture/sequence-diagrams.md) |
| Security controls | [Security model](../architecture/security-model.md) |
| Local diagnosis | [Troubleshooting](../development/troubleshooting.md) and [debugging](../development/debugging.md) |
| Production operation | [Operations runbook](../operations/runbook.md) |
| Release procedure | [Release checklist](../operations/release-checklist.md) |
| Human and agent working agreements | [AI engineering handbook](../ai/README.md) |

## 2. Use source-backed statements

For implementation details, inspect the source of truth:
- Prisma schema and migration SQL for persistence.
- Route/controller/service/repository code for API behavior.
- Frontend pages/components for user-visible behavior.
- `.env.example`, Docker Compose, Caddyfile, and workflows for configuration/deployment.
- Tests for edge cases and regression expectations.

Do not infer behavior from a README, old issue, or proposed architecture if the code has changed.

## 3. Label maturity accurately

Use clear wording:
- **Current** for behavior implemented in the repository.
- **Proposed** or **Candidate** for ideas that need validation.
- **Not implemented** for architecture or workflow concepts that are only documented.
- **Measured** only when there is actual measurement evidence.

Do not claim a feature is shipped because it appears in the roadmap or a diagram.

## 4. Writing style

- Write for a reader who has not worked on the codebase.
- Start with purpose and scope.
- Prefer short sections, concrete commands, and small tables.
- Explain assumptions and prerequisites before commands.
- Include expected results and safe recovery steps.
- Use Mermaid for version-controlled diagrams where a flow or relationship is clearer than prose.
- Use exact paths, environment variable names, endpoint paths, and script names.
- Avoid screenshots for information that changes frequently or belongs in code.
- Avoid unnecessary repetition. Link to canonical references.

## 5. Commands and safety

- Verify commands against current scripts and package manifests.
- State the working directory for relative commands.
- Mark destructive commands clearly.
- Never include real credentials, tokens, cookies, private keys, or production data.
- Do not recommend exposing PostgreSQL, Redis, or worker metrics to the public internet.
- Distinguish local, staging, and production instructions.

## 6. Diagrams

Diagrams should describe the current code, not an idealized future system. Keep:
- Actor and component names consistent with the code.
- Trust boundaries and network boundaries visible.
- Async work and transaction boundaries explicit.
- Delivery guarantees accurate.
- Mermaid source editable in the Markdown file.

For a database ER diagram, use actual schema relations. If an outbox payload refers to an entity only through JSON, show it as a conceptual relationship rather than a foreign key.

## 7. Review checklist

- [ ] Page has a clear purpose and intended audience.
- [ ] Existing docs were checked for duplication.
- [ ] Claims were checked against source, tests, or configuration.
- [ ] Commands and links are valid.
- [ ] Security-sensitive values are absent.
- [ ] Current and planned behavior are distinguished.
- [ ] Related canonical docs link to the new page where appropriate.
- [ ] `docs/README.md` navigation is updated when the page is a top-level reference.
- [ ] Markdown and Mermaid render correctly where validation tooling is available.

Update documentation in the same pull request as code, API, schema, configuration, security, or operational changes.
