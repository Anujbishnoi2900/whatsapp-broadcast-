/**
 * Conversation Repository
 * DB access for conversations and conversation_messages tables.
 */
const { pool } = require('../config/db');

async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM conversations WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

async function findOrCreateConversation(phone, studentId = null) {
  const [rows] = await pool.query('SELECT * FROM conversations WHERE phone = ?', [phone]);
  if (rows[0]) return rows[0];
  const [result] = await pool.query(
    'INSERT INTO conversations (phone, student_id, status, last_message_at) VALUES (?, ?, "open", NOW())',
    [phone, studentId]
  );
  const [newRows] = await pool.query('SELECT * FROM conversations WHERE id = ?', [result.insertId]);
  return newRows[0];
}

async function listConversations({ status = null, limit = 50, offset = 0 } = {}) {
  let sql = `
    SELECT c.*, s.name AS student_name,
      (SELECT content FROM conversation_messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) AS last_message,
      (SELECT COUNT(*) FROM conversation_messages WHERE conversation_id = c.id AND direction = 'inbound'
         AND created_at > IFNULL((SELECT MAX(created_at) FROM conversation_messages WHERE conversation_id = c.id AND sent_by != 'student'),0)
      ) AS unread_count
    FROM conversations c
    LEFT JOIN students s ON s.id = c.student_id
  `;
  const params = [];
  if (status) { sql += ' WHERE c.status = ?'; params.push(status); }
  sql += ' ORDER BY c.last_message_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function getMessages(conversationId, limit = 50) {
  const [rows] = await pool.query(`
    SELECT * FROM conversation_messages
    WHERE conversation_id = ?
    ORDER BY created_at ASC LIMIT ?
  `, [conversationId, limit]);
  return rows;
}

async function addMessage({ conversationId, direction, content, sentBy, aiConfidence = null, leadScore = null, leadIntent = null }) {
  const [result] = await pool.query(`
    INSERT INTO conversation_messages (conversation_id, direction, content, sent_by, ai_confidence, lead_score, lead_intent)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [conversationId, direction, content, sentBy, aiConfidence, leadScore, leadIntent]);
  await pool.query('UPDATE conversations SET last_message_at = NOW() WHERE id = ?', [conversationId]);
  return result.insertId;
}

async function updateStatus(conversationId, status) {
  await pool.query('UPDATE conversations SET status = ? WHERE id = ?', [status, conversationId]);
}

async function countByStatus() {
  const [rows] = await pool.query(`
    SELECT status, COUNT(*) AS count FROM conversations GROUP BY status
  `);
  return rows;
}

module.exports = {
  findById,
  findOrCreateConversation,
  listConversations,
  getMessages,
  addMessage,
  updateStatus,
  countByStatus,
};
