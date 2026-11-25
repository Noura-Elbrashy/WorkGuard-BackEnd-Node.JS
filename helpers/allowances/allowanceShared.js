// helpers/allowances/allowanceShared.js
// ثوابت ودوال خالصة (بدون DB) — مشتركة بين الـ model والـ service والحساب.

const SCOPES = Object.freeze(['global', 'role', 'branch', 'department', 'user']);

// الأخص يكسب. القرار ده business rule مقصود — عدّليه هنا فقط لو اتغيّر.
const SCOPE_PRIORITY = Object.freeze(['user', 'department', 'branch', 'role', 'global']);

const CALC_METHODS   = Object.freeze(['fixed', 'percent_of_base', 'per_day']);
const UNPAID_IMPACT  = Object.freeze(['none', 'deduct']);
const TAX_TREATMENTS = Object.freeze(['SUBJECT', 'EXEMPT', 'COUNTRY_RULE']);

/* ── Year-Month (YYYYMM) ── */
const toYM = (year, month) => Number(year) * 100 + Number(month);

const isValidYM = (n) => {
  if (!Number.isInteger(n)) return false;
  const y = Math.floor(n / 100), m = n % 100;
  return y >= 2000 && y <= 2200 && m >= 1 && m <= 12;
};

const prevYM = (ym) => {
  const y = Math.floor(ym / 100), m = ym % 100;
  return m === 1 ? (y - 1) * 100 + 12 : ym - 1;
};

const nextYM = (ym) => {
  const y = Math.floor(ym / 100), m = ym % 100;
  return m === 12 ? (y + 1) * 100 + 1 : ym + 1;
};

const splitYM = (ym) => ({ year: Math.floor(ym / 100), month: ym % 100 });

/* ── Scope key: مفتاح موحّد للـ index والـ lookup ── */
const buildScopeKey = ({ scope, scopeId, role }) => {
  if (scope === 'global') return 'global';
  if (scope === 'role')   return `role:${role}`;
  return `${scope}:${String(scopeId)}`;
};

/* ── Money ── */
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

module.exports = {
  SCOPES, SCOPE_PRIORITY, CALC_METHODS, UNPAID_IMPACT, TAX_TREATMENTS,
  toYM, isValidYM, prevYM, nextYM, splitYM, buildScopeKey, round2,
};