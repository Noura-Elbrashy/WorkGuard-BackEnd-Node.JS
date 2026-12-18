// models/SalaryAdvance.js
//
// سلفة راتب (Salary Advance) — بدون فوائد، بدون قروض.
//
// دورة الحياة:
//   requested  → الموظف قدّم طلب (مفيش أقساط، مفيش خصم)
//   rejected   → الأدمن رفض الطلب (نهائي)
//   approved   → اتعتمدت (الأدمن حدد الأقساط)، لكن لسه ما اتصرفتش (مفيش خصم)
//   disbursed  → اتصرفت فعلًا → الأقساط 'scheduled' بتتخصم في الـ payroll
//   completed  → كل الأقساط اتخصمت (بيتحدّث وقت approve الـ payroll)
//   cancelled  → ملغية (سحب الموظف لطلبه، أو إلغاء قبل/بعد الصرف مع تسوية موثقة) — مفيش حذف أبدًا
//
// المسارات:
//   أدمن ينشئ مباشرة:  approved → disbursed → completed | cancelled
//   موظف يطلب:         requested → approved → ... | rejected | cancelled (سحب)
//
// القسط (installment):
//   amount         = المستحق في الشهر ده (شامل أي مرحَّل من شهر سابق)
//   deductedAmount = اللي اتخصم فعليًا (ممكن أقل من amount لو الراتب ما كفاش)
//   carriedAmount  = الفرق، اتضاف لأول قسط scheduled بعده (أو اتعمل له قسط جديد)
//
// الفترات {year, month} أرقام صحيحة → مفيش مشكلة timezone في الأقساط نفسها.
// كل الـ timestamps بتتخزن كـ instant (new Date()) والعرض بالتايم زون في الفرونت.

const mongoose = require('mongoose');
const { Schema } = mongoose;
const tenantPlugin = require('../plugins/tenant.plugin');

const STATUSES = ['requested', 'approved', 'disbursed', 'completed', 'cancelled', 'rejected'];

// حالات "الطلب لسه مفتوح" — مفيش أقساط ولا اعتماد
const PENDING_STATUS = 'requested';

const InstallmentSchema = new Schema(
  {
    year:   { type: Number, required: true, min: 2000, max: 2100 },
    month:  { type: Number, required: true, min: 1, max: 12 },
    amount: { type: Number, required: true, min: 0.01 },
    status: {
      type: String,
      enum: ['scheduled', 'deducted', 'cancelled'],
      default: 'scheduled',
    },
    deductedAmount: { type: Number, default: 0, min: 0 },
    carriedAmount:  { type: Number, default: 0, min: 0 },
    payrollRun:     { type: Schema.Types.ObjectId, ref: 'PayrollRun', default: null },
    deductedAt:     { type: Date, default: null },
  },
  { _id: false }
);

const SalaryAdvanceSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    user:     { type: Schema.Types.ObjectId, ref: 'User',   required: true },

    amount: { type: Number, required: true, min: 0.01 },

currency: { type: String, uppercase: true, trim: true, match: /^[A-Z]{3}$/, default: null },

    // بتتحدد وقت الاعتماد (لو الطلب جه من موظف) أو وقت الإنشاء (لو أدمن)
    installmentsCount: { type: Number, min: 1, max: 60, default: null },
    startPeriod: {
      year:  { type: Number, min: 2000, max: 2100, default: null },
      month: { type: Number, min: 1, max: 12, default: null },
    },
    installments: { type: [InstallmentSchema], default: [] },

    status: { type: String, enum: STATUSES, default: 'approved' },
    reason: { type: String, required: true, trim: true, maxlength: 500 },

    // optimistic-concurrency counter: بيتزود مع كل تعديل على الأقساط وقت approve الـ payroll
    rev: { type: Number, default: 0 },

    // طلب الموظف (requestedBy = null → الأدمن أنشأها مباشرة)
    requestedBy:           { type: Schema.Types.ObjectId, ref: 'User', default: null },
    requestedAt:           { type: Date, default: null },
    preferredInstallments: { type: Number, min: 1, max: 60, default: null }, // اقتراح بس، الأدمن هو اللي يقرر

    // الاعتماد (بيتملى وقت الاعتماد؛ null طول ما الحالة requested/rejected)
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },

    // الرفض (توثيق — مفيش حذف)
    rejection: {
      by:     { type: Schema.Types.ObjectId, ref: 'User', default: null },
      at:     { type: Date, default: null },
      reason: { type: String, trim: true, maxlength: 500, default: null },
    },

    // الصرف (منفصل عن الاعتماد)
    disbursedBy:        { type: Schema.Types.ObjectId, ref: 'User', default: null },
    disbursedAt:        { type: Date, default: null },
    disbursementMethod: { type: String, enum: ['cash', 'bank_transfer', 'other', null], default: null },
    disbursementNote:   { type: String, trim: true, maxlength: 500, default: null },

    // الإلغاء / التسوية / سحب الطلب (توثيق مالي — مفيش حذف)
    cancellation: {
      by:               { type: Schema.Types.ObjectId, ref: 'User', default: null },
      at:               { type: Date, default: null },
      reason:           { type: String, trim: true, maxlength: 500, default: null },
      settlementMethod: {
        type: String,
        enum: ['written_off', 'repaid_cash', 'final_settlement', null],
        default: null,
      },
      settlementNote:   { type: String, trim: true, maxlength: 500, default: null },
      remainingAmount:  { type: Number, default: 0 }, // المتبقي وقت الإلغاء (اللي اتسوّى)
    },
  },
  { timestamps: true, collection: 'salaryadvances' }
);

/* ── Indexes ── */
SalaryAdvanceSchema.index({ tenantId: 1, user: 1, status: 1 });
SalaryAdvanceSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

// ✅ ضمان على مستوى الداتابيز: طلب مفتوح واحد بس لكل موظف.
// بيقفل الـ race بين "exists ثم create" (طلبين متزامنين) من غير query زيادة،
// وكمان بيخدم لوحة "الطلبات المعلقة" لأنه partial (صغير جدًا).
SalaryAdvanceSchema.index(
  { tenantId: 1, user: 1 },
  { unique: true, partialFilterExpression: { status: PENDING_STATUS }, name: 'one_pending_request_per_user' }
);

/* ── Validation ── */
SalaryAdvanceSchema.pre('validate', function (next) {
  if (!this.isNew) return next();

  // الطلب: مفيش أقساط ولا اعتماد لسه، لكن لازم يكون من موظف
  if (this.status === PENDING_STATUS) {
    if (!this.requestedBy || !this.requestedAt)
      return next(new Error('SalaryAdvance: a request requires requestedBy and requestedAt'));
    if (this.installments?.length)
      return next(new Error('SalaryAdvance: a pending request cannot have installments'));
    return next();
  }

  // أي إنشاء مباشر تاني (أدمن): لازم الاعتماد والأقساط كاملين
  if (!this.approvedBy || !this.approvedAt)
    return next(new Error('SalaryAdvance: approvedBy and approvedAt are required'));
  if (!this.startPeriod?.year || !this.startPeriod?.month)
    return next(new Error('SalaryAdvance: startPeriod is required'));

  if (!this.installments?.length || this.installments.length !== this.installmentsCount)
    return next(new Error('SalaryAdvance: installments must match installmentsCount'));

  // مجموع الأقساط = المبلغ بالظبط (بالقروش)
  const total = this.installments.reduce((s, i) => s + Math.round(i.amount * 100), 0);
  if (total !== Math.round(this.amount * 100))
    return next(new Error('SalaryAdvance: installments total must equal amount'));

  next();
});

/* ── Immutability: الحقول المالية الأساسية ما تتغيرش بعد الإنشاء ──
   ملحوظة: installmentsCount / startPeriod / installments بتتكتب مرة واحدة وقت الاعتماد
   عن طريق findOneAndUpdate ذري بشرط status:'requested' (مش عن طريق save)،
   فالقيد ده ما بيتعارضش معاها. */
const IMMUTABLE = ['tenantId', 'user', 'amount', 'installmentsCount', 'startPeriod.year', 'startPeriod.month'];
SalaryAdvanceSchema.pre('save', function (next) {
  if (this.isNew) return next();
  for (const p of IMMUTABLE) {
    if (this.isModified(p)) return next(new Error(`SalaryAdvance: ${p} is immutable`));
  }
  next();
});

SalaryAdvanceSchema.plugin(tenantPlugin);

module.exports = mongoose.model('SalaryAdvance', SalaryAdvanceSchema);
module.exports.STATUSES = STATUSES;
module.exports.PENDING_STATUS = PENDING_STATUS;