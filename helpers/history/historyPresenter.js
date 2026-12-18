const Branch     = require('../../models/Branch');
const Department = require('../../models/Department');
const User       = require('../../models/User');

const LIST_FIELDS = new Set(['branches', 'departments']);
const bucketOf = (f) => (f === 'branches'|| f === 'payrollBranch' ? 'br' : f === 'departments' ? 'dp' : null);

const FIELD_LABELS = {
  salary: 'Salary',currency: 'Currency', birthDate: 'Birth Date', name: 'Name', email: 'Email', role: 'Role',
  phone: 'Phone', address: 'Address', branches: 'Branches', departments: 'Departments',
  manager: 'Manager', workStartTime: 'Shift Start', workEndTime: 'Shift End',
  workingDaysNames: 'Working Days', workingHoursPerDay: 'Hours / Day',
  requiredWorkingDays: 'Required Days', isNightShift: 'Night Shift',
  workTimezone: 'Work Timezone', allowedTransitMinutes: 'Transit Allowance (min)',
  isFullyRemote: 'Fully Remote', allowRemoteAbsence: 'Remote Absence',
  workforceParticipation: 'Workforce Status',
  managedDepartment: 'Department Management',
  employeeCode: 'Employee Code', payrollBranch: 'Payroll Branch',
paymentMethod: 'Payment Method', bankAccount: 'Bank Account (IBAN)',
 nationalId: 'National ID',
};
const SOURCE_LABELS = { admin: 'Admin', bulk_import: 'Bulk Import', system: 'System' };

/* ids → أسماء (حد أقصى 2 queries للصفحة كلها) */
async function attachNames(tenantId, rows) {
  const ids = { br: new Set(), dp: new Set() };
  for (const r of rows) {
    const b = bucketOf(r.field);
    if (b) [r.oldValue, r.newValue].flat().forEach((v) => v && ids[b].add(String(v)));
  }
  const [br, dp] = await Promise.all([
    ids.br.size ? Branch.find({ tenantId, _id: { $in: [...ids.br] } }).select('name').lean() : [],
    ids.dp.size ? Department.find({ tenantId, _id: { $in: [...ids.dp] } }).select('name').lean() : [],
  ]);
  const map = new Map([...br, ...dp].map((d) => [String(d._id), d.name]));
  const names = (v) => [v].flat().filter(Boolean).map((id) => map.get(String(id)) || null);

  return rows.map((r) => {
    if (r.field === 'manager') return { ...r, oldNames: [r.meta?.oldName ?? null], newNames: [r.meta?.newName ?? null] };
    if (bucketOf(r.field))     return { ...r, oldNames: names(r.oldValue), newNames: names(r.newValue) };
    return r;
  });
}

/* اسم الكيان (موظف/قسم) لريبورت الشركة */
async function attachEntityNames(tenantId, rows) {
  const uIds = new Set(), dIds = new Set();
  for (const r of rows) (r.entityType === 'user' ? uIds : dIds).add(String(r.entityId));

  const [users, depts] = await Promise.all([
    uIds.size ? User.find({ tenantId, _id: { $in: [...uIds] } }).select('name').lean() : [],
    dIds.size ? Department.find({ tenantId, _id: { $in: [...dIds] } }).select('name').lean() : [],
  ]);
  const map = new Map([
    ...users.map((u) => [`user:${u._id}`, u.name]),
    ...depts.map((d) => [`department:${d._id}`, d.name]),
  ]);
  return rows.map((r) => ({ ...r, entityName: map.get(`${r.entityType}:${r.entityId}`) || null }));
}

/* ───── نصوص العرض (Excel / PDF) ───── */
function scalarText(field, v) {
  if (v === null || v === undefined || v === '') return '—';
  if (field === 'birthDate') return String(v).slice(0, 10);          // تاريخ تقويمي بدون TZ
  if (field === 'salary')    return Number(v).toLocaleString('en-US');
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v))      return v.join(', ') || '—';
  return String(v);
}

function describeChange(r) {
  if (r.field === 'manager') {
    return { oldText: r.oldNames?.[0] || '—', newText: r.newNames?.[0] || '—' };
  }

  if (r.field === 'managedDepartment') {
  const text = `Manager of ${r.meta?.departmentName || '(deleted)'}`;
  return r.newValue ? { oldText: '—', newText: text } : { oldText: text, newText: '—' };
}

if (r.field === 'payrollBranch') return { oldText: r.oldNames?.[0] || '—', newText: r.newNames?.[0] || '—' };

if (r.field === 'salary') {
  const fmt = (v, cur) => (v == null ? '—' : `${scalarText('salary', v)}${cur ? ` ${cur}` : ''}`);
  return { oldText: fmt(r.oldValue, r.meta?.oldCurrency), newText: fmt(r.newValue, r.meta?.newCurrency) };
}

if (r.field === 'bankAccount')   return { oldText: r.meta?.oldMasked || '—', newText: r.meta?.newMasked || '—' };


  if (LIST_FIELDS.has(r.field)) {
    const fallback = r.meta?.departmentName || '(deleted)';
    const fmt = (names = []) => names.length ? names.map((n) => n || fallback).join(', ') : '—';
    return { oldText: fmt(r.oldNames), newText: fmt(r.newNames) };
  }
  return { oldText: scalarText(r.field, r.oldValue), newText: scalarText(r.field, r.newValue) };
}

module.exports = {
  FIELD_LABELS, SOURCE_LABELS, LIST_FIELDS,
  attachNames, attachEntityNames, describeChange,
};