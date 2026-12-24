import express from 'express';
import cors from 'cors';
import sessionConfig from './config/session.js';
import errorMiddleware from './middleware/error.middleware.js';
import rateLimit from 'express-rate-limit';
import prisma from './config/prisma.js';
import redisClient from './config/redis.js';

const app = express();
app.set('trust proxy', 1);

if (!process.env.FRONTEND_URL) {
  console.error('[FATAL] FRONTEND_URL environment variable is missing.');
  process.exit(1);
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
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Liveness only confirms that the process is running.
app.get('/health/live', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Readiness checks the dependencies required to serve API requests.
app.get('/health/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    if (!redisClient.isReady) throw new Error('Redis is not ready');
    res.status(200).json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'not_ready' });
  }
});

// Global Rate Limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests from this IP.' } }
});
app.use(globalLimiter);

app.use(sessionConfig);

import authRoutes from './features/auth/auth.routes.js';
import swipeRoutes from './features/swipe/swipe.routes.js';
import leaderboardRoutes from './features/leaderboard/leaderboard.routes.js';
import repoRoutes from './features/repo/repo.routes.js';
import userRoutes from './features/user/user.routes.js';
import adminRoutes from './features/admin/admin.routes.js';

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/swipe', swipeRoutes);
app.use('/api/v1/leaderboard', leaderboardRoutes);
app.use('/api/v1/repository', repoRoutes);
app.use('/api/v1/user', userRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use(errorMiddleware);

export default app;
