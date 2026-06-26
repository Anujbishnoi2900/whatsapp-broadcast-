/**
 * Segmentation Worker
 * Runs nightly contact segmentation.
 * Can be triggered manually: node src/ai/workers/segmentationWorker.js
 */
require('dotenv').config();

const { Worker } = require('bullmq');
const { getConn } = require('../queues/aiQueues');
const { runSegmentation } = require('../services/segmentation.service');

async function processSegmentation(job) {
  console.log(`[SegmentWorker] Starting segmentation job ${job.id}`);
  const processed = await runSegmentation();
  console.log(`[SegmentWorker] Segmented ${processed} contacts`);
  return { processed };
}

const worker = new Worker('ai-segmentation', processSegmentation, {
  connection: getConn(),
  concurrency: 1,
});

worker.on('completed', (job, result) => {
  console.log(`[SegmentWorker] Done — ${result.processed} contacts updated`);
});
worker.on('failed', (job, err) => {
  console.error(`[SegmentWorker] Failed:`, err.message);
});

async function shutdown(sig) {
  console.log(`[SegmentWorker] ${sig}`);
  await worker.close();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// Also support running as a one-shot script
if (require.main === module && process.argv.includes('--run-once')) {
  runSegmentation().then((n) => {
    console.log(`[SegmentWorker] One-shot: ${n} contacts segmented`);
    process.exit(0);
  }).catch((err) => {
    console.error('[SegmentWorker] One-shot error:', err.message);
    process.exit(1);
  });
} else {
  console.log('[SegmentWorker] Started. Waiting for segmentation jobs...');
}
