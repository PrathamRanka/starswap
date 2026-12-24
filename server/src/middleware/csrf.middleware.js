const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function createOriginGuard(allowedOrigins) {
  const allowlist = new Set(allowedOrigins);
  return function originGuard(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.get('origin');
    const fetchSite = req.get('sec-fetch-site');
    // Non-browser clients may omit Origin. Browser requests include it for
    // cross-origin state-changing fetches, which must match our exact allowlist.
    if (fetchSite === 'cross-site' || (origin && !allowlist.has(origin))) {
      return res.status(403).json({
        success: false,
        error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Request origin is not allowed.' }
      });
    }
    next();
  };
}
