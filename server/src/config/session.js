import session from 'express-session';
import { RedisStore } from 'connect-redis';
import { randomUUID } from 'node:crypto';
import redisClient from './redis.js';

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET must contain at least 32 characters.');
}

const isProduction = process.env.NODE_ENV === 'production';
export const SESSION_COOKIE_NAME = isProduction ? '__Host-starswap.sid' : 'starswap.sid';

const redisStore = new RedisStore({
  client: redisClient,
  prefix: 'sess:'
});

const sessionConfig = session({
  name: SESSION_COOKIE_NAME,
  store: redisStore,
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  proxy: isProduction,
  genid: () => randomUUID(),
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 7
  }
});

export default sessionConfig;
