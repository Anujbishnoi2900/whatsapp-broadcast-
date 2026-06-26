const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { list, create } = require('../controllers/batch.controller');

const router = Router();

router.get('/', authenticate, list);
router.post('/', authenticate, create);

module.exports = router;
