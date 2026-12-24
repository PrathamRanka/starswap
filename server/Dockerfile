# ───────── Base ─────────
FROM node:20-alpine AS base
WORKDIR /app
RUN apk add --no-cache openssl curl

# ───────── Install Dependencies ─────────
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ───────── Build Stage ─────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate

# ───────── Production Stage ─────────
FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=builder /app ./
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl --fail http://127.0.0.1:5000/health/live || exit 1
CMD ["npm", "start"]
