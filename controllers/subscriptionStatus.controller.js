// // controllers/subscriptionStatus.controller.js
// const SubscriptionService = require('../services/subscription/SubscriptionService');
// const MS_PER_DAY = 86_400_000;
// /* ============================================================
//    GET /api/subscription-status
//    ✅ Global Admin only — the exact same scope as the reminder emails
//    ✅ Not a replacement for the email — this is for instant display (Popup/Toast) when the system opens
// ============================================================ */
// exports.getSubscriptionBanner = async (req, res) => {
//   try {
//     // ⚠️ Relies on adminScope actually being present on req.user from middleware/auth.js
//     // (protect). If it's not present, this will return show:false by default without breaking anything.
//     const isGlobalAdmin =
//       req.user?.role === 'admin' && req.user?.adminScope?.type === 'GLOBAL';
//     if (!isGlobalAdmin) {
//       return res.json({ show: false });
//     }
//     const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId);
//     if (!subscription) {
//       return res.json({ show: false });
//     }
//     const now = new Date();
//     const endDate = new Date(subscription.endDate);
//     const daysRemaining = Math.ceil((endDate.getTime() - now.getTime()) / MS_PER_DAY);
//     // ── The subscription has actually ended and is within the Grace period ──────
//     // ⚠️ The company here is still Tenant.status === 'active' (the Cron hasn't suspended it yet)
//     // so this request still goes through, and here we show a clear warning that time is running out.
//     if (subscription.status === 'expired' && subscription.graceUntil) {
//       const graceDaysRemaining = Math.ceil(
//         (new Date(subscription.graceUntil).getTime() - now.getTime()) / MS_PER_DAY
//       );
//       return res.json({
//         show: true,
//         level: 'expired',
//         graceDaysRemaining: Math.max(graceDaysRemaining, 0),
//         graceUntil: subscription.graceUntil,
//         planName: subscription.planSlug,
//         message:
//           graceDaysRemaining > 0
//             ? `Your subscription has expired. You have ${graceDaysRemaining} ${graceDaysRemaining === 1 ? 'day' : 'days'} before the account is suspended — renew now.`
//             : 'Your subscription and grace period have expired — renew immediately to avoid account suspension.',
//       });
//     }
//     // ── The subscription is active and still within the last 7 days ─────────────────
//     if (subscription.status === 'active' && daysRemaining <= 7 && daysRemaining >= 0) {
//       let level = 'info';
//       if (daysRemaining <= 1) level = 'critical';
//       else if (daysRemaining <= 3) level = 'warning';
//       return res.json({
//         show: true,
//         level,
//         daysRemaining,
//         endDate: subscription.endDate,
//         planName: subscription.planSlug,
//         message:
//           daysRemaining === 0
//             ? 'Your subscription expires today!'
//             : `Your subscription expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}.`,
//       });
//     }
//     // ── Everything is fine — no alert needed ─────────────────
//     return res.json({ show: false });
//   } catch (err) {
//     console.error('[getSubscriptionBanner]', err);
//     // ✅ A failure here must not block the dashboard from loading — return show:false instead of a hard 500
//     return res.json({ show: false });
//   }
// };


// controllers/subscriptionStatus.controller.js

// ✅ Imported directly from TenantBillingService — SubscriptionService.js
// does NOT re-export getCurrentSubscription in its module.exports
// (it's imported there but never added to the exports object), so
// going through SubscriptionService would throw "not a function".
const { getCurrentSubscription } = require('../services/subscription/TenantBillingService');

const MS_PER_DAY = 86_400_000;

/* ============================================================
   GET /api/subscription-status
   ✅ Global Admin only — same scope as the reminder emails
   ✅ Not a replacement for the email — this is for instant display
      (Popup/Toast) when the system opens

   ⚠️ Route order matters: this route runs AFTER
      tenantResolver -> protect (auth) -> checkTenantActive ->
      tenantGuard -> tenantContext (all applied at the '/api' level
      in server.js), so req.tenantId, req.user and req.tenantTimezone
      are already populated before this handler runs.

   NOTE: We don't send a pre-built `message` string. The frontend
   builds the localized message via i18n (en/ar), so we only send
   raw numbers + req.tenantTimezone (already resolved by
   tenantContext middleware) so dates display consistently
   regardless of which admin/browser views them.
============================================================ */
exports.getSubscriptionBanner = async (req, res) => {
  try {
    // ⚠️ Relies on adminScope being present on req.user (middleware/auth.js -> protect)
    // If it's not present, this returns show:false by default without breaking anything.
    const isGlobalAdmin =
      req.user?.role === 'admin' && req.user?.adminScope?.type === 'GLOBAL';
    if (!isGlobalAdmin) {
      return res.json({ show: false });
    }

    const subscription = await getCurrentSubscription(req.tenantId);
    if (!subscription) {
      return res.json({ show: false });
    }

    // ✅ Already resolved by tenantContext middleware — no extra DB call needed here.
    // Falls back to 'UTC' only as a last resort (e.g. if middleware order ever changes).
    const timezone = req.tenantTimezone || 'UTC';

    const now = new Date();
    const endDate = new Date(subscription.endDate);
    const daysRemaining = Math.ceil((endDate.getTime() - now.getTime()) / MS_PER_DAY);

    // ── Subscription has ended and is within the grace period ──────
    // ⚠️ Tenant.status is still 'active' here (the cron hasn't suspended it yet),
    // so this request still goes through, and we show a clear warning that time is running out.
    if (subscription.status === 'expired' && subscription.graceUntil) {
      const graceDaysRemaining = Math.max(
        Math.ceil((new Date(subscription.graceUntil).getTime() - now.getTime()) / MS_PER_DAY),
        0
      );

      return res.json({
        show: true,
        manualRenewal: true,
        level: 'expired',
        graceDaysRemaining,
        graceUntil: subscription.graceUntil,
        planName: subscription.planSlug,
        timezone,
        
      });
    }

    // ── Subscription is active and within the last 7 days ─────────────
    if (subscription.status === 'active' && daysRemaining <= 7 && daysRemaining >= 0) {
      let level = 'info';
      if (daysRemaining <= 1) level = 'critical';
      else if (daysRemaining <= 3) level = 'warning';

      return res.json({
        show: true,
        manualRenewal: true,
        level,
        daysRemaining,
        endDate: subscription.endDate,
        planName: subscription.planSlug,
        timezone,
      });
    }

    // ── Everything is fine — no alert needed ─────────────────
    return res.json({ show: false });
  } catch (err) {
    console.error('[getSubscriptionBanner]', err);
    // ✅ A failure here must never block the dashboard from loading
    return res.json({ show: false });
  }
};