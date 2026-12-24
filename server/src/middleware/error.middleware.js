import logger from '../utils/logger.js';

const errorMiddleware = (err, req, res, _next) => {
  const isValidationError = err.name === 'ZodError';
  const statusCode = Number(err.statusCode || err.status || (isValidationError ? 400 : err.code === 'P2002' ? 409 : 500));
  const safeStatus = statusCode >= 400 && statusCode < 600 ? statusCode : 500;
  const isServerError = safeStatus >= 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = isServerError ? 'An unexpected error occurred.' : (err.message || 'Request failed.');

  if (err.name === 'ZodError') {
    code = 'INVALID_INPUT';
    message = err.issues?.[0]?.message || err.errors?.[0]?.message || 'Validation failed.';
  } else if (err.code === 'P2002') {
    code = 'RESOURCE_CONFLICT';
    message = 'A resource with these details already exists.';
  } else if (safeStatus === 401) {
    code = 'UNAUTHENTICATED';
    message = 'Authentication is required.';
  } else if (safeStatus === 429) {
    code = 'RATE_LIMITED';
  }

  logger.error('Request failed', {
    requestId: req.requestId,
    statusCode: safeStatus,
    code,
    error: err.message,
    stack: isServerError ? err.stack : undefined
  });

  if (res.headersSent) return;
  return res.status(safeStatus).json({
    success: false,
    error: { code, message, requestId: req.requestId }
  });
};

export default errorMiddleware;
