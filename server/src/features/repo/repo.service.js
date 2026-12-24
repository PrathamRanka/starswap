import repoRepository from './repo.repository.js';
import authRepository from '../auth/auth.repository.js';
import githubClient from '../../utils/githubClient.js';
import redis from '../../config/redis.js';
import prisma from '../../config/prisma.js';
import { getOrLoadWithStampedeProtection } from '../../utils/cacheAside.js';
import { rankRepositories, personalizedFeedLimits } from './personalizedRanking.js';

class CustomError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
  }
}

const repoService = {
  async submitRepository(userId, githubRepoId, pitch) {
    // Check if repo already submitted
    const existing = await repoRepository.findRepoByGithubId(githubRepoId);
    if (existing) {
      throw new CustomError('Repository already submitted', 409);
    }

    // Fetch from GitHub API
    let githubData;
    try {
      const response = await githubClient.get(`/repos/${githubRepoId}`);
      githubData = response.data;
    } catch (err) {
      if (err.response?.status === 404) {
        throw new CustomError('Repository not found on GitHub', 404);
      }
      throw new CustomError('Failed to fetch from GitHub API', 500);
    }

    // Only public repos
    if (githubData.private) {
      throw new CustomError('Repository must be public', 400);
    }

    // Get or create the actual GitHub repo owner as a User in our database
    let repoOwnerUserId;
    try {
      const ownerProfile = await githubClient.get(`/users/${githubData.owner.login}`);
      const ownerData = ownerProfile.data;
      
      const ownerUser = await prisma.user.upsert({
        where: { githubId: ownerData.id.toString() },
        update: {
          username: ownerData.login,
          name: ownerData.name,
          avatarUrl: ownerData.avatar_url
        },
        create: {
          githubId: ownerData.id.toString(),
          username: ownerData.login,
          name: ownerData.name,
          avatarUrl: ownerData.avatar_url
        }
      });
      repoOwnerUserId = ownerUser.id;
    } catch (err) {
      console.error('Failed to fetch or create repo owner:', err);
      throw new CustomError('Failed to process repository owner', 500);
    }

    const repoInput = {
      githubId: githubRepoId,
      ownerId: repoOwnerUserId,
      name: githubData.name,
      fullName: githubData.full_name,
      description: pitch || githubData.description || '',
      url: githubData.html_url,
      language: githubData.language,
      githubStars: githubData.stargazers_count,
      forks: githubData.forks_count,
      watchers: githubData.watchers_count,
      visibilityScore: 0,
      engagementScore: 0
    };

    try {
      const newRepo = await repoRepository.createRepo(repoInput);
      // Bump the cache generation instead of running Redis KEYS on a hot path.
      try {
        await redis.incr('feed:version');
      } catch (error) {
        console.warn('Failed to bump feed cache generation:', error.message);
      }
      
      return newRepo;
    } catch (dbErr) {
      if (dbErr.code === 'P2002') {
        throw new CustomError('Repository already submitted (conflict caught)', 409);
      }
      throw dbErr;
    }
  },

  async updatePitch(userId, githubRepoId, pitch) {
    const existing = await repoRepository.findRepoByGithubId(githubRepoId);
    if (!existing) {
      throw new CustomError('Repository not found', 404);
    }

    // Strictly enforce that only the true GitHub owner of the project can edit its pitch
    if (existing.ownerId !== userId) {
      throw new CustomError('Only the owner of this repository can edit its pitch.', 403);
    }

    const updatedRepo = await repoRepository.updateRepoPitchByGithubId(githubRepoId, pitch || '');

    // Reset Feed visibility: Delete all historical SwipeActions for this repository
    // so it re-appears in the Feed Generator queue for all users.
    try {
      await repoRepository.deleteAllSwipesByRepoId(existing.id);
    } catch (e) {
      console.error('Failed to purge historical swipes during pitch update:', e);
    }

    // Bump the cache generation instead of scanning all feed keys.
    try {
      await redis.incr('feed:version');
    } catch (error) {
      console.warn('Failed to bump feed cache generation:', error.message);
    }

    return updatedRepo;
  },

  async syncRepository(repoId) {
    const repo = await repoRepository.findRepoById(repoId);
    if (!repo) {
      throw new CustomError('Repository not found', 404);
    }

    // Rate limiting: 5 syncs per hour per repo using Redis Token Bucket Algorithm
    const syncKey = `rate:sync:${repoId}`;
    const recentSyncs = await redis.incr(syncKey);
    if (recentSyncs === 1) {
      await redis.expire(syncKey, 3600); // 1 hour TTl
    }

    if (recentSyncs > 5) {
      throw new CustomError('Sync rate limit exceeded for this repository', 429);
    }

    try {
      const response = await githubClient.get(`/repos/${repo.githubId}`);
      const latestStars = response.data.stargazers_count;

      if (latestStars !== repo.githubStars) {
        await repoRepository.updateRepoStars(repoId, latestStars);
        await redis.incr('feed:version');
      }

      return {
        stars: latestStars,
        syncedAt: new Date().toISOString()
      };
    } catch (err) {
      throw new CustomError('GitHub API Error', 500);
    }
  },

  async generateFeed(userId, cursorId, limit = 10, filters = {}) {
    const filterKey = Buffer.from(JSON.stringify({ ...filters, limit })).toString('base64url');
    let cacheVersion = '0';
    let userCacheVersion = '0';
    try {
      cacheVersion = await redis.get('feed:version') || '0';
    } catch (error) {
      console.warn('Global feed cache generation unavailable:', error.message);
    }
    try {
      userCacheVersion = await redis.get(`feed:user:${userId}:version`) || '0';
    } catch (error) {
      console.warn('User feed cache generation unavailable:', error.message);
    }
    const cacheKey = `feed:cache:${cacheVersion}:${userCacheVersion}:${userId}:${cursorId || 'start'}:${filterKey}`;
    
    const repos = await getOrLoadWithStampedeProtection({
      redis,
      key: cacheKey,
      ttlSeconds: 60,
      ttlJitterSeconds: 15,
      lockTtlMs: 5_000,
      waitMs: 150,
      pollMs: 25,
      load: async () => {
        if (filters.sort !== 'personalized') {
          return repoRepository.getFeed(userId, limit, null, cursorId, filters);
        }
        const offset = cursorId ? Number(cursorId.slice(2)) : 0;
        const [candidates, history] = await Promise.all([
          repoRepository.getPersonalizedCandidates(userId, filters, personalizedFeedLimits.candidates),
          repoRepository.getRecentSwipeHistory(userId, personalizedFeedLimits.history)
        ]);
        const ranked = rankRepositories(candidates, history);
        return ranked.slice(offset, offset + limit);
      }
    });

    // Preserve the repository query order so trending/popular/recent sort modes
    // remain meaningful across pages.
    const nextCursor = filters.sort === 'personalized'
      ? (repos.length === limit ? `p:${(cursorId ? Number(cursorId.slice(2)) : 0) + limit}` : null)
      : (repos.length === limit ? repos[repos.length - 1].id : null);

    return {
      feed: repos,
      nextCursor
    };
  }
};

export default repoService;
