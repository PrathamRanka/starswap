import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { timingSafeEqual } from 'node:crypto';
import sessionConfig from './config/session.js';
import errorMiddleware from './middleware/error.middleware.js';
import { createOriginGuard } from './middleware/csrf.middleware.js';
import { requestContext, renderPrometheusMetrics } from './middleware/requestContext.middleware.js';
import { createRateLimitMiddleware } from './middleware/rateLimit.core.js';
import prisma from './config/prisma.js';
import redisClient from './config/redis.js';

import authRoutes from './features/auth/auth.routes.js';
import swipeRoutes from './features/swipe/swipe.routes.js';
import leaderboardRoutes from './features/leaderboard/leaderboard.routes.js';
import repoRoutes from './features/repo/repo.routes.js';
import userRoutes from './features/user/user.routes.js';
import adminRoutes from './features/admin/admin.routes.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(requestContext);
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));

if (!process.env.FRONTEND_URL) {
  throw new Error('FRONTEND_URL environment variable is required.');
}
const allowedOrigins = new Set(
  (process.env.FRONTEND_URLS || process.env.FRONTEND_URL)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(Object.assign(new Error('Request origin is not allowed.'), { statusCode: 403, code: 'CORS_ORIGIN_DENIED' }));
  },
  credentials: true
}));
app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));

app.get('/health/live', (_req, res) => res.status(200).json({ status: 'ok' }));
app.get('/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    if (!redisClient.isReady) throw new Error('Redis is not ready');
    return res.status(200).json({ status: 'ready' });
  } catch {
    return res.status(503).json({ status: 'not_ready' });
  }
});

const metricsToken = process.env.METRICS_TOKEN;
app.get('/metrics', (req, res) => {
  if (!metricsToken) return res.sendStatus(404);
  const supplied = req.get('authorization')?.replace(/^Bearer\\s+/i, '') || '';
  const expectedBuffer = Buffer.from(metricsToken);
  const suppliedBuffer = Buffer.from(supplied);
  if (expectedBuffer.length !== suppliedBuffer.length || !timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.sendStatus(401);
  }
  res.type('text/plain; version=0.0.4; charset=utf-8').send(renderPrometheusMetrics());
});

// Redis-backed fixed windows are shared by every API replica. The Lua script
// increments and sets the TTL atomically, avoiding split INCR/EXPIRE races.
app.use(createRateLimitMiddleware(redisClient, {
  limit: 600,
  windowSeconds: 15 * 60,
  keyPrefix: 'rate:global'
}));
app.use(sessionConfig);
app.use(createOriginGuard(allowedOrigins));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/swipe', swipeRoutes);
app.use('/api/v1/leaderboard', leaderboardRoutes);
app.use('/api/v1/repository', repoRoutes);
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Route not found.', requestId: req.requestId }
  });
});
app.use(errorMiddleware);

export default app;
