import test from 'node:test';
import assert from 'node:assert/strict';
import errorMiddleware from '../src/middleware/error.middleware.js';

function invoke(error) {
  const res = {
    statusCode: 200,
    body: null,
    headersSent: false,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  errorMiddleware(error, { requestId: 'request-123' }, res, () => {});
  return res;
}

test('Zod validation errors return a safe 400 response', () => {
  const error = new Error('Invalid field');
  error.name = 'ZodError';
  error.issues = [{ message: 'language is required' }];
  const res = invoke(error);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'INVALID_INPUT');
  assert.equal(res.body.error.message, 'language is required');
});

test('internal errors do not leak implementation details to clients', () => {
  const res = invoke(Object.assign(new Error('database password leaked here'), { statusCode: 500 }));
  assert.equal(res.statusCode, 500);
  assert.equal(res.body.error.message, 'An unexpected error occurred.');
  assert.equal(res.body.error.requestId, 'request-123');
});
