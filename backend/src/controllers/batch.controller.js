const service = require('../services/batch.service');

/**
 * GET /api/batches
 * Returns all batches with active student counts.
 */
async function list(req, res, next) {
  try {
    const data = await service.listBatches();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/batches
 * Creates a new batch. Expects { name } in req.body.
 */
async function create(req, res, next) {
  try {
    const { name } = req.body;

    if (!name || String(name).trim() === '') {
      return res.status(400).json({ error: 'Batch name is required' });
    }

    const data = await service.createBatch({ name });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create };
