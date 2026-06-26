const { pool } = require('../config/db');

/**
 * Returns aggregate stats for the dashboard.
 * @returns {Promise<{ totalStudents: number, totalBroadcasts: number, sentToday: number, successRate: number }>}
 */
async function getStats() {
  const [
    [studentsRows],
    [broadcastsRows],
    [sentTodayRows],
    [successRows],
  ] = await Promise.all([
    pool.query('SELECT COUNT(*) as total FROM students WHERE deleted_at IS NULL'),
    pool.query('SELECT COUNT(*) as total FROM broadcasts'),
    pool.query("SELECT COUNT(*) as total FROM message_logs WHERE status = 'sent' AND DATE(sent_at) = CURDATE()"),
    pool.query("SELECT COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent, COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed FROM message_logs WHERE status IN ('sent','failed')"),
  ]);

  const totalStudents = Number(studentsRows[0].total) || 0;
  const totalBroadcasts = Number(broadcastsRows[0].total) || 0;
  const sentToday = Number(sentTodayRows[0].total) || 0;

  const sent = Number(successRows[0].sent) || 0;
  const failed = Number(successRows[0].failed) || 0;
  const successRate = (sent + failed) > 0
    ? Math.round(sent / (sent + failed) * 100)
    : 0;

  return { totalStudents, totalBroadcasts, sentToday, successRate };
}

/**
 * Returns a 7-day array of sent/failed message counts (last 7 days including today).
 * Missing days are filled with { sent: 0, failed: 0 }.
 * @returns {Promise<Array<{ date: string, sent: number, failed: number }>>}
 */
async function getChartData() {
  const [rows] = await pool.query(
    `SELECT DATE(sent_at) as date,
            SUM(status = 'sent') as sent,
            SUM(status = 'failed') as failed
     FROM message_logs
     WHERE sent_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY DATE(sent_at)
     ORDER BY date ASC`
  );

  // Build a map of date string → { sent, failed } from query results
  const dataMap = {};
  for (const row of rows) {
    // DATE() returns a JS Date object from mysql2; convert to YYYY-MM-DD string
    const dateStr = row.date instanceof Date
      ? row.date.toISOString().slice(0, 10)
      : String(row.date).slice(0, 10);
    dataMap[dateStr] = {
      sent: Number(row.sent) || 0,
      failed: Number(row.failed) || 0,
    };
  }

  // Build complete 7-day array (today and the 6 days before)
  const result = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    result.push({
      date: dateStr,
      sent: dataMap[dateStr] ? dataMap[dateStr].sent : 0,
      failed: dataMap[dateStr] ? dataMap[dateStr].failed : 0,
    });
  }

  return result;
}

module.exports = { getStats, getChartData };
