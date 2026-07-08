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

module.exports = {

  computeRenewalBreakdown,

};