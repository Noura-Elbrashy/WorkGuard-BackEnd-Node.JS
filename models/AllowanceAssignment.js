// models/AllowanceAssignment.js
// إسناد بدل على scope معيّن + القواعد المالية (snapshot ثابت) + فترة سريان شهرية.
const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');
const {
  SCOPES, CALC_METHODS, UNPAID_IMPACT, TAX_TREATMENTS, isValidYM, buildScopeKey,
} = require('../helpers/allowances/allowanceShared');

const RulesSchema = new mongoose.Schema({
  calcMethod:        { type: String, enum: CALC_METHODS, default: 'fixed' },
  partialMonth:      { type: String, enum: ['prorate', 'none', 'full'], default: 'prorate' },
  unpaidDayImpact:   { type: String, enum: UNPAID_IMPACT, default: 'none' },
  countPaidLeave:    { type: Boolean, default: false },   // per_day فقط
  excludeRemoteDays: { type: Boolean, default: false },   // per_day فقط
  // مفيش منطق ضرائب/تأمينات دلوقتي — بس الشكل الصح من أول يوم. COUNTRY_RULE = المحرك القانوني يحسم.
  taxTreatment:       { type: String, enum: TAX_TREATMENTS, default: 'COUNTRY_RULE' },
  insuranceTreatment: { type: String, enum: TAX_TREATMENTS, default: 'COUNTRY_RULE' },
}, { _id: false });

const AllowanceAssignmentSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
  type:     { type: mongoose.Schema.Types.ObjectId, ref: 'AllowanceType', required: true },

  scope:    { type: String, enum: SCOPES, required: true },
  scopeId:  { type: mongoose.Schema.Types.ObjectId, default: null },   // branch | department | user
  role:     { type: String, enum: ['admin', 'staff'], default: null }, // scope=role
  scopeKey: { type: String, required: true },                          // يتحسب تلقائياً

  value:    { type: Number, min: 0, default: 0 },  // مبلغ | نسبة | قيمة اليوم حسب calcMethod
  excluded: { type: Boolean, default: false },     // استثناء: يلغي النوع ده لحد الـ scope ده
  rules:    { type: RulesSchema, default: () => ({}) },

  fromYM: { type: Number, required: true },        // 202611
  toYM:   { type: Number, default: null },         // null = مفتوح (شامل)

  version:    { type: Number, default: 1 },
  supersedes: { type: mongoose.Schema.Types.ObjectId, ref: 'AllowanceAssignment', default: null },
  active:     { type: Boolean, default: true },    // false = اتلغى/اتحل محله نسخة بنفس البداية

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

AllowanceAssignmentSchema.pre('validate', function (next) {
  if (this.scope === 'global') { this.scopeId = null; this.role = null; }
  else if (this.scope === 'role') {
    if (!this.role) return next(new Error('role is required for role scope'));
    this.scopeId = null;
  } else {
    if (!this.scopeId) return next(new Error(`${this.scope} scope requires scopeId`));
    this.role = null;
  }

  if (!isValidYM(this.fromYM)) return next(new Error('fromYM must be a valid YYYYMM'));
  if (this.toYM != null && (!isValidYM(this.toYM) || this.toYM < this.fromYM))
    return next(new Error('toYM must be a valid YYYYMM >= fromYM'));

  if (this.rules?.calcMethod === 'percent_of_base' && this.value > 100)
    return next(new Error('percentage value cannot exceed 100'));
  if (this.rules?.calcMethod === 'per_day' && this.rules?.unpaidDayImpact === 'deduct')
    return next(new Error('unpaidDayImpact=deduct is not allowed with per_day (double deduction)'));
  if (this.excluded && this.scope === 'global')
    return next(new Error('a global assignment cannot be an exclusion'));

  this.scopeKey = buildScopeKey(this);
  next();
});

// تحميل سياق الشهر (query واحد لكل الشركة)
AllowanceAssignmentSchema.index({ tenantId: 1, active: 1, fromYM: 1, toYM: 1 });
// فحص التداخل + تاريخ النسخ
AllowanceAssignmentSchema.index({ tenantId: 1, type: 1, scopeKey: 1, active: 1 });
// عرض بدلات موظف/فرع
AllowanceAssignmentSchema.index({ tenantId: 1, scopeKey: 1 });
// حماية قاعدة بيانات: نسختين نشطتين لنفس (type, scope) بنفس بداية الفترة مستحيلة
AllowanceAssignmentSchema.index(
  { tenantId: 1, type: 1, scopeKey: 1, fromYM: 1 },
  { unique: true, partialFilterExpression: { active: true } }
);

AllowanceAssignmentSchema.plugin(tenantPlugin);

module.exports = mongoose.model('AllowanceAssignment', AllowanceAssignmentSchema);