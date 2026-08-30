//BillingCalculator.js
const RESOURCE_LIMIT_FIELD = {
  employees: 'maxEmployees',
  branches: 'maxBranches',
  admins: 'maxAdmins',
};

const RESOURCES =
  Object.keys(RESOURCE_LIMIT_FIELD);

function computeRenewalBreakdown(
  plan,
  usage,
) {

  const extras = {};
  const extraCharges = {};

  for (const resource of RESOURCES) {

    const limitField =
      RESOURCE_LIMIT_FIELD[resource];

    const limit =
      plan.limits?.[limitField];

    const count =
      usage[resource] || 0;

    const extra =
      limit == null
        ? 0
        : Math.max(
            0,
            count - limit,
          );

    const unitPrice =
      plan.overages?.[resource]
        ?.unitPrice || 0;

    extras[resource] = extra;

    extraCharges[resource] =
      extra * unitPrice;
  }

  const extrasTotal =
    Object.values(extraCharges)
      .reduce(
        (sum, value) =>
          sum + value,
        0,
      );

  return {

    extras,

    extraCharges,

    extrasTotal,

    totalAmount:
      plan.price + extrasTotal,

  };

}


/**
 * يحدد نقطة بداية الاشتراك الجديد وقت التجديد:
 *
 * - لو الاشتراك الحالي لسه فعليًا "حي" (الحسابات شغالة، ولسه ماوصلناش
 *   لنقطة القطع endDate/graceUntil) → بنحافظ على الأيام المدفوعة المتبقية،
 *   والاشتراك الجديد يبدأ من لحظة نهاية القديم بالظبط (Carry-over).
 *   ده بيغطي حالة "جدد قبل النهاية بأسبوع" تلقائيًا.
 *
 * - لو الاشتراك عدّى نقطة القطع فعلاً (status='expired' من الـ cron، أو
 *   حتى لو الـ cron لسه ماشتغلش بس الوقت الفعلي عدّى endDate/graceUntil)
 *   → الاشتراك الجديد يبدأ من لحظة إعادة التفعيل (الآن)، من غير رجوع بالتاريخ.
 */
function resolveRenewalStart(oldSubscription, now = new Date()) {
  if (!oldSubscription) {
    return { startDate: now, wasCutOff: false, mode: 'initial' };
  }

  const cutoffPoint = oldSubscription.graceUntil || oldSubscription.endDate;
  const alreadyCutOff =
    oldSubscription.status === 'expired' || new Date(cutoffPoint) < now;

  if (alreadyCutOff) {
    return { startDate: now, wasCutOff: true, mode: 'reactivation' };
  }

  return {
    startDate: new Date(oldSubscription.endDate),
    wasCutOff: false,
    mode: 'carryOver',
  };
}

module.exports = {
  computeRenewalBreakdown,
  resolveRenewalStart,   
};
