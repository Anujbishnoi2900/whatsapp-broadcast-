/**
 * AI Controller
 * Handles all /api/ai/* routes.
 */
const { generateTemplates }  = require('../ai/services/templateGeneration.service');
const { scoreMessage }       = require('../ai/services/messageScoring.service');
const { generateInsights }   = require('../ai/services/campaignAnalytics.service');
const { generateSmartReply } = require('../ai/services/smartReply.service');
const conversationRepo       = require('../repositories/conversation.repository');
const aiUsageRepo            = require('../repositories/aiUsage.repository');
const { getAiReplyQueue, getLeadScoringQueue, getSegmentationQueue } = require('../ai/queues/aiQueues');
const { pool }               = require('../config/db');

// ── Template Generation ────────────────────────────────────────────────────

async function generateTemplatesHandler(req, res, next) {
  try {
    const { goal, tone = 'formal', language = 'english', context = '' } = req.body;
    if (!goal) return res.status(400).json({ error: 'goal is required' });

    // Check plan limit
    const limitCheck = await aiUsageRepo.checkLimit(req.userId, 'templateGen');
    if (!limitCheck.allowed) {
      return res.status(429).json({
        error: `Template generation limit reached for your ${limitCheck.plan} plan (${limitCheck.used}/${limitCheck.limit} this month). Upgrade to generate more.`,
        upgrade: true,
      });
    }

    const start     = Date.now();
    const templates = await generateTemplates({ goal, tone, language, context });
    await aiUsageRepo.incrementGenCount(req.userId);
    await aiUsageRepo.logAudit({ userId: req.userId, feature: 'template_gen', latencyMs: Date.now() - start });

    res.json({ data: templates });
  } catch (err) { next(err); }
}

// ── Message Scoring ───────────────────────────────────────────────────────

async function scoreMessageHandler(req, res, next) {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'text is required' });
    const result = scoreMessage(text);
    res.json({ data: result });
  } catch (err) { next(err); }
}

// ── Campaign Insights ────────────────────────────────────────────────────

async function getCampaignInsightsHandler(req, res, next) {
  try {
    // Check plan limit
    const limitCheck = await aiUsageRepo.checkLimit(req.userId, 'analysis');
    if (!limitCheck.allowed) {
      return res.status(429).json({ error: `Analysis limit reached for ${limitCheck.plan} plan.`, upgrade: true });
    }
    const start   = Date.now();
    const insights = await generateInsights(req.userId);
    await aiUsageRepo.logAudit({ userId: req.userId, feature: 'campaign_insights', latencyMs: Date.now() - start });
    res.json({ data: insights });
  } catch (err) { next(err); }
}

// ── Conversations (Inbox) ────────────────────────────────────────────────

async function listConversationsHandler(req, res, next) {
  try {
    const { status, limit = 50, offset = 0 } = req.query;
    const conversations = await conversationRepo.listConversations({
      status: status || null,
      limit: parseInt(limit), offset: parseInt(offset),
    });
    const counts = await conversationRepo.countByStatus();
    res.json({ data: conversations, counts });
  } catch (err) { next(err); }
}

async function getConversationMessagesHandler(req, res, next) {
  try {
    const messages = await conversationRepo.getMessages(parseInt(req.params.id));
    res.json({ data: messages });
  } catch (err) { next(err); }
}

async function resolveConversationHandler(req, res, next) {
  try {
    await conversationRepo.updateStatus(parseInt(req.params.id), 'resolved');
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function sendHumanReplyHandler(req, res, next) {
  try {
    const { message } = req.body;
    const convId = parseInt(req.params.id);
    if (!message) return res.status(400).json({ error: 'message is required' });

    // Get conversation to find phone number
    const [rows] = await pool.query('SELECT * FROM conversations WHERE id = ?', [convId]);
    if (!rows[0]) return res.status(404).json({ error: 'Conversation not found' });

    // Store message
    await conversationRepo.addMessage({ conversationId: convId, direction: 'outbound', content: message, sentBy: 'human' });
    await conversationRepo.updateStatus(convId, 'resolved');

    // Trigger WhatsApp send via internal API
    const io = req.app.get('io');
    if (io) {
      io.emit('ai:auto_reply', { phone: rows[0].phone, message, conversationId: convId });
    }

    res.json({ ok: true });
  } catch (err) { next(err); }
}

// ── Knowledge Base ───────────────────────────────────────────────────────

async function listKnowledgeBaseHandler(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, title, doc_type, created_at, LEFT(content, 200) AS preview FROM ai_knowledge_base WHERE user_id = ? ORDER BY created_at DESC',
      [req.userId]
    );
    res.json({ data: rows });
  } catch (err) { next(err); }
}

async function addKnowledgeHandler(req, res, next) {
  try {
    const { title, content, doc_type = 'general' } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'title and content are required' });
    const [result] = await pool.query(
      'INSERT INTO ai_knowledge_base (user_id, title, content, doc_type) VALUES (?, ?, ?, ?)',
      [req.userId, title, content.slice(0, 10000), doc_type]
    );
    res.status(201).json({ data: { id: result.insertId, title, doc_type } });
  } catch (err) { next(err); }
}

async function deleteKnowledgeHandler(req, res, next) {
  try {
    await pool.query('DELETE FROM ai_knowledge_base WHERE id = ? AND user_id = ?', [req.params.id, req.userId]);
    res.json({ ok: true });
  } catch (err) { next(err); }
}

// ── Segmentation ────────────────────────────────────────────────────────

async function getSegmentsHandler(req, res, next) {
  try {
    const [rows] = await pool.query(`
      SELECT s.id, s.name, s.phone, b.name AS batch_name,
        cs.segment, cs.engagement_score, cs.delivery_rate, cs.reply_rate, cs.risk_score, cs.last_calculated
      FROM students s
      LEFT JOIN contact_segments cs ON cs.student_id = s.id
      LEFT JOIN batches b ON b.id = s.batch_id
      WHERE s.deleted_at IS NULL
      ORDER BY cs.engagement_score DESC
    `);
    res.json({ data: rows });
  } catch (err) { next(err); }
}

async function triggerSegmentationHandler(req, res, next) {
  try {
    const q = getSegmentationQueue();
    await q.add('segment-all', {}, { jobId: `seg-${Date.now()}` });
    res.json({ ok: true, message: 'Segmentation job queued' });
  } catch (err) { next(err); }
}

// ── AI Usage / Plan info ────────────────────────────────────────────────

async function getUsageHandler(req, res, next) {
  try {
    const usage = await aiUsageRepo.getOrCreate(req.userId);
    res.json({ data: usage, limits: aiUsageRepo.PLAN_LIMITS[usage.plan] });
  } catch (err) { next(err); }
}

module.exports = {
  generateTemplatesHandler, scoreMessageHandler, getCampaignInsightsHandler,
  listConversationsHandler, getConversationMessagesHandler, resolveConversationHandler, sendHumanReplyHandler,
  listKnowledgeBaseHandler, addKnowledgeHandler, deleteKnowledgeHandler,
  getSegmentsHandler, triggerSegmentationHandler, getUsageHandler,
};
