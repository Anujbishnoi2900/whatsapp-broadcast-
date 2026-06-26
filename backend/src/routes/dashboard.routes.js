const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { getStats, getChart } = require('../controllers/dashboard.controller');

const router = Router();

router.get('/stats', authenticate, getStats);
router.get('/chart', authenticate, getChart);

module.exports = router;
