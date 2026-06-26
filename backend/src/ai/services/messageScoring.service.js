/**
 * Message Quality Scorer
 * Scores a WhatsApp message 0-100 for spam risk.
 * Rule-based (free, fast) — no API cost.
 */

// Words/patterns that WhatsApp commonly flags
const SPAM_PATTERNS = [
  { pattern: /\b(free|FREE)\b.*\b(click|link|url|http)/i, score: 25, flag: 'Free + link combo' },
  { pattern: /https?:\/\/bit\.ly|tinyurl|goo\.gl/i,       score: 20, flag: 'URL shortener detected' },
  { pattern: /\b(win|winner|won|prize|lottery|jackpot)\b/i, score: 30, flag: 'Prize/lottery language' },
  { pattern: /\b(urgent|URGENT|immediate action)\b/,        score: 10, flag: 'Urgency language' },
  { pattern: /\b(click here|tap here|press here)\b/i,       score: 15, flag: 'Click bait phrase' },
  { pattern: /\b(verify|verify now|confirm now)\b.*\b(account|identity)\b/i, score: 20, flag: 'Phishing pattern' },
  { pattern: /\b(OTP|password|PIN)\b.*\bshare\b/i,          score: 40, flag: 'Credential sharing request' },
  { pattern: /[A-Z]{5,}/,                                   score: 5,  flag: 'Excessive caps' },
  { pattern: /!{3,}/,                                       score: 5,  flag: 'Excessive exclamation marks' },
  { pattern: /\b(₹|Rs|INR)\s*\d+.*\b(offer|discount|deal)\b/i, score: 5, flag: 'Promotional offer' },
];

const LENGTH_PENALTY = [
  { max: 50,   penalty: 0  },
  { max: 160,  penalty: 0  },
  { max: 300,  penalty: 5  },
  { max: 500,  penalty: 10 },
  { max: Infinity, penalty: 20 },
];

/**
 * Score a message for WhatsApp spam risk.
 * @param {string} messageText
 * @returns {{ score: number, level: 'safe'|'caution'|'high_risk', flags: string[], suggestions: string[] }}
 */
function scoreMessage(messageText) {
  if (!messageText || typeof messageText !== 'string') {
    return { score: 0, level: 'safe', flags: [], suggestions: [] };
  }

  let score = 0;
  const flags = [];
  const suggestions = [];

  // Pattern checks
  for (const { pattern, score: s, flag } of SPAM_PATTERNS) {
    if (pattern.test(messageText)) {
      score += s;
      flags.push(flag);
    }
  }

  // Length check
  const len = messageText.length;
  for (const { max, penalty } of LENGTH_PENALTY) {
    if (len <= max) { score += penalty; break; }
  }

  // Variable substitution check (unresolved {{}} tokens increase risk)
  const unresolvedVars = (messageText.match(/\{\{[\w]+\}\}/g) || []);
  if (unresolvedVars.length > 0) {
    score += unresolvedVars.length * 2;
    flags.push(`${unresolvedVars.length} unresolved variable(s): ${unresolvedVars.join(', ')}`);
    suggestions.push('Ensure all {{variables}} are filled before sending');
  }

  // Suggestions
  if (len > 300) suggestions.push('Shorten message to under 160 characters for better delivery');
  if (/https?:\/\//i.test(messageText)) suggestions.push('Avoid external links — they reduce WhatsApp delivery rates');
  if (/!{2,}/.test(messageText)) suggestions.push('Reduce exclamation marks to 1 per message');
  if (score === 0) suggestions.push('Message looks clean — good to go!');

  score = Math.min(100, score);
  const level = score < 25 ? 'safe' : score < 55 ? 'caution' : 'high_risk';

  return { score, level, flags, suggestions };
}

module.exports = { scoreMessage };
