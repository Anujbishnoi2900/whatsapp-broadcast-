const templateRepo = require('../repositories/template.repository');
const { extractVariables } = require('../utils/templateUtils');

/**
 * List all templates.
 */
async function listTemplates() {
  return templateRepo.findAll();
}

/**
 * Get a single template by ID.
 */
async function getTemplate(id) {
  const template = await templateRepo.findById(id);
  if (!template) {
    const err = new Error('Template not found');
    err.status = 404;
    throw err;
  }
  return template;
}

/**
 * Create a new template.
 */
async function createTemplate({ name, body }) {
  if (!name || !body) {
    const err = new Error('name and body are required');
    err.status = 400;
    throw err;
  }

  const variables = extractVariables(body);
  const insertId = await templateRepo.create({ name, body, variables });
  return templateRepo.findById(insertId);
}

/**
 * Update an existing template.
 */
async function updateTemplate(id, { name, body }) {
  const existing = await templateRepo.findById(id);
  if (!existing) {
    const err = new Error('Template not found');
    err.status = 404;
    throw err;
  }

  const updatedName = name !== undefined ? name : existing.name;
  const updatedBody = body !== undefined ? body : existing.body;
  const variables = extractVariables(updatedBody);

  await templateRepo.update(id, { name: updatedName, body: updatedBody, variables });
  return templateRepo.findById(id);
}

/**
 * Delete a template.
 */
async function deleteTemplate(id) {
  const existing = await templateRepo.findById(id);
  if (!existing) {
    const err = new Error('Template not found');
    err.status = 404;
    throw err;
  }
  await templateRepo.remove(id);
}

module.exports = { listTemplates, getTemplate, createTemplate, updateTemplate, deleteTemplate };
