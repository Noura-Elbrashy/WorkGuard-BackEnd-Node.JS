// routes/Platform/subscriptionPlan.routes.js
const express = require('express');
const router  = express.Router();

const {
  listPlans,
  getPlan,
  createPlan,
  updatePlan,
  togglePlan,
  deletePlan,
} = require('../../controllers/Platform/subscriptionPlan.controller');

const {
  protectPlatform,
  requirePermission,
} = require('../../middleware/Platform/platformAuth.middleware');

// ── Public — tenants يشوفوا الباقات المتاحة ──────────────
router.get('/', listPlans);

// ── Protected ─────────────────────────────────────────────
router.use(protectPlatform);

router.get   ('/:id',        requirePermission('canManageSubscriptions'), getPlan);
router.post  ('/',           requirePermission('canManageSubscriptions'), createPlan);
router.put   ('/:id',        requirePermission('canManageSubscriptions'), updatePlan);
router.patch ('/:id/toggle', requirePermission('canManageSubscriptions'), togglePlan);
router.delete('/:id',        requirePermission('canManageSubscriptions'), deletePlan);

module.exports = router;