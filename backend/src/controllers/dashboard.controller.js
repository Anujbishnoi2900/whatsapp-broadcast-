const dashboardService = require('../services/dashboard.service');

/**
 * GET /api/dashboard/stats
 */
async function getStats(req, res, next) {
  try {
    const data = await dashboardService.getStats();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/dashboard/chart
 */
async function getChart(req, res, next) {
  try {
    const data = await dashboardService.getChartData();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

module.exports = { getStats, getChart };
