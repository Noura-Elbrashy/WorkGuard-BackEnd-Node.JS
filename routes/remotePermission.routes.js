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

router.post('/permissions/grant-remote-permission', protect, adminOnly,grantRemotePermission);

router.post('/permissions/remote-permissions', protect, adminOnly,bulkGrantRemotePermission);


// Get all permissions (paginated)
router.get('/permissions', protect, adminOnly, getRemotePermissions);

// Get statistics
router.get('/permissions/stats', protect, adminOnly, getPermissionsStats);

// Revoke permission
router.delete(
  '/permissions/:userId/:permissionId',
  protect,
  adminOnly,
  revokeRemotePermission
);

module.exports = router;