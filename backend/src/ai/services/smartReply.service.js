/**
 * Smart Reply Service
 * Generates AI replies to incoming WhatsApp messages using:
 * 1. Conversation history (last 5 messages)
 * 2. Knowledge base (if available for the user)
 * Returns a reply + confidence score.
 * confidence > 0.85 → auto-send; 0.5–0.85 → human review; <0.5 → flag
 */
const { chat }   = require('../providers/openai.provider');
const { sanitize } = require('../utils/promptInjectionFilter');
const { pool }   = require('../../config/db');

/**
 * Fetch recent conversation history for a contact.
 * @param {string} phone
 * @param {number} limit
 */
async function getHistory(phone, limit = 5) {
  const [rows] = await pool.query(`
    SELECT cm.direction, cm.content, cm.sent_by, cm.created_at
    FROM conversations c
    JOIN conversation_messages cm ON cm.conversation_id = c.id
    WHERE c.phone = ?
    ORDER BY cm.created_at DESC
    LIMIT ?
  `, [phone, limit]);
  return rows.reverse();
}

/**
 * Fetch knowledge base snippets for a user (simple keyword search).
 * @param {number} userId
 * @param {string} query
 */
async function getKBContext(userId, query) {
  try {
    const [rows] = await pool.query(`
      SELECT title, content
      FROM ai_knowledge_base
      WHERE user_id = ?
        AND (title LIKE ? OR content LIKE ?)
      LIMIT 3
    `, [userId, `%${query.slice(0,30)}%`, `%${query.slice(0,30)}%`]);
    return rows.map(r => `[${r.title}]: ${r.content.slice(0, 300)}`).join('\n');
  } catch {
    return '';
  }
}

/**
 * Generate a smart reply for an incoming WhatsApp message.
 * @param {object} params
 * @param {number} params.userId
 * @param {string} params.phone       - Sender's phone number
 * @param {string} params.incomingMsg - The message they sent
 * @param {string} [params.personaName] - Bot persona name
 * @returns {Promise<{reply: string, confidence: number, action: 'auto_send'|'review'|'escalate'}>}
 */
async function generateSmartReply({ userId, phone, incomingMsg, personaName = 'Assistant' }) {
  const safeMsg = sanitize(incomingMsg, 500);

  const [history, kbContext] = await Promise.all([
    getHistory(phone),
    getKBContext(userId, safeMsg),
  ]);

  const historyText = history.length > 0
    ? history.map(m => `${m.direction === 'inbound' ? 'Student' : personaName}: ${m.content}`).join('\n')
    : 'No previous conversation.';

  const systemPrompt = `You are ${personaName}, a helpful WhatsApp assistant for an Indian educational institute.
You answer student queries about fees, batches, schedules, and admissions.
Keep replies SHORT (under 100 words). Be friendly but professional. Use simple English.
${kbContext ? `\nKnowledge base:\n${kbContext}` : ''}
If you cannot answer confidently from the knowledge base, say so and ask them to contact the institute directly.

After your reply, on a NEW LINE write exactly: CONFIDENCE: 0.XX (a number from 0.00 to 1.00)
High confidence = you gave a complete, accurate answer. Low confidence = unsure or off-topic.`;

  const userPrompt = `Conversation history:\n${historyText}\n\nStudent just sent: "${safeMsg}"\n\nWrite a reply:`;

  let reply, confidence;

  try {
    const raw = await chat({ system: systemPrompt, user: userPrompt, temperature: 0.5, maxTokens: 200 });
    const parts = raw.split(/CONFIDENCE:/i);
    reply = (parts[0] || '').trim();
    confidence = parseFloat((parts[1] || '0.5').trim());
    if (isNaN(confidence)) confidence = 0.5;
    confidence = Math.max(0, Math.min(1, confidence));
  } catch {
    reply = 'Thank you for your message. Our team will get back to you shortly.';
    confidence = 0.3;
  }

  const action = confidence > 0.85 ? 'auto_send' : confidence > 0.5 ? 'review' : 'escalate';

  return { reply, confidence, action };
}

module.exports = { generateSmartReply };
