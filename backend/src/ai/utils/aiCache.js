/**
 * Redis-backed cache helpers for AI responses.
 * Reduces OpenAI API calls by caching deterministic outputs.
 */
const crypto = require('crypto');

let _redis = null;

function getRedis() {
  if (!_redis) {
    const Redis = require('ioredis');
    _redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT, 10) || 6379,
      lazyConnect: true,
      enableReadyCheck: false,
      maxRetriesPerRequest: 1,
    });
    _redis.on('error', () => {}); // silent — cache is best-effort
  }
  return _redis;
}

function hash(text) {
  return crypto.createHash('md5').update(text).digest('hex');
}

const TTL = {
  templateGen:     3600,       // 1 hour
  messageScore:    86400,      // 24 hours
  campaignInsights: 86400,     // 24 hours
  embedding:       604800,     // 7 days
  segment:         172800,     // 48 hours
};

/**
 * Get a cached value. Returns null on cache miss or redis error.
 * @param {string} key
 * @returns {Promise<any|null>}
 */
async function get(key) {
  try {
    const val = await getRedis().get(key);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
}

/**
 * Set a cached value with a TTL.
 * @param {string} key
 * @param {any} value
 * @param {number} ttlSeconds
 */
async function set(key, value, ttlSeconds) {
  try {
    await getRedis().setex(key, ttlSeconds, JSON.stringify(value));
  } catch {
    // Cache failures are non-fatal
  }
}

module.exports = { get, set, hash, TTL };
