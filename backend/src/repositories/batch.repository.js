const { pool } = require('../config/db');

/**
 * Retrieve all batches with a count of active (non-deleted) students.
 * @returns {Promise<Array>} Array of batch rows with student_count
 */
async function findAll() {
  const [rows] = await pool.execute(
    `SELECT batches.*, COUNT(students.id) AS student_count
     FROM batches
     LEFT JOIN students ON students.batch_id = batches.id AND students.deleted_at IS NULL
     GROUP BY batches.id
     ORDER BY batches.name ASC`
  );
  return rows;
}

/**
 * Find a single batch by its primary key.
 * @param {number} id
 * @returns {Promise<Object|null>} Batch row or null if not found
 */
async function findById(id) {
  const [rows] = await pool.execute(
    'SELECT * FROM batches WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

/**
 * Insert a new batch.
 * @param {{ name: string }} data
 * @returns {Promise<number>} The insertId of the new batch
 */
async function create({ name }) {
  const [result] = await pool.execute(
    'INSERT INTO batches (name) VALUES (?)',
    [name]
  );
  return result.insertId;
}

/**
 * Find a batch by its name (case-sensitive exact match).
 * @param {string} name
 * @returns {Promise<Object|null>} Batch row or null if not found
 */
async function findByName(name) {
  const [rows] = await pool.execute(
    'SELECT * FROM batches WHERE name = ? LIMIT 1',
    [name]
  );
  return rows[0] || null;
}

module.exports = { findAll, findById, create, findByName };
