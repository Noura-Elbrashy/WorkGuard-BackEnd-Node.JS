// controllers/Platform/subscriptionRenewal.js
const SubscriptionService = require('../../services/subscription/SubscriptionService');
const SubscriptionRenewal = require('../../models/Platform/SubscriptionRenewal');
const PlatformLog = require('../../models/Platform/PlatformLog');
const {
  TenantBillingService,
} = require('../../services/subscription/TenantBillingService');
/**
 * فقط owner_admin أو صاحب صلاحية canManageSubscriptions
 */
function canManageSubscriptions(platformUser) {
  return (
    platformUser.role === 'owner_admin' ||
    platformUser.permissions?.canManageSubscriptions === true
  );
}

/* ============================================================
   PREVIEW — حساب فاتورة التجديد بدون تنفيذ أي تغيير
   GET /platform/tenants/:id/renewal-preview?planSlug=professional
============================================================ */
exports.previewRenewal = async (req, res) => {
  try {
    if (!canManageSubscriptions(req.platformUser)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const tenantId = req.params.id;
    const { planSlug } = req.query;

    if (!planSlug) {
      return res.status(400).json({ message: 'planSlug query param is required' });
    }
const preview =
await TenantBillingService.getRenewalPreview(
    tenantId,
    planSlug,
);
    // const preview = await SubscriptionService.calculateRenewalCost(tenantId, planSlug);

    return res.json({ success: true, data: preview });

  } catch (err) {
    console.error('[previewRenewal]', err);
    if (/not found or inactive/.test(err.message)) {
      return res.status(400).json({ message: err.message });
    }
    return res.status(500).json({ message: 'Failed to calculate renewal preview' });
  }
};

/* ============================================================
   RENEW / CHANGE PLAN — تنفيذ فعلي (Transaction)
   POST /platform/tenants/:id/renew
   body: { planSlug?, paymentMethod?, paymentStatus?, paidAt?, notes? }
============================================================ */
exports.renewSubscription = async (req, res) => {
  try {
    if (!canManageSubscriptions(req.platformUser)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const tenantId = req.params.id;
    const { planSlug, paymentMethod, paymentStatus, paidAt, notes } = req.body;

    const result = await SubscriptionService.renewSubscription(tenantId, {
      planSlug,
      renewedBy: req.platformUser._id,
      paymentMethod,
      paymentStatus,
      paidAt: paidAt ? new Date(paidAt) : undefined,
      notes,
    });

    return res.status(201).json({
      success: true,
      message:
        result.renewalType === 'renew'
          ? 'Subscription renewed successfully'
          : `Subscription plan changed successfully (${result.renewalType})`,
      data: {
        renewalType: result.renewalType,
        newSubscription: result.newSubscription,
        totalAmount: result.breakdown.totalAmount,
        renewalRecordId: result.renewalRecord._id,
      },
    });

  } catch (err) {
    console.error('[renewSubscription]', err);

    PlatformLog.create({
      userId: req.platformUser?._id,
      tenantId: req.params.id,
      action: 'renewSubscription',
      status: 'error',
      ip: req.ip,
      reason: err.message,
    }).catch(() => {});

    if (/not found/i.test(err.message)) {
      return res.status(400).json({ message: err.message });
    }
    return res.status(500).json({ message: 'Failed to renew subscription' });
  }
};

/* ============================================================
   HISTORY — سجل كل عمليات التجديد لشركة معينة
   GET /platform/tenants/:id/renewals
============================================================ */
exports.listRenewals = async (req, res) => {
  try {
    if (!canManageSubscriptions(req.platformUser)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const tenantId = req.params.id;
    const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
    const skip  = (page - 1) * limit;

    const [data, total] = await Promise.all([
      SubscriptionRenewal.find({ tenantId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('renewedBy', 'name email')
        .lean(),
      SubscriptionRenewal.countDocuments({ tenantId }),
    ]);

    return res.json({
      data,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });

  } catch (err) {
    console.error('[listRenewals]', err);
    return res.status(500).json({ message: 'Failed to fetch renewal history' });
  }
};