import redis from '../config/redis.js';

const INCREMENT_WITH_TTL = `
  local current = redis.call('INCR', KEYS[1])
  if current == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
  end
  local ttl = redis.call('TTL', KEYS[1])
  return { current, ttl }
`;

export function createRateLimitMiddleware(client, { limit = 30, windowSeconds = 60, keyPrefix = 'rate' } = {}) {
  return async function redisRateLimit(req, res, next) {
    try {
      const identity = req.session?.userId || req.ip || 'unknown';
      const key = `${keyPrefix}:${identity}`;
      const [current, ttl] = await client.eval(INCREMENT_WITH_TTL, {
        keys: [key],
        arguments: [String(windowSeconds)]
      });

      res.setHeader('RateLimit-Limit', String(limit));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, limit - Number(current))));
      res.setHeader('RateLimit-Reset', String(Math.max(0, Number(ttl))));

      if (Number(current) > limit) {
        return res.status(429).json({
          success: false,
          error: { code: 'RATE_LIMITED', message: 'Too many requests. Please retry later.' }
        });
      }
      return next();
    } catch (error) {
      // Do not silently bypass abuse controls when Redis is unavailable.
      return next(Object.assign(new Error('Rate limiting is temporarily unavailable.'), {
        statusCode: 503,
        code: 'RATE_LIMIT_UNAVAILABLE',
        cause: error
      }));
    }
  };
}

export default (limit = 30, windowSeconds = 60) =>
  createRateLimitMiddleware(redis, { limit, windowSeconds });
