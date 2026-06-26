const multer = require('multer');

const ALLOWED_MIMETYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
];

const ALLOWED_EXTENSIONS = ['.xlsx', '.xls'];

/**
 * File filter that accepts only Excel files (.xlsx / .xls).
 * Checks both MIME type and file extension for robustness.
 */
function fileFilter(req, file, cb) {
  const mimeOk = ALLOWED_MIMETYPES.includes(file.mimetype);

  // Extract extension from original filename (lower-cased)
  const originalName = (file.originalname || '').toLowerCase();
  const extOk = ALLOWED_EXTENSIONS.some((ext) => originalName.endsWith(ext));

  if (mimeOk || extOk) {
    cb(null, true);
  } else {
    const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE');
    err.message = 'Only .xlsx and .xls files are allowed';
    cb(err, false);
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter,
});

/**
 * Middleware: accept a single file under the field name "file".
 */
const uploadSingle = upload.single('file');

/**
 * Error-handling middleware for multer errors.
 * Must be used AFTER uploadSingle in the route chain.
 *
 * - LIMIT_FILE_SIZE  → 413 Payload Too Large
 * - Wrong file type  → 400 Bad Request
 * - Other multer err → 400 Bad Request
 */
function handleUploadError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File too large. Maximum allowed size is 10 MB.' });
    }
    // LIMIT_UNEXPECTED_FILE or any other multer error
    return res.status(400).json({ error: err.message || 'Invalid file upload.' });
  }

  // Non-multer errors pass through to the global error handler
  next(err);
}

module.exports = { uploadSingle, handleUploadError };
