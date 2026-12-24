const leaderboardRepository = {

  async findUsersByIds(prisma, userIds) {
    return prisma.user.findMany({
      where: { id: { in: userIds }, isBlocked: false, trustScore: { gt: 0 } },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        leaderboardScore: true
      }
    })
  },

  async findTopUsers(prisma, limit) {
    return prisma.user.findMany({
      where: { isBlocked: false, trustScore: { gt: 0 } },
      select: { id: true, username: true, avatarUrl: true, leaderboardScore: true },
      orderBy: [{ leaderboardScore: 'desc' }, { id: 'desc' }],
      take: limit
    });
  },

  async findUserRankFromDatabase(prisma, userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, leaderboardScore: true, isBlocked: true, trustScore: true }
    });
    if (!user || user.isBlocked || user.trustScore <= 0) return null;
    const ahead = await prisma.user.count({
      where: {
        isBlocked: false,
        trustScore: { gt: 0 },
        OR: [
          { leaderboardScore: { gt: user.leaderboardScore } },
          { leaderboardScore: user.leaderboardScore, id: { gt: userId } }
        ]
      }
    });
    return ahead + 1;
  },

  async findAllUsersForRecalc(prisma) {
    return prisma.user.findMany({
      select: {
        id: true,
        leaderboardScore: true
      }
    })
  }

}

export default leaderboardRepository