const SubscriptionCharge = require('../../models/Platform/SubscriptionCharge');

class SubscriptionChargeService {

  /* ==========================================================
     Create Overage Charge
  ========================================================== */

static async createOverageCharge({
  tenantId,
  subscriptionId,
  resource,
 unitPrice,
  quantity = 1,
  currency = 'EGP',
  eventKey,
  metadata = {},
   session = null,
}) {

    // منع إنشاء نفس الـ Charge مرتين
    // const exists = await SubscriptionCharge.create({
    //   tenantId,
    //   subscriptionId,
    //   resource,
    //   status: 'pending',
    //   'metadata.eventKey': metadata.eventKey,
    // });

    // if (exists) {
    //   return exists;
    // }

    const amount = Number(unitPrice) * Number(quantity);

   try {

  return (
  await SubscriptionCharge.create(
    [
      {
        tenantId,
        subscriptionId,
        eventKey,
        resource,
        reason: 'overage',
        quantity,
        unitPrice,
        amount,
        currency,
        metadata: {
          ...metadata,
        },
      },
    ],
    session
      ? { session }
      : {}
  )
)[0];

} catch (err) {

  if (err.code === 11000) {

  return SubscriptionCharge.findOne({
  eventKey,
}).session(session);

  }

  throw err;

}
  }

  /* ==========================================================
     Pending Charges
  ========================================================== */

 static async getPendingCharges(
  tenantId,
  session = null,
)  {

   return SubscriptionCharge.find({
  tenantId,
  status: 'pending',
})
  .sort({ createdAt: 1 })
  .session(session);

  }

  /* ==========================================================
     Pending Total
  ========================================================== */

  static async getPendingAmount(
  tenantId,
  session = null,
)  {

  const charges =
  await this.getPendingCharges(
    tenantId,
    session,
  );

    return charges.reduce(
      (sum, c) => sum + c.amount,
      0
    );

  }

  /* ==========================================================
     Mark Paid
  ========================================================== */

  static async markChargesPaid(
    tenantId,
    renewalId,
      session = null,

  ) {

    return SubscriptionCharge.updateMany(

  {
    tenantId,
    status: 'pending',
  },

  {
    $set: {
      status: 'paid',
      renewalId,
    },
  },

  session
    ? { session }
    : {}

);

  }

  /* ==========================================================
     Cancel Pending Charges
  ========================================================== */

static async cancelPendingCharges(
  tenantId,
  session = null,
) {

  return SubscriptionCharge.updateMany(

    {
      tenantId,
      status: 'pending',
    },

    {
      $set: {
        status: 'cancelled',
      },
    },

    session
      ? { session }
      : {}

  );

}

  /* ==========================================================
     Tenant Charge History
  ========================================================== */
static async getChargeHistory(
  tenantId,
  session = null,
) {

  return SubscriptionCharge.find({

  tenantId,

})
.sort({
  createdAt: -1,
})
.session(session);

  }

}

module.exports =
  SubscriptionChargeService;