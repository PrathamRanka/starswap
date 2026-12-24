import { get, post, patch } from './client';
import { FeedItem } from '../types/api';

export interface FeedFilters {
  language?: string;
  minStars?: number;
  sort?: 'trending' | 'popular' | 'recent' | 'personalized';
}

export const repositoryApi = {
  submitRepo: (data: { githubRepoId: string; pitch?: string }) => 
    post<{ repositoryId: string }>('/repository', data),
    
  updatePitch: (data: { githubRepoId: string; pitch?: string }) => 
    patch<{ repositoryId: string }>('/repository/pitch', data),
    
  syncRepo: (id: string) => 
    post<{ stars: number; syncedAt: string }>(`/repository/${id}/sync`),
    
  getFeed: (cursor?: string, limit: number = 20, filters: FeedFilters = {}) => {
    const params = new URLSearchParams();
    if (cursor) params.append('cursor', cursor);
    if (limit) params.append('limit', limit.toString());
    if (filters.language?.trim()) params.append('language', filters.language.trim());
    if (filters.minStars && filters.minStars > 0) params.append('minStars', String(filters.minStars));
    if (filters.sort) params.append('sort', filters.sort);
    
    return get<FeedItem[]>(`/repository/feed?${params.toString()}`);
  }
};
