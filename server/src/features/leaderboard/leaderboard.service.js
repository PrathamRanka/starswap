import redis from '../../config/redis.js'
import prisma from '../../config/prisma.js'
import leaderboardRepository from './leaderboard.repository.js'

const leaderboardService = {

  async fetchTopUsers(limit) {
    try {
      const results = await redis.zRangeWithScores(
        'leaderboard',
        0,
        limit - 1,
        { REV: true }
      );
      const userIds = results.map((r) => r.value);
      const users = await leaderboardRepository.findUsersByIds(prisma, userIds);
      const ordered = userIds.map((id) => users.find((user) => user.id === id)).filter(Boolean);

      // A missing or stale Redis projection must not make the leaderboard unavailable.
      if (ordered.length === userIds.length && ordered.length > 0) return ordered;
      if (ordered.length === userIds.length && userIds.length > 0) return ordered;
    } catch (error) {
      console.warn('Leaderboard Redis read failed; falling back to PostgreSQL:', error.message);
    }

    return leaderboardRepository.findTopUsers(prisma, limit);
  },

  async fetchUserRank(userId) {
    try {
      const rank = await redis.zRevRank('leaderboard', userId);
      if (rank !== null) return { rank: rank + 1 };
    } catch (error) {
      console.warn('Leaderboard rank Redis read failed; falling back to PostgreSQL:', error.message);
    }

    return { rank: await leaderboardRepository.findUserRankFromDatabase(prisma, userId) };
  },

  async fetchTopRepos(limit = 10) {
    const repos = await prisma.repo.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        githubStars: 'desc'
      },
      take: limit,
      include: {
        owner: {
          select: {
            username: true,
            avatarUrl: true
          }
        }
      }
    })

    // Add a rank index for the frontend to consume
    return repos.map((repo, index) => ({
      ...repo,
      rank: index + 1
    }))
  }

}

export default leaderboardService