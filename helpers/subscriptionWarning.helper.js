function buildSubscriptionWarning(decision) {
  return {
    resource: decision.resource,
    policy: decision.policy,
    unitPrice: decision.unitPrice,
    extraUnits: decision.extraUnits,
    additionalCost: decision.additionalCost,
    currency: decision.currency,
    message: decision.message,
  };
}

module.exports = {
  buildSubscriptionWarning,
};