const { pool } = require('../config/db');

/**
 * Parse the variables JSON column safely.
 * Returns an empty array if parsing fails or value is falsy.
 * @param {string|null} variables
 * @returns {string[]}
 */
function parseVariables(variables) {
  if (!variables) return [];
  try {
    return JSON.parse(variables);
  } catch {
    return [];
  }
}

/**
 * Fetch all templates ordered by creation date descending.
 * @returns {Promise<Array>}
 */
async function findAll() {
  const sql = 'SELECT * FROM templates ORDER BY created_at DESC';
  const [rows] = await pool.query(sql);
  return rows.map((row) => ({ ...row, variables: parseVariables(row.variables) }));
}

/**
 * Find a single template by ID.
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const sql = 'SELECT * FROM templates WHERE id = ?';
  const [rows] = await pool.query(sql, [id]);
  if (!rows[0]) return null;
  return { ...rows[0], variables: parseVariables(rows[0].variables) };
}

/**
 * Insert a new template record.
 * @param {object} data
 * @param {string} data.name
 * @param {string} data.body
 * @param {string[]} data.variables
 * @returns {Promise<number>} insertId
 */
async function create({ name, body, variables }) {
  const sql = 'INSERT INTO templates (name, body, variables) VALUES (?, ?, ?)';
  const [result] = await pool.query(sql, [name, body, JSON.stringify(variables)]);
  return result.insertId;
}

/**
 * Update an existing template by ID.
 * @param {number} id
 * @param {object} data
 * @param {string} data.name
 * @param {string} data.body
 * @param {string[]} data.variables
 * @returns {Promise<number>} affectedRows
 */
async function update(id, { name, body, variables }) {
  const sql =
    'UPDATE templates SET name = ?, body = ?, variables = ?, updated_at = NOW() WHERE id = ?';
  const [result] = await pool.query(sql, [name, body, JSON.stringify(variables), id]);
  return result.affectedRows;
}

/**
 * Delete a template by ID.
 * @param {number} id
 * @returns {Promise<number>} affectedRows
 */
async function remove(id) {
  const sql = 'DELETE FROM templates WHERE id = ?';
  const [result] = await pool.query(sql, [id]);
  return result.affectedRows;
}

module.exports = { findAll, findById, create, update, remove };
