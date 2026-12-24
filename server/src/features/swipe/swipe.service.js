import prisma from '../../config/prisma.js'
import redis from '../../config/redis.js'
import swipeRepository from './swipe.repository.js'
import { calculateLeaderboardScore } from '../../utils/scoring.js'
import { differenceInDaysUTC } from '../../utils/streak.js'
import logger from '../../utils/logger.js'
import { decrypt } from '../../utils/crypto.js'
import { resolveSwipeReplay, resolveIdempotencyReplay } from './swipe.idempotency.js'

const swipeService = {

  async processSwipe(userId, repoId, type, ipAddress, userAgent, idempotencyKey = null) {
    if (idempotencyKey) {
      const keyedSwipe = await prisma.swipeAction.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } }
      });
      const keyedReplay = resolveIdempotencyReplay(keyedSwipe, repoId, type);
      if (keyedReplay) return keyedReplay;
    }

    const existing = await prisma.swipeAction.findUnique({
      where: { userId_repoId: { userId, repoId } }
    });
    const replay = resolveSwipeReplay(existing, type);
    if (replay) return replay;

    const velocityKey = `swipe:velocity:${userId}`;
    const current = await redis.incr(velocityKey);
    if (current === 1) await redis.expire(velocityKey, 60);
    if (current > 30) {
      throw Object.assign(new Error('Swipe rate limit exceeded.'), {
        statusCode: 429,
        code: 'RATE_LIMITED'
      });
    }

    let result;
    try {
      result = await prisma.$transaction(async (tx) => {
        if (current > 20) {
          await tx.user.update({
            where: { id: userId },
            data: { trustScore: { multiply: 0.9 } }
          });
          await tx.abuseLog.create({
            data: {
              userId,
              reason: 'High swipe velocity',
              severity: 0.2
            }
          });
        }

        const targetRepo = await tx.repo.findUnique({ where: { id: repoId } });
        if (!targetRepo) {
          throw Object.assign(new Error('Repository does not exist.'), {
            statusCode: 404,
            code: 'REPOSITORY_NOT_FOUND'
          });
        }
        if (targetRepo.ownerId === userId) {
          throw Object.assign(new Error('You cannot swipe on your own repository.'), {
            statusCode: 403,
            code: 'SELF_SWIPE_FORBIDDEN'
          });
        }

        const swipe = await swipeRepository.createSwipe(
          tx, userId, repoId, type, ipAddress, userAgent, idempotencyKey
        );
        if (type !== 'STAR') return { swipe };

        const user = await tx.user.findUnique({
          where: { id: userId },
          include: { activityStreak: true }
        });
        if (!user) {
          throw Object.assign(new Error('User no longer exists.'), {
            statusCode: 401,
            code: 'SESSION_INVALID'
          });
        }

        const today = new Date();
        let streakIncrement = false;
        if (!user.activityStreak) {
          await tx.activityStreak.create({
            data: { userId, current: 1, longest: 1, lastActive: today }
          });
          streakIncrement = true;
        } else {
          const diff = user.activityStreak.lastActive
            ? differenceInDaysUTC(today, user.activityStreak.lastActive)
            : null;
          if (diff === 1 || diff > 1) {
            const currentStreak = diff === 1 ? user.activityStreak.current + 1 : 1;
            await tx.activityStreak.update({
              where: { userId },
              data: {
                current: currentStreak,
                longest: Math.max(currentStreak, user.activityStreak.longest),
                lastActive: today
              }
            });
            streakIncrement = true;
          }
        }

        // githubStars is synchronized from GitHub's API, not incremented optimistically.
        await tx.repo.update({
          where: { id: repoId },
          data: { engagementScore: { increment: user.trustScore } }
        });
        const owner = await tx.user.update({
          where: { id: targetRepo.ownerId },
          data: { starsReceived: { increment: 1 } }
        });
        await tx.user.update({
          where: { id: userId },
          data: {
            starsGiven: { increment: 1 },
            lastSwipeAt: today,
            streakCount: streakIncrement ? { increment: 1 } : undefined
          }
        });
        const finalUser = await tx.user.findUnique({ where: { id: userId } });
        const newScore = calculateLeaderboardScore(finalUser, owner);
        await tx.user.update({
          where: { id: userId },
          data: { leaderboardScore: newScore }
        });

        // Persist the remote side effect in the same transaction as the swipe.
        await tx.outboxEvent.create({
          data: {
            type: 'GITHUB_STAR',
            dedupeKey: `github-star:${swipe.id}`,
            payload: { userId, repoFullName: targetRepo.fullName },
            status: 'PENDING'
          }
        });
        return { swipe, newScore, targetRepo };
      }, { timeout: 15000 });
    } catch (error) {
      if (error.code === 'P2002') {
        if (idempotencyKey) {
          const keyedSwipe = await prisma.swipeAction.findUnique({
            where: { userId_idempotencyKey: { userId, idempotencyKey } }
          });
          const keyedReplay = resolveIdempotencyReplay(keyedSwipe, repoId, type);
          if (keyedReplay) return keyedReplay;
        }
        const racedSwipe = await prisma.swipeAction.findUnique({
          where: { userId_repoId: { userId, repoId } }
        });
        const racedReplay = resolveSwipeReplay(racedSwipe, type);
        if (racedReplay) return racedReplay;
      }
      throw error;
    }

    // A successful swipe changes this user's feed eligibility. Versioning avoids
    // scanning or deleting every cursor/filter-specific cache entry.
    try {
      await redis.incr(`feed:user:${userId}:version`);
    } catch (error) {
      logger.warn('User feed cache invalidation deferred to TTL', { userId, error: error.message });
    }

    if (type === 'STAR') {
      try {
        await redis.zAdd('leaderboard', { score: result.newScore, value: userId });
      } catch (error) {
        logger.warn('Leaderboard cache update deferred to reconciliation job', {
          userId,
          error: error.message
        });
      }
      logger.info('Queued GitHub star synchronization', { userId, repoId });
    }

    return result;
  },

  async syncStaleSwipes(userId) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { accounts: { where: { provider: 'github' } } }
      });
      
      const token = user?.accounts?.[0]?.accessToken;
      if (!token) return;

      const rawToken = decrypt(token);
      if (!rawToken) return;

      // Sample 3 random 'STAR' swipes to check per feed generation
      const recentSwipes = await prisma.swipeAction.findMany({
        where: { userId, type: 'STAR' },
        take: 3,
        orderBy: { createdAt: 'desc' },
        include: { repo: true }
      });

      let feedChanged = false;
      for (const swipe of recentSwipes) {
        if (!swipe.repo?.fullName) continue;

        try {
          const res = await fetch(`https://api.github.com/user/starred/${swipe.repo.fullName}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${rawToken}`,
              'Accept': 'application/vnd.github.v3+json',
              'User-Agent': 'StarSwap-App'
            },
            signal: AbortSignal.timeout(10000)
          });

          // GitHub returns 404 if the repo is NOT starred by the user
          if (res.status === 404) {
            console.log(`[Reverse Sync] Repo ${swipe.repo.fullName} was unstarred on GitHub. Deleting local swipe...`);
            const removed = await prisma.$transaction(async (tx) => {
              const deleted = await tx.swipeAction.deleteMany({
                where: { id: swipe.id, type: 'STAR' }
              });
              if (deleted.count !== 1) return false;

              await tx.user.updateMany({
                where: { id: userId, starsGiven: { gt: 0 } },
                data: { starsGiven: { decrement: 1 } }
              });
              await tx.user.updateMany({
                where: { id: swipe.repo.ownerId, starsReceived: { gt: 0 } },
                data: { starsReceived: { decrement: 1 } }
              });
              return true;
            });
            if (removed) feedChanged = true;
            // githubStars remains sourced from the scheduled upstream GitHub sync.
          }
        } catch (apiErr) {
          console.error(`[Reverse Sync] Failed API ping for ${swipe.repo.fullName}`, apiErr.message);
        }
      }
      if (feedChanged) {
        try {
          await redis.incr(`feed:user:${userId}:version`);
        } catch (error) {
          logger.warn('Stale swipe feed invalidation deferred to TTL', { userId, error: error.message });
        }
      }
    } catch (err) {
      console.error('[Reverse Sync] Critical worker error:', err.message);
    }
  }
}

export default swipeService