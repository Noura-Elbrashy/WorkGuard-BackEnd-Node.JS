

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
  getProfile,
  updateLanguage          
} = require('../controllers/userController');

const { getUserHistory } = require('../controllers/historyController');

const { protect, adminOnly } = require('../middleware/auth');
const protectAdminActions = require('../middleware/protectAdminActions');

const adminScopeMiddleware = require("../middleware/adminScope.middleware")
const canCreateUser =require('../middleware/createUserPermission.middleware')
const superAdminOnly = require('../middleware/superAdminOnly.middleware');
const enforceScopedAccess =require('../middleware/enforceScopedAccess')


const uploadAvatar  = require('../middleware/uploadAvatar.middleware');
const avatarLimiter = require('../middleware/avatarLimiter');
const { uploadMyAvatar, removeMyAvatar } = require('../controllers/profilePicture.controller');

/* =====================
   Auth / Activation (no protect)
===================== */

router.get("/profile", protect, getProfile);

router.patch('/me/language', protect, updateLanguage);


router.put('/me/avatar',    protect, avatarLimiter, uploadAvatar, uploadMyAvatar);
router.delete('/me/avatar', protect, removeMyAvatar);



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

/* =====================
   Reports
===================== */
router.get('/:userId/reports/monthly', protect, adminOnly,adminScopeMiddleware,
  // enforceScopedAccess,
   getMonthlyReport);
// ?year=2024&month=8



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
    router.get('/:id/history', protect, adminOnly, adminScopeMiddleware, getUserHistory);
    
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
