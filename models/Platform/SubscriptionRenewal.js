// models/Platform/SubscriptionRenewal.js
const mongoose = require('mongoose');

const SubscriptionRenewalSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
    },

    previousSubscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantSubscription',
      default: null,
    },

    newSubscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantSubscription',
      required: true,
    },

    // ── حقول مفكوكة للاستخدام السريع في Queries/Aggregation ──
    planSlug: { type: String, required: true },
    planName: { type: String, required: true },
    planPrice: { type: Number, required: true },
    currency: { type: String, default: 'EGP' },

    // ── Snapshot الكامل للخطة وقت التجديد (Audit) ──────────
    // مقصود فيه تكرار بيانات مع الحقول اللي فوق — الحقول المفكوكة
    // للـ queries السريعة، وplanSnapshot للرجوع الكامل لو الخطة
    // تغيّر اسمها أو تفاصيلها بعد سنين.
    planSnapshot: {
      name: String,
      slug: String,
      price: Number,
      currency: String,
      durationDays: Number,
      limits: {
        maxEmployees: { type: Number, default: null },
        maxBranches: { type: Number, default: null },
        maxAdmins: { type: Number, default: null },
      },
      overages: mongoose.Schema.Types.Mixed,
      // ✅ جديد — لو Professional بقى فيها API بعد سنتين، السجل القديم
      // يفضل يعكس الـ Features اللي كانت الشركة مشتركة فيها وقتها فعلاً
      features: mongoose.Schema.Types.Mixed,
    },

    // ── نوع التجديد — يسهّل التقارير ────────────────────────
    renewalType: {
      type: String,
      enum: ['renew', 'upgrade', 'downgrade', 'trialConversion'],
      required: true,
    },


// ✅ جديد — للتقارير/الدعم الفني: هل بدأنا من تاريخ إعادة تفعيل، ولا حافظنا على الأيام المتبقية؟
renewalStartMode: {
  type: String,
  enum: ['initial', 'carryOver', 'reactivation'],
  default: null,
},


    isPlanChange: { type: Boolean, default: false },
    previousPlanSlug: { type: String, default: null },
    previousPlanName: { type: String, default: null }, // ✅ للتقارير بدون Join إضافي

    // ── Usage Snapshot وقت التجديد ─────────────────────────
    usage: {
      employees: { type: Number, default: 0 },
      branches: { type: Number, default: 0 },
      admins: { type: Number, default: 0 },
    },

    limits: {
      maxEmployees: { type: Number, default: null },
      maxBranches: { type: Number, default: null },
      maxAdmins: { type: Number, default: null },
    },

    extras: {
      employees: { type: Number, default: 0 },
      branches: { type: Number, default: 0 },
      admins: { type: Number, default: 0 },
    },

    extraCharges: {
      employees: { type: Number, default: 0 },
      branches: { type: Number, default: 0 },
      admins: { type: Number, default: 0 },
    },
pendingAmount: {
    type:Number,
    default:0,
},
pendingCharges: [
{
    resource:String,
    amount:Number,
    unitPrice:Number,
    quantity:Number,
    currency:String,
    reason:String,
}
],
    totalAmount: { type: Number, required: true },

    // ── بيانات الدفع — سجل مالي كامل ───────────────────────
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
    paymentStatus: {
      type: String,
      enum: ['paid', 'unpaid'],
      default: 'unpaid',
    },
    paidAt: { type: Date, default: null },

    // ── Versioning لخوارزمية الحساب ─────────────────────────
    // لو غيّرتِ طريقة حساب الـ Overage بعد سنتين، هتعرفي هذا السجل
    // اتحسب بأي نسخة من الـ Algorithm، بدون ما تفسدي قراءة السجلات القديمة.
    calculationVersion: { type: Number, default: 1 },

    // ✅ جديد — جاهز لنظام الفواتير لاحقاً بدون Migration
    invoiceNumber: { type: String, default: null },

    renewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlatformUser',
      required: true,
    },

    notes: { type: String, default: null },
  },
  { timestamps: true } // renewedAt = createdAt
);

SubscriptionRenewalSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = mongoose.model('SubscriptionRenewal', SubscriptionRenewalSchema);