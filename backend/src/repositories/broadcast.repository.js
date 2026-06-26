const { pool } = require('../config/db');

/**
 * Insert a new broadcast record.
 * @param {object} data
 * @param {string} data.name
 * @param {number} data.template_id
 * @param {number} data.total
 * @param {number} data.created_by
 * @returns {Promise<number>} insertId
 */
async function create({ name, template_id, total, created_by }) {
  const sql = 'INSERT INTO broadcasts (name, template_id, total, created_by) VALUES (?, ?, ?, ?)';
  const [result] = await pool.query(sql, [name, template_id, total, created_by]);
  return result.insertId;
}

/**
 * Find a broadcast by ID, including the template name via JOIN.
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const sql = `
    SELECT broadcasts.*, templates.name AS template_name
    FROM broadcasts
    LEFT JOIN templates ON broadcasts.template_id = templates.id
    WHERE broadcasts.id = ?
  `;
  const [rows] = await pool.query(sql, [id]);
  return rows[0] || null;
}

/**
 * Fetch all broadcasts ordered by creation date descending.
 * @returns {Promise<Array>}
 */
async function findAll() {
  const sql = `
    SELECT broadcasts.*, templates.name AS template_name
    FROM broadcasts
    LEFT JOIN templates ON broadcasts.template_id = templates.id
    ORDER BY broadcasts.created_at DESC
  `;
  const [rows] = await pool.query(sql);
  return rows;
}

/**
 * Update the status of a broadcast.
 * @param {number} id
 * @param {string} status
 * @returns {Promise<number>} affectedRows
 */
async function updateStatus(id, status) {
  const sql = 'UPDATE broadcasts SET status = ? WHERE id = ?';
  const [result] = await pool.query(sql, [status, id]);
  return result.affectedRows;
}

/**
 * Increment the sent counter for a broadcast by 1.
 * @param {number} id
 * @returns {Promise<number>} affectedRows
 */
async function incrementSent(id) {
  const sql = 'UPDATE broadcasts SET sent = sent + 1 WHERE id = ?';
  const [result] = await pool.query(sql, [id]);
  return result.affectedRows;
}

/**
 * Increment the failed counter for a broadcast by 1.
 * @param {number} id
 * @returns {Promise<number>} affectedRows
 */
async function incrementFailed(id) {
  const sql = 'UPDATE broadcasts SET failed = failed + 1 WHERE id = ?';
  const [result] = await pool.query(sql, [id]);
  return result.affectedRows;
}

module.exports = {
  create,
  findById,
  findAll,
  updateStatus,
  incrementSent,
  incrementFailed,
};
