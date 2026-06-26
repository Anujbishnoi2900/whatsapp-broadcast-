const { pool } = require('../config/db');

/**
 * Fetch a paginated list of non-deleted students, optionally filtered by batch.
 * @param {object} options
 * @param {number} [options.page=1]
 * @param {number} [options.limit=20]
 * @param {number|null} [options.batchId=null]
 * @returns {Promise<Array>}
 */
async function findAll({ page = 1, limit = 20, batchId = null } = {}) {
  const offset = (page - 1) * limit;
  const params = [];

  let sql = `
    SELECT s.*, b.name AS batch_name
    FROM students s
    LEFT JOIN batches b ON s.batch_id = b.id
    WHERE s.deleted_at IS NULL
  `;

  if (batchId !== null) {
    sql += ' AND s.batch_id = ?';
    params.push(batchId);
  }

  sql += ' ORDER BY s.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const [rows] = await pool.query(sql, params);
  return rows;
}

/**
 * Count non-deleted students, optionally filtered by batch.
 * @param {object} options
 * @param {number|null} [options.batchId=null]
 * @returns {Promise<number>}
 */
async function countAll({ batchId = null } = {}) {
  const params = [];

  let sql = 'SELECT COUNT(*) AS total FROM students WHERE deleted_at IS NULL';

  if (batchId !== null) {
    sql += ' AND batch_id = ?';
    params.push(batchId);
  }

  const [rows] = await pool.query(sql, params);
  return rows[0].total;
}

/**
 * Find a single non-deleted student by ID, including batch name.
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const sql = `
    SELECT s.*, b.name AS batch_name
    FROM students s
    LEFT JOIN batches b ON s.batch_id = b.id
    WHERE s.id = ? AND s.deleted_at IS NULL
  `;
  const [rows] = await pool.query(sql, [id]);
  return rows[0] || null;
}

/**
 * Find a student by phone number (includes soft-deleted records for duplicate checks).
 * @param {string} phone
 * @returns {Promise<object|null>}
 */
async function findByPhone(phone) {
  const sql = 'SELECT * FROM students WHERE phone = ?';
  const [rows] = await pool.query(sql, [phone]);
  return rows[0] || null;
}

/**
 * Insert a new student record.
 * @param {object} data
 * @param {string} data.name
 * @param {string} data.phone
 * @param {number|null} data.batch_id
 * @returns {Promise<number>} insertId
 */
async function create({ name, phone, batch_id }) {
  const sql = 'INSERT INTO students (name, phone, batch_id) VALUES (?, ?, ?)';
  const [result] = await pool.query(sql, [name, phone, batch_id]);
  return result.insertId;
}

/**
 * Update name and/or batch_id for a non-deleted student.
 * Only provided fields are updated.
 * @param {number} id
 * @param {object} fields
 * @param {string} [fields.name]
 * @param {number|null} [fields.batch_id]
 * @returns {Promise<number>} affectedRows
 */
async function update(id, { name, batch_id } = {}) {
  const setClauses = [];
  const params = [];

  if (name !== undefined) {
    setClauses.push('name = ?');
    params.push(name);
  }

  if (batch_id !== undefined) {
    setClauses.push('batch_id = ?');
    params.push(batch_id);
  }

  if (setClauses.length === 0) {
    return 0;
  }

  params.push(id);
  const sql = `UPDATE students SET ${setClauses.join(', ')} WHERE id = ? AND deleted_at IS NULL`;
  const [result] = await pool.query(sql, params);
  return result.affectedRows;
}

/**
 * Soft-delete a student by setting deleted_at to the current timestamp.
 * @param {number} id
 * @returns {Promise<number>} affectedRows
 */
async function softDelete(id) {
  const sql = 'UPDATE students SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL';
  const [result] = await pool.query(sql, [id]);
  return result.affectedRows;
}

module.exports = {
  findAll,
  countAll,
  findById,
  findByPhone,
  create,
  update,
  softDelete,
};
