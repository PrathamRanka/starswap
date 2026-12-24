# StarSwap web client

The web client is a Next.js App Router application. The repository root [README](../README.md) describes the full product and Docker-based setup.

## Local development

Requirements: Node.js 22+ and a running StarSwap backend.

Create `.env.local`:

```env
BACKEND_ORIGIN=http://localhost:5000
```

Then run:

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

For a complete local setup including PostgreSQL, Redis, OAuth, and the backend, follow [the development guide](../docs/development.md).

## Source layout

- `app/`: App Router pages and layouts.
- `components/`: shared and feature UI components.
- `hooks/`: React hooks.
- `providers/`: application providers.
- `services/`: typed API clients and HTTP request construction.
- `store/`: client-side state, including the discovery feed.
- `types/`: API and domain types.
- `e2e/`: Playwright browser smoke tests.
- `public/`: static assets.

Keep API calls in `services/` rather than constructing endpoint requests in page components. Keep API types synchronized with backend response contracts.

## Commands

```bash
npm run dev
npm run lint
npm run build
npm run test:e2e
```

Playwright browser installation and full-stack prerequisites are documented in [the reliability and release guide](../docs/operations/reliability-security-release.md).
