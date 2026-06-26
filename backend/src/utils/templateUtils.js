/**
 * Extract all unique variable names from a template body.
 * Variables are denoted by {{variableName}} syntax.
 *
 * @param {string} body - The template body string.
 * @returns {string[]} Deduplicated array of variable name strings.
 */
function extractVariables(body) {
  if (!body || typeof body !== 'string') {
    return [];
  }

  const regex = /\{\{(\w+)\}\}/g;
  const seen = new Set();
  let match;

  while ((match = regex.exec(body)) !== null) {
    seen.add(match[1]);
  }

  return Array.from(seen);
}

/**
 * Substitute {{key}} tokens in a template body with values from a student object.
 * If the student object does not have a value for a key (undefined or null),
 * the token is left as-is to preserve it for debugging.
 *
 * @param {string} templateBody - The template body containing {{key}} tokens.
 * @param {object} student - The student object whose fields are used for substitution.
 * @returns {string} The substituted string.
 */
function substituteVariables(templateBody, student) {
  if (!templateBody || typeof templateBody !== 'string') {
    return templateBody;
  }

  return templateBody.replace(/\{\{(\w+)\}\}/g, (token, key) => {
    const value = student[key];
    // Leave token unchanged if value is undefined or null
    if (value === undefined || value === null) {
      return token;
    }
    return value;
  });
}

module.exports = { extractVariables, substituteVariables };
