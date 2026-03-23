// models/Subscription.js
const mongoose = require('mongoose');

const SubscriptionSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
    },

    plan: {
      type: String,
      enum: ['trial', 'basic', 'pro', 'enterprise'],
      required: true,
    },
isTrial: {
  type: Boolean,
  default: false
},
    // status: {
    //   type: String,
    //   enum: ['active', 'expired', 'cancelled', 'pending_payment'],
    //   default: 'active',
    // },
status: {
      type: String,
      enum: ['active', 'expired', 'cancelled'],
      default: 'active',
    },
    // ── Pricing ──────────────────────────────────────
    price:    { type: Number, default: 0 },   // بالـ EGP
    currency: { type: String, default: 'EGP' },

    // ── Period ───────────────────────────────────────
    startDate: { type: Date, required: true },
    endDate:   { type: Date, required: true },

    // ── Payment ──────────────────────────────────────
    paymentMethod: {
      type: String,
      enum: ['manual', 'paymob', 'paypal', 'bank_transfer', 'free'],
      default: 'manual',
    },

    
    paymentStatus: {
      type: String,
      enum: ['paid', 'unpaid'],
      default: 'unpaid',
    },
    // paymentStatus: {
    //   type: String,
    //   enum: ['paid', 'unpaid', 'refunded', 'waived'],
    //   default: 'unpaid',
    // },

    paymentRef: {
      type: String,
      default: null, // رقم العملية من Paymob مثلاً
    },

    paidAt: {
      type: Date,
      default: null,
    },

    // ── Limits في الباقة دي ──────────────────────────
    limits: {
      maxEmployees: { type: Number, default: 50 },
      maxBranches:  { type: Number, default: 5 },
    },

    // مين جدد أو أنشأ الاشتراك (super admin)
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    notes: { type: String, default: null },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ───────────────────────────────────────────
SubscriptionSchema.index({ tenantId: 1, status: 1 });
SubscriptionSchema.index({ endDate: 1, status: 1 }); // مهم للـ cron
SubscriptionSchema.index({ tenantId: 1, createdAt: -1 });
SubscriptionSchema.index({
  tenantId: 1,
  startDate: -1
});
SubscriptionSchema.index({
  tenantId: 1,
  endDate: -1
});
module.exports = mongoose.model('Subscription', SubscriptionSchema);