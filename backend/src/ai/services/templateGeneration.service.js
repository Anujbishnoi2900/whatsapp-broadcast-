/**
 * AI Template Generator
 * Generates 3 WhatsApp message template variants from a user description.
 * Uses gpt-4o-mini + Redis caching (1h TTL).
 */
const { chat } = require('../providers/openai.provider');
const { sanitize } = require('../utils/promptInjectionFilter');
const cache = require('../utils/aiCache');

const SYSTEM_PROMPT = `You are a WhatsApp messaging expert for Indian educational institutes (coaching centres, schools, colleges).
Generate professional, concise WhatsApp messages. Each message MUST:
- Be under 160 characters ideally (WhatsApp best practice)
- Use {{name}} for student name, {{batch_name}} for batch, {{amount}} for fees, {{date}} for dates, {{phone}} for phone
- Sound natural and professional in English (or Hinglish if tone is casual)
- NOT use emojis unless the tone is casual
- NOT start with "Dear" — use "Hi {{name}}" or direct statements
Respond ONLY with valid JSON. No markdown, no explanation.`;

/**
 * Generate 3 template variants.
 * @param {object} params
 * @param {string} params.goal    - e.g. "fee reminder", "exam schedule", "attendance alert"
 * @param {string} params.tone    - "formal" | "casual" | "urgent"
 * @param {string} params.language - "english" | "hindi" | "hinglish"
 * @param {string} [params.context] - extra context
 * @returns {Promise<Array<{name: string, body: string, variables: string[]}>>}
 */
async function generateTemplates({ goal, tone, language = 'english', context = '' }) {
  const safeGoal    = sanitize(goal, 200);
  const safeTone    = sanitize(tone, 50);
  const safeContext = sanitize(context, 300);

  const cacheKey = `ai:template:${cache.hash(`${safeGoal}${safeTone}${language}${safeContext}`)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const userPrompt = `Generate 3 WhatsApp message variants for:
Goal: ${safeGoal}
Tone: ${safeTone}
Language: ${language}
${safeContext ? `Additional context: ${safeContext}` : ''}

Return JSON array: [{"name": "Template Name", "body": "message text with {{variables}}", "variables": ["name","amount"]}]
Make each variant meaningfully different (formal vs casual vs urgent).`;

  const raw = await chat({ system: SYSTEM_PROMPT, user: userPrompt, temperature: 0.8, maxTokens: 800 });

  let variants;
  try {
    const clean = raw.replace(/```json|```/g, '').trim();
    variants = JSON.parse(clean);
    if (!Array.isArray(variants)) throw new Error('Not an array');
  } catch {
    throw new Error('AI returned invalid template format. Please try again.');
  }

  // Validate and normalise
  const result = variants.slice(0, 3).map((v) => ({
    name:      String(v.name || 'AI Template').slice(0, 100),
    body:      String(v.body || '').slice(0, 500),
    variables: Array.isArray(v.variables) ? v.variables : [],
  }));

  await cache.set(cacheKey, result, cache.TTL.templateGen);
  return result;
}

module.exports = { generateTemplates };
