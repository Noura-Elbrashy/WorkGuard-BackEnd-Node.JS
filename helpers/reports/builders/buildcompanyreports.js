






// /* ============================================================
//    helpers/reports/buildCompanyReports.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const mongoose               = require('mongoose');
// const User                   = require('../../models/User');
// const PayrollRun             = require('../../models/PayrollRun');
// const DailyAttendanceSummary = require('../../models/DailyAttendanceSummary');
// const scopeGuard             = require('../../security/scopeGuard');

// const { emptyAttendanceStats, accumulateDayIntoStats, roundObject } = require('./reportHelpers');

// const DEFAULT_PAGE_SIZE   = Number(process.env.REPORT_PAGE_SIZE    || 50);
// const MAX_PAGE_SIZE       = Number(process.env.REPORT_MAX_PAGE_SIZE || 200);
// const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT    || 10);
// const MAX_PARALLEL_MONTHS = 3;

// /* ============================================================
//    DATE HELPERS
// ============================================================ */
// // function monthStart(y, m) { return new Date(y, m - 1, 1, 0, 0, 0, 0); }
// // function monthEnd(y, m)   { return new Date(y, m,     1, 0, 0, 0, 0); }

// // ✅ بعد
// function monthStart(y, m) { return new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0)); }
// function monthEnd(y, m)   { return new Date(Date.UTC(y, m,     1, 0, 0, 0, 0)); }

// /* ============================================================
//    USER FILTER BUILDER
// ============================================================ */
// function buildUserFilter(branchId, departmentId, tenantId) {
//   const filter = { currentEmploymentStatus: 'active' };
//   // ✅ tenantId في الـ filter
//   if (tenantId) filter.tenantId = tenantId;
//   if (branchId     && branchId     !== 'all') filter.branches    = new mongoose.Types.ObjectId(String(branchId));
//   if (departmentId && departmentId !== 'all') filter.departments = new mongoose.Types.ObjectId(String(departmentId));
//   return filter;
// }

// /* ============================================================
//    FETCH PAYROLL RUNS — single query
//    ✅ tenantId في الـ PayrollRun query
// ============================================================ */
// async function fetchPayrollRunsForUsers(userIds, year, month, approvedOnly, tenantId) {
//   const query = {
//     user:           { $in: userIds },
//     'period.year':  year,
//     'period.month': month,
//   };
//   if (approvedOnly) query.status = 'approved';
//   // ✅ tenantId في الـ query
//   if (tenantId) query.tenantId = tenantId;

//   const runs = await PayrollRun.find(query).sort({ createdAt: -1 }).lean();

//   const map = new Map();
//   for (const run of runs) {
//     const uid = run.user.toString();
//     if (!map.has(uid)) map.set(uid, run);
//   }
//   return map;
// }

// /* ============================================================
//    FETCH ATTENDANCE STATS — single query
//    ✅ tenantId في الـ DailyAttendanceSummary query
// ============================================================ */
// async function fetchAttendanceForUsers(userIds, year, month, tenantId) {
//   const start = monthStart(year, month);
//   const end   = monthEnd(year, month);

//   const query = { user: { $in: userIds }, date: { $gte: start, $lt: end } };
//   // ✅ tenantId في الـ query
//   if (tenantId) query.tenantId = tenantId;

//   const days = await DailyAttendanceSummary.find(query).lean();

//   const map = new Map();
//   for (const day of days) {
//     const uid = day.user.toString();
//     if (!map.has(uid)) map.set(uid, []);
//     map.get(uid).push(day);
//   }
//   return map;
// }

// /* ============================================================
//    NORMALISE PayrollRun → report shape
// ============================================================ */
// function normaliseStoredPayroll(run) {
//   if (!run) return null;
//   return {
//     id:     String(run._id),
//     status: run.status || 'draft',
//     baseSalary:          run.baseSalary          ?? 0,
//     dailySalary:         run.dailySalary         ?? 0,
//     hourlySalary:        run.hourlySalary        ?? 0,
//     netSalary:           run.netSalary           ?? 0,
//     expectedWorkingDays: run.expectedWorkingDays ?? 0,
//     actualWorkingDays:   run.actualWorkingDays   ?? 0,
//     deductions: {
//       absence:    run.deductions?.absence    ?? 0,
//       late:       run.deductions?.late       ?? 0,
//       earlyLeave: run.deductions?.earlyLeave ?? 0,
//       transit:    run.deductions?.transit    ?? 0,
//       total:      run.deductions?.total      ?? 0,
//     },
//     overtime: { total: run.overtime?.total ?? 0, breakdown: run.overtime?.breakdown ?? [] },
//     bonus:    { total: run.bonus?.total    ?? 0, breakdown: run.bonus?.breakdown    ?? [] },
//     details: {
//       paidLeaveDays:      run.details?.paidLeaveDays      ?? 0,
//       approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0,
//       absences:           run.details?.absences           ?? 0,
//       lateDeductionDays:  run.details?.lateDeductionDays  ?? 0,
//     },
//     generatedAt: run.generatedAt || null,
//     approvedAt:  run.approvedAt  || null,
//   };
// }

// /* ============================================================
//    COMPANY TOTALS
// ============================================================ */
// function emptyCompanyTotals() {
//   return {
//     baseSalary: 0, netSalary: 0, totalDeductions: 0,
//     absenceDeduction: 0, lateDeduction: 0, earlyDeduction: 0,
//     transitDeduction: 0, overtimeTotal: 0, bonusTotal: 0,
//     expectedWorkingDays: 0, actualWorkingDays: 0,
//     workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
//     absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
//     invalidDays: 0, remoteWorkDays: 0, onsiteWorkDays: 0,
//     totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0,
//   };
// }

// function accumulateIntoCompany(totals, payroll, attStats) {
//   if (payroll) {
//     totals.baseSalary          += payroll.baseSalary;
//     totals.netSalary           += payroll.netSalary;
//     totals.totalDeductions     += payroll.deductions.total;
//     totals.absenceDeduction    += payroll.deductions.absence;
//     totals.lateDeduction       += payroll.deductions.late;
//     totals.earlyDeduction      += payroll.deductions.earlyLeave;
//     totals.transitDeduction    += payroll.deductions.transit;
//     totals.overtimeTotal       += payroll.overtime?.total ?? 0;
//     totals.bonusTotal          += payroll.bonus?.total    ?? 0;
//     totals.expectedWorkingDays += payroll.expectedWorkingDays;
//     totals.actualWorkingDays   += payroll.actualWorkingDays;
//   }
//   totals.workingDays     += attStats.workingDays;
//   totals.paidLeaveDays   += attStats.paidLeaveDays;
//   totals.unpaidLeaveDays += attStats.unpaidLeaveDays;
//   totals.absentDays      += attStats.absentDays;
//   totals.holidayDays     += attStats.holidayDays;
//   totals.nonWorkingDays  += attStats.nonWorkingDays;
//   totals.invalidDays     += attStats.invalidDays;
//   totals.remoteWorkDays  += attStats.remoteWorkDays;
//   totals.onsiteWorkDays  += attStats.onsiteWorkDays;
//   totals.totalLateMinutes             += attStats.totalLateMinutes;
//   totals.totalEarlyLeaveMinutes       += attStats.totalEarlyLeaveMinutes;
//   totals.totalTransitDeductionMinutes += attStats.totalTransitDeductionMinutes;
//   totals.totalEarlyArrivalMinutes     += attStats.totalEarlyArrivalMinutes;
//   totals.totalLateDepartureMinutes    += attStats.totalLateDepartureMinutes;
// }

// /* ============================================================
//    RANKINGS
// ============================================================ */
// function buildRankings(employees, topLimit) {
//   const top = arr => [...arr].slice(0, topLimit);
//   const withPayroll    = employees.filter(e => e.payroll);
//   const commitmentScore = e =>
//     e.metrics.workingDays - e.metrics.unpaidLeaveDays -
//     (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60;

//   return {
//     topLate: top([...employees].sort((a,b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes))
//       .map(e => ({ userId:e.userId, name:e.name, totalLateMinutes:e.metrics.totalLateMinutes })),
//     topAbsent: top([...employees].sort((a,b) => b.metrics.absentDays - a.metrics.absentDays))
//       .map(e => ({ userId:e.userId, name:e.name, absentDays:e.metrics.absentDays })),
//     topCommitted: top([...employees].sort((a,b) => commitmentScore(b) - commitmentScore(a)))
//       .map(e => ({ userId:e.userId, name:e.name, workingDays:e.metrics.workingDays, score:Number(commitmentScore(e).toFixed(2)) })),
//     topOvertime: top([...withPayroll].filter(e => (e.payroll.overtime?.total ?? 0) > 0).sort((a,b) => (b.payroll.overtime?.total??0) - (a.payroll.overtime?.total??0)))
//       .map(e => ({ userId:e.userId, name:e.name, overtimeTotal:e.payroll.overtime?.total ?? 0 })),
//     topBonus: top([...withPayroll].filter(e => (e.payroll.bonus?.total ?? 0) > 0).sort((a,b) => (b.payroll.bonus?.total??0) - (a.payroll.bonus?.total??0)))
//       .map(e => ({ userId:e.userId, name:e.name, bonusTotal:e.payroll.bonus?.total ?? 0 })),
//   };
// }

// /* ============================================================
//    buildCompanyMonthReport
//    ✅ tenantId parameter مضاف
// ============================================================ */
// async function buildCompanyMonthReport({
//   tenantId,
//   year, month,
//   branchId, departmentId,
//   admin,
//   payrollApprovedOnly = true,
//   page     = 1,
//   limit    = DEFAULT_PAGE_SIZE,
//   topLimit = DEFAULT_TOP_LIMIT,
//   includeDays = false,
// }) {
//   const y = Number(year), m = Number(month);
//   if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12)
//     throw new Error('buildCompanyMonthReport: invalid year or month');

//   const pageNum  = Math.max(Number(page)  || 1, 1);
//   const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
//   const skip     = (pageNum - 1) * pageSize;

//   // ✅ tenantId في الـ user filter
//   let userFilter = buildUserFilter(branchId, departmentId, tenantId);

//   const scopedUserIds = await scopeGuard.getScopedUserIds(admin);
//   if (scopedUserIds) userFilter._id = { $in: scopedUserIds };

//   const totalEmployees = await User.countDocuments(userFilter);

//   const users = await User.find(userFilter)
//     .sort({ name: 1 }).skip(skip).limit(pageSize)
//     .populate('branches', 'name').populate('departments', 'name').lean();

//   const userIds = users.map(u => u._id);

//   // ✅ tenantId في الـ PayrollRun status query
//   const payrollStatusQuery = {
//     user:           { $in: userIds },
//     'period.year':  year,
//     'period.month': month,
//   };
//   if (tenantId) payrollStatusQuery.tenantId = tenantId;

//   const payrollRuns = await PayrollRun.find(payrollStatusQuery).select('user status').lean();
//   const payrollStatusMap = new Map(payrollRuns.map(r => [r.user.toString(), r.status]));

//   // ✅ tenantId ممرر لكل الـ fetch functions
//   const [payrollMap, attendanceMap] = await Promise.all([
//     fetchPayrollRunsForUsers(userIds, y, m, payrollApprovedOnly, tenantId),
//     fetchAttendanceForUsers(userIds, y, m, tenantId),
//   ]);

//     const employees = []; // single branch
//     const multiBranchEmployees = []; 
//     const multiBranchTotals = emptyCompanyTotals();  
//      const skipped       = [];
//   const companyTotals = emptyCompanyTotals();

//   for (const user of users) {
//     const uid    = user._id.toString();
//     const runRaw = payrollMap.get(uid);
//     const days   = attendanceMap.get(uid) || [];

//     if (payrollApprovedOnly && !runRaw) {
//       skipped.push({ userId: uid, name: user.name, reason: 'no_approved_payroll' });
//       continue;
//     }

//     const attStats = emptyAttendanceStats();
//     for (const d of days) accumulateDayIntoStats(attStats, d);
//     attStats.remoteWorkDays = days.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
//     attStats.onsiteWorkDays = days.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
//     roundObject(attStats);

//     const payroll       = normaliseStoredPayroll(runRaw);
//     const payrollStatus = payrollStatusMap.get(uid) || 'not_generated';

//     // employees.push({
//     //   userId:      uid,
//     //   name:        user.name,
//     //   email:       user.email,
//     //   branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
//     //   departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
//     //   payroll, payrollStatus, metrics: attStats,
//     //   ...(includeDays && { days }),
//     // });

//     // accumulateIntoCompany(companyTotals, payroll, attStats);

// const employeeData = {
//   userId: uid,
//   name: user.name,
//   email: user.email,
//   branches: (user.branches || []).map(b => ({ id: b._id, name: b.name })),
//   departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
//   payroll,
//   payrollStatus,
//   metrics: attStats,
//   ...(includeDays && { days }),
// };

// const isMultiBranch = (user.branches || []).length > 1;

// if (isMultiBranch) {
//   // 👇 جدول منفصل
//   multiBranchEmployees.push(employeeData);

//   // 👇 totals منفصلة
//   accumulateIntoCompany(multiBranchTotals, payroll, attStats);

// } else {
//   // 👇 الجدول الأساسي
//   employees.push(employeeData);

//   // 👇 totals الشركة
//   accumulateIntoCompany(companyTotals, payroll, attStats);
// }

//   }

// roundObject(companyTotals);
// roundObject(multiBranchTotals);


//   return {
//     period:   { year: y, month: m },
//     branchId: branchId     || 'all',
//     deptId:   departmentId || 'all',
//     // totals:   companyTotals,
//     // employees,
//     employees, // single branch
// multiBranchEmployees, 

// totals: companyTotals,
// multiBranchTotals, 

//     rankings: buildRankings(employees, topLimit),
//     skipped:  skipped.length ? skipped : undefined,
//     pagination: {
//       page: pageNum, limit: pageSize, total: totalEmployees,
//       totalPages: Math.ceil(totalEmployees / pageSize),
//       hasMore:    pageNum * pageSize < totalEmployees,
      
//     },
//     meta: {
//      totalUsersMatched: totalEmployees,
//   totalUsersIncluded: employees.length,
//   totalUsersSkipped: skipped.length,
//   multiBranchUsersCount: multiBranchEmployees.length,
//   note: 'Multi-branch employees are excluded from main totals to avoid duplication',
//   payrollApprovedOnly,
//   includeDays,
//   generatedAt: new Date(),
//     },
//   };
// }

// /* ============================================================
//    buildCompanyYearReport
//    ✅ tenantId ممرر لكل الـ month reports
// ============================================================ */
// async function buildCompanyYearReport({
//   tenantId,
//   year, branchId, departmentId,
//   admin,
//   payrollApprovedOnly = true,
//   topLimit  = DEFAULT_TOP_LIMIT,
//   page      = 1,
//   limit     = DEFAULT_PAGE_SIZE,
//   includeDays = false,
// }) {
//   const y = Number(year);
//   if (!Number.isInteger(y) || y < 2000 || y > 2100)
//     throw new Error('buildCompanyYearReport: invalid year');

//   const allMonths  = Array.from({ length: 12 }, (_, i) => i + 1);
//   const months     = [];
//   const yearTotals = emptyCompanyTotals();
//   const empYearMap = new Map();

//   for (let i = 0; i < allMonths.length; i += MAX_PARALLEL_MONTHS) {
//     const batch = allMonths.slice(i, i + MAX_PARALLEL_MONTHS);

//     const settled = await Promise.allSettled(
//       // ✅ tenantId ممرر لكل month report
//       batch.map(m => buildCompanyMonthReport({
//         tenantId,
//         year: y, month: m,
//         branchId, departmentId, admin,
//         payrollApprovedOnly,
//         page: 1, limit: 9999,
//         topLimit, includeDays,
//       }))
//     );

//     settled.forEach((result, idx) => {
//       const m = batch[idx];
//       if (result.status === 'rejected') {
//         console.error(`[buildCompanyYearReport] ❌ month ${m}:`, result.reason?.message);
//         months.push({ month: m, error: result.reason?.message });
//         return;
//       }

//       const monthReport = result.value;
//       months.push({ month: m, totals: monthReport.totals, skipped: monthReport.skipped, meta: monthReport.meta });

//       for (const key of Object.keys(yearTotals)) {
//         if (typeof monthReport.totals[key] === 'number')
//           yearTotals[key] = (yearTotals[key] || 0) + monthReport.totals[key];
//       }

//       for (const emp of monthReport.employees) {
//         if (!empYearMap.has(emp.userId)) {
//           empYearMap.set(emp.userId, {
//             userId: emp.userId, name: emp.name, email: emp.email,
//             branches: emp.branches, departments: emp.departments,
//             metrics: emptyAttendanceStats(),
//             payroll: { baseSalary:0, netSalary:0, deductions:{absence:0,late:0,earlyLeave:0,transit:0,total:0}, overtime:{total:0}, bonus:{total:0}, expectedWorkingDays:0, actualWorkingDays:0 },
//           });
//         }

//         const entry = empYearMap.get(emp.userId);
//         for (const k of Object.keys(entry.metrics))
//           entry.metrics[k] = (entry.metrics[k] || 0) + (emp.metrics[k] || 0);

//         if (emp.payroll) {
//           const ep = entry.payroll, mp = emp.payroll;
//           ep.baseSalary            += mp.baseSalary;
//           ep.netSalary             += mp.netSalary;
//           ep.deductions.absence    += mp.deductions.absence;
//           ep.deductions.late       += mp.deductions.late;
//           ep.deductions.earlyLeave += mp.deductions.earlyLeave;
//           ep.deductions.transit    += mp.deductions.transit;
//           ep.deductions.total      += mp.deductions.total;
//           ep.overtime.total        += mp.overtime?.total ?? 0;
//           ep.bonus.total           += mp.bonus?.total    ?? 0;
//           ep.expectedWorkingDays   += mp.expectedWorkingDays;
//           ep.actualWorkingDays     += mp.actualWorkingDays;
//         }
//       }
//     });
//   }

//   months.sort((a, b) => a.month - b.month);
//   roundObject(yearTotals);

//   const allEmployees = Array.from(empYearMap.values());
//   const pageNum  = Math.max(Number(page)  || 1, 1);
//   const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
//   const pagedEmps = allEmployees.slice((pageNum-1)*pageSize, pageNum*pageSize);

//   return {
//     period:   { year: y },
//     branchId: branchId     || 'all',
//     deptId:   departmentId || 'all',
//     totals:   yearTotals,
//     months, employees: pagedEmps,
//     rankings: buildRankings(allEmployees, topLimit),
//     pagination: {
//       page: pageNum, limit: pageSize, total: allEmployees.length,
//       totalPages: Math.ceil(allEmployees.length / pageSize),
//       hasMore:    pageNum * pageSize < allEmployees.length,
//     },
//     meta: { payrollApprovedOnly, includeDays, generatedAt: new Date() },
//   };
// }

// module.exports = { buildCompanyMonthReport, buildCompanyYearReport };


















/* ══════════════════════════════════════════════════════════════
   buildCompanyReports.js  —  v3 Professional

   KEY DESIGN DECISIONS:
   ─────────────────────
   1. MULTI-BRANCH EMPLOYEES
      • Counted ONCE in any report — no salary duplication
      • Appear in branch-specific reports IF they belong to that branch
      • In company-wide ('all') reports → each person counted once
      • Their full branch list shown for transparency

   2. TERMINATED / RESIGNED EMPLOYEES
      • Fetched from DB regardless of currentEmploymentStatus
      • wasEmployedDuringPeriod() decides inclusion per period
      • Uses employmentHistory[] → employmentStartDate/EndedAt → safe default

   3. TIMEZONE
      • Branch-specific report →
      
      Tenant.timezone → UTC
      • Company-wide report    → Tenant.timezone
      • Fallback               → 'UTC'
      • Resolved ONCE, stored in report.meta.timezone
      • All date formatting uses this resolved value

   4. FEEDBACK
      • Shown in individual employee reports (separate controller)
      • NOT included in company-wide reports (noise, privacy)
══════════════════════════════════════════════════════════════ */

const mongoose               = require('mongoose');
const User                   = require('../../../models/User');
const Branch                 = require('../../../models/Branch');
const Department = require('../../../models/Department');
const Tenant                 = require('../../../models/Tenant');
const PayrollRun             = require('../../../models/PayrollRun');
const DailyAttendanceSummary = require('../../../models/DailyAttendanceSummary');

const { workforceFilter } = require('../../workforce');

const scopeGuard             = require('../../../security/scopeGuard');
const normaliseDays = require('../shared/normaliseDays');

const {
  emptyAttendanceStats,
  accumulateDayIntoStats,
  roundObject,
  wasEmployedDuringPeriod,
  resolveTimezone,
  formatEmploymentStatus,
} = require('../shared/reportHelpers');

const { getOutstandingAdvancesMap } = require('../../payroll/salaryAdvanceCore');


/* ──────────────────────────────────────────────────────────
   CONSTANTS
────────────────────────────────────────────────────────── */
const DEFAULT_PAGE_SIZE   = Number(process.env.REPORT_PAGE_SIZE     || 50);
const MAX_PAGE_SIZE       = Number(process.env.REPORT_MAX_PAGE_SIZE || 200);
const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT     || 10);
const MAX_PARALLEL_MONTHS = 3;

/* ──────────────────────────────────────────────────────────
   DATE HELPERS (UTC-based for consistent DB queries)
────────────────────────────────────────────────────────── */
function monthStart(y, m) { return new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0)); }
function monthEnd(y, m)   { return new Date(Date.UTC(y, m,     1, 0, 0, 0, 0)); }

const summariseOutstanding = (map) => ({
  outstandingTotal: Math.round([...map.values()].reduce((s, v) => s + v, 0) * 100) / 100,
  employeesWithOpenAdvances: map.size,
  asOf: new Date(),
});

/* ──────────────────────────────────────────────────────────
   RESOLVE REPORT TIMEZONE
   
  Tenant.timezone → UTC
   Always fallback    → 'UTC'
────────────────────────────────────────────────────────── */


async function resolveReportContext(
  branchId,
  departmentId,
  tenantId
) {
  let branchTz = null;
  let tenantTz = null;

  let branchName = null;
  let deptName = null;

  if (branchId && branchId !== 'all') {
    try {
      const branch = await Branch.findOne(
        { _id: branchId, tenantId },
        { timezone: 1, name: 1 }
      ).lean();

      branchTz = branch?.timezone || null;
      branchName = branch?.name || null;
// deptName = dept?.name || null;
    } catch {}
  }

  if (departmentId && departmentId !== 'all') {
    try {
      const dept = await Department.findOne(
        { _id: departmentId, tenantId },
        { name: 1 }
      ).lean();

      deptName = dept?.name || null;

    } catch {}
  }

  try {
    const tenant = await Tenant.findById(
      tenantId,
      { timezone: 1 }
    ).lean();

    tenantTz = tenant?.timezone || null;

  } catch {}

  return {
    timezone: resolveTimezone(
      branchTz,
      tenantTz
    ),

    branchName,
    deptName,
  };
}





/* ──────────────────────────────────────────────────────────
   ACCUMULATE TOTALS
────────────────────────────────────────────────────────── */
function accumulateTotals(
  target,
  source
) {
  for (const key of Object.keys(target)) {

    if (
      typeof target[key] === 'number'
    ) {
      target[key] +=
        source[key] || 0;
    }
  }
}
/* ──────────────────────────────────────────────────────────
   USER FILTER BUILDER
   
   ⚠️ We fetch ALL employment statuses.
      wasEmployedDuringPeriod() handles period exclusion.
      This ensures terminated employees appear in periods
      they actually worked, but not in others.
────────────────────────────────────────────────────────── */
// function buildUserFilter(branchId, departmentId, tenantId) {
//   const filter = {};
//   if (tenantId) filter.tenantId = tenantId;

//   // Include ALL employment statuses — period filtering done in JS
//   // This is intentional: a resigned employee in Jan should appear in Jan report
//   // filter.currentEmploymentStatus = {
//   //   $in: ['active', 'resigned', 'terminated', 'suspended'],
//   // };

//   if (branchId     && branchId     !== 'all')
//     filter.branches    = new mongoose.Types.ObjectId(String(branchId));
//   if (departmentId && departmentId !== 'all')
//     filter.departments = new mongoose.Types.ObjectId(String(departmentId));

//   return filter;
// }


function buildUserFilter(branchId, departmentId, tenantId) {
  const filter = {};
  if (tenantId) filter.tenantId = tenantId;

  if (branchId     && branchId     !== 'all')
    filter.branches    = new mongoose.Types.ObjectId(String(branchId));
  if (departmentId && departmentId !== 'all')
    filter.departments = new mongoose.Types.ObjectId(String(departmentId));

  return { ...filter, ...workforceFilter() };
}

/* ──────────────────────────────────────────────────────────
   FETCH PAYROLL RUNS — single batch query
────────────────────────────────────────────────────────── */
async function fetchPayrollRunsForUsers(userIds, year, month, approvedOnly, tenantId) {
  const query = {
    user:           { $in: userIds },
    'period.year':  year,
    'period.month': month,
  };
  if (approvedOnly) query.status = 'approved';
  if (tenantId)     query.tenantId = tenantId;

  const runs = await PayrollRun.find(query).sort({ createdAt: -1 }).lean();

  // Latest payroll run per user only
  const map = new Map();
  for (const run of runs) {
    const uid = run.user.toString();
    if (!map.has(uid)) map.set(uid, run);
  }
  return map;
}

/* ──────────────────────────────────────────────────────────
   FETCH PAYROLL STATUS MAP — for ALL eligible users
   (includes non-approved runs just for status display)
────────────────────────────────────────────────────────── */
async function fetchPayrollStatusMap(userIds, year, month, tenantId) {
  const query = {
    user:           { $in: userIds },
    'period.year':  year,
    'period.month': month,
  };
  if (tenantId) query.tenantId = tenantId;

  const runs = await PayrollRun.find(query)
    .select('user status')
    .sort({ createdAt: -1 })
    .lean();

  const map = new Map();
  for (const run of runs) {
    const uid = run.user.toString();
    if (!map.has(uid)) map.set(uid, run.status);
  }
  return map;
}

/* ──────────────────────────────────────────────────────────
   FETCH ATTENDANCE — single batch query
────────────────────────────────────────────────────────── */
async function fetchAttendanceForUsers(userIds, year, month, tenantId) {
  const start = monthStart(year, month);
  const end   = monthEnd(year, month);

  const query = {
    user: { $in: userIds },
    date: { $gte: start, $lt: end },
  };
  if (tenantId) query.tenantId = tenantId;

  // const days = await DailyAttendanceSummary.find(query).lean();
const days =
  await DailyAttendanceSummary
    .find(query)

    .select(`
      user
      date
      decisionType
      workMode
      totalLateMinutes
      totalEarlyLeaveMinutes
      totalTransitDeductionMinutes
     
      earlyArrivalMinutes
      lateDepartureMinutes
      hasIncompleteRecord
      allInvalid
      nonWorkingReason
      gaps
    `)
.sort({ user: 1, date: 1 })
    .lean();


  const map = new Map();
  for (const day of days) {
    const uid = day.user.toString();
    if (!map.has(uid)) map.set(uid, []);
    map.get(uid).push(day);
  }
  return map;
}

/* ──────────────────────────────────────────────────────────
   NORMALISE PayrollRun → consistent report shape
────────────────────────────────────────────────────────── */
// function normaliseStoredPayroll(run) {
//   if (!run) return null;
//   return {
//     id:                  String(run._id),
//     status:              run.status              || 'draft',
//     baseSalary:          run.baseSalary          ?? 0,
//     dailySalary:         run.dailySalary         ?? 0,
//     hourlySalary:        run.hourlySalary        ?? 0,
//     netSalary:           run.netSalary           ?? 0,
//     expectedWorkingDays: run.expectedWorkingDays ?? 0,
//     actualWorkingDays:   run.actualWorkingDays   ?? 0,
//     deductions: {
//       absence:    run.deductions?.absence    ?? 0,
//       late:       run.deductions?.late       ?? 0,
//       earlyLeave: run.deductions?.earlyLeave ?? 0,
//       transit:    run.deductions?.transit    ?? 0,
//         gap:        run.deductions?.gap        ?? 0,
//       total:      run.deductions?.total      ?? 0,
//     },
function normaliseStoredPayroll(run) {
  if (!run) return null;
  return {
    id:                  String(run._id),
    status:              run.status              || 'draft',
    baseSalary:          run.baseSalary          ?? 0,
    dailySalary:         run.dailySalary         ?? 0,
    hourlySalary:        run.hourlySalary        ?? 0,
    netSalary:           run.netSalary           ?? 0,
    // ✅ للـ audit trail — الرقم الخام قبل أي تعديل يدوي
    netSalaryBeforeAdjustment: run.netSalaryBeforeAdjustment ?? run.netSalary ?? 0,
    manualAdjustment: run.manualAdjustment?.amount
      ? { amount: run.manualAdjustment.amount, reason: run.manualAdjustment.reason || null }
      : null,
    expectedWorkingDays: run.expectedWorkingDays ?? 0,
    actualWorkingDays:   run.actualWorkingDays   ?? 0,
    deductions: {
      absence:    run.deductions?.absence    ?? 0,
      late:       run.deductions?.late       ?? 0,
      earlyLeave: run.deductions?.earlyLeave ?? 0,
      transit:    run.deductions?.transit    ?? 0,
        gap:        run.deductions?.gap        ?? 0,
      notEmployed: run.deductions?.notEmployed ?? 0,
      historical: run.deductions?.historical ?? 0,
      total:      run.deductions?.total      ?? 0,
    },
    overtime: {
      total:     run.overtime?.total     ?? 0,
      breakdown: run.overtime?.breakdown ?? [],
    },
    bonus: {
      total:     run.bonus?.total     ?? 0,
      breakdown: run.bonus?.breakdown ?? [],
    },
    advances: { 
      total: run.advances?.total ?? 0, breakdown: run.advances?.breakdown ?? []
     },
    details: {
      paidLeaveDays:      run.details?.paidLeaveDays      ?? 0,
      approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0,
      absences:           run.details?.absences           ?? 0,
      lateDeductionDays:  run.details?.lateDeductionDays  ?? 0,
    },
    generatedAt: run.generatedAt || null,
    approvedAt:  run.approvedAt  || null,
  };
}

/* ──────────────────────────────────────────────────────────
   COMPANY TOTALS
────────────────────────────────────────────────────────── */
function emptyCompanyTotals() {
  return {
    baseSalary: 0, netSalary: 0, totalDeductions: 0,
    absenceDeduction: 0, lateDeduction: 0, earlyDeduction: 0,
    transitDeduction: 0,
    gapDeduction: 0,
    notEmployedDeduction: 0,
    historicalDeduction: 0,
    manualAdjustmentTotal: 0,

totalGapMinutes: 0,
totalGapDeductionMinutes: 0,


    overtimeTotal: 0, bonusTotal: 0,
    advancesTotal: 0,
    expectedWorkingDays: 0, actualWorkingDays: 0,
    workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
    absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
    invalidDays: 0, 
    daysWithInvalidRecords: 0,
daysWithIncompleteRecords: 0,
daysWithBreakViolations: 0,
daysWithNoViolations: 0,

    remoteWorkDays: 0, onsiteWorkDays: 0,
    totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
    totalTransitDeductionMinutes: 0,
    totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0,
  };
}

function accumulateIntoTotals(totals, payroll, attStats) {
  if (payroll) {
    totals.baseSalary          += payroll.baseSalary;
    totals.netSalary           += payroll.netSalary;
    totals.totalDeductions     += payroll.deductions.total;
    totals.absenceDeduction    += payroll.deductions.absence;
    totals.lateDeduction       += payroll.deductions.late;
    totals.earlyDeduction      += payroll.deductions.earlyLeave;
    totals.transitDeduction    += payroll.deductions.transit;
    // ✅ Break deductions
totals.gapDeduction +=
  payroll.deductions.gap || 0;

    // ✅ خصم أيام ما قبل بدء التوظيف الفعلي
totals.notEmployedDeduction +=
  payroll.deductions.notEmployed || 0;

  totals.historicalDeduction += payroll.deductions.historical || 0;

    // ✅ صافي التعديلات اليدوية على مستوى الشركة — للشفافية والمراجعة
totals.manualAdjustmentTotal +=
  payroll.manualAdjustment?.amount || 0;

    totals.overtimeTotal       += payroll.overtime?.total ?? 0;
    totals.bonusTotal          += payroll.bonus?.total    ?? 0;
    totals.advancesTotal += payroll.advances?.total ?? 0;

    totals.expectedWorkingDays += payroll.expectedWorkingDays;
    totals.actualWorkingDays   += payroll.actualWorkingDays;
  }
  totals.workingDays                  += attStats.workingDays;
  totals.paidLeaveDays                += attStats.paidLeaveDays;
  totals.unpaidLeaveDays              += attStats.unpaidLeaveDays;
  totals.absentDays                   += attStats.absentDays;
  totals.holidayDays                  += attStats.holidayDays;
  totals.nonWorkingDays               += attStats.nonWorkingDays;
  totals.invalidDays                  += attStats.invalidDays;
  totals.remoteWorkDays               += attStats.remoteWorkDays;
  totals.onsiteWorkDays               += attStats.onsiteWorkDays;
  totals.totalLateMinutes             += attStats.totalLateMinutes;
  totals.totalEarlyLeaveMinutes       += attStats.totalEarlyLeaveMinutes;
  totals.totalTransitDeductionMinutes += attStats.totalTransitDeductionMinutes;

  // ✅ Break metrics
totals.totalGapMinutes +=
  attStats.totalGapMinutes || 0;

totals.totalGapDeductionMinutes +=
  attStats.totalGapDeductionMinutes || 0;

  totals.totalEarlyArrivalMinutes     += attStats.totalEarlyArrivalMinutes;
  totals.totalLateDepartureMinutes    += attStats.totalLateDepartureMinutes;

  // ✅ Attendance insights
totals.daysWithInvalidRecords +=
  attStats.daysWithInvalidRecords || 0;

totals.daysWithIncompleteRecords +=
  attStats.daysWithIncompleteRecords || 0;

totals.daysWithBreakViolations +=
  attStats.daysWithBreakViolations || 0;

totals.daysWithNoViolations +=
  attStats.daysWithNoViolations || 0;

}

/* ──────────────────────────────────────────────────────────
   RANKINGS
────────────────────────────────────────────────────────── */
function buildRankings(employees, topLimit) {
  const top = arr => [...arr].slice(0, topLimit);

  // const commitmentScore = e =>
  //   (e.metrics.workingDays) -
  //   (e.metrics.unpaidLeaveDays) -
  //   ((e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60);

  const withPayroll = employees.filter(e => e.payroll);
return { 
  topLate: top(
    [...employees]
      .sort((a, b) =>
        b.metrics.totalLateMinutes -
        a.metrics.totalLateMinutes
      )
  ).map(e => ({
    userId: e.userId,
    name: e.name,
    totalLateMinutes: e.metrics.totalLateMinutes,
  })),

  topAbsent: top(
    [...employees]
      .sort((a, b) =>
        b.metrics.absentDays -
        a.metrics.absentDays
      )
  ).map(e => ({
    userId: e.userId,
    name: e.name,
    absentDays: e.metrics.absentDays,
  })),

  topOvertime: top(
    [...withPayroll]
      .filter(
        e => (e.payroll.overtime?.total || 0) > 0
      )
      .sort(
        (a, b) =>
          (b.payroll.overtime?.total || 0) -
          (a.payroll.overtime?.total || 0)
      )
  ).map(e => ({
    userId: e.userId,
    name: e.name,
    overtimeTotal:
      e.payroll.overtime?.total || 0,
  })),

  topBonus: top(
    [...withPayroll]
      .filter(
        e => (e.payroll.bonus?.total || 0) > 0
      )
      .sort(
        (a, b) =>
          (b.payroll.bonus?.total || 0) -
          (a.payroll.bonus?.total || 0)
      )
  ).map(e => ({
    userId: e.userId,
    name: e.name,
    bonusTotal:
      e.payroll.bonus?.total || 0,
  })),

topNetSalary: top(
  [...withPayroll]
    .filter(
      e => (e.payroll.netSalary || 0) > 0
    )
    .sort(
      (a, b) =>
        (b.payroll.netSalary || 0) -
        (a.payroll.netSalary || 0)
    )
).map(e => ({
    userId: e.userId,
    name: e.name,
    netSalary:
      e.payroll.netSalary || 0,
  })),

topDeductions: top(
  [...withPayroll]
    .filter(
      e => (e.payroll.deductions?.total || 0) > 0
    )
    .sort(
      (a, b) =>
        (b.payroll.deductions?.total || 0) -
        (a.payroll.deductions?.total || 0)
    )
).map(e => ({
    userId: e.userId,
    name: e.name,
    deductions:
      e.payroll.deductions?.total || 0,
  })),
};
  // return {
  //   topLate: top(
  //     [...employees].sort((a, b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes)
  //   ).map(e => ({ userId: e.userId, name: e.name, totalLateMinutes: e.metrics.totalLateMinutes })),

  //   topAbsent: top(
  //     [...employees].sort((a, b) => b.metrics.absentDays - a.metrics.absentDays)
  //   ).map(e => ({ userId: e.userId, name: e.name, absentDays: e.metrics.absentDays })),

  //   topCommitted: top(
  //     [...employees].sort((a, b) => commitmentScore(b) - commitmentScore(a))
  //   ).map(e => ({
  //     userId:      e.userId,
  //     name:        e.name,
  //     workingDays: e.metrics.workingDays,
  //     score:       Number(commitmentScore(e).toFixed(2)),
  //   })),

  //   topOvertime: top(
  //     [...withPayroll]
  //       .filter(e => (e.payroll.overtime?.total ?? 0) > 0)
  //       .sort((a, b) => (b.payroll.overtime?.total ?? 0) - (a.payroll.overtime?.total ?? 0))
  //   ).map(e => ({ userId: e.userId, name: e.name, overtimeTotal: e.payroll.overtime?.total ?? 0 })),

  //   topBonus: top(
  //     [...withPayroll]
  //       .filter(e => (e.payroll.bonus?.total ?? 0) > 0)
  //       .sort((a, b) => (b.payroll.bonus?.total ?? 0) - (a.payroll.bonus?.total ?? 0))
  //   ).map(e => ({ userId: e.userId, name: e.name, bonusTotal: e.payroll.bonus?.total ?? 0 })),
  // };
}

/* ══════════════════════════════════════════════════════════════
   buildCompanyMonthReport

   MULTI-BRANCH STRATEGY:
   ──────────────────────
   Root problem: employee in 2 branches has ONE payroll.
   Counting them per-branch = salary counted twice.

   Solution implemented here:
   • branchId = 'all'  → each employee exactly ONCE, totals are correct
   • branchId = specific branch → shows ALL employees belonging to that branch,
     including multi-branch ones (this is correct — if you filter Branch A,
     you want to see Branch A employees even if they also work in Branch B).
     The totals reflect those employees' full payroll (not split by branch,
     since payroll is per-employee, not per-branch-assignment).
══════════════════════════════════════════════════════════════ */
async function buildCompanyMonthReport({
  tenantId,
  year,
  month,
  branchId,
  departmentId,
  admin,
   generatedBy,
  timezone,               // pre-resolved if available; otherwise resolved here
  payrollApprovedOnly = true,
  
  page     = 1,
  limit    = DEFAULT_PAGE_SIZE,
  topLimit = DEFAULT_TOP_LIMIT,
  includeDays = false,
}) {
  const y = Number(year), m = Number(month);
  if (!Number.isInteger(y) || y < 2000 || y > 2100)
    throw new Error('buildCompanyMonthReport: invalid year');
  if (!Number.isInteger(m) || m < 1 || m > 12)
    throw new Error('buildCompanyMonthReport: invalid month');

  /* ── Resolve timezone once ── */
  // const tz = timezone || await resolveReportTimezone(branchId,  departmentId,tenantId);
const reportContext =
  timezone
    ? {
        timezone,
        branchName: null,
        deptName: null,
      }
    : await resolveReportContext(
        branchId,
        departmentId,
        tenantId
      );

const tz = reportContext.timezone;


  // const pageNum  = Math.max(Number(page)  || 1, 1);
  // const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  // const skip     = (pageNum - 1) * pageSize;
const fetchAll = Number(limit) >= 9999;   // الإكسل / السنوي = هات الكل
const pageNum  = fetchAll ? 1 : Math.max(Number(page) || 1, 1);
const pageSize = fetchAll
  ? 9999
  : Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
const skip     = (pageNum - 1) * pageSize;


  /* ── Build user query ── */
  const userFilter = buildUserFilter(branchId, departmentId, tenantId);

  const scopedUserIds = await scopeGuard.getScopedUserIds(admin);
  if (scopedUserIds) userFilter._id = { $in: scopedUserIds };

  /* ── Fetch all matching users (no pagination yet) ── */
  const allUsers = await User.find(userFilter)
    .sort({ name: 1 })
    .populate('branches',    'name timezone')
    .populate('departments', 'name')
    .lean();

  /* ── Filter by employment period ── */
  const eligibleUsers = allUsers.filter(u => wasEmployedDuringPeriod(u, y, m));


  
  const totalEligible = eligibleUsers.length;

  // /* ── Paginate for processing ── */
  // const usersToProcess = (pageSize < 9999)
  //   ? eligibleUsers.slice(skip, skip + pageSize)
  //   : eligibleUsers;

  // const userIds         = usersToProcess.map(u => u._id);
  // const allEligibleIds  = eligibleUsers.map(u => u._id);


  // ✅ الحساب على كل المؤهلين، والباجينيشن للعرض فقط (بعد الحلقة)
const usersToProcess = eligibleUsers;
const allEligibleIds = eligibleUsers.map(u => u._id);

  /* ── Batch fetch payroll & attendance ── */
  // const [payrollStatusMap, payrollMap, attendanceMap] = await Promise.all([
  //   fetchPayrollStatusMap(allEligibleIds, y, m, tenantId),
  //   fetchPayrollRunsForUsers(userIds, y, m, payrollApprovedOnly, tenantId),
  //   fetchAttendanceForUsers(userIds, y, m, tenantId),
  // ]);


  const [payrollStatusMap, payrollMap, attendanceMap, outstandingMap] = await Promise.all([
  fetchPayrollStatusMap(allEligibleIds, y, m, tenantId),
  fetchPayrollRunsForUsers(allEligibleIds, y, m, payrollApprovedOnly, tenantId),
  fetchAttendanceForUsers(allEligibleIds, y, m, tenantId),
  getOutstandingAdvancesMap({ tenantId, userIds: allEligibleIds }),
]);

//   const [payrollStatusMap, payrollMap, attendanceMap, outstandingMap] = await Promise.all([
//   fetchPayrollStatusMap(allEligibleIds, y, m, tenantId),
//   fetchPayrollRunsForUsers(userIds, y, m, payrollApprovedOnly, tenantId),
//   fetchAttendanceForUsers(userIds, y, m, tenantId),
//   getOutstandingAdvancesMap({ tenantId, userIds: allEligibleIds }),
// ]);

  /* ── Process employees ── */
  const employees     = [];
  const skipped       = [];
  const companyTotals = emptyCompanyTotals();

  for (const user of usersToProcess) {
    const uid    = user._id.toString();
    const runRaw = payrollMap.get(uid);
    const days   = attendanceMap.get(uid) || [];

    
    if (payrollApprovedOnly && !runRaw) {
      skipped.push({
        userId: uid,
        name:   user.name,
        email:  user.email,
        branches: user.branches || [],
        departments: user.departments || [],

        reason: 'no_approved_payroll',
        employmentStatus: user.currentEmploymentStatus,
          employmentStatusLabel:
    formatEmploymentStatus(
      user.currentEmploymentStatus
    ),

      });
      continue;
    }

        // ✅ لو فيه PayrollRun اتعمل للشهر ده، استخدمي الـ snapshot المحفوظ
    // وقت الـ generate بدل بيانات الموظف الحية — عشان تقارير الشهور
    // القديمة (فردية أو جماعية) متتأثرش لو الموظف اتغيّر فرعه/مرتبه/
    // ساعاته بعد كده. نفس المنطق المطبّق في buildUserReportData.js.
    const snap = runRaw?.employeeSnapshot || null;

const snapshotDays =
  runRaw?.audit?.daily?.length
    ? runRaw.audit.daily
    : days;

    /* Build attendance stats from daily records */
    // const attStats = emptyAttendanceStats();
    // for (const d of days) accumulateDayIntoStats(attStats, d);
    // attStats.remoteWorkDays = days.filter(
    //   d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE'
    // ).length;
    // attStats.onsiteWorkDays = days.filter(
    //   d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE'
    // ).length;


// const normalisedDays =
//   normaliseDays(days, tz);
// const attendanceTz =
//   user.workTimezone || tz;

// const normalisedDays =
//   normaliseDays(days, attendanceTz);


// const attStats = emptyAttendanceStats();

// for (const d of normalisedDays)
//   accumulateDayIntoStats(attStats, d);
   
    const attendanceTz = snap?.workTimezone || user.workTimezone || tz;
    // const normalisedDays = normaliseDays(days, attendanceTz);
const normalisedDays = normaliseDays(snapshotDays, attendanceTz);

    const attStats = emptyAttendanceStats();
    for (const d of normalisedDays) accumulateDayIntoStats(attStats, d);
attStats.remoteWorkDays =
  normalisedDays.filter(
    d =>
      d.decisionType === 'WORKING_DAY' &&
      d.workMode === 'REMOTE'
  ).length;

attStats.onsiteWorkDays =
  normalisedDays.filter(
    d =>
      d.decisionType === 'WORKING_DAY' &&
      d.workMode !== 'REMOTE'
  ).length;
    roundObject(attStats);

    const payroll       = normaliseStoredPayroll(runRaw);
    const payrollStatus = payrollStatusMap.get(uid) || 'not_generated';

    // const branchList = (user.branches || []).map(b => ({
      const branchList = (snap?.branches || user.branches || []).map(b => ({
      id:       String(b._id),
      name:     b.name,
      timezone: b.timezone || null,
    }));

    employees.push({
      userId:           uid,
       name:             snap?.name || user.name,
      email:            user.email,
      
      branches:         branchList,
      // departments:      (user.departments || []).map(d => ({ id: String(d._id), name: d.name })),
      departments:      (snap?.departments || user.departments || []).map(d => ({ id: String(d._id), name: d.name })),

      branchCount:      branchList.length,

      // ✅ display helpers
fullBranchNames:
  branchList.map(b => b.name).join(', '),

primaryBranch:
  branchList[0]?.name || null,

// workTimezone:
//   user.workTimezone || tz,
   workTimezone:     snap?.workTimezone || user.workTimezone || tz,
      workStartTime:    snap?.workStartTime || user.workStartTime || null,
      workEndTime:      snap?.workEndTime   || user.workEndTime   || null,
      workingDaysNames: snap?.workingDaysNames || user.workingDaysNames || [],
      isNightShift:     snap?.isNightShift ?? user.isNightShift ?? false,
      isSnapshotData:   !!snap,   // ✅ للفرونت — يعرض ملاحظة "بيانات مجمّدة"
 
      isMultiBranch:    branchList.length > 1,
      employmentStatus: user.currentEmploymentStatus,
      employmentStatusLabel: formatEmploymentStatus(user.currentEmploymentStatus),
      
      employmentHistory:
    user.employmentHistory || [],

      // These are the correct field names from your User model:
      employmentStartDate: user.employmentStartDate || null,
      employmentEndedAt:   user.employmentEndedAt   || null,
      originalEmploymentStartDate: user.originalEmploymentStartDate || null,
      payroll,
      payrollStatus,

      advancesOutstanding: outstandingMap.get(uid) || 0,

      metrics: attStats,
      ...(includeDays && {
        // days: days.map(d => ({ ...d, _tz: tz })),
        days: normalisedDays,
      }),
    });

    /* ✅ Each employee counted ONCE — no branch duplication */
    accumulateIntoTotals(companyTotals, payroll, attStats);
  }

  roundObject(companyTotals);

// ✅ الباجينيشن للجدول فقط
    
const totalIncluded  = employees.length;
const pagedEmployees = fetchAll ? employees : employees.slice(skip, skip + pageSize);

  return {
    period:   { year: y, month: m },
    branchId: branchId     || 'all',
    deptId:   departmentId || 'all',
    totals:   companyTotals,
    // employees,
      employees: pagedEmployees,                        

    rankings: buildRankings(employees, topLimit),
    
    advancesSummary: summariseOutstanding(outstandingMap),

    skipped:  skipped.length ? skipped : undefined,
    pagination: {
      page:       pageNum,
      limit:      pageSize,
      total:      totalIncluded,  
      // total:      totalEligible,
      totalPages: fetchAll ? 1 : Math.ceil(totalIncluded / pageSize),
  hasMore:    fetchAll ? false : pageNum * pageSize < totalIncluded,

      // totalPages: Math.ceil(totalEligible / pageSize),
      // hasMore:    pageNum * pageSize < totalEligible,
    },
    meta: {
      timezone:              tz,
        branchName:
    reportContext.branchName,
    deptName:
    reportContext.deptName,
    generatedBy:
  generatedBy || null,
  departmentName:
    reportContext.deptName,

      totalUsersMatched:     allUsers.length,
      totalUsersEligible:    totalEligible,  // after period filtering
      // totalUsersIncluded:    employees.length,
      totalUsersIncluded:   totalIncluded, 

      totalUsersSkipped:     skipped.length,
      multibranchEmployees:  employees.filter(e => e.isMultiBranch).length,
      
      payrollApprovedOnly,
      includeDays,
      generatedAt: new Date(),
      
      reportScope: branchId && branchId !== 'all'
        ? `Branch-specific — multi-branch employees included if they belong to this branch`
        : `Company-wide — each employee counted once regardless of branch count`,
    },
  };
}

/* ══════════════════════════════════════════════════════════════
   buildCompanyYearReport
══════════════════════════════════════════════════════════════ */
async function buildCompanyYearReport({
  tenantId,
  year,
  branchId,
  departmentId,
  admin,
  timezone,
   generatedBy,
  payrollApprovedOnly = true,
  topLimit    = DEFAULT_TOP_LIMIT,
  page        = 1,
  limit       = DEFAULT_PAGE_SIZE,
  includeDays = false,
}) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 2000 || y > 2100)
    throw new Error('buildCompanyYearReport: invalid year');

  /* ── Resolve timezone once for the whole year report ── */
  // const tz = timezone || await resolveReportTimezone(branchId, departmentId, tenantId);
const reportContext =
  timezone
    ? {
        timezone,
        branchName: null,
        deptName: null,
      }
    : await resolveReportContext(
        branchId,
        departmentId,
        tenantId
      );

const tz = reportContext.timezone;


  const allMonths  = Array.from({ length: 12 }, (_, i) => i + 1);
  const months     = [];
  const yearTotals = emptyCompanyTotals();
  const empYearMap = new Map(); // userId → aggregated data
const eligibleMonthsMap = new Map(); // userId → عدد الشهور اللي كان متعيّن فيها


  /* Process months in controlled parallel batches */
  for (let i = 0; i < allMonths.length; i += MAX_PARALLEL_MONTHS) {
    const batch = allMonths.slice(i, i + MAX_PARALLEL_MONTHS);

    const settled = await Promise.allSettled(
      batch.map(m => buildCompanyMonthReport({
        tenantId,
        year: y,
        month: m,
        branchId,
        departmentId,
        admin,
         generatedBy,
        timezone: tz,     // pass resolved tz — avoid re-resolving 12 times
        payrollApprovedOnly,
        page:    1,
        limit:   9999,    // all for yearly aggregation
        topLimit,
        includeDays: false,
      }))
    );

    settled.forEach((result, idx) => {
      const m = batch[idx];

      if (result.status === 'rejected') {
        console.error(`[buildCompanyYearReport] ❌ month ${m}:`, result.reason?.message);
        months.push({ month: m, error: result.reason?.message });
        return;
      }

      const monthReport = result.value;

      months.push({
        month:  m,
        totals: monthReport.totals,
        skipped: monthReport.skipped,
        meta: {
          totalUsersIncluded: monthReport.meta.totalUsersIncluded,
          totalUsersSkipped:  monthReport.meta.totalUsersSkipped,
          totalUsersEligible: monthReport.meta.totalUsersEligible,
        },
      });


      // شهور الموظف المؤهل لكن payroll بتاعه مش approved → تتحسب كشهر مؤهل
for (const sk of monthReport.skipped || []) {
  eligibleMonthsMap.set(sk.userId, (eligibleMonthsMap.get(sk.userId) || 0) + 1);
}

      /* Accumulate monthly → yearly totals */

      accumulateTotals(
  yearTotals,
  monthReport.totals
);

      // for (const key of Object.keys(yearTotals)) {
      //   if (typeof monthReport.totals[key] === 'number') {
      //     yearTotals[key] = (yearTotals[key] || 0) + monthReport.totals[key];
      //   }
      // }

      /* Accumulate per-employee data into yearly map */
      for (const emp of monthReport.employees) {
        if (!empYearMap.has(emp.userId)) {
          empYearMap.set(emp.userId, {
            userId:           emp.userId,
            name:             emp.name,
            email:            emp.email,
            workTimezone: emp.workTimezone,
            
            branches:         emp.branches,
            departments:      emp.departments,
            isMultiBranch:    emp.isMultiBranch,
            branchCount:      emp.branchCount,
            employmentStatus: emp.employmentStatus,
            employmentStatusLabel: emp.employmentStatusLabel,

            employmentHistory:
  emp.employmentHistory || [],

            employmentStartDate: emp.employmentStartDate,
            employmentEndedAt:   emp.employmentEndedAt,
            originalEmploymentStartDate: emp.originalEmploymentStartDate,
            // payrollStatus:    emp.payrollStatus,
            payrollStatus:    'draft',   // بتتحسب نهائياً بعد تجميع كل الشهور
approvedMonths:   0,
eligibleMonths:   0,

            activeMonths:     0,
            metrics: emptyAttendanceStats(),
          payroll: {
              baseSalary:   0, netSalary:   0,
              dailySalary:  0, hourlySalary: 0,
              deductions:   { absence: 0, late: 0, earlyLeave: 0, transit: 0, gap: 0, notEmployed: 0, historical: 0, total: 0 },
              overtime:     { total: 0 },
              bonus:        { total: 0 },
              advances: { total: 0 },
              expectedWorkingDays: 0,
              actualWorkingDays:   0,
              manualAdjustmentTotal: 0,
            },
            
          });
        }

        const entry = empYearMap.get(emp.userId);
        entry.activeMonths++;

        // // Keep most recent non-null payroll status
        // if (emp.payrollStatus && emp.payrollStatus !== 'not_generated') {
        //   entry.payrollStatus = emp.payrollStatus;
        // }
eligibleMonthsMap.set(emp.userId, (eligibleMonthsMap.get(emp.userId) || 0) + 1);
if (emp.payrollStatus === 'approved') entry.approvedMonths++;

        /* Accumulate attendance */
        for (const k of Object.keys(entry.metrics)) {
          entry.metrics[k] = (entry.metrics[k] || 0) + (emp.metrics[k] || 0);
        }

        /* Accumulate payroll */
        if (emp.payroll) {
          const ep = entry.payroll, mp = emp.payroll;
          ep.baseSalary            += mp.baseSalary            ?? 0;
          ep.netSalary             += mp.netSalary             ?? 0;
          ep.deductions.absence    += mp.deductions.absence    ?? 0;
          ep.deductions.late       += mp.deductions.late       ?? 0;
          ep.deductions.earlyLeave += mp.deductions.earlyLeave ?? 0;
          ep.deductions.transit    += mp.deductions.transit    ?? 0;
         ep.deductions.gap +=
  mp.deductions.gap ?? 0;

          ep.deductions.notEmployed +=
  mp.deductions.notEmployed ?? 0;
ep.deductions.historical += mp.deductions.historical ?? 0;
          ep.deductions.total      += mp.deductions.total      ?? 0;
          ep.manualAdjustmentTotal += mp.manualAdjustment?.amount ?? 0;
          ep.overtime.total        += mp.overtime?.total       ?? 0;
          ep.bonus.total           += mp.bonus?.total          ?? 0;

          ep.advances.total += mp.advances?.total ?? 0;

          ep.expectedWorkingDays   += mp.expectedWorkingDays   ?? 0;
          ep.actualWorkingDays     += mp.actualWorkingDays     ?? 0;
        }
      }
    });
  }

  months.sort((a, b) => a.month - b.month);
  roundObject(yearTotals);


  for (const entry of empYearMap.values()) {
  entry.eligibleMonths = eligibleMonthsMap.get(entry.userId) || 0;

  entry.payrollStatus =
    entry.eligibleMonths > 0 && entry.approvedMonths === entry.eligibleMonths
      ? 'approved'
      : 'draft';
}

  const allEmployees = Array.from(empYearMap.values())
    .sort((a, b) => a.name.localeCompare(b.name));

    const outstandingMap = await getOutstandingAdvancesMap({
  tenantId, userIds: allEmployees.map(e => e.userId),
});
allEmployees.forEach(e => { e.advancesOutstanding = outstandingMap.get(e.userId) || 0; });


 const fetchAll  = Number(limit) >= 9999;
const pageNum   = fetchAll ? 1 : Math.max(Number(page) || 1, 1);
const pageSize  = fetchAll
  ? Math.max(allEmployees.length, 1)
  : Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
const pagedEmps = fetchAll
  ? allEmployees
  : allEmployees.slice((pageNum - 1) * pageSize, pageNum * pageSize);


//     const totalUsersEligible =
//   Math.max(
//     ...months.map(
//       m => m.meta?.totalUsersEligible || 0
//     ),
//     0
//   );

// const totalUsersIncluded =
//   allEmployees.length;


const totalUsersEligible =
  allEmployees.length;

const totalUsersIncluded =
  allEmployees.length;

// const totalUsersSkipped =
//   months.reduce(
//     (sum, m) =>
//       sum + (m.meta?.totalUsersSkipped || 0),
//     0
//   );

const skippedIds = new Set();

months.forEach(month => {
  (month.skipped || []).forEach(emp => {
    skippedIds.add(emp.userId);
  });
});

const totalUsersSkipped = skippedIds.size;

const yearlySkippedMap = new Map();

months.forEach(month => {
  (month.skipped || []).forEach(emp => {
    yearlySkippedMap.set(
      emp.userId,
      emp
    );
  });
});

const yearlySkipped =
  Array.from(
    yearlySkippedMap.values()
  );
  
  return {
    period:    { year: y },
    branchId:  branchId     || 'all',
    deptId:    departmentId || 'all',
    totals:    yearTotals,
    months,
    skipped: yearlySkipped,
    advancesSummary: summariseOutstanding(outstandingMap),
    employees: pagedEmps,
    rankings:  buildRankings(allEmployees, topLimit),
    pagination: {
      page:       pageNum,
      limit:      pageSize,
      total:      allEmployees.length,
      totalPages: Math.ceil(allEmployees.length / pageSize),
      hasMore:    pageNum * pageSize < allEmployees.length,
    },
    meta: {
      timezone:             tz,
        branchName:
    reportContext.branchName,

  departmentName:
    reportContext.deptName,

totalUsersEligible,
  totalUsersIncluded,
  totalUsersSkipped,

      totalUniqueEmployees: allEmployees.length,
      multibranchEmployees: allEmployees.filter(e => e.isMultiBranch).length,
      payrollApprovedOnly,
      includeDays:          false,
      generatedAt:          new Date(),
      generatedBy:
  generatedBy || null,
 
    },
  };
}

module.exports = { buildCompanyMonthReport, buildCompanyYearReport };