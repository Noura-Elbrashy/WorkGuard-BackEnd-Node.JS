const router = require('express').Router();
const controller = require('../controllers/attendancePolicy.controller');
const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware= require("../middleware/adminScope.middleware")
router.use(protect, adminOnly,adminScopeMiddleware);

// ✅ Specific routes FIRST

router.get('/resolve', protect, adminOnly, adminScopeMiddleware,controller.resolvePolicy);

router.get(
  '/users/:id/effective-policy',
  controller.getUserEffectivePolicy
);

router.get(
  '/users/:id/attendance-policies',
  controller.getUserBranchPolicies
);
router.get(
  '/users/:id/assigned',
  controller.getUserAssignedAttendancePolicies
);

router.get(
  '/:id/activation-history',
  controller.getActivationHistory
);

// ✅ Generic routes AFTER

router.get('/', controller.getPolicies);
router.post('/',
  // adminScopeMiddleware,
    controller.createPolicy);

router.put('/:id/active',
  // adminScopeMiddleware, 
  controller.setActive);
  router.put('/:id',
  // adminScopeMiddleware,
   controller.updatePolicy);
router.delete('/:id',
  // adminScopeMiddleware,
   controller.deletePolicy);



module.exports = router;
