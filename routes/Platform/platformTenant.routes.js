// const express = require('express');
// const router = express.Router();

// const { protectPlatform } = require('../../middleware/Platform/platformAuth.middleware');
// const { createTenant } = require('../../controllers/Platform/platformTenant.controller');

// // 🔐 protected
// router.post('/tenants', protectPlatform, createTenant);

// module.exports = router;


















// // routes/Platform/platformTenant.routes.js
// const express = require('express');
// const router  = express.Router();

// const {
//   createTenant,
//   listTenants,
//   getTenant,
//   updateTenantStatus,
// } = require('../../controllers/Platform/platformTenant.controller');

// const {
//   protectPlatform,
//   requirePermission,
// } = require('../../middleware/Platform/platformAuth.middleware');

// router.use(protectPlatform);

// router.get   ('/',           requirePermission('canViewAllData'),   listTenants);
// router.get   ('/:id',        requirePermission('canViewAllData'),   getTenant);
// router.post  ('/',           requirePermission('canCreateTenant'),  createTenant);
// router.patch ('/:id/status', requirePermission('canSuspendTenant'), updateTenantStatus);

// module.exports = router;











// routes/Platform/platformTenant.routes.js
// 'use strict';

// const express = require('express');
// const router  = express.Router();

// const {
//   getTenantStats,
//   listTenants,
//   getTenant,
//   createTenant,
//   updateTenantStatus,
// } = require('../../controllers/Platform/platformTenant.controller');

// const {
//   protectPlatform,
//   requirePermission,
// } = require('../../middleware/Platform/platformAuth.middleware');

// router.use(protectPlatform);

// // ✅ /stats BEFORE /:id — order matters
// router.get   ('/stats',         requirePermission('canViewAllData'),   getTenantStats);
// router.get   ('/',              requirePermission('canViewAllData'),   listTenants);
// router.get   ('/:id',          requirePermission('canViewAllData'),   getTenant);
// router.post  ('/',              requirePermission('canCreateTenant'),  createTenant);
// router.patch ('/:id/status',   requirePermission('canSuspendTenant'), updateTenantStatus);

// module.exports = router;




// routes/Platform/platformTenant.routes.js
'use strict';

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

// ── Tenants CRUD ──
router.get  ('/',                  requirePermission('canViewAllData'),   listTenants);
router.post ('/',                  requirePermission('canCreateTenant'),  createTenant);
router.patch('/:id', requirePermission('canViewAllData'), updateTenant);

router.get  ('/:id',              requirePermission('canViewAllData'),   getTenant);
router.patch('/:id/status',       requirePermission('canSuspendTenant'), updateTenantStatus);

module.exports = router;

