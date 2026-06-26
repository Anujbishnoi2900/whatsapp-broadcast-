/**
 * OpenAI provider — centralised wrapper around the OpenAI SDK.
 * All features use this instead of calling openai directly,
 * so we can swap models, add retries, and track costs in one place.
 */
require('dotenv').config();

const OpenAI = require('openai');

let _client = null;

function getClient() {
  if (!_client) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not set in .env');
    }
    _client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return _client;
}

/**
 * Call chat completions.
 * @param {object} opts
 * @param {string} opts.system      - System prompt
 * @param {string} opts.user        - User message
 * @param {string} [opts.model]     - Default: gpt-4o-mini
 * @param {number} [opts.maxTokens] - Default: 1000
 * @param {number} [opts.temperature]
 * @returns {Promise<string>}
 */
async function chat({ system, user, model = 'gpt-4o-mini', maxTokens = 1000, temperature = 0.7 }) {
  const client = getClient();
  const response = await client.chat.completions.create({
    model,
    max_tokens: maxTokens,
    temperature,
    messages: [
      { role: 'system', content: system },
      { role: 'user',   content: user },
    ],
  });
  return response.choices[0].message.content.trim();
}

/**
 * Generate an embedding vector for a text string.
 * @param {string} text
 * @returns {Promise<number[]>}
 */
async function embed(text) {
  const client = getClient();
  const response = await client.embeddings.create({
    model: 'text-embedding-3-small',
    input: text.slice(0, 8191), // token limit safety
  });
  return response.data[0].embedding;
}

module.exports = { chat, embed };
