// const express = require('express');
// const router = express.Router();
// const {
//   getRemotePermissions,
//   revokeRemotePermission,
//   getPermissionsStats,
//    bulkGrantRemotePermission,
//     grantRemotePermission,
// } = require('../controllers/remotePermissionController');

// const { protect, adminOnly } = require('../middleware/auth');

// router.post('/permissions/grant-remote-permission', protect, adminOnly,grantRemotePermission);

// router.post('/permissions/remote-permissions', protect, adminOnly,bulkGrantRemotePermission);


// // Get all permissions (paginated)
// router.get('/permissions', protect, adminOnly, getRemotePermissions);

// // Get statistics
// router.get('/permissions/stats', protect, adminOnly, getPermissionsStats);

// // Revoke permission
// router.delete(
//   '/permissions/:userId/:permissionId',
//   protect,
//   adminOnly,
//   revokeRemotePermission
// );

// module.exports = router;


const express = require('express');
const router = express.Router();

const {
  getRemotePermissions,
  revokeRemotePermission,
  getPermissionsStats,
  bulkGrantRemotePermission,
  grantRemotePermission,
} = require('../controllers/remotePermissionController');

const { protect, adminOnly } = require('../middleware/auth');
const adminScopeMiddleware = require('../middleware/adminScope.middleware');

// ✅ Specific routes FIRST

router.get(
  '/permissions/stats',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getPermissionsStats
);
// ===============================
// Grant permissions
// ===============================
router.post(
  '/permissions/grant-remote-permission',
  protect,
  adminOnly,
  adminScopeMiddleware,
  grantRemotePermission
);

router.post(
  '/permissions/remote-permissions',
  protect,
  adminOnly,
  adminScopeMiddleware,
  bulkGrantRemotePermission
);

// ===============================
// Read permissions
// ===============================
router.get(
  '/permissions',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getRemotePermissions
);


// ✅ Dynamic routes LAST

// ===============================
// Revoke
// ===============================
router.delete(
  '/permissions/:userId/:permissionId',
  protect,
  adminOnly,
  adminScopeMiddleware,
  revokeRemotePermission
);

module.exports = router;
