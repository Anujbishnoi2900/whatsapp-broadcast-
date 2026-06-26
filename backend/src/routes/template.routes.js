const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/template.controller');

const router = Router();

router.get('/', authenticate, ctrl.list);
router.get('/:id', authenticate, ctrl.getOne);
router.post('/', authenticate, ctrl.create);
router.put('/:id', authenticate, ctrl.update);
router.delete('/:id', authenticate, ctrl.remove);

module.exports = router;
