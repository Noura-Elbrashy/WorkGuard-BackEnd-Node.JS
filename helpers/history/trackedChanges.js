const TRACKED_USER_FIELDS = [
  'name', 'email', 'role', 'salary','currency', 'birthDate', 'phone', 'address',
  'branches', 'departments',
  'workStartTime', 'workEndTime', 'workingDaysNames', 'workingHoursPerDay',
  'requiredWorkingDays', 'isNightShift', 'workTimezone', 'allowedTransitMinutes',
  'isFullyRemote', 'allowRemoteAbsence', 'workforceParticipation','employeeCode', 'payrollBranch', 'paymentMethod',
];

const norm = (v) => {
  if (v === undefined || v === null || v === '') return null;
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map((x) => String(x?._id ?? x)).sort();
  if (typeof v === 'object' && typeof v.toHexString === 'function') return v.toHexString();
  return v;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// بيقارن بس الحقول اللي اتبعتت فعلاً (Object.hasOwn) — فالفورم اللي بيبعت كل الحقول مش بيعمل ضوضاء
function diffTracked(before, after, fields = TRACKED_USER_FIELDS) {
  const out = [];
  for (const f of fields) {
    if (!Object.hasOwn(after, f)) continue;
    const o = norm(before[f]), n = norm(after[f]);
    if (!same(o, n)) out.push({ field: f, oldValue: o, newValue: n });
  }
  return out;
}

function buildHistoryDocs({ tenantId, entityType, entityId, changes, actor, source = 'admin', meta }) {
  return changes.map((c) => ({
    tenantId, entityType, entityId, ...c,
    ...(meta ? { meta } : {}),
    changedBy: actor?._id || null,
    changedByName: actor?.name || null,
    source,
  }));
}

// تاريخ الميلاد = تاريخ تقويمي بدون وقت → UTC midnight (بلا TZ shift)
function parseBirthDate(input) {
  if (input === null || input === '') return { value: null };
  if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input))
    return { error: 'birthDate must be YYYY-MM-DD' };
  const d = new Date(`${input}T00:00:00.000Z`);
  if (isNaN(d) || d.toISOString().slice(0, 10) !== input) return { error: 'Invalid birthDate' };
  const ageYears = (Date.now() - d.getTime()) / (365.25 * 864e5);
  if (ageYears < 14 || ageYears > 100) return { error: 'birthDate is out of the allowed range' };
  return { value: d };
}

module.exports = { TRACKED_USER_FIELDS, diffTracked, buildHistoryDocs, parseBirthDate };