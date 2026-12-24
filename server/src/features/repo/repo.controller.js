import repoService from './repo.service.js';
import { submitRepoSchema, updatePitchSchema } from '../../validations/repo.schema.js';

export const submitRepo = async (req, res, next) => {
  try {
    const parsed = submitRepoSchema.parse(req.body);

    const result = await repoService.submitRepository(
      req.session.userId,
      parsed.githubRepoId,
      parsed.pitch
    );

    res.json({ success: true, data: { repositoryId: result.id } });
  } catch (err) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: err.issues?.[0]?.message || err.errors?.[0]?.message || 'Validation failed.' } });
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, error: { code: 'HTTP_ERROR', message: err.message } });
    }
    next(err);
  }
};

export const updatePitch = async (req, res, next) => {
  try {
    const parsed = updatePitchSchema.parse(req.body);

    const result = await repoService.updatePitch(
      req.session.userId,
      parsed.githubRepoId,
      parsed.pitch
    );

    res.json({ success: true, data: { repositoryId: result.id } });
  } catch (err) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: err.errors[0].message } });
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, error: { code: 'HTTP_ERROR', message: err.message } });
    }
    next(err);
  }
};

export const syncRepo = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await repoService.syncRepository(id);
    res.json({ success: true, data: result });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, error: { code: 'HTTP_ERROR', message: err.message } });
    }
    next(err);
  }
};

export const getFeed = async (req, res, next) => {
  try {
    const limitValue = Number(req.query.limit ?? 10);
    const minStarsValue = Number(req.query.minStars ?? 0);
    if (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 20) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_LIMIT', message: 'limit must be an integer between 1 and 20.' } });
    }
    if (!Number.isInteger(minStarsValue) || minStarsValue < 0) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_MIN_STARS', message: 'minStars must be a non-negative integer.' } });
    }
    const sort = req.query.sort || 'trending';
    if (!['trending', 'popular', 'recent', 'personalized'].includes(sort)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_SORT', message: 'sort must be trending, popular, or recent.' } });
    }
    const language = typeof req.query.language === 'string' ? req.query.language.trim().slice(0, 40) : '';
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
    const validCursor = sort === 'personalized'
      ? /^p:(0|[1-9][0-9]*)$/.test(cursor || '')
      : /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cursor || '');
    if (cursor && !validCursor) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_CURSOR', message: 'cursor is invalid for the selected feed sort.' } });
    }
    const filters = { language, minStars: minStarsValue, sort };
    const result = await repoService.generateFeed(req.session.userId, cursor, limitValue, filters);

    res.json({
      success: true,
      data: result.feed,
      meta: {
        nextCursor: result.nextCursor
      }
    });
  } catch (err) {
    next(err);
  }
};
