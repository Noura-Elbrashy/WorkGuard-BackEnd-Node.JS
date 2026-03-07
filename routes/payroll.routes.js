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

const express = require('express');
const router = express.Router();

const {
  previewPayroll,
  generatePayroll,
  approvePayroll,
  listPayrollRuns,
  getPayrollRunById
} = require('../controllers/payroll.controller');

const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware = require('../middleware/adminScope.middleware');

/* =========================
   👀 Preview Payroll
========================= */
router.get(
  '/preview',
  protect,
  adminOnly,
  adminScopeMiddleware,
  previewPayroll
);

/* =========================
   📋 List Payroll Runs
========================= */
router.get(
  '/',
  protect,
  adminOnly,
  adminScopeMiddleware,
  listPayrollRuns
);

/* =========================
   🧾 Generate Payroll
========================= */
router.post(
  '/generate',
  protect,
  adminOnly,
  adminScopeMiddleware,
  generatePayroll
);

/* =========================
   🔒 Approve Payroll
========================= */
router.post(
  '/:id/approve',
  protect,
  adminOnly,
  adminScopeMiddleware,
  approvePayroll
);



/* =========================
   👁️ Get Payroll Run By ID
========================= */
router.get(
  '/:id',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getPayrollRunById
);

module.exports = router;
