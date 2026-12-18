// كل قواعد الفئات في مكان واحد (بيانات مش منطق). أي فئة جديدة تتضاف هنا فقط.
const MB = 1024 * 1024;

const ALLOWED_MIME = Object.freeze({
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

/*
  subject    : الكيان المرفق عليه
  view       : 'global' = أدمن عام فقط | 'scoped' = أدمن ضمن نطاقه
  selfView / selfUpload : الموظف صاحب السجل
  audit      : كل عرض يتسجل في Log
  retention  : mode = afterEmployment | afterUpload ، months افتراضي (null = دائم)
*/
const CATEGORIES = Object.freeze({
  contract:      { subject: 'user',          maxBytes: 5 * MB, view: 'global', selfView: true,  selfUpload: false, audit: true,  retention: { mode: 'afterEmployment', months: 60 } },
  national_id:   { subject: 'user',          maxBytes: 2 * MB, view: 'global', selfView: false, selfUpload: false, audit: true,  retention: { mode: 'afterEmployment', months: 12 } },
  certificate:   { subject: 'user',          maxBytes: 3 * MB, view: 'scoped', selfView: true,  selfUpload: false, audit: false, retention: { mode: 'afterEmployment', months: 24 } },
  other:         { subject: 'user',          maxBytes: 3 * MB, view: 'scoped', selfView: true,  selfUpload: false, audit: false, retention: { mode: 'afterEmployment', months: 24 } },
  leave_proof:   { subject: 'leave',         maxBytes: 3 * MB, view: 'scoped', selfView: true,  selfUpload: true,  audit: true,  retention: { mode: 'afterUpload',     months: 12 } },
  advance_proof: { subject: 'advance',       maxBytes: 3 * MB, view: 'scoped', selfView: true,  selfUpload: false, audit: false, retention: { mode: 'afterUpload',     months: 24 } },
  payment_proof: { subject: 'payrollExport', maxBytes: 5 * MB, view: 'scoped', selfView: false, selfUpload: false, audit: false, retention: { mode: 'afterUpload',     months: 24 }, maxPerSubject: 30 },

  payroll_run_proof: { subject: 'payrollRun', maxBytes: 5 * MB, view: 'scoped', selfView: false, selfUpload: false, audit: false, retention: { mode: 'afterUpload', months: 24 }, maxPerSubject: 10 },
  
});

const CATEGORY_KEYS = Object.keys(CATEGORIES);
const DEFAULT_MAX_PER_SUBJECT = 10;

const addMonths = (date, months) => {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
};

/** overrides = Tenant.documentRetention  ({ [category]: { months: number|null } }) */
function effectiveMonths(category, overrides = {}) {
  if (overrides && Object.hasOwn(overrides, category)) return overrides[category]?.months ?? null;
  return CATEGORIES[category].retention.months;
}

function computeExpiry({ category, overrides, now = new Date(), employmentEndedAt = null }) {
  const months = effectiveMonths(category, overrides);
  if (months == null) return null;
  if (CATEGORIES[category].retention.mode === 'afterEmployment')
    return employmentEndedAt ? addMonths(employmentEndedAt, months) : null;
  return addMonths(now, months);
}

module.exports = {
  CATEGORIES, CATEGORY_KEYS, ALLOWED_MIME, DEFAULT_MAX_PER_SUBJECT,
  effectiveMonths, computeExpiry, addMonths,
};