// services/subscription/SubscriptionService.js
const mongoose = require('mongoose');

// ✅ Paths corrected: this file now lives in services/subscription/ (two levels below root)
const Tenant = require('../../models/Tenant');
const SubscriptionPlan = require('../../models/Platform/SubscriptionPlan');
const TenantSubscription = require('../../models/Platform/TenantSubscription');
const SubscriptionRenewal = require('../../models/Platform/SubscriptionRenewal');

const PlatformLog = require('../../models/Platform/PlatformLog');

// ✅ Same folder — but capitalized exactly like the actual file name (Linux is case-sensitive)
const UsageService = require('./UsageService');
const SubscriptionChargeService =
require('./SubscriptionChargeService');
const {
  computeRenewalBreakdown,
} = require('./BillingCalculator');
 
  const {
  TenantBillingService,
  getCurrentSubscription,
} = require('./TenantBillingService');


const {
    sendRenewalEmail,
} = require('./SubscriptionEmailService');
const User = require('../../models/User');
const { sendAlert } = require('../../config/nodemailer'); 

const MS_PER_DAY = 86_400_000;

// ── Mapping between Resource name and Limit field name ──────────
// The same names (employees/branches/admins) are used in the usage snapshot
// and the overages object; only the limits use the "max" prefix
const RESOURCE_LIMIT_FIELD = {
  employees: 'maxEmployees',
  branches: 'maxBranches',
  admins: 'maxAdmins',
};

const RESOURCES = Object.keys(RESOURCE_LIMIT_FIELD);

/* ════════════════════════════════════════════════════════════
   PURE FUNCTIONS — do not touch the database, directly testable
════════════════════════════════════════════════════════════ */

/**
 * Resolves the effective policy for a given resource:
 * Resource-level override (if present) > the plan's general default.
 */
function resolveEffectivePolicy({ overagePolicy, overages }, resource) {
  const override = overages?.[resource]?.policyOverride;
  return override || overagePolicy;
}

/**
 * A single decision for a single resource: allowed / denied / allowed with overage.
 * subscriptionSnapshot = { limits, overagePolicy, overages } — any object
 * with the same shape (TenantSubscription or even the live SubscriptionPlan).
 *
 * usageCount = the current count *before* adding the new item.
 * lookingToAdd = number of units requested to be added now (default 1).
 */
function decideResourceCreation(subscriptionSnapshot, resource, usageCount, lookingToAdd = 1) {
  const limitField = RESOURCE_LIMIT_FIELD[resource];
  if (!limitField) throw new Error(`Unknown resource: ${resource}`);

  const limit = subscriptionSnapshot.limits?.[limitField];
  const projectedUsage = usageCount + lookingToAdd;

  // null = Unlimited
  if (limit === null || limit === undefined) {
    return { allowed: true, unlimited: true, resource, usageCount, limit: null };
  }

  // still within the limit
  if (projectedUsage <= limit) {
    return {
      allowed: true,
      unlimited: false,
      resource,
      usageCount,
      limit,
      remaining: limit - projectedUsage,
    };
  }

  // we've reached/exceeded the limit — decide based on the policy
  const policy = resolveEffectivePolicy(subscriptionSnapshot, resource);
  const overageCfg = subscriptionSnapshot.overages?.[resource] || {};
  const extraUnits = projectedUsage - limit;

  if (policy === 'hardLimit') {
    return {
      allowed: false,
      resource,
      usageCount,
      limit,
      policy,
      reason: 'limit_reached',
      message: `You have reached the maximum limit (${limit}) for this resource on your current plan.`,
    };
  }

  if (policy === 'contactSales') {
    return {
      allowed: false,
      resource,
      usageCount,
      limit,
      policy,
      reason: 'contact_sales',
      message: `You have reached the maximum limit (${limit}). Contact WorkGuard to upgrade your plan.`,
    };
  }

  if (policy === 'allowOverage') {
    // ⚠️ If enabled=false even though the effective policy is allowOverage,
    // this is an inconsistent config (data integrity issue) — we safely deny
    // instead of allowing without pricing.
    if (!overageCfg.enabled) {
      return {
        allowed: false,
        resource,
        usageCount,
        limit,
        policy,
        reason: 'overage_misconfigured',
        message: `Overage is configured as allowed but not actually enabled for this resource. Contact support.`,
      };
    }

    const unitPrice = overageCfg.unitPrice || 0;
    return {
      allowed: true,
      unlimited: false,
      overage: true,
      resource,
      usageCount,
      limit,
      policy,
      extraUnits,
      unitPrice,
      additionalCost: extraUnits * unitPrice,
      message: `This item will exceed your current plan's limits. Additional monthly cost: ${extraUnits * unitPrice}`.trim(),
    };
  }

  // Defensive fallback — unknown policy
  return {
    allowed: false,
    resource,
    usageCount,
    limit,
    policy,
    reason: 'unknown_policy',
  };
}

/**
 * Computes the overage details and total cost across all resources at once.
 * plan = SubscriptionPlan (or any object with the same limits/overages/price shape)
 * usage = { employees, branches, admins }
 */
// function computeRenewalBreakdown(plan, usage) {
//   const extras = {};
//   const extraCharges = {};

//   for (const resource of RESOURCES) {
//     const limitField = RESOURCE_LIMIT_FIELD[resource];
//     const limit = plan.limits?.[limitField];
//     const count = usage[resource] || 0;

//     const extra = limit === null || limit === undefined ? 0 : Math.max(0, count - limit);
//     const unitPrice = plan.overages?.[resource]?.unitPrice || 0;

//     extras[resource] = extra;
//     extraCharges[resource] = extra * unitPrice;
//   }

//   const extrasTotal = Object.values(extraCharges).reduce((sum, v) => sum + v, 0);
//   const totalAmount = plan.price + extrasTotal;

//   return { extras, extraCharges, extrasTotal, totalAmount };
// }

/* ════════════════════════════════════════════════════════════
   DB-AWARE FUNCTIONS
════════════════════════════════════════════════════════════ */

/**
 * Builds the full TenantSubscription object (without saving) from a given plan.
 * Used in: createTenant, renewSubscription, changePlan —
 * the same snapshot logic in one place, without duplication.
 */
function buildSubscriptionSnapshot(plan, opts = {}) {
  const now = opts.startDate || new Date();
  const endDate = opts.endDate || new Date(now.getTime() + plan.durationDays * MS_PER_DAY);

  return {
    planId: plan._id,
    planSlug: plan.slug,
    status: 'active',
    price: plan.price,
    currency: plan.currency,
    startDate: now,
    endDate,
    isTrial: !!plan.isTrial,

    paymentMethod: opts.paymentMethod || (plan.price === 0 ? 'free' : 'manual'),
    paymentStatus: opts.paymentStatus || (plan.price === 0 ? 'paid' : 'unpaid'),
    paidAt: opts.paidAt || (plan.price === 0 ? now : null),

    // Full snapshot — no longer depends on SubscriptionPlan after this moment
    limits: plan.limits,
    overagePolicy: plan.overagePolicy,
    overages: plan.overages,
    features: plan.features,

    graceUntil: null,
    reminders: { days7: null, days3: null, day1: null },

    notes: opts.notes || `${plan.name} (${plan.durationDays}d)`,
    createdBy: opts.createdBy || null,
    renewedFrom: opts.renewedFrom || null,
  };
}

/**
 * Actually creates a TenantSubscription document in the database from a plan,
 * with session support.
 */
async function createSubscriptionFromPlan(tenantId, plan, opts = {}, session = null) {
  const snapshot = buildSubscriptionSnapshot(plan, opts);
  const [doc] = await TenantSubscription.create(
    [{ tenantId, ...snapshot }],
    session ? { session } : {}
  );
  return doc;
}

/**
 * The full current subscription (populated) — the single unified entry point
 * for anywhere that needs to know a given company's subscription.
 */
// async function getCurrentSubscription(tenantId, session = null) {
//   const query = Tenant.findById(tenantId).populate('currentSubscription');
//   if (session) query.session(session);
//   const tenant = await query.lean();
//   return tenant?.currentSubscription || null;
// }

/**
 * Checks whether a new item of a given resource can be created for a given tenant.
 * This is the function used by middlewares (checkEmployeeLimit etc).
 */
async function validateResourceLimit(tenantId, resource,session = null, lookingToAdd = 1) {
  if (!RESOURCE_LIMIT_FIELD[resource]) {
    throw new Error(`Unknown resource: ${resource}`);
  }

  const subscription = await getCurrentSubscription(tenantId);

  const usageSnapshot =
  await UsageService.getUsageSnapshot(
    tenantId
  );

  if (!subscription) {
    return { allowed: false, reason: 'no_active_subscription', resource };
  }

  if (subscription.status !== 'active') {
    return { allowed: false, reason: 'subscription_not_active', resource, status: subscription.status };
  }

//   const usageCount = await UsageService[
//     `getActive${resource.charAt(0).toUpperCase()}${resource.slice(1)}`
//   ](tenantId);

//   return decideResourceCreation(subscription, resource, usageCount, lookingToAdd);
// }
const usageCount =
  usageSnapshot[resource];

const decision =
  decideResourceCreation(
    subscription,
    resource,
    usageCount,
    lookingToAdd
  );

// if (
//   decision.allowed &&
//   decision.overage
// ) {

//   await SubscriptionChargeService
//     .createOverageCharge({

//       tenantId,

//       subscriptionId:
//         subscription._id,

//       resource,

//       unitPrice:
//         decision.unitPrice,

//       quantity:
//         decision.extraUnits,

//       currency:
//         subscription.currency,

//       eventKey:
// `${subscription._id}:${resource}:${usageCount + lookingToAdd}`,

//       metadata: {

//         usageBefore:
//           usageCount,

//         usageAfter:
//           usageCount +
//           lookingToAdd,

//         limit:
//           decision.limit,

//       },

//     });

// }
if (decision.overage) {
  decision.currency = subscription.currency;
}

return decision;

}

/**
 * Computes the full renewal summary (without executing any change) — for
 * display on the renewal screen before clicking "Confirm".
 */
// async function calculateRenewalCost(tenantId, targetPlanSlug) {
//   const [usage, plan] = await Promise.all([
//     UsageService.getUsageSnapshot(tenantId),
//     SubscriptionPlan.findOne({ slug: targetPlanSlug, isActive: true }).lean(),
//   ]);

//   if (!plan) {
//     throw new Error(`Plan "${targetPlanSlug}" not found or inactive`);
//   }

//   const breakdown = computeRenewalBreakdown(plan, usage);
// const pendingCharges =
// await SubscriptionChargeService.getPendingCharges(
//     tenantId
// );

// const pendingAmount =
// await SubscriptionChargeService.getPendingAmount(
//     tenantId
// );

// breakdown.pendingCharges = pendingCharges;
// breakdown.pendingAmount = pendingAmount;

// breakdown.totalAmount += pendingAmount;

//   return {
//     plan,
//     usage,
//     limits: plan.limits,
//     ...breakdown,
//   };
// }
async function calculateRenewalCost(
  tenantId,
  targetPlanSlug,
  session = null,
) {

  
  return TenantBillingService.getRenewalPreview(
    tenantId,
    targetPlanSlug,
    session,
  );

}
/**
 * Actually executes the renewal or plan change (full transaction).
 *
 * options:
 *   - planSlug: if undefined, renews with the same current plan
 *   - renewedBy: PlatformUser._id (required)
 *   - paymentMethod / paymentStatus / paidAt / notes
 */
async function renewSubscription(tenantId, options = {}) {
  const { renewedBy } = options;
  if (!renewedBy) throw new Error('renewedBy is required');

  const session = await mongoose.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const tenant = await Tenant.findById(tenantId)
        .populate('currentSubscription')
        .session(session);

      if (!tenant) throw new Error('Tenant not found');

      const oldSubscription = tenant.currentSubscription || null;
      const targetSlug = options.planSlug || oldSubscription?.planSlug;

      if (!targetSlug) throw new Error('No plan specified and tenant has no existing subscription');

      // const plan = await SubscriptionPlan.findOne({ slug: targetSlug, isActive: true }).session(session);
      // if (!plan) throw new Error(`Plan "${targetSlug}" not found or inactive`);

      // ✅ Usage computed live at renewal time (same moment, without a session
      // since it's a read-only operation and not part of the critical atomicity)
    //   const usage = await UsageService.getUsageSnapshot(tenantId);
//     //   const breakdown = computeRenewalBreakdown(plan, usage);
// const usage =
// await UsageService.getUsageSnapshot(
//   tenantId
// );

// const breakdown =
// computeRenewalBreakdown(
//   plan,
//   usage
// );

// // const pendingCharges =
// // await SubscriptionChargeService
// // .getPendingCharges(
// //   tenantId
// // );

// // const pendingAmount =
// // pendingCharges.reduce(

// //   (sum, item) =>
// //     sum + item.amount,

// //   0

// // );
// const pending =
//   await TenantBillingService.getPendingSummary(
//     tenantId,
//     session,
//   );

// const pendingCharges =
//   pending.charges;

// const pendingAmount =
//   pending.total;
// // const pendingCharges =
// // await SubscriptionChargeService.getPendingCharges(
// //   tenantId,
// //   session,
// // );

// // const pendingAmount =
// // await SubscriptionChargeService.getPendingAmount(
// //   tenantId,
// //   session,
// // );


// breakdown.pendingCharges =
// pendingCharges;

// breakdown.pendingAmount =
// pendingAmount;

// breakdown.totalAmount +=
// pendingAmount;
const {
   plan,
  usage,
  breakdown,
  pending,
} =
await TenantBillingService.getRenewalCalculation(
  tenantId,
   targetSlug,
  session,
);

const { startDate: renewalStartDate, wasCutOff, mode: renewalStartMode } = breakdown.renewal;


      const isPlanChange = !!oldSubscription && oldSubscription.planSlug !== plan.slug;
      let renewalType = 'renew';
      if (!oldSubscription) renewalType = 'trialConversion';
      else if (isPlanChange) renewalType = plan.price >= oldSubscription.price ? 'upgrade' : 'downgrade';

      // ✅ STEP 1: create the new subscription

    //   const [newSubscription] = await TenantSubscription.create(
    //     [
    //       {
    //         tenantId,
    //         ...buildSubscriptionSnapshot(plan, {
    //           paymentMethod: options.paymentMethod,
    //           paymentStatus: options.paymentStatus,
    //           paidAt: options.paidAt,
    //           notes: options.notes,
    //           createdBy: renewedBy,
    //           renewedFrom: oldSubscription?._id || null,
    //         }),
    //       },
    //     ],
    //     { session }
    //   );
const newSubscription = await createSubscriptionFromPlan(
  tenantId,
  plan,
  {
    startDate: renewalStartDate,
    paymentMethod: options.paymentMethod,
    paymentStatus: options.paymentStatus,
    paidAt: options.paidAt,
    notes: options.notes,
    createdBy: renewedBy,
    renewedFrom: oldSubscription?._id || null,
  },
  session
);
      // ✅ STEP 2: expire the old subscription (without modifying any other
      // historical data on it)
      if (oldSubscription) {
        await TenantSubscription.updateOne(
          { _id: oldSubscription._id },
          { $set: { status: 'expired' } },
          { session }
        );
      }

      // ✅ STEP 3: update the tenant
      await Tenant.updateOne(
        { _id: tenantId },
        { $set: { currentSubscription: newSubscription._id, subscriptionPlan: plan.slug } },
        { session }
      );

      // ✅ STEP 3.5: لو كان الاشتراك اتقطع فعلاً وتم قفل الحسابات — رجّعيها تشتغل
if (wasCutOff && oldSubscription) {
  await User.updateMany(
    { tenantId },
    { $set: { isActive: true } },
    { session }
  );

  await Tenant.updateOne(
    { _id: tenantId },
    { $set: { status: 'active' } },
    { session }
  );
}

      // ✅ STEP 4: financial renewal record
      const [renewalRecord] = await SubscriptionRenewal.create(
        [
          {
            tenantId,
            previousSubscriptionId: oldSubscription?._id || null,
            newSubscriptionId: newSubscription._id,

            planSlug: plan.slug,
            planName: plan.name,
            planPrice: plan.price,
            currency: plan.currency,

            planSnapshot: {
              name: plan.name,
              slug: plan.slug,
              price: plan.price,
              currency: plan.currency,
              durationDays: plan.durationDays,
              limits: plan.limits,
              overages: plan.overages,
              features: plan.features,
            },

            renewalType,
            isPlanChange,
            renewalStartMode,
            previousPlanSlug: oldSubscription?.planSlug || null,
            previousPlanName: oldSubscription
              ? (await SubscriptionPlan.findById(oldSubscription.planId).session(session).lean())?.name || null
              : null,

            usage,
            limits: plan.limits,
            extras: breakdown.extras,
            extraCharges: breakdown.extraCharges,

            // pendingAmount,
pendingAmount: pending.total,
pendingCharges:pending.charges.map(c => ({
  resource: c.resource,
  quantity: c.quantity,
  unitPrice: c.unitPrice,
  amount: c.amount,
  currency: c.currency,
  reason: c.reason,
})),

            totalAmount: breakdown.totalAmount,

            paymentMethod: options.paymentMethod || 'manual',
            paymentStatus: options.paymentStatus || 'unpaid',
            paidAt: options.paidAt || null,

            renewedBy,
            notes: options.notes || null,
          },
        ],
        { session }
      );

      // ✅ STEP 5: Log
      await PlatformLog.create(
        [
          {
            userId: renewedBy,
            tenantId,
            action: isPlanChange ? 'changeSubscriptionPlan' : 'renewSubscription',
            status: 'success',
            metadata: {
              oldSubscriptionId: oldSubscription?._id || null,
              newSubscriptionId: newSubscription._id,
              renewalType,
              totalAmount: breakdown.totalAmount,
            },
          },
        ],
        { session }
      );

await SubscriptionChargeService.markChargesPaid(
  tenantId,
  renewalRecord._id,
  session,
);



      return {  tenant,oldSubscription, newSubscription, renewalRecord, breakdown, renewalType };
    });

const {
    tenant,
    newSubscription,
    renewalRecord,
    breakdown,
    renewalType,
} = result;
    const adminUser = await User.findOne({
    tenantId,
    role: 'admin',
    'adminScope.type': 'GLOBAL',
    isActive: true,
}).lean();

if (adminUser) {
    setImmediate(async () => {
        try {
            const loginUrl =
`${process.env.FRONTEND_PROTOCOL || 'http'}://${tenant.subdomain}.${process.env.FRONTEND_BASE_DOMAIN}`;

            await sendAlert(
                adminUser.email,
                'WorkGuard Subscription Updated',
                `
                <div style="font-family:Arial,sans-serif;padding:20px">
                    <h2>Subscription Updated</h2>

                    <p>Your subscription has been updated successfully.</p>

                    <table style="border-collapse:collapse">
                        <tr>
                            <td><strong>Company</strong></td>
                           <td>${tenant.companyName}</td>
                        </tr>

                        <tr>
                            <td><strong>Plan</strong></td>
                          <td>${renewalRecord.planName}</td>

                        </tr>

                        <tr>
                            <td><strong>Renewal Type</strong></td>
                           <td>${renewalType}</td>

                        </tr>

                        <tr>
                            <td><strong>Total</strong></td>
                          <td>${breakdown.totalAmount} ${newSubscription.currency}</td>

                        </tr>
<tr>
    <td><strong>Payment Status</strong></td>
    <td>${newSubscription.paymentStatus}</td>
</tr>

<tr>
    <td><strong>Payment Method</strong></td>
    <td>${newSubscription.paymentMethod}</td>
</tr>
                        <tr>
                            <td><strong>Expires</strong></td>
                          <td>${new Date(newSubscription.endDate).toLocaleDateString()}</td>

                        </tr>

                        <tr>
                            <td><strong>Login</strong></td>
                            <td>${loginUrl}</td>
                        </tr>
                    </table>

                    <p style="margin-top:20px">
                        Thank you for using WorkGuard.
                    </p>
                </div>
                `,
                true,
                tenant._id,
            );

        } catch (err) {
            console.error('[Renewal Email]', err);
        }
    });
}
//     await SubscriptionChargeService
// .markChargesPaid(

//   tenantId,

// result.renewalRecord._id,
// );

    return result;
  } finally {
    await session.endSession();
  }
}



/**
 * Validates a bulk import resource and returns ONLY the
 * incremental overage caused by this import.
 *
 * Important:
 * validateResourceLimit() returns projected overage:
 *
 *   projectedUsage - limit
 *
 * For Bulk Import we need:
 *
 *   projectedOverage - existingOverage
 *
 * so existing overage is never charged again.
 */
async function validateBulkImportResourceLimit(
  tenantId,
  resource,
  lookingToAdd = 0,
) {
  const decision = await validateResourceLimit(
    tenantId,
    resource,
    null,
    lookingToAdd,
  );

  if (!decision.allowed || !decision.overage) {
    return decision;
  }

  const currentUsage = Number(decision.usageCount || 0);
  const limit = Number(decision.limit);

  // الـ overage الموجود قبل الـ bulk import
  const existingOverage = Math.max(
    0,
    currentUsage - limit,
  );

  // الـ overage بعد إضافة الملف
  const projectedOverage = Math.max(
    0,
    Number(decision.extraUnits || 0),
  );

  // الزيادة الجديدة التي سببها الـ bulk import فقط
  const incrementalOverage = Math.max(
    0,
    projectedOverage - existingOverage,
  );

  const additionalCost =
    incrementalOverage * Number(decision.unitPrice || 0);

  return {
    ...decision,

    // مهم جدًا
    extraUnits: incrementalOverage,

    // لازم تتحدث هي كمان
    additionalCost,

    // نخلي الرسالة متوافقة مع الرقم الجديد
    message:
      `This item will exceed your current plan's limits. ` +
      `Additional monthly cost: ${additionalCost}`,

    projectedExtraUnits: projectedOverage,
    existingOverage,
  };
}

module.exports = {
  RESOURCE_LIMIT_FIELD,
  RESOURCES,

  // Pure
  resolveEffectivePolicy,
  decideResourceCreation,
  // computeRenewalBreakdown,

  // DB-aware
  buildSubscriptionSnapshot,
  createSubscriptionFromPlan,
   getCurrentSubscription,
  validateResourceLimit,
  validateBulkImportResourceLimit,
  calculateRenewalCost,
  renewSubscription,
};