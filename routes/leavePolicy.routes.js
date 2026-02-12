const router = require('express').Router();
const controller = require('../controllers/leavePolicy.controller');

const { rebuildYearForUser } = require('../controllers/adminLeaveTools');
const {runYearlyLeaveReset, previewYearlyLeaveReset, runYearlySickReset,previewYearlySickReset,runYearlyLeaveResetUnified,previewYearlyLeaveResetUnified, adjustLeaveBalance,previewLeaveAdjustment} = require("../controllers/adminLeave.controller")
const { protect, adminOnly } = require('../middleware/auth');
const superAdminOnly = require('../middleware/superAdminOnly.middleware');

// 🔐 حماية كاملة
router.use( protect, adminOnly );

/**
 * 📋 List policies
 * GET /api/admin/leave-policies
 * query:
 *  - scope
 *  - active=true|false
 *  - page
 *  - limit
 */
// 📋 List
router.get('/',superAdminOnly, controller.getPolicies);

// ➕ Create
router.post('/',superAdminOnly, controller.createPolicy);
// 🔍 Get single policy
router.get('/:id', superAdminOnly,controller.getPolicyById);

// ✏️ Update values / note
router.put('/:id',superAdminOnly, controller.updatePolicy);

// 🔄 Enable / Disable (PUT بدل PATCH)
router.put('/:id/active',superAdminOnly, controller.setPolicyActive);

// 🗑️ Delete
router.delete('/:id',superAdminOnly, controller.deletePolicy);


//rebuild leave
router.post('/rebuild-leave-year',rebuildYearForUser
);

//leave reset
// router.get('/leaves/yearly-reset/preview',protect, adminOnly,previewYearlyLeaveReset
// );

// router.post(
// '/leaves/yearly-reset/run', protect, adminOnly,runYearlyLeaveReset);



// router.get(
//   '/leaves/sick-reset/preview',protect,adminOnly,
// previewYearlySickReset
// );

// router.post('/leaves/sick-reset/run',protect,adminOnly,
// runYearlySickReset
// );

router.get(
  '/leaves/yearly-reset/preview',
previewYearlyLeaveResetUnified
);

router.post('/leaves/yearly-reset/run',
runYearlyLeaveResetUnified
);

router.post(
  '/leave-adjustments/:userId',
  
  adjustLeaveBalance
);

router.post(
  '/leave-adjustments/preview/:userId',
  
  previewLeaveAdjustment
);

module.exports = router;