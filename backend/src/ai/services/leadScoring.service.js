/**
 * Lead Qualification AI
 * Scores inbound messages 0-100 and classifies intent.
 * hot → immediate notification to user
 */
const { chat }   = require('../providers/openai.provider');
const { sanitize } = require('../utils/promptInjectionFilter');

const SYSTEM = `You are a sales intelligence AI for an Indian educational institute.
Classify an incoming WhatsApp message by admission intent.
Respond ONLY with valid JSON. No markdown, no explanation.`;

/**
 * Score a lead message.
 * @param {string} message
 * @returns {Promise<{score: number, intent: string, signals: string[], summary: string}>}
 */
async function scoreLead(message) {
  const safe = sanitize(message, 500);

  const prompt = `Message: "${safe}"

Classify and return JSON:
{
  "score": 0-100,
  "intent": "hot"|"warm"|"cold"|"support"|"spam"|"opt_out",
  "signals": ["list", "of", "intent", "signals"],
  "summary": "one sentence summary of what they want"
}

Scoring guide:
- 90-100: Ready to enroll, asking about joining, payment, batch start
- 70-89: Asking about fees, courses, schedule — clear admission interest
- 50-69: General queries about institute
- 30-49: Support requests (existing students)
- 0-29: Spam, unsubscribe, irrelevant
- opt_out: "stop", "remove", "unsubscribe" → must flag immediately`;

  try {
    const raw = await chat({ system: SYSTEM, user: prompt, temperature: 0.2, maxTokens: 200 });
    const clean = raw.replace(/```json|```/g, '').trim();
    const result = JSON.parse(clean);
    return {
      score:   Math.max(0, Math.min(100, Number(result.score) || 0)),
      intent:  result.intent || 'cold',
      signals: Array.isArray(result.signals) ? result.signals : [],
      summary: String(result.summary || '').slice(0, 200),
    };
  } catch {
    return { score: 30, intent: 'cold', signals: [], summary: 'Could not classify message.' };
  }
}

module.exports = { scoreLead };
