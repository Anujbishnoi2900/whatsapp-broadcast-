/**
 * AI Reply Worker
 * Processes incoming WhatsApp messages and generates smart replies.
 * Runs as a separate process: node src/ai/workers/aiReplyWorker.js
 */
require('dotenv').config();

const { Worker } = require('bullmq');
const { getConn } = require('../queues/aiQueues');
const { generateSmartReply } = require('../services/smartReply.service');
const { scoreLead } = require('../services/leadScoring.service');
const { pool } = require('../../config/db');
const http = require('http');

function emitToApi(event, data) {
  if (process.env.DISABLE_SOCKET_EMIT === 'true') return;
  const body = JSON.stringify({ event, data });
  const port = parseInt(process.env.PORT, 10) || 3000;
  const req = http.request({
    hostname: '127.0.0.1', port,
    path: '/internal/socket-emit', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'x-internal-key': process.env.INTERNAL_KEY || 'worker-internal' },
  }, (res) => res.resume());
  req.on('error', () => {});
  req.write(body); req.end();
}

async function processIncomingMessage(job) {
  const { userId, phone, studentId, incomingMsg, conversationId } = job.data;

  console.log(`[AIReplyWorker] Job ${job.id} | phone=${phone} | msg="${incomingMsg.slice(0,50)}"`);

  // 1. Generate smart reply
  const { reply, confidence, action } = await generateSmartReply({
    userId, phone, incomingMsg,
    personaName: process.env.BOT_PERSONA_NAME || 'Institute Assistant',
  });

  // 2. Score as lead
  const leadScore = await scoreLead(incomingMsg);

  // 3. Save AI reply as pending in conversation_messages
  await pool.query(`
    INSERT INTO conversation_messages (conversation_id, direction, content, sent_by, ai_confidence, lead_score, lead_intent, created_at)
    VALUES (?, 'outbound', ?, 'bot', ?, ?, ?, NOW())
  `, [conversationId, reply, confidence, leadScore.score, leadScore.intent]);

  // 4. Update conversation status
  const newStatus = action === 'auto_send' ? 'bot_handling' : action === 'review' ? 'needs_review' : 'needs_human';
  await pool.query(`
    UPDATE conversations SET status = ?, ai_confidence = ?, last_message_at = NOW() WHERE id = ?
  `, [newStatus, confidence, conversationId]);

  // 5. Emit real-time event
  emitToApi('conversation:updated', { conversationId, phone, studentId, action, confidence, leadScore });

  // 6. Alert for hot leads
  if (leadScore.score >= 80) {
    emitToApi('lead:hot', { conversationId, phone, studentId, score: leadScore.score, summary: leadScore.summary });
  }

  // 7. Auto-send if confidence is high enough
  if (action === 'auto_send') {
    // The WhatsApp send is triggered back in the main server process via socket event
    // This keeps WhatsApp client in one process only
    emitToApi('ai:auto_reply', { phone, message: reply, conversationId });
  }

  return { action, confidence, leadScore };
}

const worker = new Worker('ai-reply', processIncomingMessage, {
  connection: getConn(),
  concurrency: 5,
});

worker.on('failed', (job, err) => {
  console.error(`[AIReplyWorker] Job ${job?.id} failed:`, err.message);
});

const _errs = new Map();
worker.on('error', (err) => {
  const key = err.code || err.message?.slice(0, 40) || 'UNKNOWN';
  const last = _errs.get(key) || 0;
  if (Date.now() - last < 15000) return;
  _errs.set(key, Date.now());
  console.error('[AIReplyWorker] Worker error:', err.message);
});

async function shutdown(sig) {
  console.log(`[AIReplyWorker] ${sig} — closing`);
  await worker.close();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

console.log('[AIReplyWorker] Started. Waiting for incoming message jobs...');
