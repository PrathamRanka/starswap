import test from 'node:test';
import assert from 'node:assert/strict';
import { encrypt, decrypt } from '../src/utils/crypto.js';

test('encrypts and decrypts a GitHub token', () => {
  process.env.SESSION_SECRET = 'test-session-secret-with-more-than-32-characters';
  const token = 'gho_test_access_token';
  const encrypted = encrypt(token);
  assert.notEqual(encrypted, token);
  assert.equal(decrypt(encrypted), token);
});

test('authenticated encryption rejects tampered ciphertext', () => {
  process.env.SESSION_SECRET = 'test-session-secret-with-more-than-32-characters';
  const encrypted = encrypt('sensitive-token');
  const [iv, tag, payload] = encrypted.split(':');
  const changed = `${iv}:${tag}:${payload[0] === '0' ? '1' : '0'}${payload.slice(1)}`;
  assert.equal(decrypt(changed), null);
});
