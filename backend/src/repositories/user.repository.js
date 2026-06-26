const { pool } = require('../config/db');

/**
 * Find a user by email address (includes password for auth comparison).
 * @param {string} email
 * @returns {Promise<Object|null>} User row or null if not found
 */
async function findByEmail(email) {
  const [rows] = await pool.execute(
    'SELECT id, name, email, password, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] || null;
}

/**
 * Create a new user.
 * @param {{ name: string, email: string, password: string }} data
 * @returns {Promise<number>} The insertId of the new user
 */
async function create({ name, email, password }) {
  const [result] = await pool.execute(
    'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
    [name, email, password]
  );
  return result.insertId;
}

/**
 * Find a user by ID (excludes password).
 * @param {number} id
 * @returns {Promise<Object|null>} User row or null if not found
 */
async function findById(id) {
  const [rows] = await pool.execute(
    'SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

module.exports = { findByEmail, create, findById };
