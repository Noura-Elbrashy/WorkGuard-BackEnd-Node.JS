// routes/Platform/subscriptionRenewal.js
const express = require('express');
const router  = express.Router();

const subscriptionRenewal = require('../../controllers/Platform/subscriptionRenewal');

const {
  protectPlatform,
  requirePermission,
} = require('../../middleware/Platform/platformAuth.middleware');

router.use(protectPlatform);

router.get('/tenants/:id/renewal-preview',subscriptionRenewal.previewRenewal);
router.post('/tenants/:id/renew',          subscriptionRenewal.renewSubscription);
router.get('/tenants/:id/renewals', subscriptionRenewal.listRenewals);

module.exports = router; 