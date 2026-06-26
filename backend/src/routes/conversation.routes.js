const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const {
  list,
  getMessages,
  reply,
  updateStatus,
} = require('../controllers/conversation.controller');

const router = Router();

// All conversation endpoints require authentication
router.use(authenticate);

// GET  /api/conversations                  — list conversations (with unread counts)
router.get('/',                    list);

// GET  /api/conversations/:id/messages     — get messages for one conversation
router.get('/:id/messages',        getMessages);

// POST /api/conversations/:id/reply        — send a reply via WhatsApp
router.post('/:id/reply',          reply);

// PATCH /api/conversations/:id/status      — mark resolved / needs_human / etc.
router.patch('/:id/status',        updateStatus);

module.exports = router;
