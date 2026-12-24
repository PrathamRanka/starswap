import crypto from 'node:crypto';

const getSecretKey = () => {
  const secret = process.env.ENCRYPTION_KEY || process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('Set ENCRYPTION_KEY or a SESSION_SECRET of at least 32 characters.');
  }
  return crypto.createHash('sha256').update(secret).digest();
};

const ALGORITHM = 'aes-256-gcm';

export function encrypt(text) {
  if (!text) return text;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, getSecretKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv.toString('hex'), authTag.toString('hex'), encrypted.toString('hex')].join(':');
}

export function decrypt(value) {
  if (!value) return value;
  // Legacy plaintext GitHub tokens are still readable so users can re-authenticate
  // and replace them with encrypted tokens during the next successful OAuth login.
  if (!value.includes(':')) return value;

  try {
    const [ivHex, authTagHex, encryptedHex] = value.split(':');
    if (!ivHex || !authTagHex || !encryptedHex) return null;
    const decipher = crypto.createDecipheriv(ALGORITHM, getSecretKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedHex, 'hex')),
      decipher.final()
    ]).toString('utf8');
  } catch (error) {
    console.error('[crypto] Token decryption failed:', error.message);
    return null;
  }
}
