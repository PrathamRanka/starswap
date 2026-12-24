import cron from 'node-cron';
import prisma from '../config/prisma.js';
import githubClient from '../utils/githubClient.js';
import logger from '../utils/logger.js';
import { withDistributedLease } from '../utils/distributedLease.js';

export default function startGithubSyncJob() {
  cron.schedule('*/5 * * * *', async () => {
    await withDistributedLease('job:github-sync', async () => {
      const repos = await prisma.repo.findMany({
        where: { isActive: true }, take: 10, orderBy: { updatedAt: 'asc' }
      });
      for (const repo of repos) {
        try {
          const response = await githubClient.get(`/repos/${repo.githubId}`);
          const stars = response.data.stargazers_count;
          if (stars !== repo.githubStars) {
            await prisma.repo.update({ where: { id: repo.id }, data: { githubStars: stars } });
            logger.info('Repository stars synchronized', { repoId: repo.id, previous: repo.githubStars, current: stars });
          }
        } catch (error) {
          logger.error('Repository GitHub sync failed', { repoId: repo.id, error: error.message });
        }
      }
    }, { ttlMs: 5 * 60_000 });
  }, { noOverlap: true });
}
