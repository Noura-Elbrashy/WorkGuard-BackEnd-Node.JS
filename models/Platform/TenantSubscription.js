const mongoose = require('mongoose');

const TenantSubscriptionSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
  },

  planId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SubscriptionPlan',
    required: true,
  },

  plan: {
    type: String, // snapshot
    required: true,
  },

  status: {
    type: String,
    enum: ['active', 'expired', 'cancelled'],
    default: 'active',
  },

  price: Number,
  currency: String,

  startDate: Date,
  endDate: Date,

  isTrial: Boolean,

  paymentStatus: {
    type: String,
    enum: ['paid', 'unpaid'],
    default: 'unpaid',
  },

  limits: {
    maxEmployees: Number,
    maxBranches: Number,
    maxAdmins: Number,
  }

}, { timestamps: true });

module.exports = mongoose.model('TenantSubscription', TenantSubscriptionSchema);