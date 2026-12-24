# Development setup

This page is the focused reference for running the frontend, API, worker, PostgreSQL, and Redis during local development.

For a complete first-day walkthrough including prerequisites, GitHub OAuth setup, Docker Compose, and first login, start with [Getting started](../getting-started.md).

## Option A: Docker Compose

From the repository root:

```bash
cp .env.example .env
# Edit .env and set GitHub OAuth credentials, SESSION_SECRET, and POSTGRES_PASSWORD.
docker compose config
docker compose up --build -d
docker compose ps
```

The Compose stack starts Caddy, Next.js, Express, the worker, PostgreSQL, and Redis. Open [http://localhost](http://localhost). The root environment example uses the public callback `http://localhost/api/auth/github/callback`.

## Option B: Local Node processes

Start PostgreSQL and Redis on the host. Create `server/.env` with:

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

Install and start the API:

```bash
cd server
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

Create `client/.env.local`:

```env
BACKEND_ORIGIN=http://localhost:5000
```

Start the frontend in a second terminal:

```bash
cd client
npm ci
npm run dev
```

Start the worker in a third terminal when you need background processing:

```bash
cd server
npm run dev:worker
```

Open [http://localhost:3000](http://localhost:3000). Register `http://localhost:5000/api/v1/auth/github/callback` as the OAuth callback for this direct API setup.

## Tests and validation

Backend:

```bash
cd server
npm test
npx prisma validate
```

Frontend:

```bash
cd client
npm run lint
npm run build
```

For Playwright browser tests and staging smoke-test guidance, see [reliability and release engineering](../operations/reliability-security-release.md).

## Configuration reminders

- Do not mix Docker and direct-development callback URLs.
- In Compose, containers reach one another using service names such as `backend`, `database`, and `redis`.
- On the host, use `localhost` for local PostgreSQL/Redis and API connections.
- Keep environment files untracked and never commit secrets.
- Use committed Prisma migrations. Avoid `prisma db push` for shared or production environments.

If setup fails, use the [troubleshooting guide](troubleshooting.md).
