const broadcastService = require('../services/broadcast.service');
const messageLogRepo = require('../repositories/messageLog.repository');

/**
 * GET /api/broadcasts
 */
async function list(req, res, next) {
  try {
    const data = await broadcastService.listBroadcasts();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/broadcasts/:id
 */
async function getOne(req, res, next) {
  try {
    const data = await broadcastService.getBroadcast(parseInt(req.params.id, 10));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/broadcasts
 */
async function create(req, res, next) {
  try {
    const { name, template_id, studentIds } = req.body;
    const data = await broadcastService.createBroadcast({
      name,
      template_id,
      studentIds,
      created_by: req.userId,
    });
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/broadcasts/:id/logs
 */
async function getLogs(req, res, next) {
  try {
    const { status, dateFrom, dateTo } = req.query;
    const data = await messageLogRepo.findByBroadcast(
      parseInt(req.params.id, 10),
      { status, dateFrom, dateTo }
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/broadcasts/:id/logs/summary
 */
async function getLogSummary(req, res, next) {
  try {
    const data = await messageLogRepo.summary(parseInt(req.params.id, 10));
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, create, getLogs, getLogSummary };
