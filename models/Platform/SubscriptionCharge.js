// models/Platform/SubscriptionCharge.js
const mongoose = require('mongoose');

const SubscriptionChargeSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },

    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantSubscription',
      required: true,
      index: true,
    },

    renewalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SubscriptionRenewal',
      default: null,
    },
eventKey: {
  type: String,
  required: true,
},
    resource: {
      type: String,
      enum: ['employees', 'branches', 'admins'],
      required: true,
    },

   reason: {
    type: String,
    enum: ['overage'],
    default: 'overage',
},

    quantity: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      default: 'EGP',
    },

    status: {
      type: String,
      enum: [
        'pending',
        'paid',
        'cancelled',
      ],
      default: 'pending',
      index: true,
    },

    notes: {
      type: String,
      default: null,
    },

    metadata: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: () => new Map(),
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlatformUser',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        if (ret.metadata instanceof Map) {
          ret.metadata = Object.fromEntries(ret.metadata);
        }

        return ret;
      },
    },
  }
);

/* ===========================
   Indexes
=========================== */

SubscriptionChargeSchema.index({
  tenantId: 1,
  status: 1,
});

SubscriptionChargeSchema.index({
  subscriptionId: 1,
  status: 1,
});

SubscriptionChargeSchema.index({
  tenantId: 1,
  createdAt: -1,
});

SubscriptionChargeSchema.index({
  renewalId: 1,
});
SubscriptionChargeSchema.index(
  {
    eventKey: 1,
  },
  {
    unique: true,
  }
);
/* ===========================
   Static Helpers
=========================== */

SubscriptionChargeSchema.statics.getPendingCharges =
async function (tenantId) {

  return this.find({
    tenantId,
    status: 'pending',
  });

};

SubscriptionChargeSchema.statics.getPendingTotal =
async function (tenantId) {

  const result = await this.aggregate([
    {
      $match: {
        tenantId: new mongoose.Types.ObjectId(
          tenantId
        ),
        status: 'pending',
      },
    },
    {
      $group: {
        _id: null,
        total: {
          $sum: '$amount',
        },
      },
    },
  ]);

  return result.length
    ? result[0].total
    : 0;

};

/* ===========================
   Instance Helper
=========================== */

SubscriptionChargeSchema.methods.markPaid =
async function (renewalId) {

  this.status = 'paid';
  this.renewalId = renewalId;

  return this.save();

};

module.exports = mongoose.model(
  'SubscriptionCharge',
  SubscriptionChargeSchema
);