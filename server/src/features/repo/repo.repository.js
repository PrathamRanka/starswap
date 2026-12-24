import prisma from '../../config/prisma.js';
import { resolveRankingStrategy } from './rankingStrategies.js';

const repoRepository = {
  async createRepo(data) { return prisma.repo.create({ data }); },
  async findRepoByGithubId(githubId) { return prisma.repo.findUnique({ where: { githubId } }); },
  async findRepoById(id) { return prisma.repo.findUnique({ where: { id } }); },
  async updateRepoStars(id, newStars) { return prisma.repo.update({ where: { id }, data: { githubStars: newStars } }); },
  async updateRepoPitchByGithubId(githubId, newPitch) { return prisma.repo.update({ where: { githubId }, data: { description: newPitch } }); },
  async deleteAllSwipesByRepoId(repoId) { return prisma.swipeAction.deleteMany({ where: { repoId } }); },
  async getFeed(userId, limit, cursorScore, cursorId, filters = {}) {
    const where = {
      isActive: true,
      ownerId: { not: userId },
      swipes: { none: { userId } },
      ...(filters.language ? { language: { equals: filters.language, mode: 'insensitive' } } : {}),
      ...(Number.isInteger(filters.minStars) && filters.minStars > 0 ? { githubStars: { gte: filters.minStars } } : {})
    };
    return prisma.repo.findMany({
      where, take: limit, skip: cursorId ? 1 : 0,
      ...(cursorId ? { cursor: { id: cursorId } } : {}),
      include: { owner: { select: { username: true, avatarUrl: true } } },
      orderBy: resolveRankingStrategy(filters.sort)
    });
  },
  async getPersonalizedCandidates(userId, filters = {}, take = 500) {
    return prisma.repo.findMany({
      where: {
        isActive: true,
        ownerId: { not: userId },
        swipes: { none: { userId } },
        ...(filters.language ? { language: { equals: filters.language, mode: 'insensitive' } } : {}),
        ...(Number.isInteger(filters.minStars) && filters.minStars > 0 ? { githubStars: { gte: filters.minStars } } : {})
      },
      take,
      include: { owner: { select: { username: true, avatarUrl: true } } },
      orderBy: [{ visibilityScore: 'desc' }, { id: 'desc' }]
    });
  },
  async getRecentSwipeHistory(userId, take = 100) {
    return prisma.swipeAction.findMany({
      where: { userId, type: { in: ['STAR', 'SKIP'] } },
      take,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { type: true, repo: { select: { language: true } } }
    });
  }
};
export default repoRepository;
