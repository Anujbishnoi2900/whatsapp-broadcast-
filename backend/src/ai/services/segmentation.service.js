/**
 * AI Contact Segmentation
 * Runs nightly to classify contacts into engagement segments.
 * Pure math — no LLM API cost.
 */
const { pool } = require('../../config/db');

/**
 * Calculate engagement score for a student based on message history.
 * @param {number} studentId
 * @returns {Promise<{score: number, segment: string, trend: string}>}
 */
async function calculateEngagement(studentId) {
  // Delivery rate: % of messages that were sent successfully
  const [deliveryRows] = await pool.query(`
    SELECT
      COUNT(*) AS total,
      SUM(status = 'sent') AS sent,
      SUM(status = 'failed') AS failed,
      MAX(sent_at) AS last_sent
    FROM message_logs
    WHERE student_id = ?
      AND created_at >= DATE_SUB(NOW(), INTERVAL 90 DAY)
  `, [studentId]);

  const d = deliveryRows[0];
  const total  = Number(d.total) || 0;
  const sent   = Number(d.sent) || 0;
  const failed = Number(d.failed) || 0;

  if (total === 0) {
    return { score: 0, segment: 'new', deliveryRate: 0, replyRate: 0, trend: 'stable' };
  }

  const deliveryRate = total > 0 ? sent / total : 0;

  // Reply rate: does this contact send messages back?
  const [replyRows] = await pool.query(`
    SELECT COUNT(*) AS replies
    FROM conversation_messages cm
    JOIN conversations c ON c.id = cm.conversation_id
    WHERE c.student_id = ?
      AND cm.direction = 'inbound'
      AND cm.created_at >= DATE_SUB(NOW(), INTERVAL 90 DAY)
  `, [studentId]).catch(() => [[{ replies: 0 }]]);

  const replies = Number(replyRows[0]?.replies) || 0;
  const replyRate = total > 0 ? Math.min(1, replies / total) : 0;

  // Recency: when was the last message sent?
  const lastSent = d.last_sent ? new Date(d.last_sent) : null;
  const daysSince = lastSent ? (Date.now() - lastSent.getTime()) / 86400000 : 999;
  const recencyScore = daysSince < 7 ? 1 : daysSince < 30 ? 0.7 : daysSince < 60 ? 0.4 : 0.1;

  // Weighted composite score
  const score = Math.round((deliveryRate * 0.35 + replyRate * 0.40 + recencyScore * 0.25) * 100);

  let segment;
  if (score >= 70) segment = 'highly_engaged';
  else if (score >= 45) segment = 'moderately_engaged';
  else if (score >= 20) segment = 'at_risk';
  else if (total === 0) segment = 'new';
  else segment = 'dormant';

  // Risk score (0-1): likelihood of marking as spam
  const riskScore = Math.min(1, (1 - deliveryRate) * 0.4 + (failed / Math.max(1,total)) * 0.4 + (1 - recencyScore) * 0.2);

  return { score, segment, deliveryRate: Math.round(deliveryRate * 100), replyRate: Math.round(replyRate * 100), riskScore, trend: 'stable' };
}

/**
 * Run segmentation for all students of a user.
 * Called by the nightly segmentation worker.
 * @param {number} userId  - Not used for filtering (shared WA instance), segments all
 */
async function runSegmentation() {
  const [students] = await pool.query(`
    SELECT id FROM students WHERE deleted_at IS NULL
  `);

  let processed = 0;
  for (const { id } of students) {
    try {
      const result = await calculateEngagement(id);
      await pool.query(`
        INSERT INTO contact_segments (student_id, segment, engagement_score, delivery_rate, reply_rate, risk_score, last_calculated)
        VALUES (?, ?, ?, ?, ?, ?, NOW())
        ON DUPLICATE KEY UPDATE
          segment = VALUES(segment),
          engagement_score = VALUES(engagement_score),
          delivery_rate = VALUES(delivery_rate),
          reply_rate = VALUES(reply_rate),
          risk_score = VALUES(risk_score),
          last_calculated = NOW()
      `, [id, result.segment, result.score, result.deliveryRate, result.replyRate, result.riskScore]);
      processed++;
    } catch (err) {
      console.error(`[Segmentation] Failed for student ${id}:`, err.message);
    }
  }
  return processed;
}

module.exports = { calculateEngagement, runSegmentation };
