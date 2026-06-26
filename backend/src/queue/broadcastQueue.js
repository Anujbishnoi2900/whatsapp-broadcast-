const { Queue } = require('bullmq');

/**
 * Build the Redis connection config from environment variables.
 *
 * Key settings that prevent log spam when Redis is down:
 *   - retryStrategy: exponential backoff capped at 10s, max 0 retries per
 *     request so commands fail fast instead of queuing forever.
 *   - enableReadyCheck: false — don't fire an error just because Redis isn't
 *     ready yet; let the retry strategy handle reconnection silently.
 *   - maxRetriesPerRequest: null — required by BullMQ (disables per-command
 *     retry limit so BullMQ controls retry behaviour itself).
 *   - reconnectOnError: always return true so ioredis reconnects on any error.
 *
 * @returns {object} ioredis-compatible connection options
 */
function getConnection() {
  return {
    host:               process.env.REDIS_HOST || 'localhost',
    port:               parseInt(process.env.REDIS_PORT, 10) || 6379,
    maxRetriesPerRequest: null,   // required by BullMQ
    enableReadyCheck:   false,    // don't spam errors on startup
    lazyConnect:        true,     // don't connect until first command
    retryStrategy(times) {
      // Exponential backoff: 500ms, 1s, 2s, 4s … capped at 30s
      // This dramatically reduces the frequency of error events when Redis is down.
      const delay = Math.min(500 * Math.pow(2, times - 1), 30000);
      return delay;
    },
    reconnectOnError() {
      return true; // reconnect on any error
    },
  };
}

/** @type {import('bullmq').Queue|null} */
let _queue = null;

/**
 * Return the singleton BullMQ Queue instance, creating it on first call.
 * Lazy creation ensures process.env is populated before the Queue connects.
 * @returns {import('bullmq').Queue}
 */
function getBroadcastQueue() {
  if (!_queue) {
    _queue = new Queue('broadcast', {
      connection: getConnection(),
      defaultJobOptions: {
        attempts:         3,
        backoff:          { type: 'fixed', delay: 5000 },
        delay:            3000,
        removeOnComplete: 100,
        removeOnFail:     200,
      },
    });
  }
  return _queue;
}

module.exports = { getBroadcastQueue, getConnection };
