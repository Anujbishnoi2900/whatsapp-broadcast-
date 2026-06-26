/**
 * Prompt injection protection.
 * Sanitises user-supplied text before it enters any AI prompt.
 */

const INJECTION_PATTERNS = [
  /ignore\s+(previous|above|all)\s+instructions/i,
  /system\s*prompt/i,
  /jailbreak/i,
  /act\s+as\s+(a\s+)?different/i,
  /forget\s+(your|all)\s+(previous|prior)/i,
  /\[INST\]/i,
  /<\|im_start\|>/i,
  /you\s+are\s+now/i,
  /pretend\s+(you\s+are|to\s+be)/i,
];

/**
 * Throws an error if injection is detected.
 * Returns the sanitised string (truncated, HTML-stripped) otherwise.
 * @param {string} input
 * @param {number} [maxLength=2000]
 * @returns {string}
 */
function sanitize(input, maxLength = 2000) {
  if (!input || typeof input !== 'string') return '';
  if (INJECTION_PATTERNS.some((p) => p.test(input))) {
    const err = new Error('Input contains prohibited content');
    err.status = 400;
    throw err;
  }
  return input.slice(0, maxLength).replace(/[<>]/g, '');
}

module.exports = { sanitize };
