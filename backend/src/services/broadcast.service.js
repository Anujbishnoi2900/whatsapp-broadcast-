const broadcastRepo  = require('../repositories/broadcast.repository');
const messageLogRepo = require('../repositories/messageLog.repository');
const templateRepo   = require('../repositories/template.repository');
const { pool }       = require('../config/db');
const { substituteVariables } = require('../utils/templateUtils');
const { getBroadcastQueue }   = require('../queue/broadcastQueue');

/**
 * List all broadcasts.
 */
async function listBroadcasts() {
  return broadcastRepo.findAll();
}

/**
 * Get a single broadcast with its message log summary.
 */
async function getBroadcast(id) {
  const broadcast = await broadcastRepo.findById(id);
  if (!broadcast) {
    const err = new Error('Broadcast not found');
    err.status = 404;
    throw err;
  }
  const logSummary = await messageLogRepo.summary(id);
  return { ...broadcast, logSummary };
}

/**
 * Fetch multiple students by their IDs in a single query.
 * Returns only non-deleted students.
 * @param {number[]} ids
 * @returns {Promise<Array>}
 */
async function fetchStudentsByIds(ids) {
  if (!ids || ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  const [rows] = await pool.query(
    `SELECT s.*, b.name AS batch_name
     FROM   students s
     LEFT JOIN batches b ON s.batch_id = b.id
     WHERE  s.id IN (${placeholders}) AND s.deleted_at IS NULL`,
    ids
  );
  return rows;
}

/**
 * Create a broadcast, pre-substitute variables, bulk-insert message logs,
 * and enqueue one BullMQ job per recipient.
 *
 * @param {{ name: string, template_id: number, studentIds: number[], created_by: number }} data
 */
async function createBroadcast({ name, template_id, studentIds, created_by }) {
  if (!name || String(name).trim() === '') {
    const err = new Error('Broadcast name is required');
    err.status = 400;
    throw err;
  }

  if (!template_id) {
    const err = new Error('template_id is required');
    err.status = 400;
    throw err;
  }

  if (!Array.isArray(studentIds) || studentIds.length === 0) {
    const err = new Error('studentIds must be a non-empty array');
    err.status = 400;
    throw err;
  }

  // Validate template exists
  const template = await templateRepo.findById(template_id);
  if (!template) {
    const err = new Error('Template not found');
    err.status = 404;
    throw err;
  }

  // Fetch all target students in ONE query (fixes N+1)
  const students = await fetchStudentsByIds(studentIds.map(Number));

  if (students.length === 0) {
    const err = new Error('No valid students found for the given studentIds');
    err.status = 400;
    throw err;
  }

  // Create broadcast record
  const broadcastId = await broadcastRepo.create({
    name: name.trim(),
    template_id,
    total: students.length,
    created_by,
  });

  // Pre-substitute variables and build message log records
  const logs = students.map((student) => ({
    broadcast_id:  broadcastId,
    student_id:    student.id,
    phone:         student.phone,
    message_text:  substituteVariables(template.body, student),
  }));

  // Bulk-insert message logs
  await messageLogRepo.bulkCreate(logs);

  // Update broadcast status to running
  await broadcastRepo.updateStatus(broadcastId, 'running');

  // Enqueue one BullMQ job per recipient using addBulk for efficiency
  const queue = getBroadcastQueue();
  const jobs = logs.map((log) => ({
    name: 'send-message',
    data: {
      broadcastId,
      studentId:   log.student_id,
      phone:       log.phone,
      messageText: log.message_text,
    },
  }));

  await queue.addBulk(jobs);

  return broadcastRepo.findById(broadcastId);
}

module.exports = { listBroadcasts, getBroadcast, createBroadcast };
