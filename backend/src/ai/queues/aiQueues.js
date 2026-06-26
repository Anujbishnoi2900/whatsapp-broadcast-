/**
 * BullMQ queues for AI processing.
 * All AI work runs through these queues — never inline in request handlers.
 */
const { Queue } = require('bullmq');

function getConn() {
  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    retryStrategy(times) {
      return Math.min(500 * Math.pow(2, times - 1), 30000);
    },
  };
}

let _replyQ, _leadQ, _segmentQ;

function getAiReplyQueue() {
  if (!_replyQ) {
    _replyQ = new Queue('ai-reply', {
      connection: getConn(),
      defaultJobOptions: { attempts: 2, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 50, removeOnFail: 100 },
    });
  }
  return _replyQ;
}

function getLeadScoringQueue() {
  if (!_leadQ) {
    _leadQ = new Queue('ai-lead-scoring', {
      connection: getConn(),
      defaultJobOptions: { attempts: 3, backoff: { type: 'fixed', delay: 3000 }, removeOnComplete: 100, removeOnFail: 200 },
    });
  }
  return _leadQ;
}

function getSegmentationQueue() {
  if (!_segmentQ) {
    _segmentQ = new Queue('ai-segmentation', {
      connection: getConn(),
      defaultJobOptions: { attempts: 1, removeOnComplete: 5 },
    });
  }
  return _segmentQ;
}

module.exports = { getAiReplyQueue, getLeadScoringQueue, getSegmentationQueue, getConn };
