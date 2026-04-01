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
} = require('../../controllers/overtimeBonus/bonusPolicy.controller');

const { protect, adminOnly } = require('../../middleware/auth');
const adminScopeMiddleware = require('../../middleware/adminScope.middleware');

/* ==============================================
   📋 BonusPolicy Routes

   Base: /api/bonus-policies
============================================== */

router
  .route('/')
  .get(protect, adminOnly, adminScopeMiddleware, getAllPolicies)
  .post(protect, adminOnly, adminScopeMiddleware, createPolicy);

router
  .route('/:id')
  .get(protect, adminOnly, adminScopeMiddleware, getPolicyById)
  .put(protect, adminOnly, adminScopeMiddleware, updatePolicy)
  .delete(protect, adminOnly, adminScopeMiddleware,deletePolicy);

router.patch(
  '/:id/activate',
  protect,
  adminOnly,
  adminScopeMiddleware,
  activatePolicy
);

router.delete(
  '/:id/hard',
  protect,
  adminOnly,
  adminScopeMiddleware,
  hardDeletePolicy
);

module.exports = router;