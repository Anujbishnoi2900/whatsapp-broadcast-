const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { uploadSingle, handleUploadError } = require('../middlewares/upload.middleware');
const ctrl = require('../controllers/student.controller');

const router = Router();

// IMPORTANT: /import MUST be registered before /:id
// Otherwise Express matches "import" as the :id parameter.
router.post('/import', authenticate, uploadSingle, handleUploadError, ctrl.importStudents);

router.get('/',    authenticate, ctrl.list);
router.get('/:id', authenticate, ctrl.getOne);
router.post('/',   authenticate, ctrl.create);
router.put('/:id', authenticate, ctrl.update);
router.delete('/:id', authenticate, ctrl.remove);

module.exports = router;
