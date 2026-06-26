const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/broadcast.controller');

const router = Router();

router.get('/', authenticate, ctrl.list);
router.post('/', authenticate, ctrl.create);
router.get('/:id', authenticate, ctrl.getOne);
router.get('/:id/logs', authenticate, ctrl.getLogs);
router.get('/:id/logs/summary', authenticate, ctrl.getLogSummary);

module.exports = router;
