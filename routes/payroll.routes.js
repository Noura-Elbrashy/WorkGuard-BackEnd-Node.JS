

// // routes/payroll.routes.js


// const express             = require('express');
// const router              = express.Router();
// const { protect, adminOnly } = require('../middleware/auth');
// const adminScopeMiddleware   = require('../middleware/adminScope.middleware');

// const {
//   previewPayroll,
//   generatePayroll,
//   bulkGeneratePayroll,
//   approvePayroll,
//   bulkApprovePayroll,
//   listPayrollRuns,
//   getPayrollRunById,
//   getPayrollStats,
//   updateManualAdjustment,
// } = require('../controllers/payroll.controller');


// const protectAdminActions = require('../middleware/protectAdminActions');

// /* ── Stats ──────────────────────────────────────────── */
// router.get(
//   '/stats',
//   protect, adminOnly, adminScopeMiddleware,
//   getPayrollStats
// );

// /* ── Preview ─────────────────────────────────────────── */
// router.get(
//   '/preview',
//   protect, adminOnly, adminScopeMiddleware,
//   previewPayroll
// );

// /* ── List ────────────────────────────────────────────── */
// router.get(
//   '/',
//   protect, adminOnly, adminScopeMiddleware,
//   listPayrollRuns
// );

// /* ── Generate (single) ───────────────────────────────── */
// router.post(
//   '/generate',
//   protect, adminOnly, adminScopeMiddleware,
//   generatePayroll
// );

// /* ── Bulk Generate ───────────────────────────────────── */
// // POST /payroll/bulk-generate
// // body: { year, month, branchId?, departmentId?, page?, limit? }
// router.post(
//   '/bulk-generate',
//   protect, adminOnly, adminScopeMiddleware,
//   bulkGeneratePayroll
// );

// /* ── Bulk Approve ────────────────────────────────────── */
// // POST /payroll/bulk-approve
// // body: { year, month, branchId?, departmentId?, page?, limit? }
// router.post(
//   '/bulk-approve',
//   protect, adminOnly, adminScopeMiddleware,
//   bulkApprovePayroll
// );

// /* ── Approve (single) ────────────────────────────────── */
// router.post(
//   '/:id/approve',
//   protect, adminOnly, adminScopeMiddleware,
//   approvePayroll
// );

// /* ── Update Manual Adjustment ───────────────────────────────── */
// router.patch('/:id/adjustment', protect, adminOnly,protectAdminActions, adminScopeMiddleware,updateManualAdjustment);
// /* ── Get by ID ───────────────────────────────────────── */
// router.get(
//   '/:id',
//   protect, adminOnly, adminScopeMiddleware,
//   getPayrollRunById
// );

// module.exports = router;


// routes/payroll.routes.js

const express             = require('express');
const router              = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware   = require('../middleware/adminScope.middleware');
const protectAdminActions    = require('../middleware/protectAdminActions');
const myPayrollLimiter       = require('../middleware/myPayrollLimiter');

const {
  previewPayroll,
  generatePayroll,
  bulkGeneratePayroll,
  approvePayroll,
  bulkApprovePayroll,
  listPayrollRuns,
  getPayrollRunById,
  getPayrollStats,
  updateManualAdjustment,
} = require('../controllers/payroll.controller');

const {
  getMyPayrollRuns,
  getMyPayrollRunById,
   getMyPayrollDaily,
} = require('../controllers/myPayroll.controller');

const { previewRegister, exportRegister,listBatches } = require('../controllers/payrollRegister.controller');
const { payrollExportLimiter } = require('../middleware/ratelimiter');

/* ============================================================
   Employee self-service (read-only, own data only)
   ⚠️ لازم تيجي قبل '/:id' عشان 'my' ما يتفسرش كـ id
   عمداً: بدون adminOnly وبدون adminScopeMiddleware
============================================================ */
router.get('/my',     protect, myPayrollLimiter, getMyPayrollRuns);
router.get('/my/:id', protect, myPayrollLimiter, getMyPayrollRunById);
router.get('/my/:id/daily', protect, myPayrollLimiter, getMyPayrollDaily);
 



router.get('/register', protect, adminOnly, adminScopeMiddleware, previewRegister);
router.post('/register/export', protect, adminOnly, protectAdminActions, adminScopeMiddleware, payrollExportLimiter, exportRegister);
router.get('/register/batches', protect, adminOnly, adminScopeMiddleware, listBatches);
/* ============================================================
   Admin routes (بدون أي تغيير)
============================================================ */

/* ── Stats ── */
router.get('/stats', protect, adminOnly, adminScopeMiddleware, getPayrollStats);

/* ── Preview ── */
router.get('/preview', protect, adminOnly, adminScopeMiddleware, previewPayroll);

/* ── List ── */
router.get('/', protect, adminOnly, adminScopeMiddleware, listPayrollRuns);

/* ── Generate (single) ── */
router.post('/generate', protect, adminOnly, adminScopeMiddleware, generatePayroll);

/* ── Bulk Generate ── */
router.post('/bulk-generate', protect, adminOnly, adminScopeMiddleware, bulkGeneratePayroll);

/* ── Bulk Approve ── */
router.post('/bulk-approve', protect, adminOnly, adminScopeMiddleware, bulkApprovePayroll);

/* ── Approve (single) ── */
router.post('/:id/approve', protect, adminOnly, adminScopeMiddleware, approvePayroll);

/* ── Manual Adjustment ── */
router.patch('/:id/adjustment', protect, adminOnly, protectAdminActions, adminScopeMiddleware, updateManualAdjustment);

/* ── Get by ID ── */
router.get('/:id', protect, adminOnly, adminScopeMiddleware, getPayrollRunById);

module.exports = router;