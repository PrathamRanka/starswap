# Getting started

This guide takes a new contributor from a fresh clone to a working StarSwap instance and a successful GitHub sign-in.

## What you will run

StarSwap is a Next.js frontend and an Express 5 API, backed by PostgreSQL and Redis. A separate Node.js worker handles scheduled jobs and asynchronous GitHub operations. The repository is a modular monolith: API and worker are separate runtime processes, not separate independently owned services.

For the first run, use Docker Compose. It starts the frontend, API, worker, PostgreSQL, Redis, and Caddy together.

## Prerequisites

### Docker-based setup (recommended)

- Git
- Docker Engine with the Docker Compose v2 plugin, or Docker Desktop with Compose enabled
- A GitHub account
- A GitHub OAuth App that you can configure

Check the tools:

```bash
git --version
docker --version
docker compose version
```

### Running services directly on your machine

For the non-container workflow, install:

- Node.js 22 or newer and npm
- PostgreSQL 15 or newer
- Redis 7 or newer
- Git

The frontend and API have separate package manifests and lockfiles. Install dependencies from their respective directories.

## 1. Clone the repository

```bash
git clone https://github.com/PrathamRanka/starswap.git
cd starswap
```

Before changing code, read [CONTRIBUTING.md](../CONTRIBUTING.md), [AGENTS.md](../AGENTS.md), and the [codebase map](architecture/codebase-map.md).

## 2. Create a GitHub OAuth App

In GitHub, open **Settings → Developer settings → OAuth Apps → New OAuth App**.

For the Docker Compose local setup, use:

| Field | Value |
| --- | --- |
| Application name | StarSwap Local |
| Homepage URL | `http://localhost` |
| Authorization callback URL | `http://localhost/api/auth/github/callback` |

Copy the generated Client ID and create a Client Secret. Treat the secret as a password. Never commit it or paste it into an issue or pull request.

The OAuth callback is public-facing at `/api/auth/github/callback`. Caddy forwards it to the API's versioned route at `/api/v1/auth/github/callback`.

## 3. Configure environment variables

Copy the example file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Set at least these values in the root `.env`:

- `GITHUB_CLIENT_ID`
- `GITHUB_CLIENT_SECRET`
- `GITHUB_CALLBACK_URL=http://localhost/api/auth/github/callback`
- `SESSION_SECRET`: generate a long random value, for example with `openssl rand -base64 48`
- `POSTGRES_PASSWORD`: use a strong password. The example recommends an alphanumeric value to avoid URL-encoding problems in the Compose-generated database URL.
- `APP_DOMAIN=:80`
- `FRONTEND_URL=http://localhost`

Keep `.env` local. It is ignored by Git. Do not replace secrets with real values in `.env.example`.

The optional `ENCRYPTION_KEY` is used to encrypt stored GitHub OAuth tokens. If omitted, `SESSION_SECRET` is also used for token encryption. Changing the encryption key later can make existing tokens unreadable. Do not rotate it casually.

## 4. Start the complete stack

Validate the rendered Compose configuration, then build and start the services:

```bash
docker compose config
docker compose up --build -d
docker compose ps
```

Wait until the backend and frontend health checks pass. Follow logs if a service is still starting:

```bash
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f worker
```

Open [http://localhost](http://localhost). Caddy serves the browser-facing app on port 80. The frontend, backend, worker, PostgreSQL, and Redis ports are not intended to be exposed directly to the host in this Compose topology.

The backend startup command applies committed Prisma migrations with `prisma migrate deploy`. Do not run `prisma db push` against a shared or production database.

## 5. Complete your first sign-in

1. Open [http://localhost](http://localhost).
2. Choose the GitHub sign-in action.
3. Approve the OAuth request.
4. GitHub redirects to the callback URL configured above.
5. The API validates the session-bound OAuth state, exchanges the code, loads the GitHub profile, persists the user/account, regenerates the session, and redirects to `/user`.

If you return to the app but are not signed in, check the browser origin, callback URL, API logs, and cookie settings. The callback URL in GitHub must match `GITHUB_CALLBACK_URL` exactly.

## 6. Useful local commands

### Docker Compose

```bash
docker compose ps
docker compose logs --tail=200 backend
docker compose logs --tail=200 worker
docker compose restart backend
docker compose down
```

Do not run `docker compose down -v` unless you intentionally want to remove named volumes. That can delete local PostgreSQL and Redis data.

### Backend tests

```bash
cd server
npm ci
npm test
```

### Frontend checks

```bash
cd client
npm ci
npm run lint
npm run build
```

The browser suite uses Playwright. See [reliability and release engineering](operations/reliability-security-release.md) for the current setup commands.

## 7. Direct local development without Docker

Use this when you want hot reload and local Node processes. Start PostgreSQL and Redis separately, then create `server/.env`:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/starswap?schema=public
REDIS_URL=redis://localhost:6379
FRONTEND_URL=http://localhost:3000
SESSION_SECRET=replace_with_a_long_random_secret
GITHUB_CLIENT_ID=replace_me
GITHUB_CLIENT_SECRET=replace_me
GITHUB_CALLBACK_URL=http://localhost:5000/api/v1/auth/github/callback
```

Register `http://localhost:5000/api/v1/auth/github/callback` as the OAuth callback for this direct API setup.

Start the API:

```bash
cd server
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

In another terminal, create `client/.env.local`:

```env
BACKEND_ORIGIN=http://localhost:5000
```

Then start the frontend:

```bash
cd client
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Start the worker in a third terminal when working on asynchronous jobs:

```bash
cd server
npm run dev:worker
```

The direct local setup and the Docker setup use different callback URLs and frontend origins. Do not mix values from the two configurations.

## 8. First contribution checklist

- [ ] The app loads locally.
- [ ] GitHub OAuth sign-in completes and redirects to the user page.
- [ ] `/health/live` returns HTTP 200.
- [ ] `/health/ready` returns HTTP 200 when PostgreSQL and Redis are available.
- [ ] Backend tests pass for the area you changed.
- [ ] Frontend lint/build pass if frontend files changed.
- [ ] Documentation is updated alongside behavior or configuration changes.

If setup fails, start with the [troubleshooting guide](development/troubleshooting.md), then check the [operations runbook](operations/runbook.md).
