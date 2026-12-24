# Local development without Docker

## Requirements

- Node.js 22 or newer
- PostgreSQL 15 or newer
- Redis 7 or newer
- A GitHub OAuth application

Start PostgreSQL and Redis locally, then create the backend environment file at `server/.env`:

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

Install and start the backend:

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

Install and start the frontend in another terminal:

```bash
cd client
npm ci
npm run dev
```

Open http://localhost:3000. Configure the GitHub OAuth callback URL to match `GITHUB_CALLBACK_URL`.

For a complete local stack with PostgreSQL, Redis, Caddy, and both app services in containers, use the root `docker-compose.yml` and [the main README](../README.md).
