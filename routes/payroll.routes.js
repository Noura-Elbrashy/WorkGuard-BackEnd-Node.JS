// const express = require('express');
// const router = express.Router();
// const { previewPayroll , generatePayroll,approvePayroll, listPayrollRuns,getPayrollRunById} = require('../controllers/payroll.controller');
// const { protect, adminOnly } = require('../middleware/auth');

// router.get('/preview', protect, adminOnly, previewPayroll);
// router.post('/generate', protect, adminOnly, generatePayroll);
// router.post('/:id/approve', protect, adminOnly, approvePayroll);


// router.get('/', protect, adminOnly, listPayrollRuns);
// router.get('/:id',protect, adminOnly, getPayrollRunById);
// module.exports = router;



//----------------------------------------------------------------------




// const express = require('express');
// const router = express.Router();

// const {
//   previewPayroll,
//   generatePayroll,
//   approvePayroll,
//   listPayrollRuns,
//   getPayrollRunById
// } = require('../controllers/payroll.controller');

// const { protect, adminOnly } = require('../middleware/auth');
// const adminScopeMiddleware = require('../middleware/adminScope.middleware');

// /* =========================
//    👀 Preview Payroll
// ========================= */
// router.get(
//   '/preview',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   previewPayroll
// );

// /* =========================
//    📋 List Payroll Runs
// ========================= */
// router.get(
//   '/',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   listPayrollRuns
// );

// /* =========================
//    🧾 Generate Payroll
// ========================= */
// router.post(
//   '/generate',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   generatePayroll
// );

// /* =========================
//    🔒 Approve Payroll
// ========================= */
// router.post(
//   '/:id/approve',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   approvePayroll
// );



// /* =========================
//    👁️ Get Payroll Run By ID
// ========================= */
// router.get(
//   '/:id',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   getPayrollRunById
// );

// module.exports = router;



//---------------------------------------------------------------


// routes/payroll.routes.js


const express             = require('express');
const router              = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware   = require('../middleware/adminScope.middleware');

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


const protectAdminActions = require('../middleware/protectAdminActions');

/* ── Stats ──────────────────────────────────────────── */
router.get(
  '/stats',
  protect, adminOnly, adminScopeMiddleware,
  getPayrollStats
);

/* ── Preview ─────────────────────────────────────────── */
router.get(
  '/preview',
  protect, adminOnly, adminScopeMiddleware,
  previewPayroll
);

/* ── List ────────────────────────────────────────────── */
router.get(
  '/',
  protect, adminOnly, adminScopeMiddleware,
  listPayrollRuns
);

/* ── Generate (single) ───────────────────────────────── */
router.post(
  '/generate',
  protect, adminOnly, adminScopeMiddleware,
  generatePayroll
);

/* ── Bulk Generate ───────────────────────────────────── */
// POST /payroll/bulk-generate
// body: { year, month, branchId?, departmentId?, page?, limit? }
router.post(
  '/bulk-generate',
  protect, adminOnly, adminScopeMiddleware,
  bulkGeneratePayroll
);

/* ── Bulk Approve ────────────────────────────────────── */
// POST /payroll/bulk-approve
// body: { year, month, branchId?, departmentId?, page?, limit? }
router.post(
  '/bulk-approve',
  protect, adminOnly, adminScopeMiddleware,
  bulkApprovePayroll
);

/* ── Approve (single) ────────────────────────────────── */
router.post(
  '/:id/approve',
  protect, adminOnly, adminScopeMiddleware,
  approvePayroll
);

/* ── Update Manual Adjustment ───────────────────────────────── */
router.patch('/:id/adjustment', protect, adminOnly,protectAdminActions, adminScopeMiddleware,updateManualAdjustment);
/* ── Get by ID ───────────────────────────────────────── */
router.get(
  '/:id',
  protect, adminOnly, adminScopeMiddleware,
  getPayrollRunById
);

module.exports = router;