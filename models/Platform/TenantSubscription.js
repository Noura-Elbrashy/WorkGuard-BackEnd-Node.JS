// const mongoose = require('mongoose');

// const TenantSubscriptionSchema = new mongoose.Schema({
//   tenantId: {
//     type: mongoose.Schema.Types.ObjectId,
//     ref: 'Tenant',
//     required: true,
//   },

//   planId: {
//     type: mongoose.Schema.Types.ObjectId,
//     ref: 'SubscriptionPlan',
//     required: true,
//   },

//   plan: {
//     type: String, // snapshot
//     required: true,
//   },

//   status: {
//     type: String,
//     enum: ['active', 'expired', 'cancelled'],
//     default: 'active',
//   },

//   price: Number,
//   currency: String,

//   startDate: Date,
//   endDate: Date,

//   isTrial: Boolean,

//   paymentStatus: {
//     type: String,
//     enum: ['paid', 'unpaid'],
//     default: 'unpaid',
//   },

//   limits: {
//     maxEmployees: Number,
//     maxBranches: Number,
//     maxAdmins: Number,
//   }

// }, { timestamps: true });

// module.exports = mongoose.model('TenantSubscription', TenantSubscriptionSchema);


// models/Platform/TenantSubscription.js
const mongoose = require('mongoose');

const overageResourceSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    unitPrice: { type: Number, default: 0, min: 0 },
    policyOverride: {
      type: String,
      enum: ['hardLimit', 'allowOverage', 'contactSales', null],
      default: null,
    },
  },
  { _id: false }
);

const featuresSchema = new mongoose.Schema(
  {
    attendance: { type: Boolean, default: false },
    payroll: { type: Boolean, default: false },
    gps: { type: Boolean, default: false },
    faceRecognition: { type: Boolean, default: false },
    reports: { type: Boolean, default: false },
    api: { type: Boolean, default: false },
    exportExcel: { type: Boolean, default: false },
    customFeatures: {
      type: Map,
      of: Boolean,
      default: () => new Map(),
    },
  },
  {
    _id: false,
    toJSON: {
      transform: (doc, ret) => {
        if (ret.customFeatures instanceof Map) {
          ret.customFeatures = Object.fromEntries(ret.customFeatures);
        }
        return ret;
      },
    },
  }
);

const TenantSubscriptionSchema = new mongoose.Schema(
  {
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

    planSlug: {
      type: String, // snapshot (slug) — ثابت حتى لو الخطة تغيرت اسمها بعدين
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

    paymentMethod: {
      type: String,
      enum: [
        'manual',
        'cash',
        'bank_transfer',
        'vodafone_cash',
        'instapay',
        'free',
        'stripe',
        'fawry',
        'other',
      ],
      default: 'manual',
    },
    paidAt: { type: Date, default: null },

    // ── Snapshot كامل وقت الاشتراك ────────────────────
    limits: {
      maxEmployees: { type: Number, default: null },
      maxBranches: { type: Number, default: null },
      maxAdmins: { type: Number, default: null },
    },

    overagePolicy: {
      type: String,
      enum: ['hardLimit', 'allowOverage', 'contactSales'],
      default: 'hardLimit',
    },

    overages: {
      employees: { type: overageResourceSchema, default: () => ({}) },
      branches: { type: overageResourceSchema, default: () => ({}) },
      admins: { type: overageResourceSchema, default: () => ({}) },
    },

    features: { type: featuresSchema, default: () => ({}) },

    // ── Grace Period (خاص بهذا الاشتراك بالتحديد) ──────
    graceUntil: { type: Date, default: null },

    // ── تواريخ إرسال تذكيرات انتهاء الاشتراك ───────────
    // Date وليس Boolean: يعكس هل تم الإرسال + إمتى، ويتصفر تلقائياً
    // في أي اشتراك جديد (Renewal) لأنه حقل داخل الـ Document الجديد نفسه.
    reminders: {
      days7: { type: Date, default: null },
      days3: { type: Date, default: null },
      day1: { type: Date, default: null },
    },

    notes: { type: String, default: null },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlatformUser',
      default: null,
    },
  },
  { timestamps: true }
);

TenantSubscriptionSchema.index({ tenantId: 1, status: 1 });
TenantSubscriptionSchema.index({ planSlug: 1 }); // كانت الفلترة على plan بدون index

TenantSubscriptionSchema.index({ status: 1, endDate: 1 }); // للـ Cron Job

/**
 * Effective policy resolver — نفس منطق SubscriptionPlan
 * بس هنا بيقرأ من الـ Snapshot المجمد وقت الاشتراك، مش من الخطة الحية.
 */
TenantSubscriptionSchema.methods.getEffectivePolicy = function (resource) {
  const override = this.overages?.[resource]?.policyOverride;
  return override || this.overagePolicy;
};

module.exports = mongoose.model('TenantSubscription', TenantSubscriptionSchema);