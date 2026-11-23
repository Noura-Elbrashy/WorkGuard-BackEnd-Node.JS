// routes/salaryAdvance.routes.js
// Base: /api/salary-advances

const express = require('express');
const router  = express.Router();

const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware   = require('../middleware/adminScope.middleware');
const protectAdminActions    = require('../middleware/protectAdminActions');
const myPayrollLimiter       = require('../middleware/myPayrollLimiter');
const { myAdvanceWriteLimiter } = require('../middleware/ratelimiter'); 

const {
  getSettings,
  updateSettings,
  createAdvance,
  requestAdvance,
  approveRequest,
  rejectRequest,
  withdrawRequest,
  disburseAdvance,
  cancelAdvance,
  getAdvances,
  getAdvanceById,
  getMyAdvances,
} = require('../controllers/salaryAdvance.controller');

/* ── Employee self-service ──
   ⚠️ كلها قبل '/:id'. عمدًا بدون adminOnly / adminScope.
   الهوية من التوكن، والملكية متفحصة جوه الكونترولر (user = req.user._id). */
router.get('/my', protect, myPayrollLimiter, getMyAdvances);
router.post('/my/request', protect, myAdvanceWriteLimiter, requestAdvance);
router.patch('/my/:id/withdraw', protect, myAdvanceWriteLimiter, withdrawRequest);

/* ── Settings ──
   ⚠️ قبل '/:id' عشان 'settings' ما يتفسرش كـ id.
   PATCH: GLOBAL admin فقط (متأكد منها جوه الكونترولر). */
router.get('/settings', protect, adminOnly, adminScopeMiddleware, getSettings);
router.patch('/settings', protect, adminOnly, adminScopeMiddleware, updateSettings);

/* ── Admin ── */
router.get('/', protect, adminOnly, adminScopeMiddleware, getAdvances);

// protectAdminActions هنا مناسب: الموظف المستهدف جاي في body.userId
router.post('/', protect, adminOnly, protectAdminActions, adminScopeMiddleware, createAdvance);

router.get('/:id', protect, adminOnly, adminScopeMiddleware, getAdvanceById);

// ⚠️ بدون protectAdminActions: هو بيعتبر params.id = user id،
// وهنا الـ id بتاع السلفة. نفس الحماية (self / admin target / scope) جوه الكونترولر.
router.patch('/:id/approve',  protect, adminOnly, adminScopeMiddleware, approveRequest);
router.patch('/:id/reject',   protect, adminOnly, adminScopeMiddleware, rejectRequest);
router.patch('/:id/disburse', protect, adminOnly, adminScopeMiddleware, disburseAdvance);
router.patch('/:id/cancel',   protect, adminOnly, adminScopeMiddleware, cancelAdvance);

module.exports = router;