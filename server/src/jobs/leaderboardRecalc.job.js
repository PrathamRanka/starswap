import cron from 'node-cron';
import prisma from '../config/prisma.js';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';
import { calculateLeaderboardScore, calculateVisibilityScore } from '../utils/scoring.js';
import { withDistributedLease } from '../utils/distributedLease.js';

const BATCH_SIZE = 250;

async function recalculateUsers() {
  let cursor;
  let total = 0;
  while (true) {
    const users = await prisma.user.findMany({
      where: { isBlocked: false, trustScore: { gt: 0 } },
      select: { id: true, starsGiven: true, streakCount: true, trustScore: true, reposOwned: { select: { githubStars: true } } },
      take: BATCH_SIZE, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { id: 'asc' }
    });
    if (!users.length) break;
    const pipeline = redis.multi();
    const updates = users.map((user) => {
      const starsReceived = user.reposOwned.reduce((sum, repo) => sum + repo.githubStars, 0);
      const score = calculateLeaderboardScore(user, { starsReceived });
      pipeline.zAdd('leaderboard', { score, value: user.id });
      return prisma.user.update({ where: { id: user.id }, data: { leaderboardScore: score } });
    });
    await prisma.$transaction(updates);
    await pipeline.exec();
    cursor = users[users.length - 1].id;
    total += users.length;
  }
  return total;
}

async function recalculateRepos() {
  let cursor;
  let total = 0;
  while (true) {
    const repos = await prisma.repo.findMany({
      where: { isActive: true }, select: { id: true, engagementScore: true, createdAt: true },
      take: BATCH_SIZE, ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}), orderBy: { id: 'asc' }
    });
    if (!repos.length) break;
    await prisma.$transaction(repos.map((repo) => prisma.repo.update({
      where: { id: repo.id },
      data: { visibilityScore: calculateVisibilityScore(repo.engagementScore, repo.createdAt) }
    })));
    cursor = repos[repos.length - 1].id;
    total += repos.length;
  }
  return total;
}

export default function startLeaderboardRecalcJob() {
  cron.schedule('0 * * * *', async () => {
    await withDistributedLease('job:leaderboard-recalc', async () => {
      const users = await recalculateUsers();
      const repos = await recalculateRepos();
      logger.info('Leaderboard recalculation completed', { users, repos });
    }, { ttlMs: 30 * 60_000 });
  }, { noOverlap: true });
}
