const express = require('express');
const router = express.Router();
const multer = require('multer');
// const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } }); 
// 
// routes/bulkImport.routes.js
const ALLOWED_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls (بعض المتصفحات بتبعتها كده)
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },// ✅ 15MB — يستوعب ملفات آلاف الصفوف
  fileFilter: (req, file, cb) => {
    const ext = file.originalname.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls'].includes(ext) || !ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only .xlsx or .xls files are allowed'), false);
    }
    cb(null, true);
  },
});

const bulkImportController = require('../controllers/bulkImport/employeeBulkImportController');

const adminScopeMiddleware = require('../middleware/adminScope.middleware');

const { protect, adminOnly } = require('../middleware/auth');


router.use(protect, adminOnly, adminScopeMiddleware);


router.post('/bulk-import/validate', upload.single('file'), bulkImportController.validateEmployeeImport);
router.post('/bulk-import/confirm', bulkImportController.confirmEmployeeImport);
router.get('/bulk-import/session/:id', bulkImportController.getImportSession);
router.get('/bulk-import/session/:id/errors', bulkImportController.getImportSessionErrors);
router.get('/bulk-import/template', bulkImportController.downloadEmployeeImportTemplate);

module.exports = router;