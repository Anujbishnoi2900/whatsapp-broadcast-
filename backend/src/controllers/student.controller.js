const studentService = require('../services/student.service');

/**
 * GET /api/students
 */
async function list(req, res, next) {
  try {
    const { page, limit, batchId } = req.query;
    const result = await studentService.listStudents({ page, limit, batchId });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/students/:id
 */
async function getOne(req, res, next) {
  try {
    const data = await studentService.getStudent(parseInt(req.params.id, 10));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/students
 */
async function create(req, res, next) {
  try {
    const { name, phone, batch_id } = req.body;
    const data = await studentService.createStudent({ name, phone, batch_id });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/students/:id
 */
async function update(req, res, next) {
  try {
    const { name, batch_id } = req.body;
    const data = await studentService.updateStudent(parseInt(req.params.id, 10), { name, batch_id });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/students/:id
 */
async function remove(req, res, next) {
  try {
    await studentService.deleteStudent(parseInt(req.params.id, 10));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/students/import
 */
async function importStudents(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Use field name "file".' });
    }
    const result = await studentService.importStudents(req.file.buffer);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, update, remove, importStudents };
