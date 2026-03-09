const express = require('express');
const router  = express.Router();

const {
  createPolicy,
  getAllPolicies,
  getPolicyById,
  updatePolicy,
  deletePolicy,
  activatePolicy,
  hardDeletePolicy
} = require('../../controllers/overtimeBonus/overtimePolicy.controller');

const { protect, adminOnly } = require('../../middleware/auth');
const adminScopeMiddleware = require('../../middleware/adminScope.middleware');

const superAdminOnly = require('../../middleware/superAdminOnly.middleware');
/* ==============================================
   📋 OvertimePolicy Routes

   Base: /api/overtime-policies

   GET    /api/overtime-policies
   POST   /api/overtime-policies
   GET    /api/overtime-policies/:id
   PUT    /api/overtime-policies/:id
   DELETE /api/overtime-policies/:id
   PATCH  /api/overtime-policies/:id/activate
============================================== */

// ── List + Create ──
router
  .route('/')
  .get(
    protect,
    adminOnly,
    adminScopeMiddleware,
    getAllPolicies
  )
  .post(
    protect,
    adminOnly,
    adminScopeMiddleware,
    createPolicy
  );

// ── Get + Update + Delete ──
router
  .route('/:id')
  .get(
    protect,
    adminOnly,
    adminScopeMiddleware,
    getPolicyById
  )
  .put(
    protect,
    adminOnly,
  (req,res,next)=>{
    console.log("ROUTE HIT PUT POLICY");
    next();
  },
    adminScopeMiddleware,
    updatePolicy
  )
  .delete(
    protect,
    adminOnly,         // بس الـ admin يحذف (soft)
    deletePolicy
  );

// ── Activate ──
// ⚠️ قبل /:id عشان مش يتعامل معاه كـ id
router.patch(
  '/:id/activate',
  protect,
  adminOnly,
  adminScopeMiddleware,
  activatePolicy
);

// 💣 Hard Delete — superAdmin (GLOBAL) فقط
// ⚠️ لازم يجي قبل /:id عشان مش يتعامل مع 'hard' كـ id
router.delete(
  '/:id/hard',
  protect, adminOnly, superAdminOnly,
  hardDeletePolicy
);

module.exports = router;