const templateService = require('../services/template.service');

/**
 * GET /api/templates
 */
async function list(req, res, next) {
  try {
    const data = await templateService.listTemplates();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/templates/:id
 */
async function getOne(req, res, next) {
  try {
    const data = await templateService.getTemplate(parseInt(req.params.id, 10));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/templates
 */
async function create(req, res, next) {
  try {
    const { name, body } = req.body;
    const data = await templateService.createTemplate({ name, body });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/templates/:id
 */
async function update(req, res, next) {
  try {
    const { name, body } = req.body;
    const data = await templateService.updateTemplate(parseInt(req.params.id, 10), { name, body });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/templates/:id
 */
async function remove(req, res, next) {
  try {
    await templateService.deleteTemplate(parseInt(req.params.id, 10));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, update, remove };
