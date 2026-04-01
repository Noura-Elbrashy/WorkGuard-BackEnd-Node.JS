const express = require('express');
const router = express.Router();


const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware = require("../middleware/adminScope.middleware")
const canCreateUser =require('../middleware/createUserPermission.middleware')
const enforceScopedAccess =require('../middleware/enforceScopedAccess')

const protectAdminActions = require('../middleware/protectAdminActions');



const {
    registerDevice,
    getPendingDevices,
    getUserDevices,
    approveUserDevice,
    toggleUserDeviceStatus,
    removeUserDevice
    
}= require('../controllers/deviceController');



router.post('/register-device', protect,registerDevice);

router.get('/pending-devices', protect, adminOnly, adminScopeMiddleware,getPendingDevices);

/* =====================
   Device routes (specific before /:id)
===================== */
// ✅ approve device
router.patch(
  '/:userId/devices/:deviceId/approve',
  protect,
  adminOnly,
  protectAdminActions,
   adminScopeMiddleware,
  //  enforceScopedAccess,
  approveUserDevice
);

// 📱 get all devices for user
router.get(
  '/:userId/devices',
  protect,
  adminOnly,
  adminScopeMiddleware,
  // enforceScopedAccess,
  getUserDevices
);





// 🔄 enable / disable device
// router.patch(
//   '/:userId/devices/:deviceId',
//   protect,
//   adminOnly,
//   toggleUserDeviceStatus
// );
router.put(
  '/:userId/devices/:deviceId',
  protect,
  adminOnly,
  protectAdminActions,
  adminScopeMiddleware,
  // enforceScopedAccess,
  toggleUserDeviceStatus
);

// ❌ remove device
router.delete(
  '/:userId/devices/:deviceId',
  protect,
  adminOnly,
  protectAdminActions,
  adminScopeMiddleware,
  // enforceScopedAccess,
  removeUserDevice
);

module.exports = router;