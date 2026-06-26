/**
 * AI Usage Repository
 * Tracks per-user AI usage for rate limiting and billing.
 */
const { pool } = require('../config/db');

const PLAN_LIMITS = {
  free:       { templateGen: 5,   smartReply: 0,    analysis: 1  },
  pro:        { templateGen: 100, smartReply: 500,  analysis: 30 },
  business:   { templateGen: 500, smartReply: 5000, analysis: 100 },
  enterprise: { templateGen: -1,  smartReply: -1,   analysis: -1 },
};

async function getOrCreate(userId) {
  const [rows] = await pool.query('SELECT * FROM ai_usage WHERE user_id = ?', [userId]);
  if (rows[0]) {
    // Reset monthly counter if month has rolled over
    const resetAt = new Date(rows[0].reset_at);
    const now = new Date();
    if (now.getFullYear() > resetAt.getFullYear() || now.getMonth() > resetAt.getMonth()) {
      await pool.query(
        'UPDATE ai_usage SET monthly_tokens_used = 0, monthly_gen_count = 0, reset_at = CURDATE() WHERE user_id = ?',
        [userId]
      );
      rows[0].monthly_tokens_used = 0;
      rows[0].monthly_gen_count   = 0;
    }
    return rows[0];
  }
  await pool.query(
    'INSERT INTO ai_usage (user_id, plan, monthly_tokens_used, monthly_gen_count, reset_at) VALUES (?, "free", 0, 0, CURDATE())',
    [userId]
  );
  return { user_id: userId, plan: 'free', monthly_tokens_used: 0, monthly_gen_count: 0 };
}

async function incrementGenCount(userId) {
  await pool.query(
    'UPDATE ai_usage SET monthly_gen_count = monthly_gen_count + 1 WHERE user_id = ?',
    [userId]
  );
}

async function checkLimit(userId, feature) {
  const usage = await getOrCreate(userId);
  const limits = PLAN_LIMITS[usage.plan] || PLAN_LIMITS.free;
  const limit  = limits[feature];
  if (limit === -1) return { allowed: true, plan: usage.plan };
  const count  = feature === 'templateGen' ? usage.monthly_gen_count : 0;
  return { allowed: count < limit, plan: usage.plan, used: count, limit };
}

async function logAudit({ userId, feature, tokensUsed = 0, costUsd = 0, latencyMs = 0 }) {
  await pool.query(
    'INSERT INTO ai_audit_logs (user_id, feature, tokens_used, cost_usd, latency_ms) VALUES (?, ?, ?, ?, ?)',
    [userId, feature, tokensUsed, costUsd, latencyMs]
  ).catch(() => {}); // non-fatal
}

module.exports = { getOrCreate, incrementGenCount, checkLimit, logAudit, PLAN_LIMITS };
