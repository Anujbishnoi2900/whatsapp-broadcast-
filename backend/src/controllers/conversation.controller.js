const convRepo = require('../repositories/conversation.repository');

/**
 * GET /api/conversations
 * Query params: status (open|resolved|bot_handling|needs_review|needs_human), limit, offset
 */
async function list(req, res, next) {
  try {
    const status = req.query.status || null;
    const limit  = Math.min(parseInt(req.query.limit,  10) || 50, 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0,  0);

    const data = await convRepo.listConversations({ status, limit, offset });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/conversations/:id/messages
 * Query params: limit (default 50, max 200)
 */
async function getMessages(req, res, next) {
  try {
    const conversationId = parseInt(req.params.id, 10);
    if (!conversationId || isNaN(conversationId)) {
      return res.status(400).json({ error: 'Invalid conversation id' });
    }

    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const data  = await convRepo.getMessages(conversationId, limit);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/conversations/:id/reply
 * Body: { message: string }
 *
 * Sends a WhatsApp message to the conversation's phone number and saves it
 * to the conversation_messages table as an outbound 'human' message.
 */
async function reply(req, res, next) {
  try {
    const conversationId = parseInt(req.params.id, 10);
    if (!conversationId || isNaN(conversationId)) {
      return res.status(400).json({ error: 'Invalid conversation id' });
    }

    const { message } = req.body;
    if (!message || typeof message !== 'string' || message.trim() === '') {
      return res.status(400).json({ error: 'message is required and must be a non-empty string' });
    }

    // Load the conversation to get the phone number
    const conversation = await convRepo.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    // Get the WhatsApp service instance
    const whatsapp = req.app.get('whatsapp');
    if (!whatsapp) {
      return res.status(503).json({ error: 'WhatsApp service is not available' });
    }
    if (whatsapp.getStatus() !== 'ready') {
      return res.status(503).json({
        error: `WhatsApp is not ready (status: ${whatsapp.getStatus()}). Connect on the WhatsApp page first.`,
      });
    }

    // Send the message via whatsapp-web.js
    await whatsapp.sendMessage(conversation.phone, message.trim());

    // Persist the outbound message in the conversation thread
    const messageId = await convRepo.addMessage({
      conversationId,
      direction: 'outbound',
      content:   message.trim(),
      sentBy:    'human',
    });

    res.status(201).json({
      data: {
        id:              messageId,
        conversation_id: conversationId,
        direction:       'outbound',
        content:         message.trim(),
        sent_by:         'human',
        created_at:      new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/conversations/:id/status
 * Body: { status: 'open' | 'resolved' | 'needs_human' | ... }
 */
async function updateStatus(req, res, next) {
  try {
    const conversationId = parseInt(req.params.id, 10);
    if (!conversationId || isNaN(conversationId)) {
      return res.status(400).json({ error: 'Invalid conversation id' });
    }

    const allowed = ['open', 'resolved', 'bot_handling', 'needs_review', 'needs_human'];
    const { status } = req.body;
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${allowed.join(', ')}` });
    }

    await convRepo.updateStatus(conversationId, status);
    res.json({ data: { id: conversationId, status } });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getMessages, reply, updateStatus };
