// jobs/subscriptionLifecycle.job.js
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const TenantSubscription = require('../models/Platform/TenantSubscription');
const PlatformLog = require('../models/Platform/PlatformLog');
const { sendAlert } = require('../config/nodemailer');

const MS_PER_DAY = 86_400_000;
const GRACE_PERIOD_DAYS = 3;

/* ════════════════════════════════════════════════════════════
   Helpers
════════════════════════════════════════════════════════════ */


async function getTenantAdminRecipients(tenantId) {
  // ✅ Global Admin فقط — زي الـ Spec الأصلي بالظبط
  // ("Email الأدمن الأساسي للشركة وكل Global Admin داخل الشركة")
  // أدمن الفرع (adminScope.type === 'BRANCH') ماله دخل بموضوعات
  // الفوترة/الاشتراك الخاصة بالشركة ككل.
  return User.find({
    tenantId,
    role: 'admin',
    currentEmploymentStatus: 'active',
    'adminScope.type': 'GLOBAL',
  })
    .select('name email')
    .lean();
}

function reminderEmailHtml({ tenant, plan, daysRemaining, endDate }) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;padding:24px">
    <h2>⏰ Your WorkGuard subscription is about to expire</h2>
    <p>Company <strong>${tenant.companyName}</strong>, you have <strong>${daysRemaining} day(s)</strong> left before your subscription ends.</p>
    <table style="background:#f8f9fa;padding:16px;border-radius:8px;width:100%;border-collapse:collapse">
      <tr><td><b>Plan</b></td><td>${plan}</td></tr>
      <tr><td><b>Expiry Date</b></td><td>${new Date(endDate).toLocaleDateString('en-US')}</td></tr>
    </table>
    <p style="color:#888;font-size:12px">Contact WorkGuard to renew your subscription and avoid service interruption.</p>
  </div>`;
}

function expiredEmailHtml({ tenant, graceUntil }) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;padding:24px">
    <h2>⚠️ Your WorkGuard subscription has expired</h2>
    <p>Company <strong>${tenant.companyName}</strong>, your subscription expired today.</p>
    <p>You have a grace period until <strong>${new Date(graceUntil).toLocaleDateString('en-US')}</strong> before the account is suspended.</p>
    <p style="color:#888;font-size:12px">Contact WorkGuard to renew as soon as possible.</p>
  </div>`;
}

function suspendedEmailHtml({ tenant }) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;padding:24px">
    <h2>⛔ Your WorkGuard account has been suspended</h2>
    <p>Company <strong>${tenant.companyName}</strong>, the grace period has ended and the account has been suspended.</p>
    <p>Your data is fully preserved — contact WorkGuard to renew your subscription and reactivate the account immediately.</p>
  </div>`;
}

async function notifyTenantAdmins(tenantId, tenant, subject, html) {
  const admins = await getTenantAdminRecipients(tenantId);
  await Promise.all(
    admins.map(admin =>
      sendAlert(admin.email, subject, html, true, tenantId).catch(e =>
        console.warn(`[SubscriptionLifecycle] email failed for ${admin.email}:`, e.message)
      )
    )
  );
}

/* ════════════════════════════════════════════════════════════
   STEP 1 — 7 / 3 / 1 day reminders before expiry
════════════════════════════════════════════════════════════ */
async function sendRenewalReminders() {
  const now = new Date();
  const upperBound = new Date(now.getTime() + 8 * MS_PER_DAY);

  // Get all active subscriptions expiring within the next week, and compute
  // the exact difference in code (not via a complex query) — more precise
  // and easier to maintain.
  const subscriptions = await TenantSubscription.find({
    status: 'active',
    endDate: { $gte: now, $lte: upperBound },
  }).lean();

  for (const sub of subscriptions) {
    const daysRemaining = Math.ceil((new Date(sub.endDate).getTime() - now.getTime()) / MS_PER_DAY);

    let reminderKey = null;
    if (daysRemaining === 7 && !sub.reminders?.days7) reminderKey = 'days7';
    else if (daysRemaining === 3 && !sub.reminders?.days3) reminderKey = 'days3';
    else if (daysRemaining === 1 && !sub.reminders?.day1) reminderKey = 'day1';

    if (!reminderKey) continue;

    try {
      const tenant = await Tenant.findById(sub.tenantId).select('companyName').lean();
      if (!tenant) continue;

      await notifyTenantAdmins(
        sub.tenantId,
        tenant,
        `WorkGuard — your subscription expires in ${daysRemaining} day(s)`,
        reminderEmailHtml({ tenant, plan: sub.planSlug, daysRemaining, endDate: sub.endDate })
      );

      await TenantSubscription.updateOne(
        { _id: sub._id },
        { $set: { [`reminders.${reminderKey}`]: now } }
      );

      await PlatformLog.create({
        tenantId: sub.tenantId,
        action: 'subscriptionReminderSent',
        status: 'success',
        metadata: { subscriptionId: sub._id, daysRemaining },
      });
    } catch (err) {
      console.error(`[SubscriptionLifecycle] reminder failed for tenant ${sub.tenantId}:`, err.message);
    }
  }
}

/* ════════════════════════════════════════════════════════════
   STEP 2 — Subscription expiry + start of Grace Period
   ⚠️ The company keeps working normally here — Tenant.status is still 'active'
════════════════════════════════════════════════════════════ */
async function expireSubscriptions() {
  const now = new Date();

  const expiring = await TenantSubscription.find({
    status: 'active',
    endDate: { $lt: now },
  }).lean();

  for (const sub of expiring) {
    try {
      const graceUntil = new Date(new Date(sub.endDate).getTime() + GRACE_PERIOD_DAYS * MS_PER_DAY);

      await TenantSubscription.updateOne(
        { _id: sub._id },
        { $set: { status: 'expired', graceUntil } }
      );

      await PlatformLog.create({
        tenantId: sub.tenantId,
        action: 'expireSubscription',
        status: 'success',
        metadata: { subscriptionId: sub._id, graceUntil },
      });

      await PlatformLog.create({
        tenantId: sub.tenantId,
        action: 'subscriptionGraceStarted',
        status: 'warning',
        reason: `Grace period until ${graceUntil.toISOString()}`,
        metadata: { subscriptionId: sub._id },
      });

      const tenant = await Tenant.findById(sub.tenantId).select('companyName').lean();
      if (tenant) {
        await notifyTenantAdmins(
          sub.tenantId,
          tenant,
          'WorkGuard — your subscription has expired',
          expiredEmailHtml({ tenant, graceUntil })
        );
      }
    } catch (err) {
      console.error(`[SubscriptionLifecycle] expire failed for tenant ${sub.tenantId}:`, err.message);
    }
  }
}

/* ════════════════════════════════════════════════════════════
   STEP 3 — Grace period ends → company actually suspended
════════════════════════════════════════════════════════════ */
async function enforceGracePeriodEnd() {
  const now = new Date();

  const overdue = await TenantSubscription.find({
    status: 'expired',
    graceUntil: { $ne: null, $lt: now },
  }).lean();

  for (const sub of overdue) {
    try {
      const tenant = await Tenant.findById(sub.tenantId).select('companyName currentSubscription status').lean();
      if (!tenant) continue;

      // ✅ If the company has already renewed, this subscription is no longer
      // the current one — skip it
      if (String(tenant.currentSubscription) !== String(sub._id)) continue;

      if (tenant.status === 'suspended') continue; // already suspended

      await Promise.all([
        Tenant.updateOne({ _id: tenant._id }, { $set: { status: 'suspended' } }),
        User.updateMany({ tenantId: tenant._id }, { $set: { isActive: false } }),
      ]);

      await PlatformLog.create({
        tenantId: tenant._id,
        action: 'suspendSubscription',
        status: 'warning',
        reason: 'Grace period ended without renewal',
        metadata: { subscriptionId: sub._id },
      });

      await notifyTenantAdmins(
        tenant._id,
        tenant,
        'WorkGuard — your account has been suspended',
        suspendedEmailHtml({ tenant })
      );
    } catch (err) {
      console.error(`[SubscriptionLifecycle] suspend failed for tenant ${sub.tenantId}:`, err.message);
    }
  }
}

/* ════════════════════════════════════════════════════════════
   Entry point — same shape as the other jobs (fn({}) from runJob)
════════════════════════════════════════════════════════════ */
module.exports = async function subscriptionLifecycleJob() {
  await sendRenewalReminders();
  await expireSubscriptions();
  await enforceGracePeriodEnd();
};