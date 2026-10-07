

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