// const express = require('express');
// const router = express.Router();
// const { getAllUsers, getUserById, updateUser, deleteUser, addFeedback,updateFeedback,getUserFeedbacks,deleteFeedback ,getMonthlyReport ,registerDevice,getPendingDevices,rejectDevice, approveDevice,addUser,
//   activateAccount,validateToken} = require('../controllers/userController');
//   const reportController = require('../controllers/reportController');
// const { protect, adminOnly } = require('../middleware/auth');
// router.get('/me', protect, getUserById);

// router.get('/pending-devices', protect, adminOnly, getPendingDevices);
// router.get('/:id', protect, getUserById);
// router.put('/:id', protect, adminOnly, updateUser);
// router.delete('/:id', protect, adminOnly, deleteUser);
// router.post('/:id/feedback', protect, adminOnly, addFeedback);
// router.get('/:userId/feedback', protect, adminOnly, getUserFeedbacks);
// router.put('/:userId/feedback/:feedbackId', protect, adminOnly, updateFeedback);
// router.delete('/:userId/feedback/:feedbackId', protect, adminOnly, deleteFeedback);

// // router.get('/:userId/report/:year/:month', protect, adminOnly, getMonthlyReport);
// router.post('/register-device', protect, registerDevice);
// router.post('/approve-device', protect, adminOnly, approveDevice);
// router.post('/reject-device', protect, adminOnly, rejectDevice);
// router.post('/', protect, adminOnly, addUser); // إنشاء موظف جديد (للأدمن فقط)
// router.post('/activate', activateAccount); // تفعيل الحساب
// router.post('/validate-token', validateToken);
// router.get('/', protect, adminOnly, getAllUsers);
// router.get('/:userId/monthly-report', protect, adminOnly, async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, month } = req.query;
    
//     // Validate parameters
//     if (!year || !month) {
//       return res.status(400).json({ message: 'السنة والشهر مطلوبان' });
//     }
    
//     // Call the monthly report function with proper parameters
//     req.params.year = year;
//     req.params.month = month;
//     req.params.userId = userId;
    
//     await getMonthlyReport(req, res);
//   } catch (error) {
//     console.error('خطأ في تحديد مسار التقرير الشهري:', error);
//     res.status(500).json({ message: 'خطأ في إنشاء التقرير الشهري' });
//   }
// });
// router.get('/:userId/report/:year/:month', protect, adminOnly, getMonthlyReport);
// router.get('/:id/report', reportController.getMonthlyReport);
// module.exports = router;

const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
//   deactivateUser,
//   rehireUser,
  // addFeedback,
  // updateFeedback,
  // getUserFeedbacks,
  // deleteFeedback,
  getMonthlyReport,
  registerDevice,
  getPendingDevices,
//   rejectDevice,
//   approveDevice,
//   disableDevice,
  addUser,
//   activateAccount,
//   validateToken,
  getMyAttendanceSummary,
  getUserWeeklyAttendance,
  updateEmploymentStatus,
  toggleUserBiometricsRequirement,
   removeUserDevice,
  toggleUserDeviceStatus,
   approveUserDevice,
  getUserDevices,
  searchUsers,
  getProfile
} = require('../controllers/userController');

const { protect, adminOnly } = require('../middleware/auth');
const protectAdminActions = require('../middleware/protectAdminActions');

const adminScopeMiddleware = require("../middleware/adminScope.middleware")
const canCreateUser =require('../middleware/createUserPermission.middleware')
const superAdminOnly = require('../middleware/superAdminOnly.middleware');
const enforceScopedAccess =require('../middleware/enforceScopedAccess')



/* =====================
   Auth / Activation (no protect)
===================== */
// router.post('/activate', activateAccount);
// router.post('/validate-token', validateToken);
// router.post('/register-device', protect,registerDevice);

router.get("/profile", protect, getProfile);
/* =====================
   Static/specific routes FIRST
===================== */
/* =====================
   Current user
===================== */
router.get('/me', protect, getUserById);
router.get(
  '/attendance-summary',
  protect,
  getMyAttendanceSummary
);
// Weekly attendance for current user
// - No future days
// - No days outside employment
// - dayStatus comes only from recalculateDayForUser

router.get(
  '/me/attendance-week',
  protect,
   getUserWeeklyAttendance
);
// 🔍 lightweight search for selects (HR safe)
router.get('/lookup',protect,adminOnly,adminScopeMiddleware,searchUsers);

// router.get('/pending-devices', protect, adminOnly, adminScopeMiddleware,getPendingDevices);

/* =====================
   Users collection
===================== */

router.get('/', protect, adminOnly,adminScopeMiddleware, getAllUsers);
router.post('/', protect, adminOnly,adminScopeMiddleware,canCreateUser, addUser);

// /* =====================
//    Device routes (specific before /:id)
// ===================== */
// // ✅ approve device
// router.patch(
//   '/:userId/devices/:deviceId/approve',
//   protect,
//   adminOnly,
//    adminScopeMiddleware,
//   //  enforceScopedAccess,
//   approveUserDevice
// );

// // 📱 get all devices for user
// router.get(
//   '/:userId/devices',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   // enforceScopedAccess,
//   getUserDevices
// );



// // ❌ remove device
// router.delete(
//   '/:userId/devices/:deviceId',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   // enforceScopedAccess,
//   removeUserDevice
// );

// // 🔄 enable / disable device
// // router.patch(
// //   '/:userId/devices/:deviceId',
// //   protect,
// //   adminOnly,
// //   toggleUserDeviceStatus
// // );
// router.put(
//   '/:userId/devices/:deviceId',
//   protect,
//   adminOnly,
//   adminScopeMiddleware,
//   // enforceScopedAccess,
//   toggleUserDeviceStatus
// );

/* =====================
   Feedback
===================== */
// router.post('/:id/feedback', protect, adminOnly,adminScopeMiddleware,
//   // enforceScopedAccess,
//  addFeedback);
// router.get('/:userId/feedback', protect,
//   //  enforceScopedAccess,
//   getUserFeedbacks);
// router.put('/:userId/feedback/:feedbackId', protect, adminOnly,adminScopeMiddleware,
//   //  enforceScopedAccess,
//   updateFeedback);
// router.delete('/:userId/feedback/:feedbackId', protect, adminOnly,adminScopeMiddleware, 
//   // enforceScopedAccess,
//   deleteFeedback);

/* =====================
   Reports
===================== */
router.get('/:userId/reports/monthly', protect, adminOnly,adminScopeMiddleware,
  // enforceScopedAccess,
   getMonthlyReport);
// ?year=2024&month=8


/* =====================
   Devices
===================== */





// router.put('/approve-device', protect, adminOnly, approveDevice);

// router.put('/disable-device', protect, adminOnly, disableDevice);
// router.delete('/reject-device', protect, adminOnly, rejectDevice);

// router.post('/reject-device', protect, adminOnly, rejectDevice);





/* =====================
   User lifecycle
===================== */
// router.patch('/:id/deactivate', protect, adminOnly, deactivateUser);
// router.patch('/:id/rehire', protect, adminOnly, rehireUser);
router.put(
  '/:id/employment-status',
  protect,
  adminOnly,
  protectAdminActions,
  adminScopeMiddleware,
  // enforceScopedAccess,
  updateEmploymentStatus
);
//===========biometrics requirement toggle
router.put('/:id/biometrics/require', protect, adminOnly, 
  protectAdminActions,
  adminScopeMiddleware,
  // enforceScopedAccess,
  toggleUserBiometricsRequirement);

/* =====================
   User data
===================== */

router.get('/:id', protect, adminOnly,
   adminScopeMiddleware,
  //  enforceScopedAccess,
    getUserById);
router.put('/:id', protect, adminOnly,
  protectAdminActions,
  adminScopeMiddleware,
  // enforceScopedAccess,
  updateUser);


router.delete('/:id', protect, adminOnly,
  protectAdminActions, adminScopeMiddleware,superAdminOnly,
  // enforceScopedAccess,
  deleteUser);


module.exports = router;
