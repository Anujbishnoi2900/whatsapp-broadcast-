const xlsx = require('xlsx');

/**
 * Parse an Excel file buffer into an array of row objects.
 *
 * @param {Buffer} buffer - The raw file buffer from multer memoryStorage.
 * @returns {Array<Object>} Array of row objects keyed by the header row values.
 */
function parseExcel(buffer) {
  const workbook = xlsx.read(buffer, { type: 'buffer' });

  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];

  // defval: '' ensures missing cells become empty strings rather than undefined
  const rows = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

  return rows;
}

/**
 * Validate and map raw Excel rows into valid student records.
 *
 * Performs case-insensitive column matching for "name" and "phone".
 * Normalises phone numbers by stripping spaces, dashes, and plus signs.
 *
 * @param {Array<Object>} rows - Raw row objects from parseExcel().
 * @returns {{ valid: Array<Object>, errors: Array<{ row: number, reason: string }> }}
 */
function validateAndMapRows(rows) {
  const valid = [];
  const errors = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2; // 1-based, +1 for header row

    // ── Case-insensitive key lookup ──────────────────────────────────────────
    const keys = Object.keys(row);

    const nameKey = keys.find((k) => k.trim().toLowerCase() === 'name');
    const phoneKey = keys.find((k) => k.trim().toLowerCase() === 'phone');

    const rawName = nameKey !== undefined ? String(row[nameKey]).trim() : '';
    const rawPhone = phoneKey !== undefined ? String(row[phoneKey]).trim() : '';

    // ── Phone normalisation: keep digits only ────────────────────────────────
    const normalizedPhone = rawPhone.replace(/[\s\-+]/g, '').replace(/\D/g, '');

    // ── Validation ───────────────────────────────────────────────────────────
    if (!rawName) {
      errors.push({ row: rowNumber, reason: 'name is required' });
      return;
    }

    if (!normalizedPhone) {
      errors.push({ row: rowNumber, reason: 'phone is required' });
      return;
    }

    if (normalizedPhone.length < 7) {
      errors.push({ row: rowNumber, reason: 'phone must have at least 7 digits' });
      return;
    }

    // ── Build mapped record ──────────────────────────────────────────────────
    valid.push({
      ...row,
      name: rawName,
      phone: normalizedPhone,
    });
  });

  return { valid, errors };
}

module.exports = { parseExcel, validateAndMapRows };
