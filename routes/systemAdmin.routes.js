// routes/systemAdmin.routes.js
// ✅ كل الـ routes دي محمية بـ isSuperAdmin middleware

const express    = require('express');
const router     = express.Router();
const { protect } = require('../middleware/auth');
const ctrl  = require('../controllers/systemAdmin/systemAdmin.controller');

/* ── Super Admin guard ── */
const isSuperAdmin = (req, res, next) => {
  if (req.user?.role !== 'superadmin')
    return res.status(403).json({ message: 'Super admin access only' });
  next();
};

router.use(protect
    , isSuperAdmin);

/* ── Stats ── */
router.get('/stats', ctrl.getStats);

/* ── Tenants ── */
router.get   ('/tenants',          ctrl.listTenants);
router.post  ('/tenants',          ctrl.createTenant);
router.get   ('/tenants/:id',      ctrl.getTenantById);
router.patch ('/tenants/:id/status', ctrl.updateTenantStatus);
router.patch ('/tenants/:id/notes',  ctrl.updateTenantNotes);
router.delete('/tenants/:id',      ctrl.deleteTenant);

/* ── Subscriptions ── */
router.post  ('/subscriptions',            ctrl.createSubscription);
router.patch ('/subscriptions/:id/cancel', ctrl.cancelSubscription);
router.patch ('/subscriptions/:id/paid',   ctrl.markSubscriptionPaid);
router.get   ('/subscriptions/expiring',   ctrl.getExpiringSubscriptions);

module.exports = router;