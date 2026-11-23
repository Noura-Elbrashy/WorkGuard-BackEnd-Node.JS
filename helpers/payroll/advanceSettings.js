// helpers/payroll/advanceSettings.js
//
// إعدادات السلف per-tenant، متخزنة في Tenant.payrollSettings.advances.
// القيم الافتراضية هنا في مكان واحد بس، وبتُستخدم فقط لشركة ما اتضبطتش إعداداتها
// (الفرونت بياخد القيم + الحدود من الـ API، مفيش أرقام ثابتة في الفرونت).

const Tenant = require('../../models/Tenant');

const ADVANCE_SETTINGS_DEFAULTS = Object.freeze({
  enabled: true,
  allowEmployeeRequests: true, // الموظف يقدر يقدّم طلب سلفة من حسابه (الأدمن لسه يقدر ينشئ مباشرة)
  maxInstallmentPercent: 30,   // أقصى مجموع أقساط في الشهر الواحد كنسبة من الراتب
  maxInstallments: 24,         // أقصى عدد أقساط للسلفة الواحدة
});

const ADVANCE_SETTINGS_LIMITS = Object.freeze({
  maxInstallmentPercent: { min: 1, max: 100 },
  maxInstallments:       { min: 1, max: 60 },
});

const BOOLEAN_KEYS = ['enabled', 'allowEmployeeRequests'];
const NUMERIC_KEYS = ['maxInstallmentPercent', 'maxInstallments'];

const resolveAdvanceSettings = (stored) => ({
  enabled:               stored?.enabled               ?? ADVANCE_SETTINGS_DEFAULTS.enabled,
  allowEmployeeRequests: stored?.allowEmployeeRequests ?? ADVANCE_SETTINGS_DEFAULTS.allowEmployeeRequests,
  maxInstallmentPercent: stored?.maxInstallmentPercent ?? ADVANCE_SETTINGS_DEFAULTS.maxInstallmentPercent,
  maxInstallments:       stored?.maxInstallments       ?? ADVANCE_SETTINGS_DEFAULTS.maxInstallments,
});

async function getAdvanceSettings(tenantId) {
  const tenant = await Tenant.findById(tenantId).select('payrollSettings.advances').lean();
  return resolveAdvanceSettings(tenant?.payrollSettings?.advances);
}

// بيرجع { value } أو { error } — تحديث جزئي (اللي اتبعت بس)
function validateAdvanceSettingsPatch(body = {}) {
  const value = {};

  for (const key of BOOLEAN_KEYS) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') return { error: `${key} must be a boolean` };
    value[key] = body[key];
  }

  for (const key of NUMERIC_KEYS) {
    if (body[key] === undefined) continue;
    const v = Number(body[key]);
    const { min, max } = ADVANCE_SETTINGS_LIMITS[key];
    if (!Number.isFinite(v) || v < min || v > max)
      return { error: `${key} must be between ${min} and ${max}` };
    if (key === 'maxInstallments' && !Number.isInteger(v))
      return { error: 'maxInstallments must be an integer' };
    value[key] = v;
  }

  if (!Object.keys(value).length) return { error: 'No valid settings provided' };
  return { value };
}

async function updateAdvanceSettings(tenantId, patch) {
  const $set = {};
  for (const [k, v] of Object.entries(patch)) $set[`payrollSettings.advances.${k}`] = v;

  const tenant = await Tenant.findByIdAndUpdate(
    tenantId,
    { $set },
    { new: true, runValidators: true }
  ).select('payrollSettings.advances').lean();

  return resolveAdvanceSettings(tenant?.payrollSettings?.advances);
}

module.exports = {
  ADVANCE_SETTINGS_DEFAULTS,
  ADVANCE_SETTINGS_LIMITS,
  getAdvanceSettings,
  validateAdvanceSettingsPatch,
  updateAdvanceSettings,
};