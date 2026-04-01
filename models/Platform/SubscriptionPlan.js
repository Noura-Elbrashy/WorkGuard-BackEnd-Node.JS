// // models/Subscription.js
// const mongoose = require('mongoose');

// const SubscriptionSchema = new mongoose.Schema(
//   {
//     tenantId: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: 'Tenant',
//       required: true,
//     },

//     plan: {
//       type: String,
//       enum: ['trial', 'basic', 'pro', 'enterprise'],
//       required: true,
//     },
// isTrial: {
//   type: Boolean,
//   default: false
// },
//     // status: {
//     //   type: String,
//     //   enum: ['active', 'expired', 'cancelled', 'pending_payment'],
//     //   default: 'active',
//     // },
// status: {
//       type: String,
//       enum: ['active', 'expired', 'cancelled'],
//       default: 'active',
//     },
//     // ── Pricing ──────────────────────────────────────
//     price:    { type: Number, default: 0 },   // بالـ EGP
//     currency: { type: String, default: 'EGP' },

//     // ── Period ───────────────────────────────────────
//     startDate: { type: Date, required: true },
//     endDate:   { type: Date, required: true },

//     // ── Payment ──────────────────────────────────────
//     paymentMethod: {
//       type: String,
//       enum: ['manual', 'paymob', 'paypal', 'bank_transfer', 'free'],
//       default: 'manual',
//     },

    
//     paymentStatus: {
//       type: String,
//       enum: ['paid', 'unpaid'],
//       default: 'unpaid',
//     },
//     // paymentStatus: {
//     //   type: String,
//     //   enum: ['paid', 'unpaid', 'refunded', 'waived'],
//     //   default: 'unpaid',
//     // },

//     paymentRef: {
//       type: String,
//       default: null, // رقم العملية من Paymob مثلاً
//     },

//     paidAt: {
//       type: Date,
//       default: null,
//     },

//     // ── Limits في الباقة دي ──────────────────────────
//     limits: {
//       maxEmployees: { type: Number, default: 50 },
//       maxBranches:  { type: Number, default: 5 },
//     },

//     // مين جدد أو أنشأ الاشتراك (super admin)
//     createdBy: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: 'User',
//       default: null,
//     },

//     notes: { type: String, default: null },
//   },
//   {
//     timestamps: true,
//   }
// );

// // ── Indexes ───────────────────────────────────────────
// SubscriptionSchema.index({ tenantId: 1, status: 1 });
// SubscriptionSchema.index({ endDate: 1, status: 1 }); // مهم للـ cron
// SubscriptionSchema.index({ tenantId: 1, createdAt: -1 });
// SubscriptionSchema.index({
//   tenantId: 1,
//   startDate: -1
// });
// SubscriptionSchema.index({
//   tenantId: 1,
//   endDate: -1
// });
// module.exports = mongoose.model('Subscription', SubscriptionSchema);




















// models/Platform/SubscriptionPlan.js ✅ الصح
const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true },

  price: { type: Number, required: true },
  currency: { type: String, default: 'EGP' },

  durationDays: { type: Number, required: true },
  isTrial: { type: Boolean, default: false },

  limits: {
    maxEmployees: Number,
    maxBranches: Number,
    maxAdmins: Number,
  },

  features: Object,

  isActive: { type: Boolean, default: true },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlatformUser',
  }

}, { timestamps: true });

module.exports = mongoose.model('SubscriptionPlan', schema);



// // models/SubscriptionPlan.js
// const mongoose = require('mongoose');

// const SubscriptionPlanSchema = new mongoose.Schema(
//   {
//     // ── Tenant ───────────────────────────────────────
//     // tenantId: {
//     //   type:     mongoose.Schema.Types.ObjectId,
//     //   ref:      'Tenant',
//     //   required: true,
//     // },

//     // ── Plan reference + snapshot ────────────────────
//     planId: {
//       type:    mongoose.Schema.Types.ObjectId,
//       ref:     'SubscriptionPlan',
//       default: null,
//       // ✅ ref للـ plan الأصلي — للتتبع والـ reports
//     },

//     plan: {
//       type:     String,
//       required: true,
//       trim:     true,
//       // ✅ snapshot من اسم/slug الباقة وقت الاشتراك
//       // مش enum — لأن الباقات ديناميكية من الـ DB
//     },

//     isTrial: {
//       type:    Boolean,
//       default: false,
//     },

//     // ── Status ───────────────────────────────────────
//     status: {
//       type:    String,
//       enum:    ['active', 'expired', 'cancelled'],
//       default: 'active',
//     },

//     // ── Pricing snapshot ─────────────────────────────
//     // ✅ بنحفظ السعر وقت الاشتراك — لو السعر اتغير مش بيأثر على subscriptions قديمة
//     price: {
//       type:    Number,
//       default: 0,
//       min:     0,
//     },

//     currency: {
//       type:    String,
//       default: 'EGP',
//     },

//     // ── Period ───────────────────────────────────────
//     startDate: {
//       type:     Date,
//       required: true,
//     },

//     endDate: {
//       type:     Date,
//       required: true,
//     },

//     // ── Payment ──────────────────────────────────────
//     paymentMethod: {
//       type:    String,
//       enum:    ['manual', 'paymob', 'paypal', 'bank_transfer', 'free'],
//       default: 'manual',
//     },

//     paymentStatus: {
//       type:    String,
//       enum:    ['paid', 'unpaid'],
//       default: 'unpaid',
//     },

//     paymentRef: {
//       type:    String,
//       default: null,
//     },

//     paidAt: {
//       type:    Date,
//       default: null,
//     },

//     // ── Limits snapshot ──────────────────────────────
//     // ✅ بنحفظ الـ limits وقت الاشتراك — لو الباقة اتغيرت مش بيأثر
//     limits: {
//       maxEmployees: { type: Number, default: 50 },
//       maxBranches:  { type: Number, default: 5  },
//       maxAdmins:    { type: Number, default: 3  },
//     },

//     // ── Audit ─────────────────────────────────────────
//     createdBy: {
//       type:    mongoose.Schema.Types.ObjectId,
//       ref:     'PlatformUser', // ✅ platform user مش tenant user
//       default: null,
//     },

//     notes: {
//       type:    String,
//       default: null,
//     },
//   },
//   {
//     timestamps: true,
//   }
// );

// // ── Validation ────────────────────────────────────────
// SubscriptionPlanSchema.pre('validate', function (next) {
//   if (this.startDate && this.endDate && this.endDate <= this.startDate)
//     return next(new Error('endDate must be after startDate'));
//   next();
// });

// // ── Virtuals ──────────────────────────────────────────
// SubscriptionPlanSchema.virtual('isExpired').get(function () {
//   return this.endDate < new Date();
// });

// SubscriptionPlanSchema.virtual('daysRemaining').get(function () {
//   const diff = this.endDate - new Date();
//   return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
// });

// SubscriptionPlanSchema.set('toJSON',   { virtuals: true });
// SubscriptionPlanSchema.set('toObject', { virtuals: true });

// // ── Indexes ───────────────────────────────────────────
// SubscriptionPlanSchema.index({ tenantId: 1, status: 1    });
// SubscriptionPlanSchema.index({ endDate:  1, status: 1    }); // ✅ مهم للـ cron job
// SubscriptionPlanSchema.index({ planId:   1               }); // ✅ مين مشترك في باقة معينة
// SubscriptionPlanSchema.index({ tenantId: 1, createdAt: -1});
// SubscriptionPlanSchema.index({ tenantId: 1, startDate: -1});
// SubscriptionPlanSchema.index({ tenantId: 1, endDate:   -1});



// SubscriptionPlanSchema.index(
//   { tenantId: 1, status: 1 },
//   { unique: true, partialFilterExpression: { status: 'active' } }
// );

// module.exports = mongoose.model('SubscriptionPlan', SubscriptionPlanSchema);