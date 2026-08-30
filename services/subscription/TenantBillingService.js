//services/subscription/TenantBillingService.js
const Tenant = require('../../models/Tenant');
const SubscriptionChargeService = require('./SubscriptionChargeService');
const {
  computeRenewalBreakdown,
  resolveRenewalStart,   
} = require('./BillingCalculator');
const UsageService = require('./UsageService');
const SubscriptionPlan = require('../../models/Platform/SubscriptionPlan');


async function getCurrentSubscription(tenantId, session = null) {
  const query = Tenant.findById(tenantId).populate('currentSubscription');
  if (session) query.session(session);
  const tenant = await query.lean();
  return tenant?.currentSubscription || null;
}

class TenantBillingService {


static async getPendingSummary(
    tenantId,
    session = null,
) {

    const charges =
        await SubscriptionChargeService.getPendingCharges(
            tenantId,
            session,
        );

    const total =
        charges.reduce(
            (sum, c) => sum + c.amount,
            0,
        );

    return {

    total,

    charges: charges.map(charge => ({

        resource: charge.resource,

        quantity: charge.quantity,

        unitPrice: charge.unitPrice,

        amount: charge.amount,

        currency: charge.currency,

        reason: charge.reason,

    })),

}; 

}


static async getRenewalCalculation(
    tenantId,
    planSlug,
    session = null,
) {

     const [usage, pending, plan, oldSubscription] = await Promise.all([
    UsageService.getUsageSnapshot(tenantId),
    this.getPendingSummary(tenantId, session),
    SubscriptionPlan.findOne({ slug: planSlug, isActive: true }).session(session).lean(),
    getCurrentSubscription(tenantId, session),   
  ]);

    if (!plan) {
        throw new Error(
            `Plan "${planSlug}" not found or inactive`
        );
    }

    const breakdown =
        computeRenewalBreakdown(
            plan,
            usage,
        );


        const overagesTotal =
    Object.values(
        breakdown.extraCharges,
    ).reduce(
        (sum, value) => sum + value,
        0,
    );

    breakdown.pendingAmount =
        pending.total;

    breakdown.pendingCharges =
        pending.charges;

    breakdown.totalAmount +=
        pending.total;


          // ✅ جديد — تاريخ بداية/نهاية الاشتراك الجديد بمنطق الـ carry-over
  const { startDate, wasCutOff, mode } = resolveRenewalStart(oldSubscription);
  const endDate = new Date(startDate.getTime() + plan.durationDays * 86_400_000);

breakdown.renewal = { startDate, endDate, wasCutOff, mode };


        breakdown.summary = {

    planPrice:
        plan.price,

    overagesTotal,

    pendingTotal:
        pending.total,

    grandTotal:
        breakdown.totalAmount,

    currency:
        plan.currency,

};

    return {

        plan,

        usage,

        pending,

        breakdown,
        
        oldSubscription,
    };

}

static async getRenewalPreview(
    tenantId,
    planSlug,
    session = null,
) {

    const calculation =
        await this.getRenewalCalculation(
            tenantId,
            planSlug,
            session,
        );

    return {

        plan:
            calculation.plan,

        usage:
            calculation.usage,

        limits:
            calculation.plan.limits,

        ...calculation.breakdown,

       summary: calculation.breakdown.summary,

    };

}

// static async getRenewalPreview(
//   tenantId,
//   planSlug,
//   session = null,
// ) {

//   const [
//     usage,
//     pending,
//     plan,
//   ] = await Promise.all([

//     UsageService.getUsageSnapshot(
//       tenantId,
//     ),

//     this.getPendingSummary(
//       tenantId,
//       session,
//     ),

//     SubscriptionPlan.findOne({
//       slug: planSlug,
//       isActive: true,
//     }).session(session).lean(),

//   ]);

//   if (!plan) {
//     throw new Error(
//       `Plan "${planSlug}" not found or inactive`
//     );
//   }

 
//  const breakdown =
//   computeRenewalBreakdown(
//     plan,
//     usage,
//   );

//   breakdown.pendingAmount =
//     pending.total;

//   breakdown.pendingCharges =
//     pending.charges;

//   breakdown.totalAmount +=
//     pending.total;

//   return {

//     plan,

//     usage,

//     limits: plan.limits,

//     ...breakdown,

//   };

// }

static async getTenantBillingSummary(
    tenantId,
    session = null,
) {

   const subscription =
  await getCurrentSubscription(
    tenantId,
    session,
  );

    if (!subscription) {
        throw new Error(
            'No active subscription',
        );
    }

    return this.getRenewalPreview(

        tenantId,

        subscription.planSlug,

        session,

    );

}

}


module.exports = {
  TenantBillingService,
  getCurrentSubscription,
};
