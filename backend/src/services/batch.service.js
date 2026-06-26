const repo = require('../repositories/batch.repository');

/**
 * Return all batches with their active student counts.
 * @returns {Promise<Array>}
 */
async function listBatches() {
  return repo.findAll();
}

/**
 * Create a new batch after validating the name and checking for duplicates.
 * @param {{ name: string }} data
 * @returns {Promise<Object>} The newly created batch row
 * @throws {{ status: 400, message: string }} When name is missing or empty
 * @throws {{ status: 409, message: string }} When a batch with the same name already exists
 */
async function createBatch({ name }) {
  if (!name || typeof name !== 'string' || name.trim() === '') {
    const err = new Error('Batch name is required');
    err.status = 400;
    throw err;
  }

  const trimmedName = name.trim();

  const existing = await repo.findByName(trimmedName);
  if (existing) {
    const err = new Error('Batch name already exists');
    err.status = 409;
    throw err;
  }

  const insertId = await repo.create({ name: trimmedName });
  return repo.findById(insertId);
}

module.exports = { listBatches, createBatch };
