// models/SalaryAdvance.js
//
// سلفة راتب (Salary Advance) — بدون فوائد، بدون قروض.
//
// دورة الحياة:
//   approved   → اتعمل/اتعتمد، لكن لسه ما اتصرفش (مفيش خصم)
//   disbursed  → اتصرف فعلًا → الأقساط 'scheduled' بتتخصم في الـ payroll
//   completed  → كل الأقساط اتخصمت (بيتحدّث وقت approve الـ payroll)
//   cancelled  → ملغية (قبل الصرف أو بعده مع تسوية موثقة) — مفيش حذف أبدًا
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

const STATUSES = ['approved', 'disbursed', 'completed', 'cancelled'];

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

    amount:            { type: Number, required: true, min: 0.01 },
    installmentsCount: { type: Number, required: true, min: 1, max: 60 },
    startPeriod: {
      year:  { type: Number, required: true, min: 2000, max: 2100 },
      month: { type: Number, required: true, min: 1, max: 12 },
    },
    installments: { type: [InstallmentSchema], default: [] },

    status: { type: String, enum: STATUSES, default: 'approved' },
    reason: { type: String, required: true, trim: true, maxlength: 500 },

    // optimistic-concurrency counter: بيتزود مع كل تعديل على الأقساط وقت approve الـ payroll
    rev: { type: Number, default: 0 },

    // الاعتماد (الأدمن اللي أنشأها = اللي اعتمدها)
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    approvedAt: { type: Date, required: true },

    // الصرف (منفصل عن الاعتماد)
    disbursedBy:        { type: Schema.Types.ObjectId, ref: 'User', default: null },
    disbursedAt:        { type: Date, default: null },
    disbursementMethod: { type: String, enum: ['cash', 'bank_transfer', 'other', null], default: null },
    disbursementNote:   { type: String, trim: true, maxlength: 500, default: null },

    // الإلغاء / التسوية (توثيق مالي — مفيش حذف)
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

/* ── Validation: مجموع الأقساط = المبلغ بالظبط (بالقروش) ── */
SalaryAdvanceSchema.pre('validate', function (next) {
  if (!this.isNew) return next();

  if (!this.installments?.length || this.installments.length !== this.installmentsCount)
    return next(new Error('SalaryAdvance: installments must match installmentsCount'));

  const total = this.installments.reduce((s, i) => s + Math.round(i.amount * 100), 0);
  if (total !== Math.round(this.amount * 100))
    return next(new Error('SalaryAdvance: installments total must equal amount'));

  next();
});

/* ── Immutability: الحقول المالية الأساسية ما تتغيرش بعد الإنشاء ── */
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