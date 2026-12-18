// routes/Platform/platformTenant.routes.js

const express = require('express');
const router  = express.Router();

const {
  getTenantStats,
  listTenants,
  getTenant,
  createTenant,
  updateTenantStatus,
  activateAccount,
  updateTenant,
  getStorageOverview ,
  getTenantStorage,
  setTenantStorageQuota ,

} = require('../../controllers/Platform/platformTenant.controller');

const {
  protectPlatform,
  requirePermission,
} = require('../../middleware/Platform/platformAuth.middleware');

// ── Activation endpoint — public (مش محتاج auth) ──
router.post('/activate', activateAccount);

// ── كل الـ routes دي محمية ──
router.use(protectPlatform);

// ── Stats — قبل /:id عشان مايتـ match بـ "stats" كـ id ──
router.get('/stats', requirePermission('canViewAllData'), getTenantStats);


router.get('/storage-overview', requirePermission('canViewAllData'), getStorageOverview);

// ── Tenants CRUD ──
router.get  ('/',                  requirePermission('canViewAllData'),   listTenants);
router.post ('/',                  requirePermission('canCreateTenant'),  createTenant);
router.patch('/:id', requirePermission('canViewAllData'), updateTenant);

router.get  ('/:id',              requirePermission('canViewAllData'),   getTenant);

router.patch('/:id/status',       requirePermission('canSuspendTenant'), updateTenantStatus);

router.get('/:id/storage',        requirePermission('canViewAllData'), getTenantStorage);
router.put('/:id/storage-quota',  requirePermission('canViewAllData'), setTenantStorageQuota);

//  router.get('/:id/storage-overview', requirePermission('canViewAllData'), getStorageOverview);
 
module.exports = router;

