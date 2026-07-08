// controllers/subscriptionStatus.controller.js
const SubscriptionService = require('../services/subscription/SubscriptionService');
const MS_PER_DAY = 86_400_000;
/* ============================================================
   GET /api/subscription-status
   ✅ Global Admin only — the exact same scope as the reminder emails
   ✅ Not a replacement for the email — this is for instant display (Popup/Toast) when the system opens
============================================================ */
exports.getSubscriptionBanner = async (req, res) => {
  try {
    // ⚠️ Relies on adminScope actually being present on req.user from middleware/auth.js
    // (protect). If it's not present, this will return show:false by default without breaking anything.
    const isGlobalAdmin =
      req.user?.role === 'admin' && req.user?.adminScope?.type === 'GLOBAL';
    if (!isGlobalAdmin) {
      return res.json({ show: false });
    }
    const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId);
    if (!subscription) {
      return res.json({ show: false });
    }
    const now = new Date();
    const endDate = new Date(subscription.endDate);
    const daysRemaining = Math.ceil((endDate.getTime() - now.getTime()) / MS_PER_DAY);
    // ── The subscription has actually ended and is within the Grace period ──────
    // ⚠️ The company here is still Tenant.status === 'active' (the Cron hasn't suspended it yet)
    // so this request still goes through, and here we show a clear warning that time is running out.
    if (subscription.status === 'expired' && subscription.graceUntil) {
      const graceDaysRemaining = Math.ceil(
        (new Date(subscription.graceUntil).getTime() - now.getTime()) / MS_PER_DAY
      );
      return res.json({
        show: true,
        level: 'expired',
        graceDaysRemaining: Math.max(graceDaysRemaining, 0),
        graceUntil: subscription.graceUntil,
        planName: subscription.planSlug,
        message:
          graceDaysRemaining > 0
            ? `Your subscription has expired. You have ${graceDaysRemaining} ${graceDaysRemaining === 1 ? 'day' : 'days'} before the account is suspended — renew now.`
            : 'Your subscription and grace period have expired — renew immediately to avoid account suspension.',
      });
    }
    // ── The subscription is active and still within the last 7 days ─────────────────
    if (subscription.status === 'active' && daysRemaining <= 7 && daysRemaining >= 0) {
      let level = 'info';
      if (daysRemaining <= 1) level = 'critical';
      else if (daysRemaining <= 3) level = 'warning';
      return res.json({
        show: true,
        level,
        daysRemaining,
        endDate: subscription.endDate,
        planName: subscription.planSlug,
        message:
          daysRemaining === 0
            ? 'Your subscription expires today!'
            : `Your subscription expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}.`,
      });
    }
    // ── Everything is fine — no alert needed ─────────────────
    return res.json({ show: false });
  } catch (err) {
    console.error('[getSubscriptionBanner]', err);
    // ✅ A failure here must not block the dashboard from loading — return show:false instead of a hard 500
    return res.json({ show: false });
  }
};