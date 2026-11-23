// routes/salaryAdvance.routes.js
// Base: /api/salary-advances

const express = require('express');
const router  = express.Router();

const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware   = require('../middleware/adminScope.middleware');
const protectAdminActions    = require('../middleware/protectAdminActions');
const myPayrollLimiter       = require('../middleware/myPayrollLimiter');

const {
  getSettings,
  updateSettings,
  createAdvance,
  disburseAdvance,
  cancelAdvance,
  getAdvances,
  getAdvanceById,
  getMyAdvances,
} = require('../controllers/salaryAdvance.controller');

/* ── Employee self-service (read-only) ──
   ⚠️ قبل '/:id'. عمدًا بدون adminOnly / adminScope. */
router.get('/my', protect, myPayrollLimiter, getMyAdvances);

/* ── Settings ──
   ⚠️ قبل '/:id' عشان 'settings' ما يتفسرش كـ id.
   PUT: GLOBAL admin فقط (متأكد منها جوه الكونترولر). */
router.get('/settings', protect, adminOnly, adminScopeMiddleware, getSettings);
router.patch('/settings', protect, adminOnly, adminScopeMiddleware, updateSettings);

/* ── Admin ── */
router.get('/', protect, adminOnly, adminScopeMiddleware, getAdvances);

// protectAdminActions هنا مناسب: الموظف المستهدف جاي في body.userId
router.post('/', protect, adminOnly, protectAdminActions, adminScopeMiddleware, createAdvance);

router.get('/:id', protect, adminOnly, adminScopeMiddleware, getAdvanceById);

// ⚠️ بدون protectAdminActions: هو بيعتبر params.id = user id،
// وهنا الـ id بتاع السلفة → كان هيرجّع 404 لأدمن الفرع.
// نفس الحماية (self / admin target / scope) متطبقة جوه الكونترولر.
router.patch('/:id/disburse', protect, adminOnly, adminScopeMiddleware, disburseAdvance);
router.patch('/:id/cancel',   protect, adminOnly, adminScopeMiddleware, cancelAdvance);

module.exports = router;