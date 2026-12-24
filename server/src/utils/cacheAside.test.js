import test from 'node:test';
import assert from 'node:assert/strict';
import { getOrLoadWithStampedeProtection } from './cacheAside.js';

function createRedis() {
  const values = new Map();
  return {
    values,
    async get(key) { return values.has(key) ? values.get(key) : null; },
    async set(key, value, options = {}) {
      if (options.NX && values.has(key)) return null;
      values.set(key, value);
      return 'OK';
    },
    async eval(_script, { keys, arguments: args }) {
      if (values.get(keys[0]) === args[0]) values.delete(keys[0]);
      return 1;
    }
  };
}

test('cache hit skips the database loader', async () => {
  const redis = createRedis();
  redis.values.set('feed:one', JSON.stringify([{ id: 'repo-1' }]));
  let loads = 0;
  const result = await getOrLoadWithStampedeProtection({
    redis, key: 'feed:one', load: async () => { loads += 1; return []; }
  });
  assert.deepEqual(result, [{ id: 'repo-1' }]);
  assert.equal(loads, 0);
});

test('cache miss loads once and caches even an empty result', async () => {
  const redis = createRedis();
  let loads = 0;
  const result = await getOrLoadWithStampedeProtection({
    redis, key: 'feed:empty', random: () => 0,
    load: async () => { loads += 1; return []; }
  });
  assert.deepEqual(result, []);
  assert.equal(loads, 1);
  assert.equal(await redis.get('feed:empty'), '[]');
});

test('Redis failure falls back to the loader', async () => {
  const redis = {
    async get() { throw new Error('redis down'); },
    async set() { throw new Error('redis down'); }
  };
  const result = await getOrLoadWithStampedeProtection({
    redis, key: 'feed:redis-down', load: async () => ['from-db']
  });
  assert.deepEqual(result, ['from-db']);
});
