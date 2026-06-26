const studentRepo = require('../repositories/student.repository');
const { parseExcel, validateAndMapRows } = require('../utils/excelParser');

/**
 * List students with pagination and optional batch filter.
 */
async function listStudents({ page = 1, limit = 20, batchId = null } = {}) {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const parsedBatchId = batchId ? parseInt(batchId, 10) : null;

  const [data, total] = await Promise.all([
    studentRepo.findAll({ page: parsedPage, limit: parsedLimit, batchId: parsedBatchId }),
    studentRepo.countAll({ batchId: parsedBatchId }),
  ]);

  return {
    data,
    total,
    page: parsedPage,
    limit: parsedLimit,
    pages: Math.ceil(total / parsedLimit),
  };
}

/**
 * Get a single student by ID.
 */
async function getStudent(id) {
  const student = await studentRepo.findById(id);
  if (!student) {
    const err = new Error('Student not found');
    err.status = 404;
    throw err;
  }
  return student;
}

/**
 * Create a new student.
 */
async function createStudent({ name, phone, batch_id = null }) {
  if (!name || !phone) {
    const err = new Error('name and phone are required');
    err.status = 400;
    throw err;
  }

  const existing = await studentRepo.findByPhone(phone);
  if (existing) {
    const err = new Error('A student with this phone number already exists');
    err.status = 409;
    throw err;
  }

  const insertId = await studentRepo.create({ name, phone, batch_id });
  return studentRepo.findById(insertId);
}

/**
 * Update a student's name and/or batch.
 */
async function updateStudent(id, fields) {
  const student = await studentRepo.findById(id);
  if (!student) {
    const err = new Error('Student not found');
    err.status = 404;
    throw err;
  }

  const affected = await studentRepo.update(id, fields);
  if (affected === 0) {
    return student; // nothing changed
  }
  return studentRepo.findById(id);
}

/**
 * Soft-delete a student.
 */
async function deleteStudent(id) {
  const student = await studentRepo.findById(id);
  if (!student) {
    const err = new Error('Student not found');
    err.status = 404;
    throw err;
  }
  await studentRepo.softDelete(id);
}

/**
 * Bulk import students from an Excel file buffer.
 * Returns a summary: { total, inserted, skipped, errors }
 */
async function importStudents(buffer) {
  const rows = parseExcel(buffer);
  const { valid, errors } = validateAndMapRows(rows);

  let inserted = 0;
  const skippedErrors = [...errors];

  for (const row of valid) {
    const existing = await studentRepo.findByPhone(row.phone);
    if (existing) {
      skippedErrors.push({ row: null, reason: `Duplicate phone: ${row.phone}` });
      continue;
    }

    const batchId = row.batch_id ? parseInt(row.batch_id, 10) : null;
    await studentRepo.create({ name: row.name, phone: row.phone, batch_id: batchId });
    inserted += 1;
  }

  return {
    total: rows.length,
    inserted,
    skipped: rows.length - inserted,
    errors: skippedErrors,
  };
}

module.exports = { listStudents, getStudent, createStudent, updateStudent, deleteStudent, importStudents };
