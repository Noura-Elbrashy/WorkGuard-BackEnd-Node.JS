// validators/allowance.validator.js
// Validation يدوي بدون dependencies. كل دالة بترجّع { error } أو { value } (بيانات نضيفة فقط — whitelist).
const mongoose = require('mongoose');
const {
  SCOPES, CALC_METHODS, UNPAID_IMPACT, TAX_TREATMENTS, isValidYM,
} = require('../helpers/allowances/allowanceShared');

const isId  = (v) => mongoose.Types.ObjectId.isValid(v);
const bool  = (v, d) => (v === undefined ? d : v === true);
const fail  = (error) => ({ error });
const PARTIAL = ['prorate', 'none', 'full'];

function normalizeRules(r = {}, { excluded = false } = {}) {
  const rules = {
    calcMethod:         r.calcMethod ?? 'fixed',
    partialMonth:       r.partialMonth ?? 'prorate',
    unpaidDayImpact:    r.unpaidDayImpact ?? 'none',
    countPaidLeave:     bool(r.countPaidLeave, false),
    excludeRemoteDays:  bool(r.excludeRemoteDays, false),
    taxTreatment:       r.taxTreatment ?? 'COUNTRY_RULE',
    insuranceTreatment: r.insuranceTreatment ?? 'COUNTRY_RULE',
  };
  if (!CALC_METHODS.includes(rules.calcMethod))      return fail(`rules.calcMethod must be one of: ${CALC_METHODS.join(', ')}`);
  if (!PARTIAL.includes(rules.partialMonth))         return fail(`rules.partialMonth must be one of: ${PARTIAL.join(', ')}`);
  if (!UNPAID_IMPACT.includes(rules.unpaidDayImpact))return fail(`rules.unpaidDayImpact must be one of: ${UNPAID_IMPACT.join(', ')}`);
  if (!TAX_TREATMENTS.includes(rules.taxTreatment))  return fail(`rules.taxTreatment must be one of: ${TAX_TREATMENTS.join(', ')}`);
  if (!TAX_TREATMENTS.includes(rules.insuranceTreatment)) return fail(`rules.insuranceTreatment must be one of: ${TAX_TREATMENTS.join(', ')}`);
  if (!excluded && rules.calcMethod === 'per_day' && rules.unpaidDayImpact === 'deduct')
    return fail('unpaidDayImpact=deduct is not allowed with per_day (it would deduct twice)');
  if (rules.calcMethod !== 'per_day') { rules.countPaidLeave = false; rules.excludeRemoteDays = false; }
  return { value: rules };
}

function validateValue(value, rules, excluded) {
  if (excluded) return { value: 0 };
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return fail('value must be a number >= 0');
  if (rules.calcMethod === 'percent_of_base' && n > 100) return fail('percentage value cannot exceed 100');
  return { value: n };
}

/* ───────── Types ───────── */
exports.validateTypeCreate = (b = {}) => {
  const code = String(b.code || '').trim().toUpperCase();
  const name = String(b.name || '').trim();
  if (!/^[A-Z0-9_]{2,32}$/.test(code)) return fail('code must be 2-32 chars: A-Z 0-9 _');
  if (!name || name.length > 80)       return fail('name is required (max 80 chars)');
  const description = b.description ? String(b.description).trim().slice(0, 300) : null;
  return { value: { code, name, description } };
};

exports.validateTypeUpdate = (b = {}) => {
  const v = {};
  if (b.name !== undefined) {
    const name = String(b.name).trim();
    if (!name || name.length > 80) return fail('name must be 1-80 chars');
    v.name = name;
  }
  if (b.description !== undefined) v.description = b.description ? String(b.description).trim().slice(0, 300) : null;
  if (b.active !== undefined) {
    if (typeof b.active !== 'boolean') return fail('active must be boolean');
    v.active = b.active;
  }
  return Object.keys(v).length ? { value: v } : fail('No updatable fields provided');
};

/* ───────── Assignments ───────── */
function targetFields(b) {
  if (!SCOPES.includes(b.scope)) return fail(`scope must be one of: ${SCOPES.join(', ')}`);
  if (b.scope === 'role' && !['admin', 'staff'].includes(b.role)) return fail('role must be admin or staff');
  if (['branch', 'department', 'user'].includes(b.scope) && !isId(b.scopeId)) return fail('valid scopeId is required');
  return { value: { scope: b.scope, scopeId: ['branch', 'department', 'user'].includes(b.scope) ? b.scopeId : null, role: b.scope === 'role' ? b.role : null } };
}

function periodFields(b) {
  if (!isValidYM(Number(b.fromYM))) return fail('fromYM must be a valid YYYYMM');
  const fromYM = Number(b.fromYM);
  let toYM = null;
  if (b.toYM != null) {
    toYM = Number(b.toYM);
    if (!isValidYM(toYM) || toYM < fromYM) return fail('toYM must be a valid YYYYMM >= fromYM');
  }
  return { value: { fromYM, toYM } };
}

exports.validateAssignmentCreate = (b = {}) => {
  if (!isId(b.typeId)) return fail('valid typeId is required');
  const t = targetFields(b);              if (t.error) return t;
  const p = periodFields(b);              if (p.error) return p;
  const excluded = b.excluded === true;
  if (excluded && b.scope === 'global') return fail('a global assignment cannot be an exclusion');
  const r = normalizeRules(b.rules, { excluded }); if (r.error) return r;
  const v = validateValue(b.value, r.value, excluded); if (v.error) return v;
  return { value: { typeId: b.typeId, ...t.value, ...p.value, excluded, rules: r.value, value: v.value } };
};

// تعديل = نسخة جديدة تسري من effectiveFromYM
exports.validateRevise = (b = {}) => {
  if (!isValidYM(Number(b.effectiveFromYM))) return fail('effectiveFromYM must be a valid YYYYMM');
  if (b.value === undefined && b.rules === undefined && b.excluded === undefined)
    return fail('Nothing to change: provide value, rules or excluded');
  return { value: { effectiveFromYM: Number(b.effectiveFromYM), value: b.value, rules: b.rules, excluded: b.excluded } };
};

exports.validateEnd = (b = {}) => {
  if (!isValidYM(Number(b.toYM))) return fail('toYM must be a valid YYYYMM');
  return { value: { toYM: Number(b.toYM) } };
};

exports.validateBulk = (b = {}) => {
  if (!isId(b.typeId)) return fail('valid typeId is required');
  const t = b.targets || {};
  const userIds = Array.isArray(t.userIds) ? t.userIds : [];
  if (userIds.some(id => !isId(id))) return fail('targets.userIds contains an invalid id');
  if (t.branchId && !isId(t.branchId)) return fail('invalid targets.branchId');
  if (t.departmentId && !isId(t.departmentId)) return fail('invalid targets.departmentId');
  if (t.role && !['admin', 'staff'].includes(t.role)) return fail('invalid targets.role');
  if (!userIds.length && !t.branchId && !t.departmentId && !t.role)
    return fail('targets needs at least one of: userIds, branchId, departmentId, role');

  const p = periodFields(b);                        if (p.error) return p;
  const r = normalizeRules(b.rules);                if (r.error) return r;
  const v = validateValue(b.value, r.value, false); if (v.error) return v;

  return { value: {
    typeId: b.typeId,
    targets: { userIds, branchId: t.branchId || null, departmentId: t.departmentId || null, role: t.role || null },
    ...p.value, rules: r.value, value: v.value,
    skipConflicts: b.skipConflicts === true,
  } };
};

exports.normalizeRules = normalizeRules;
exports.validateValue  = validateValue;