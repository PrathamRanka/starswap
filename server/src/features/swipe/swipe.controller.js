import { swipeSchema } from '../../validations/swipe.schema.js';
import swipeService from './swipe.service.js';

export const handleSwipe = async (req, res, next) => {
  try {
    const parsed = swipeSchema.parse(req.body);
    const idempotencyKey = req.get('Idempotency-Key')?.trim() || null;
    if (idempotencyKey && !/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_IDEMPOTENCY_KEY', message: 'Idempotency-Key must be 1-128 characters using letters, numbers, ., _, : or -.' } });
    }
    const result = await swipeService.processSwipe(
      req.session.userId, parsed.repoId, parsed.type, req.ip,
      req.headers['user-agent'], idempotencyKey
    );
    return res.status(result.replayed ? 200 : 201).json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};
