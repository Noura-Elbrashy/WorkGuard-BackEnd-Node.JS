const router = require('express').Router();
const controller = require('../controllers/leavePolicy.controller');
const { normalizeDay } = require('../helpers/normalizeDay');
const { rebuildYearForUser } = require('../controllers/adminLeaveTools');
const {runYearlyLeaveReset, previewYearlyLeaveReset, runYearlySickReset,previewYearlySickReset,runYearlyLeaveResetUnified,previewYearlyLeaveResetUnified, adjustLeaveBalance,previewLeaveAdjustment} = require("../controllers/adminLeave.controller")
const { protect, adminOnly } = require('../middleware/auth');
const superAdminOnly = require('../middleware/superAdminOnly.middleware');
const protectAdminActions = require('../middleware/protectAdminActions');

const adminScopeMiddleware = require('../middleware/adminScope.middleware');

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


// ✅ Specific routes FIRST (قبل /:id)
//rebuild leave
router.post('/rebuild-leave-year', superAdminOnly,
  rebuildYearForUser
);

router.get(
  '/leaves/yearly-reset/preview',
   superAdminOnly,
previewYearlyLeaveResetUnified
);

router.post('/leaves/yearly-reset/run', superAdminOnly,
runYearlyLeaveResetUnified
);

// ✅ Adjustments

router.post(
  '/leave-adjustments/preview/:userId',
  adminScopeMiddleware,
  previewLeaveAdjustment
);

router.post(
  '/leave-adjustments/:userId',
  protectAdminActions,
  adminScopeMiddleware,
  
  adjustLeaveBalance
);

// ✅ Leave Policies CRUD

// 📋 List
router.get('/',superAdminOnly, controller.getPolicies);

// ➕ Create
router.post('/',superAdminOnly, controller.createPolicy);

// 🔄 Enable / Disable (PUT بدل PATCH)
router.put('/:id/active',superAdminOnly, controller.setPolicyActive);


// 🔍 Get single policy
router.get('/:id', superAdminOnly,controller.getPolicyById);

// ✏️ Update values / note
router.put('/:id',superAdminOnly, controller.updatePolicy);


// 🗑️ Delete
router.delete('/:id',superAdminOnly, controller.deletePolicy);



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





module.exports = router;