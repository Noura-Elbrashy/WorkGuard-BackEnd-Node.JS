const PayrollRun    = require('../../models/PayrollRun');
const PayrollExport = require('../../models/PayrollExport');
const User          = require('../../models/User');
const Branch        = require('../../models/Branch');
const scopeGuard    = require('../../security/scopeGuard');
const { decrypt }   = require('../../security/fieldCrypto');

const MAX_RUNS = 5000;

const MONEY_KEYS = [
  'base', 'allowances', 'overtime', 'bonus',
  'absence', 'late', 'earlyLeave', 'transit', 'gap', 'notEmployed', 'historical',
  'totalDeductions', 'advances', 'manualAdjustment', 'net',
];

const cents = (v) => Math.round((Number(v) || 0) * 100);
const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const RUN_SELECT = [
  'user', 'currency', 'payrollBranch', 'approvedAt',
  'baseSalary', 'netSalary', 'deductions', 'overtime.total', 'bonus.total',
  'allowances.total', 'advances.total', 'manualAdjustment.amount',
  'employeeSnapshot.name', 'employeeSnapshot.email',
  'employeeSnapshot.branches', 'employeeSnapshot.departments',
].join(' ');

function buildRow(run, user, branchNames, exportedBefore) {
  const s = run.employeeSnapshot || {};
  const d = run.deductions || {};
  const branches = (s.branches || []).filter((b) => b?.name);
  return {
    runId: String(run._id),
    userId: String(run.user),
    code: user?.employeeCode || '',
    name: s.name || '—',
    email: s.email || '',
    branches: branches.map((b) => b.name).join(', '),
    isMulti: branches.length > 1,
    payrollBranchName: branchNames.get(String(run.payrollBranch)) || '—',
    departments: (s.departments || []).map((x) => x?.name).filter(Boolean).join(', '),
    paymentMethod: user?.paymentMethod || null,
    currency: run.currency || null,
    exportedBefore: exportedBefore || null,
    m: {
      base: run.baseSalary || 0,
      allowances: run.allowances?.total || 0,
      overtime: run.overtime?.total || 0,
      bonus: run.bonus?.total || 0,
      absence: d.absence || 0, late: d.late || 0, earlyLeave: d.earlyLeave || 0,
      transit: d.transit || 0, gap: d.gap || 0, notEmployed: d.notEmployed || 0,
      historical: d.historical || 0,
      totalDeductions: d.total || 0,
      advances: run.advances?.total || 0,
      manualAdjustment: run.manualAdjustment?.amount || 0,
      net: run.netSalary || 0,
    },
  };
}

function totalsOf(rows) {
  const acc = Object.fromEntries(MONEY_KEYS.map((k) => [k, 0]));
  for (const r of rows) for (const k of MONEY_KEYS) acc[k] += cents(r.m[k]);
  return Object.fromEntries(MONEY_KEYS.map((k) => [k, acc[k] / 100]));
}

/**
 * يحمّل كشف الرواتب. أي scope/تحقق بيحصل هنا (مصدر واحد للـ preview والـ export).
 * @returns { groups, infoOnly, warnings, runIds }
 */
async function loadRegister({ tenantId, admin, year, month, branchId, departmentId, currency, includeBank }) {
  const isGlobal = scopeGuard.isGlobalAdmin(admin);
  const allowed  = [...scopeGuard.getAllowedBranchesSet(admin)];

  /* ── scope: فرع الصرف ── */
  const scope = { tenantId, 'period.year': year, 'period.month': month };
  if (branchId) {
    if (!isGlobal && !allowed.includes(String(branchId))) throw httpError(403, 'Branch outside your scope');
    scope.payrollBranch = branchId;
  } else if (!isGlobal) {
    if (!allowed.length) throw httpError(403, 'No branches assigned to your account');
    scope.payrollBranch = { $in: allowed };
  }
  if (departmentId) scope['employeeSnapshot.departments._id'] = departmentId;

  const approvedFilter = { ...scope, status: 'approved', ...(currency ? { currency } : {}) };

  /* ── 1) الـ runs (استعلام واحد، select ضيّق) ── */
  const runs = await PayrollRun.find(approvedFilter).select(RUN_SELECT).limit(MAX_RUNS + 1).lean();
  if (runs.length > MAX_RUNS)
    throw httpError(413, `Too many employees (> ${MAX_RUNS}). Filter by branch or department.`);

  const userIds = runs.map((r) => r.user);

  /* ── 2) كل الباقي بالتوازي ── */
  const [users, branchDocs, draftCount, legacyCount, prevExports, infoRuns] = await Promise.all([
    userIds.length
      ? User.find({ tenantId, _id: { $in: userIds } })
          .select(`employeeCode paymentMethod ${includeBank ? '+ibanEnc' : ''}`).lean()
      : [],
    Branch.find({ tenantId }).select('name').lean(),
    PayrollRun.countDocuments({ ...scope, status: 'draft' }),
    (branchId || !isGlobal)
      ? PayrollRun.countDocuments({
          tenantId, 'period.year': year, 'period.month': month, status: 'approved', payrollBranch: null,
        })
      : 0,
    PayrollExport.find({ tenantId, 'period.year': year, 'period.month': month })
      .select('reference runIds createdAt').sort({ createdAt: 1 }).lean(),
    // موظفين بيشتغلوا في نطاق أدمن الفرع لكن بيتصرفوا من فرع تاني (بدون مبالغ)
    !isGlobal
      ? PayrollRun.find({
          tenantId, 'period.year': year, 'period.month': month, status: 'approved',
          payrollBranch: { $nin: allowed },
          'employeeSnapshot.branches._id': { $in: allowed },
          ...(departmentId ? { 'employeeSnapshot.departments._id': departmentId } : {}),
        }).select('user payrollBranch employeeSnapshot.name employeeSnapshot.branches').limit(MAX_RUNS).lean()
      : [],
  ]);

  const userMap     = new Map(users.map((u) => [String(u._id), u]));
  const branchNames = new Map(branchDocs.map((b) => [String(b._id), b.name]));

  const lastExport = new Map();                         // runId → reference (الأحدث يكسب)
  for (const e of prevExports) for (const id of e.runIds) lastExport.set(String(id), e.reference);

  /* ── 3) الصفوف + التجميع حسب العملة ── */
  const rows = runs
    .map((r) => buildRow(r, userMap.get(String(r.user)), branchNames, lastExport.get(String(r._id))))
    .sort((a, b) => a.name.localeCompare(b.name));

  const byCurrency = new Map();
  for (const r of rows) {
    const k = r.currency || 'UNSET';
    if (!byCurrency.has(k)) byCurrency.set(k, []);
    byCurrency.get(k).push(r);
  }

  const groups = [...byCurrency.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([cur, list]) => ({
      currency: cur,
      single: list.filter((r) => !r.isMulti),
      multi:  list.filter((r) => r.isMulti),
      count:  list.length,
      totals: totalsOf(list),
    }));

  /* ── 4) IBAN (للأدمن العام + includeBank فقط) ── */
  let bankFailures = 0;
  if (includeBank) {
    for (const r of rows) {
      const u = userMap.get(r.userId);
      if (u?.paymentMethod !== 'bank_transfer' || !u.ibanEnc) { r.account = null; continue; }
      try { r.account = decrypt(u.ibanEnc, `${tenantId}:${r.userId}`); }
      catch { r.account = null; bankFailures++; }
    }
  }

  return {
    groups,
    runIds: runs.map((r) => r._id),
    infoOnly: infoRuns.map((r) => ({
      name: r.employeeSnapshot?.name || '—',
      code: userMap.get(String(r.user))?.employeeCode || '',
      branches: (r.employeeSnapshot?.branches || []).map((b) => b?.name).filter(Boolean).join(', '),
      payrollBranchName: branchNames.get(String(r.payrollBranch)) || '—',
    })),
    warnings: {
      draftCount,
      legacyUnassigned: legacyCount,
      missingCurrency: byCurrency.has('UNSET') ? byCurrency.get('UNSET').length : 0,
      bankFailures,
      previouslyExported: rows.filter((r) => r.exportedBefore)
        .map((r) => ({ runId: r.runId, name: r.name, code: r.code, reference: r.exportedBefore })),
    },
  };
}

module.exports = { loadRegister, MONEY_KEYS, MAX_RUNS, cents };