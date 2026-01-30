const router = require('express').Router();
const controller = require('../controllers/attendancePolicy.controller');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, adminOnly);

router.get('/', controller.getPolicies);
router.post('/', controller.createPolicy);
router.put('/:id', controller.updatePolicy);
router.put('/:id/active', controller.setActive);
router.delete('/:id', controller.deletePolicy);

router.get(
  '/users/:id/effective-policy',
  controller.getUserEffectivePolicy
);

router.get(
  '/users/:id/attendance-policies',
  controller.getUserBranchPolicies
);
// routes/attendancePolicy.routes.js
router.get(
  '/users/:id/assigned',
  controller.getUserAssignedAttendancePolicies
);

router.get(
  '/:id/activation-history',
  controller.getActivationHistory
);



module.exports = router;
