import prisma from '../../config/prisma.js';

const repoRepository = {
  async createRepo(data) {
    return prisma.repo.create({ data });
  },

  async findRepoByGithubId(githubId) {
    return prisma.repo.findUnique({
      where: { githubId }
    });
  },

  async findRepoById(id) {
    return prisma.repo.findUnique({
      where: { id }
    });
  },

  async updateRepoStars(id, newStars) {
    return prisma.repo.update({
      where: { id },
      data: { githubStars: newStars }
    });
  },

  async updateRepoPitchByGithubId(githubId, newPitch) {
    return prisma.repo.update({
      where: { githubId },
      data: { description: newPitch }
    });
  },

  async deleteAllSwipesByRepoId(repoId) {
    return prisma.swipeAction.deleteMany({
      where: { repoId }
    });
  },

  async getFeed(userId, limit, cursorScore, cursorId, filters = {}) {
    // To achieve scalable feed generation without extensive left joins,
    // we use a cursor-based approach ordered by visibilityScore DESC, id DESC.
    // We filter out repos the user has already swiped on.
    // Note: Users CAN see and star their own repos (self-owned repos are allowed).
    
    // For large scale, a left join / NOT EXISTS on SwipeAction can get slow,
    // but Prisma supports relational filters. We use `none` on the swipes relation.
    
    const whereClause = {
      isActive: true,
      ownerId: { not: userId }, // never show the user their own repos
      swipes: { none: { userId } },
      ...(filters.language ? { language: { equals: filters.language, mode: 'insensitive' } } : {}),
      ...(Number.isInteger(filters.minStars) && filters.minStars > 0
        ? { githubStars: { gte: filters.minStars } }
        : {})
    };

    let cursorObj = undefined;
    if (cursorId) {
      cursorObj = { id: cursorId };
    }

    return prisma.repo.findMany({
      where: whereClause,
      take: limit,
      skip: cursorObj ? 1 : 0,
      cursor: cursorObj,
      include: {
        owner: {
          select: {
            username: true,
            avatarUrl: true
          }
        }
      },
      orderBy: filters.sort === 'popular'
        ? [{ githubStars: 'desc' }, { id: 'desc' }]
        : filters.sort === 'recent'
          ? [{ createdAt: 'desc' }, { id: 'desc' }]
          : [{ visibilityScore: 'desc' }, { id: 'desc' }]
    });
  }
};

export default repoRepository;
