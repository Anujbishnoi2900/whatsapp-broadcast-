// db.js must NOT call dotenv — the entry point (server.js / worker.js) does that.
// The pool is created lazily on first use so env vars are always loaded first.
const mysql = require('mysql2/promise');

/** @type {import('mysql2/promise').Pool|null} */
let _pool = null;

/**
 * Return the shared connection pool, creating it on first call.
 * Lazy creation ensures process.env is populated before the pool is built.
 */
function getPool() {
  if (!_pool) {
    _pool = mysql.createPool({
      host:     process.env.DB_HOST     || 'localhost',
      port:     parseInt(process.env.DB_PORT, 10) || 3306,
      user:     process.env.DB_USER     || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME     || 'whatsapp_institute',
      connectionLimit:    10,
      waitForConnections: true,
      queueLimit:         0,
      // Return JS Date objects for DATE/DATETIME columns
      dateStrings: false,
    });
    console.log('[DB] MySQL connection pool created.');
  }
  return _pool;
}

/**
 * Convenience proxy so existing code using `const { pool } = require('../config/db')`
 * continues to work without changes.
 */
const pool = new Proxy({}, {
  get(_, prop) {
    return getPool()[prop];
  },
});

/**
 * Verify database connectivity by running SELECT 1.
 * @returns {Promise<void>}
 */
async function testConnection() {
  const conn = await getPool().getConnection();
  try {
    await conn.query('SELECT 1');
    console.log('[DB] Database connection verified.');
  } finally {
    conn.release();
  }
}

module.exports = { pool, getPool, testConnection };
