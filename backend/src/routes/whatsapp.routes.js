const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { getStatus, logout } = require('../controllers/whatsapp.controller');

const router = Router();

router.get('/status', authenticate, getStatus);
router.post('/logout', authenticate, logout);

module.exports = router;
