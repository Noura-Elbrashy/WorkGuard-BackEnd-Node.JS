
// // models/Platform/SubscriptionPlan.js ✅ الصح
// const mongoose = require('mongoose');

// const schema = new mongoose.Schema({
//   name: { type: String, required: true },
//   slug: { type: String, required: true, unique: true },

//   price: { type: Number, required: true },
//   currency: { type: String, default: 'EGP' },

//   durationDays: { type: Number, required: true },
//   isTrial: { type: Boolean, default: false },

//   limits: {
//     maxEmployees: Number,
//     maxBranches: Number,
//     maxAdmins: Number,
//   },

//   features: Object,

//   isActive: { type: Boolean, default: true },

//   createdBy: {
//     type: mongoose.Schema.Types.ObjectId,
//     ref: 'PlatformUser',
//   }

// }, { timestamps: true });

// module.exports = mongoose.model('SubscriptionPlan', schema);

// models/Platform/SubscriptionPlan.js
const mongoose = require('mongoose');

// ── Overage config per resource ──────────────────────
// policyOverride: null يعني "استخدم overagePolicy العام للخطة"
// لو محدد (hardLimit / allowOverage / contactSales) بيتجاوز الـ Default لهذا الـ Resource فقط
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

// ── Features (Typed) ──────────────────────────────────
const featuresSchema = new mongoose.Schema(
  {
    attendance: { type: Boolean, default: false },
    payroll: { type: Boolean, default: false },
    gps: { type: Boolean, default: false },
    faceRecognition: { type: Boolean, default: false },
    reports: { type: Boolean, default: false },
    api: { type: Boolean, default: false },
    exportExcel: { type: Boolean, default: false },

    // ✅ مساحة توسع بدون Migration فورية على الـ Schema الأساسي
    customFeatures: {
      type: Map,
      of: Boolean,
      default: {}, // Mongoose بيحولها Map تلقائيًا
    },
  },
  {
    _id: false,
    toJSON: {
      // Map مش بيتسريلايز تلقائي بشكل مفهوم للفرونت — نحوّله Object
      transform: (doc, ret) => {
        if (ret.customFeatures instanceof Map) {
          ret.customFeatures = Object.fromEntries(ret.customFeatures);
        }
        return ret;
      },
    },
  }
);

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },

    description: { type: String, default: null },

    price: { type: Number, required: true },
    currency: { type: String, default: 'EGP' },

    durationDays: { type: Number, required: true },
    isTrial: { type: Boolean, default: false },

    limits: {
      maxEmployees: { type: Number, default: null }, // null = Unlimited
      maxBranches: { type: Number, default: null },
      maxAdmins: { type: Number, default: null },
    },

    // ── Overage ──────────────────────────────────────
    // السياسة العامة للخطة (تُستخدم إلا لو فيه Override على مستوى Resource)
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

    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlatformUser',
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlatformUser',
      default: null,
    },
  },
  { timestamps: true }
);

schema.index({ isActive: 1, sortOrder: 1 });

/**
 * Resolve effective overage policy for a specific resource.
 * (يُستخدم لاحقاً داخل SubscriptionService — موجود هنا كـ Instance method
 *  لأنه منطق خاص بشكل الخطة نفسها)
 */
schema.methods.getEffectivePolicy = function (resource) {
  const override = this.overages?.[resource]?.policyOverride;
  return override || this.overagePolicy;
};

module.exports = mongoose.model('SubscriptionPlan', schema);