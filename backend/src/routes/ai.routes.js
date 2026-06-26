/**
 * AI Routes — /api/ai/*
 */
const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const rateLimit = require('express-rate-limit');
const ctrl = require('../controllers/ai.controller');

const router = express.Router();

// AI-specific rate limiter (stricter than global)
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,     // 1 minute
  max: 20,
  message: { error: 'Too many AI requests. Please slow down.' },
  standardHeaders: true, legacyHeaders: false,
});

router.use(authenticate);
router.use(aiLimiter);

// Template generation
router.post('/templates/generate', ctrl.generateTemplatesHandler);

// Message scoring (free, no limit)
router.post('/messages/score', ctrl.scoreMessageHandler);

// Campaign insights
router.get('/analytics/insights', ctrl.getCampaignInsightsHandler);

// Inbox / Conversations
router.get('/conversations',                   ctrl.listConversationsHandler);
router.get('/conversations/:id/messages',      ctrl.getConversationMessagesHandler);
router.post('/conversations/:id/resolve',      ctrl.resolveConversationHandler);
router.post('/conversations/:id/human-reply',  ctrl.sendHumanReplyHandler);

// Knowledge Base
router.get('/knowledge',        ctrl.listKnowledgeBaseHandler);
router.post('/knowledge',       ctrl.addKnowledgeHandler);
router.delete('/knowledge/:id', ctrl.deleteKnowledgeHandler);

// Contact Segmentation
router.get('/segments',              ctrl.getSegmentsHandler);
router.post('/segments/trigger',     ctrl.triggerSegmentationHandler);

// Usage
router.get('/usage', ctrl.getUsageHandler);

module.exports = router;
