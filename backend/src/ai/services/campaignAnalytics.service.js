/**
 * Campaign AI Insights
 * Analyses the last 30 days of broadcasts and surfaces actionable insights.
 * Cached in Redis for 24h per user.
 */
const { chat }   = require('../providers/openai.provider');
const cache      = require('../utils/aiCache');
const { pool }   = require('../../config/db');

/**
 * Fetch raw campaign data for the last 30 days for a user.
 * @param {number} userId
 */
async function fetchCampaignData(userId) {
  const [broadcasts] = await pool.query(`
    SELECT
      b.id, b.name,
      b.total, b.sent, b.failed,
      b.created_at,
      HOUR(b.created_at) AS send_hour,
      DAYOFWEEK(b.created_at) AS send_day,
      t.name AS template_name,
      ROUND(b.sent / NULLIF(b.total,0) * 100, 1) AS delivery_rate
    FROM broadcasts b
    JOIN templates t ON t.id = b.template_id
    WHERE b.created_by = ?
      AND b.status = 'completed'
      AND b.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
    ORDER BY b.created_at DESC
    LIMIT 50
  `, [userId]);

  const [totals] = await pool.query(`
    SELECT
      COUNT(*) AS total_broadcasts,
      SUM(sent) AS total_sent,
      SUM(failed) AS total_failed,
      ROUND(AVG(sent/NULLIF(total,0))*100, 1) AS avg_delivery_rate
    FROM broadcasts
    WHERE created_by = ? AND status = 'completed'
      AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
  `, [userId]);

  return { broadcasts, totals: totals[0] };
}

/**
 * Generate AI-powered insights for a user's campaigns.
 * @param {number} userId
 * @returns {Promise<{insights: string[], recommendations: string[], bestWindow: string, bestTemplate: string}>}
 */
async function generateInsights(userId) {
  const cacheKey = `ai:insights:${userId}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const { broadcasts, totals } = await fetchCampaignData(userId);

  if (broadcasts.length === 0) {
    return {
      insights: ['No completed broadcasts found in the last 30 days.'],
      recommendations: ['Create your first broadcast to start seeing AI insights.'],
      bestWindow: 'Not enough data',
      bestTemplate: 'Not enough data',
    };
  }

  // Build a concise data summary for the AI prompt
  const dayNames = ['', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const hourGroups = {};
  const dayGroups  = {};
  for (const b of broadcasts) {
    const h = `${b.send_hour}:00`;
    const d = dayNames[b.send_day] || 'Unknown';
    if (!hourGroups[h]) hourGroups[h] = [];
    if (!dayGroups[d])  dayGroups[d]  = [];
    hourGroups[h].push(b.delivery_rate);
    dayGroups[d].push(b.delivery_rate);
  }

  const hourAvg = Object.entries(hourGroups)
    .map(([h, rates]) => ({ hour: h, avg: (rates.reduce((a,b)=>a+b,0)/rates.length).toFixed(1) }))
    .sort((a,b) => b.avg - a.avg).slice(0, 5);

  const dayAvg = Object.entries(dayGroups)
    .map(([d, rates]) => ({ day: d, avg: (rates.reduce((a,b)=>a+b,0)/rates.length).toFixed(1) }))
    .sort((a,b) => b.avg - a.avg);

  const topTemplates = [...broadcasts]
    .sort((a,b) => b.delivery_rate - a.delivery_rate)
    .slice(0, 3)
    .map(b => `"${b.template_name}" (${b.delivery_rate}%)`);

  const summary = `
Campaign data (last 30 days):
- Total broadcasts: ${totals.total_broadcasts}
- Total messages sent: ${totals.total_sent}, failed: ${totals.total_failed}
- Average delivery rate: ${totals.avg_delivery_rate}%
- Best sending hours (by delivery rate): ${hourAvg.map(h=>`${h.hour}→${h.avg}%`).join(', ')}
- Best days: ${dayAvg.map(d=>`${d.day}→${d.avg}%`).join(', ')}
- Top performing templates: ${topTemplates.join(', ')}
`;

  const systemPrompt = `You are a WhatsApp marketing analyst for Indian institutes. 
Analyse campaign data and give specific, actionable insights. Be concise and direct.
Respond ONLY with valid JSON. No markdown.`;

  const userPrompt = `${summary}
Return JSON: {
  "insights": ["3-5 specific data-driven findings as strings"],
  "recommendations": ["3-4 specific actionable improvements"],
  "bestWindow": "e.g. Tuesday-Thursday between 2-4pm",
  "bestTemplate": "name of best performing template"
}`;

  let result;
  try {
    const raw = await chat({ system: systemPrompt, user: userPrompt, temperature: 0.4, maxTokens: 600 });
    const clean = raw.replace(/```json|```/g, '').trim();
    result = JSON.parse(clean);
  } catch {
    result = {
      insights: [
        `Your average delivery rate is ${totals.avg_delivery_rate}%.`,
        `Best hour: ${hourAvg[0]?.hour || 'not enough data'} with ${hourAvg[0]?.avg || 0}% delivery rate.`,
        `Best day: ${dayAvg[0]?.day || 'not enough data'} with ${dayAvg[0]?.avg || 0}% delivery rate.`,
      ],
      recommendations: ['Send messages during peak engagement windows for better delivery rates.'],
      bestWindow: hourAvg[0] ? `Around ${hourAvg[0].hour}` : 'Not enough data',
      bestTemplate: topTemplates[0] || 'Not enough data',
    };
  }

  await cache.set(cacheKey, result, cache.TTL.campaignInsights);
  return result;
}

module.exports = { generateInsights };
