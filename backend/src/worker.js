/**
 * worker.js — BullMQ Worker Process
 *
 * Runs SEPARATELY from the API server (different OS process).
 * Picks up jobs from the 'broadcast' queue and sends WhatsApp messages.
 *
 * ── THE BUG THAT WAS HERE (FIXED) ────────────────────────────────────────────
 * The original code had a SIMULATION branch that ran when WORKER_WHATSAPP was
 * not 'true'. Instead of throwing an error, it:
 *   1. Waited 500ms (felt like real network latency)
 *   2. Marked the message as 'sent' in the database
 *   3. Emitted broadcast:progress to the frontend showing green success
 * Result: frontend showed "10/10 sent ✅" but ZERO messages were ever sent.
 *
 * This fix removes the simulation branch entirely. If WhatsApp is not ready,
 * the job throws → BullMQ retries up to 3 times → marks as 'failed' in DB →
 * frontend shows the real failure. No more silent fake sends.
 *
 * ── WhatsApp session ownership ────────────────────────────────────────────────
 * Only ONE process must own the WhatsApp Puppeteer session at a time.
 * Default: server.js owns the session.
 *   → WORKER_WHATSAPP=false (or unset) in .env
 *   → Worker sends messages by calling WhatsApp directly via server.js
 *     through the /internal/socket-emit bridge.
 *
 * To give ownership to the worker instead:
 *   → Set WORKER_WHATSAPP=true in .env
 *   → Comment out whatsappService.init() in server.js
 *   → NEVER run both with true simultaneously — corrupts the session.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { Worker } = require('bullmq');
const { getConnection } = require('./queue/broadcastQueue');
const broadcastRepo   = require('./repositories/broadcast.repository');
const messageLogRepo  = require('./repositories/messageLog.repository');
const WhatsAppService = require('./whatsapp/WhatsAppService');
const http            = require('http');

// ── Validate required env vars ────────────────────────────────────────────────
const REQUIRED = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET', 'REDIS_HOST'];
const missing  = REQUIRED.filter((k) => !process.env[k]);
if (missing.length > 0) {
  console.error(`[Worker] Missing required env vars: ${missing.join(', ')}`);
  process.exit(1);
}

// ── Emit a Socket.IO event by calling the API server's internal bridge ────────
function emitToApiServer(event, data) {
  const body = JSON.stringify({ event, data });
  const port = parseInt(process.env.PORT, 10) || 3000;

  const req = http.request({
    hostname: '127.0.0.1',
    port,
    path:     '/internal/socket-emit',
    method:   'POST',
    headers:  {
      'Content-Type':   'application/json',
      'Content-Length': Buffer.byteLength(body),
      'x-internal-key': process.env.INTERNAL_KEY || '',
    },
  }, (res) => { res.resume(); });

  req.on('error', () => {}); // Non-fatal — server may not be running
  req.write(body);
  req.end();
}

// ── WhatsApp singleton (only when WORKER_WHATSAPP=true) ───────────────────────
let whatsappService = null;

if (process.env.WORKER_WHATSAPP === 'true') {
  console.log('[Worker] WORKER_WHATSAPP=true — worker owns the WhatsApp session.');
  console.log('[Worker] Ensure server.js is NOT also initialising WhatsApp.');

  const fakeIO = { emit: () => {} };
  whatsappService = new WhatsAppService(fakeIO);
  whatsappService.init().catch((err) => {
    console.error('[Worker] WhatsApp init error:', err.message);
  });
  console.log('[Worker] WhatsApp client initialising...');
} else {
  console.log('[Worker] WORKER_WHATSAPP=false — server.js owns the WhatsApp session.');
  console.log('[Worker] Worker will send messages by forwarding to WhatsApp via server.js.');
}

// ── Send a message — real send only, never simulate ───────────────────────────
/**
 * Sends a WhatsApp message.
 * - If WORKER_WHATSAPP=true: calls the local WhatsApp client directly.
 * - If WORKER_WHATSAPP=false: tells the API server to send it via the bridge.
 *
 * NOTE: There is NO simulation/fallback here on purpose.
 * If WhatsApp is not ready, this throws. The job then fails visibly in BullMQ,
 * is retried up to 3 times, and if still failing is marked 'failed' in the DB.
 * The frontend will show the real failure instead of a fake success.
 */
async function sendWhatsAppMessage(phone, messageText) {
  if (whatsappService) {
    // Worker owns the session — send directly
    const status = whatsappService.getStatus();
    if (status !== 'ready') {
      throw new Error(
        `WhatsApp client is not ready (status: ${status}). ` +
        `Ensure you scanned the QR code and the session is active.`
      );
    }
    return whatsappService.sendMessage(phone, messageText);
  }

  // Server owns the session — ask it to send via the internal HTTP bridge
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      event: 'worker:send_message',
      data: { phone, message: messageText },
    });
    const port = parseInt(process.env.PORT, 10) || 3000;

    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path:     '/internal/socket-emit',
      method:   'POST',
      headers:  {
        'Content-Type':   'application/json',
        'Content-Length': Buffer.byteLength(body),
        'x-internal-key': process.env.INTERNAL_KEY || '',
      },
    }, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve();
        } else {
          // API server returned an error — e.g. WhatsApp not ready on server side
          let msg = `API server rejected send request (HTTP ${res.statusCode})`;
          try {
            const parsed = JSON.parse(raw);
            if (parsed.error) msg = parsed.error;
          } catch (_) {}
          reject(new Error(msg));
        }
      });
    });

    req.on('error', (err) => {
      reject(new Error(
        `Could not reach API server to send message: ${err.message}. ` +
        `Is the API server running on port ${port}?`
      ));
    });

    req.write(body);
    req.end();
  });
}

// ── Job processor ─────────────────────────────────────────────────────────────
async function processJob(job) {
  const { broadcastId, studentId, phone, messageText } = job.data;

  console.log(
    `[Worker] Job ${job.id} | broadcast=${broadcastId} student=${studentId} phone=${phone}`
  );

  // ── REAL SEND — throws on any failure, never silently succeeds ───────────
  await sendWhatsAppMessage(phone, messageText);
  // If this throws, BullMQ catches it, retries (up to attempts=3 in queue config),
  // then calls worker.on('failed') which marks the log as 'failed' in the DB.

  // ── Only reached if message was actually sent ────────────────────────────
  await messageLogRepo.updateStatus(broadcastId, studentId, 'sent', null);
  await broadcastRepo.incrementSent(broadcastId);

  const broadcast = await broadcastRepo.findById(broadcastId);

  emitToApiServer('broadcast:progress', {
    broadcastId, studentId,
    sent:   broadcast.sent,
    failed: broadcast.failed,
    total:  broadcast.total,
  });

  if (broadcast.sent + broadcast.failed >= broadcast.total) {
    await broadcastRepo.updateStatus(broadcastId, 'completed');
    emitToApiServer('broadcast:completed', {
      broadcastId,
      sent:   broadcast.sent,
      failed: broadcast.failed,
      total:  broadcast.total,
    });
    console.log(`[Worker] Broadcast ${broadcastId} COMPLETED (${broadcast.sent} sent, ${broadcast.failed} failed)`);
  }
}

// ── BullMQ worker ─────────────────────────────────────────────────────────────
const worker = new Worker('broadcast', processJob, {
  connection:  getConnection(),
  concurrency: 1, // One message at a time — WhatsApp rate limits
});

// ── Failure handler ───────────────────────────────────────────────────────────
worker.on('failed', async (job, err) => {
  console.error(`[Worker] Job ${job?.id} failed: ${err.message}`);
  if (!job) return;

  const { broadcastId, studentId } = job.data;
  try {
    await messageLogRepo.updateStatus(broadcastId, studentId, 'failed', err.message);
    await broadcastRepo.incrementFailed(broadcastId);
    const broadcast = await broadcastRepo.findById(broadcastId);

    emitToApiServer('broadcast:progress', {
      broadcastId, studentId,
      sent: broadcast.sent, failed: broadcast.failed, total: broadcast.total,
      lastError: err.message,
    });

    if (broadcast.sent + broadcast.failed >= broadcast.total) {
      await broadcastRepo.updateStatus(broadcastId, 'completed');
      emitToApiServer('broadcast:completed', {
        broadcastId,
        sent: broadcast.sent, failed: broadcast.failed, total: broadcast.total,
      });
    }
  } catch (dbErr) {
    console.error('[Worker] Failed to update DB after job failure:', dbErr.message);
  }
});

// ── Deduplicated error logger ─────────────────────────────────────────────────
const _lastErrorLog = new Map();

function logWorkerError(err) {
  const code    = err.code || 'UNKNOWN';
  let   message = err.message;
  if ((!message || message.trim() === '') && Array.isArray(err.errors)) {
    message = err.errors.map((e) => e.message || String(e)).join(' | ');
  }
  if (!message || message.trim() === '') message = `${err.name || 'Error'} (no message)`;

  const isRedisError = code === 'ECONNREFUSED' ||
    message.includes('Connection is closed') || message.includes('ECONNREFUSED');

  const dedupeKey = isRedisError ? 'REDIS_DOWN' : `${code}::${message.substring(0, 60)}`;
  const now       = Date.now();
  if (now - (_lastErrorLog.get(dedupeKey) || 0) < 15000) return;
  _lastErrorLog.set(dedupeKey, now);
  if (_lastErrorLog.size > 20) {
    const oldest = [..._lastErrorLog.entries()].sort((a, b) => a[1] - b[1])[0];
    _lastErrorLog.delete(oldest[0]);
  }

  if (isRedisError) {
    console.error(
      `[Worker] Redis unavailable (${process.env.REDIS_HOST}:${process.env.REDIS_PORT || 6379}). ` +
      'Retrying. Start Redis to process jobs.'
    );
  } else {
    console.error(`[Worker] Error [${code}]: ${message}`);
  }
}

worker.on('error', logWorkerError);

// ── Graceful shutdown ─────────────────────────────────────────────────────────
async function shutdown(signal) {
  console.log(`\n[Worker] ${signal} — shutting down...`);
  try { await worker.close(); } catch (e) { console.error('[Worker] Close error:', e.message); }
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
process.on('unhandledRejection', (r) => console.error('[Worker] Unhandled rejection:', r));
process.on('uncaughtException', (e) => console.error('[Worker] Uncaught exception:', e.message));

console.log('[Worker] BullMQ worker started. Waiting for jobs...');
