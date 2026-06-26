const { pool } = require('../config/db');

/**
 * Bulk-insert message log records for a broadcast.
 *
 * mysql2 bulk insert requires the VALUES array to be passed as the FIRST
 * element of the params array: pool.query('INSERT ... VALUES ?', [valuesArray])
 * where valuesArray = [[col1,col2,...], [col1,col2,...], ...]
 *
 * @param {Array<{ broadcast_id, student_id, phone, message_text }>} logs
 * @returns {Promise<void>}
 */
async function bulkCreate(logs) {
  if (!logs || logs.length === 0) return;

  const values = logs.map((l) => [
    l.broadcast_id,
    l.student_id,
    l.phone,
    l.message_text,
  ]);

  // mysql2 bulk insert: pass the nested array as the single param
  await pool.query(
    'INSERT INTO message_logs (broadcast_id, student_id, phone, message_text) VALUES ?',
    [values]
  );
}

/**
 * Update the status of a single message log entry.
 * Sets sent_at = NOW() when status is 'sent'.
 *
 * @param {number} broadcastId
 * @param {number} studentId
 * @param {'sent'|'failed'|'queued'} status
 * @param {string|null} [error]
 * @returns {Promise<void>}
 */
async function updateStatus(broadcastId, studentId, status, error = null) {
  const sql = `
    UPDATE message_logs
    SET status  = ?,
        error   = ?,
        sent_at = IF(? = 'sent', NOW(), sent_at)
    WHERE broadcast_id = ? AND student_id = ?
  `;
  await pool.query(sql, [status, error, status, broadcastId, studentId]);
}

/**
 * Fetch message logs for a broadcast with optional filters.
 *
 * @param {number} broadcastId
 * @param {{ status?: string, dateFrom?: string, dateTo?: string }} [filters]
 * @returns {Promise<Array>}
 */
async function findByBroadcast(broadcastId, { status, dateFrom, dateTo } = {}) {
  const params = [broadcastId];
  let sql = `
    SELECT ml.*, s.name AS student_name
    FROM   message_logs ml
    LEFT JOIN students s ON ml.student_id = s.id
    WHERE  ml.broadcast_id = ?
  `;

  if (status) {
    sql += ' AND ml.status = ?';
    params.push(status);
  }
  if (dateFrom) {
    sql += ' AND ml.sent_at >= ?';
    params.push(dateFrom);
  }
  if (dateTo) {
    sql += ' AND ml.sent_at <= ?';
    params.push(dateTo);
  }

  sql += ' ORDER BY ml.created_at DESC';

  const [rows] = await pool.query(sql, params);
  return rows;
}

/**
 * Return aggregated counts per status for a broadcast.
 * @param {number} broadcastId
 * @returns {Promise<{ queued: number, sent: number, failed: number }>}
 */
async function summary(broadcastId) {
  const [rows] = await pool.query(
    'SELECT status, COUNT(*) AS count FROM message_logs WHERE broadcast_id = ? GROUP BY status',
    [broadcastId]
  );

  const result = { queued: 0, sent: 0, failed: 0 };
  for (const row of rows) {
    result[row.status] = Number(row.count);
  }
  return result;
}

module.exports = { bulkCreate, updateStatus, findByBroadcast, summary };
