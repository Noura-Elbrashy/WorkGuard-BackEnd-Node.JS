
// /**
//  * ============================================================
//  * buildCompanyMonthReport   — company-wide monthly report
//  * buildCompanyYearReport    — company-wide annual report
//  * ============================================================
//  *
//  * SOURCE OF TRUTH:
//  *   DailyAttendanceSummary  (via recalculateMonthForUser – READONLY)
//  *   calcPayrollForUser      (salary / deductions)
//  *
//  * DESIGN RULES:
//  *  • Reports NEVER trigger recalculation (mode='readonly').
//  *    Run recalculateMonthForAllUsers({ mode:'smart' }) in a cron
//  *    job BEFORE generating reports.
//  *  • Users are paginated in configurable batches.
//  *  • Annual report reuses buildCompanyMonthReport internally
//  *    and adds a month-by-month breakdown.
//  */

// const mongoose = require('mongoose');
// const User = require('../../models/User');
// const calcPayrollForUser = require('../calcPayrollForUser');
// const { recalculateMonthForUser } = require('../recalculateMonthForUser');

// const {
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   buildAttendanceStats,
//   normalisePayroll,
//   emptyPayrollTotals,
//   accumulatePayrollItem,
//   roundObject
// } = require('./reportHelpers');

// /* ============================================================
//    📌 CONSTANTS
// ============================================================ */

// const DEFAULT_BATCH_SIZE  = Number(process.env.REPORT_BATCH_SIZE    || 50);
// const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT     || 10);
// const MAX_USERS_IN_REPORT = Number(process.env.REPORT_MAX_EMPLOYEES || 500);

// /* ============================================================
//    🛠️  INTERNAL HELPERS
// ============================================================ */

// /** Zero-filled company-level totals (attendance + payroll) */
// function emptyCompanyTotals() {
//   return {
//     // Payroll
//     baseSalary:       0,
//     netSalary:        0,
//     totalDeductions:  0,
//     absenceDeduction: 0,
//     lateDeduction:    0,
//     earlyDeduction:   0,
//     transitDeduction: 0,
//     overtimeTotal:    0,
//     bonusTotal:       0,

//     // Working days (payroll-level)
//     expectedWorkingDays: 0,
//     actualWorkingDays:   0,
//     unpaidDays:          0,

//     // Attendance classification (decisionType = source of truth)
//     workingDays:     0,
//     paidLeaveDays:   0,
//     unpaidLeaveDays: 0,
//     absentDays:      0,
//     holidayDays:     0,
//     nonWorkingDays:  0,
//     invalidDays:     0,
//     remoteWorkDays:  0,
//     onsiteWorkDays:  0,

//     // Minutes
//     totalLateMinutes:             0,
//     totalEarlyLeaveMinutes:       0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes:     0,
//     totalLateDepartureMinutes:    0
//   };
// }

// /** Merge payroll + attendance stats into companyTotals (mutates) */
// function accumulateIntoCompany(totals, payroll, attStats) {
//   // Payroll
//   totals.baseSalary       += payroll.baseSalary;
//   totals.netSalary        += payroll.netSalary;
//   totals.totalDeductions  += payroll.deductions.total;
//   totals.absenceDeduction += payroll.deductions.absence;
//   totals.lateDeduction    += payroll.deductions.late;
//   totals.earlyDeduction   += payroll.deductions.earlyLeave;
//   totals.transitDeduction += payroll.deductions.transit;
//   totals.overtimeTotal    += payroll.overtime?.total ?? 0;
//   totals.bonusTotal       += payroll.bonus?.total    ?? 0;
//   totals.expectedWorkingDays += payroll.expectedWorkingDays;
//   totals.actualWorkingDays   += payroll.actualWorkingDays;
//   totals.unpaidDays          += payroll.unpaidDays;

//   // Attendance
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
//    🏆  RANKINGS
// ============================================================ */

// function buildRankings(employees, topLimit) {
//   const top = (arr, n) => [...arr].slice(0, n);

//   // helpers
//   const byMetric = (key)    => (a, b) => b.metrics[key] - a.metrics[key];
//   const byPayroll = (key)   => (a, b) => b.payroll[key] - a.payroll[key];

//   const commitmentScore = e =>
//     e.metrics.workingDays
//     - e.metrics.unpaidLeaveDays
//     - (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60;

//   return {
//     topLate: top(
//       [...employees].sort(byMetric('totalLateMinutes')), topLimit
//     ).map(e => ({
//       userId: e.userId, name: e.name,
//       totalLateMinutes: e.metrics.totalLateMinutes
//     })),

//     topAbsent: top(
//       [...employees].sort(byMetric('absentDays')), topLimit
//     ).map(e => ({
//       userId: e.userId, name: e.name,
//       absentDays: e.metrics.absentDays
//     })),

//     topCommitted: top(
//       [...employees].sort((a, b) => commitmentScore(b) - commitmentScore(a)),
//       topLimit
//     ).map(e => ({
//       userId: e.userId, name: e.name,
//       workingDays: e.metrics.workingDays,
//       score: Number(commitmentScore(e).toFixed(2))
//     })),

//     topOvertime: top(
//       [...employees]
//         .filter(e => (e.payroll.overtime?.total ?? 0) > 0)
//         .sort((a, b) => (b.payroll.overtime?.total ?? 0) - (a.payroll.overtime?.total ?? 0)),
//       topLimit
//     ).map(e => ({
//       userId: e.userId, name: e.name,
//       overtimeTotal: e.payroll.overtime?.total ?? 0
//     })),

//     topBonus: top(
//       [...employees]
//         .filter(e => (e.payroll.bonus?.total ?? 0) > 0)
//         .sort((a, b) => (b.payroll.bonus?.total ?? 0) - (a.payroll.bonus?.total ?? 0)),
//       topLimit
//     ).map(e => ({
//       userId: e.userId, name: e.name,
//       bonusTotal: e.payroll.bonus?.total ?? 0
//     }))
//   };
// }

// /* ============================================================
//    👤  SINGLE-USER MONTH PROCESSOR
//    Used by both month and year report builders.
// ============================================================ */

// async function processUserMonth(user, y, m, includeDays) {
//   const uid = String(user._id);

//   /* ── Payroll ────────────────────────────────────────────── */
//   let rawPayroll;
//   try {
//     rawPayroll = await calcPayrollForUser(user._id, y, m);
//   } catch (err) {
//     throw Object.assign(
//       new Error(`payroll: ${err.message}`),
//       { userId: uid, phase: 'payroll' }
//     );
//   }
//   const payroll = normalisePayroll(rawPayroll, y, m);

//   /* ── Attendance (readonly — never recalculates) ─────────── */
//   let monthSummary = null;
//   let attStats = emptyAttendanceStats();

//   try {
//     monthSummary = await recalculateMonthForUser(
//       user._id, y, m, { mode: 'readonly' }
//     );

//     const days = monthSummary?.days || [];

//     // Build attendance stats from decisionType (source of truth)
//     for (const d of days) {
//       accumulateDayIntoStats(attStats, d);
//     }

//     // Add remote/onsite split (not in recalculateMonthForUser totals)
//     attStats.remoteWorkDays = days.filter(
//       d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE'
//     ).length;
//     attStats.onsiteWorkDays = days.filter(
//       d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE'
//     ).length;

//   } catch (err) {
//     console.warn(`[companyReport] attendance ${uid} ${y}/${m}:`, err.message);
//   }

//   return {
//     userId:   uid,
//     name:     user.name,
//     email:    user.email,
//     branches: (user.branches || []).map(b => ({ id: b._id, name: b.name })),
//     payroll,
//     metrics:  attStats,
//     // Full day rows — only if explicitly requested (Excel exports)
//     days: includeDays ? (monthSummary?.days || []) : undefined
//   };
// }

// /* ============================================================
//    📋  USER QUERY HELPER
// ============================================================ */

// function buildUserFilter(branchId) {
//   const filter = { currentEmploymentStatus: 'active' };
//   if (branchId && branchId !== 'all') {
//     filter.branches = new mongoose.Types.ObjectId(String(branchId));
//   }
//   return filter;
// }

// /* ============================================================
//    📅  buildCompanyMonthReport
// ============================================================ */

// /**
//  * Company-wide attendance + payroll report for a single month.
//  *
//  * @param {Object}        opts
//  * @param {Number|String} opts.year
//  * @param {Number|String} opts.month          1–12
//  * @param {String}        [opts.branchId]     'all' or ObjectId string
//  * @param {Number}        [opts.topLimit=10]
//  * @param {Number}        [opts.batchSize=50]
//  * @param {Boolean}       [opts.includeDays=false]
//  *   true → include full day breakdown per employee (for Excel exports)
//  *
//  * @returns {Promise<CompanyMonthReport>}
//  *
//  * @example
//  * // Dashboard
//  * const r = await buildCompanyMonthReport({ year: 2025, month: 3 });
//  *
//  * // Excel export with day breakdown
//  * const r = await buildCompanyMonthReport({
//  *   year: 2025, month: 3, branchId: '64abc...', includeDays: true
//  * });
//  */
// async function buildCompanyMonthReport({
//   year,
//   month,
//   branchId,
//   topLimit    = DEFAULT_TOP_LIMIT,
//   batchSize   = DEFAULT_BATCH_SIZE,
//   includeDays = false
// }) {
//   const y = Number(year);
//   const m = Number(month);

//   if (
//     !Number.isInteger(y) || y < 2000 || y > 2100 ||
//     !Number.isInteger(m) || m < 1    || m > 12
//   ) throw new Error('buildCompanyMonthReport: invalid year or month');

//   const userFilter       = buildUserFilter(branchId);
//   const totalUsersMatched = await User.countDocuments(userFilter);

//   if (totalUsersMatched > MAX_USERS_IN_REPORT) {
//     console.warn(
//       `[buildCompanyMonthReport] ⚠️ ${totalUsersMatched} users — ` +
//       `capped at ${MAX_USERS_IN_REPORT}. Use branchId to narrow scope.`
//     );
//   }

//   const employees     = [];
//   const errors        = [];
//   const companyTotals = emptyCompanyTotals();
//   const limit         = Math.min(totalUsersMatched, MAX_USERS_IN_REPORT);

//   for (let skip = 0; skip < limit; skip += batchSize) {
//     const batch = await User.find(userFilter)
//       .skip(skip).limit(batchSize)
//       .populate('branches', 'name')
//       .lean();

//     const settled = await Promise.allSettled(
//       batch.map(u => processUserMonth(u, y, m, includeDays))
//     );

//     settled.forEach((result, idx) => {
//       if (result.status === 'fulfilled') {
//         const emp = result.value;
//         employees.push(emp);
//         accumulateIntoCompany(companyTotals, emp.payroll, emp.metrics);
//       } else {
//         const uid = String(batch[idx]._id);
//         const msg = result.reason?.message || String(result.reason);
//         errors.push({ userId: uid, error: msg });
//         console.error(`[buildCompanyMonthReport] ❌ ${uid}`, msg);
//       }
//     });
//   }

//   roundObject(companyTotals);

//   return {
//     period:   { year: y, month: m },
//     branchId: branchId || 'all',
//     totals:   companyTotals,
//     employees,
//     rankings: buildRankings(employees, topLimit),
//     meta: {
//       totalUsersMatched,
//       totalUsersIncluded: employees.length,
//       totalUsersFailed:   errors.length,
//       batchSize,
//       includeDays,
//       generatedAt: new Date()
//     },
//     errors: errors.length ? errors : undefined
//   };
// }

// /* ============================================================
//    📆  buildCompanyYearReport
// ============================================================ */

// /**
//  * Company-wide annual report.
//  * Runs buildCompanyMonthReport for each month of the year
//  * and aggregates into a year-level summary with month breakdown.
//  *
//  * @param {Object}        opts
//  * @param {Number|String} opts.year
//  * @param {String}        [opts.branchId]
//  * @param {Number}        [opts.topLimit=10]
//  * @param {Number}        [opts.batchSize=50]
//  * @param {Boolean}       [opts.includeDays=false]
//  *
//  * @returns {Promise<CompanyYearReport>}
//  *
//  * @example
//  * const r = await buildCompanyYearReport({ year: 2025 });
//  * // r.months[2] → March data
//  * // r.totals    → full-year aggregates
//  * // r.rankings  → top late/committed across the whole year
//  */
// async function buildCompanyYearReport({
//   year,
//   branchId,
//   topLimit    = DEFAULT_TOP_LIMIT,
//   batchSize   = DEFAULT_BATCH_SIZE,
//   includeDays = false
// }) {
//   const y = Number(year);
//   if (!Number.isInteger(y) || y < 2000 || y > 2100) {
//     throw new Error('buildCompanyYearReport: invalid year');
//   }

//   const months         = [];
//   const yearTotals     = emptyCompanyTotals();
//   // Track per-employee annual metrics for year-level rankings
//   const employeeYearMap = new Map(); // userId → { metrics, payroll (summed) }

//   for (let m = 1; m <= 12; m++) {
//     let monthReport;
//     try {
//       monthReport = await buildCompanyMonthReport({
//         year: y, month: m, branchId, topLimit, batchSize, includeDays
//       });
//     } catch (err) {
//       console.error(`[buildCompanyYearReport] ❌ month ${m}:`, err.message);
//       months.push({ month: m, error: err.message });
//       continue;
//     }

//     months.push({
//       month:     m,
//       totals:    monthReport.totals,
//       employees: monthReport.employees.map(e => ({
//         userId:  e.userId,
//         name:    e.name,
//         payroll: e.payroll,
//         metrics: e.metrics
//       }))
//     });

//     // Accumulate into year totals
//     for (const key of Object.keys(yearTotals)) {
//       if (typeof monthReport.totals[key] === 'number') {
//         yearTotals[key] = (yearTotals[key] || 0) + monthReport.totals[key];
//       }
//     }

//     // Accumulate per-employee year metrics
//     for (const emp of monthReport.employees) {
//       if (!employeeYearMap.has(emp.userId)) {
//         employeeYearMap.set(emp.userId, {
//           userId:   emp.userId,
//           name:     emp.name,
//           email:    emp.email,
//           branches: emp.branches,
//           metrics:  emptyAttendanceStats(),
//           payroll: {
//             baseSalary: 0, netSalary: 0,
//             deductions: { absence:0, late:0, earlyLeave:0, transit:0, total:0 },
//             overtime:   { total: 0 },
//             bonus:      { total: 0 },
//             expectedWorkingDays: 0,
//             actualWorkingDays:   0,
//             unpaidDays:          0
//           }
//         });
//       }

//       const entry = employeeYearMap.get(emp.userId);

//       // Merge monthly attendance stats
//       for (const k of Object.keys(entry.metrics)) {
//         entry.metrics[k] = (entry.metrics[k] || 0) + (emp.metrics[k] || 0);
//       }

//       // Merge monthly payroll
//       const ep = entry.payroll;
//       const mp = emp.payroll;
//       ep.baseSalary            += mp.baseSalary;
//       ep.netSalary             += mp.netSalary;
//       ep.deductions.absence    += mp.deductions.absence;
//       ep.deductions.late       += mp.deductions.late;
//       ep.deductions.earlyLeave += mp.deductions.earlyLeave;
//       ep.deductions.transit    += mp.deductions.transit;
//       ep.deductions.total      += mp.deductions.total;
//       ep.overtime.total        += mp.overtime?.total ?? 0;
//       ep.bonus.total           += mp.bonus?.total    ?? 0;
//       ep.expectedWorkingDays   += mp.expectedWorkingDays;
//       ep.actualWorkingDays     += mp.actualWorkingDays;
//       ep.unpaidDays            += mp.unpaidDays;
//     }
//   }

//   roundObject(yearTotals);

//   const yearEmployees = Array.from(employeeYearMap.values());

//   return {
//     period:   { year: y },
//     branchId: branchId || 'all',

//     // Year-level totals
//     totals: yearTotals,

//     // Month-by-month breakdown
//     months,

//     // Per-employee annual summary (for year-level rankings / Excel)
//     employees: yearEmployees,

//     // Year-level rankings (across all 12 months)
//     rankings: buildRankings(yearEmployees, topLimit),

//     meta: {
//       batchSize,
//       includeDays,
//       generatedAt: new Date()
//     }
//   };
// }

// /* ============================================================
//    📤  EXPORTS
// ============================================================ */
// module.exports = {
//   buildCompanyMonthReport,
//   buildCompanyYearReport
// };





//====================================good one========================================

// /**
//  * ============================================================
//  * buildCompanyMonthReport   — company-wide monthly report
//  * buildCompanyYearReport    — company-wide annual report
//  * ============================================================
//  *
//  * PAYROLL RULES:
//  *  • التقرير المالي الجماعي يشمل فقط الموظفين اللي:
//  *    1. currentEmploymentStatus = 'active'
//  *    2. عندهم PayrollRun approved للشهر ده
//  *  • mode='readonly' دايماً — التقارير مش بتعمل recalc
//  *  • Parallel: payroll + attendance في نفس الوقت
//  *  • Parallel: months في year report (max 3)
//  */

// const mongoose = require('mongoose');
// const User = require('../../models/User');
// const PayrollRun = require('../../models/PayrollRun');
// const calcPayrollForUser = require('../calcPayrollForUser');
// const { recalculateMonthForUser } = require('../recalculateMonthForUser');

// const {
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   normalisePayroll,
//   roundObject
// } = require('./reportHelpers');

// /* ============================================================
//    📌 CONSTANTS
// ============================================================ */
// const DEFAULT_BATCH_SIZE  = Number(process.env.REPORT_BATCH_SIZE    || 50);
// const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT     || 10);
// const MAX_USERS_IN_REPORT = Number(process.env.REPORT_MAX_EMPLOYEES || 500);
// const MAX_PARALLEL_MONTHS = 3;

// /* ============================================================
//    🔒  PAYROLL FILTER
//    يرجع Set من userIds اللي عندهم PayrollRun approved للشهر ده
// ============================================================ */
// async function getApprovedPayrollUserIds(year, month) {
//   const runs = await PayrollRun.find({
//     'period.year':  year,
//     'period.month': month,
//     status: 'approved'
//   }).select('user').lean();

//   return new Set(runs.map(r => r.user.toString()));
// }

// /* ============================================================
//    🛠️  HELPERS
// ============================================================ */
// function emptyCompanyTotals() {
//   return {
//     baseSalary: 0, netSalary: 0, totalDeductions: 0,
//     absenceDeduction: 0, lateDeduction: 0, earlyDeduction: 0,
//     transitDeduction: 0, overtimeTotal: 0, bonusTotal: 0,
//     expectedWorkingDays: 0, actualWorkingDays: 0, unpaidDays: 0,
//     workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
//     absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
//     invalidDays: 0, remoteWorkDays: 0, onsiteWorkDays: 0,
//     totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0
//   };
// }

// function accumulateIntoCompany(totals, payroll, attStats) {
//   totals.baseSalary       += payroll.baseSalary;
//   totals.netSalary        += payroll.netSalary;
//   totals.totalDeductions  += payroll.deductions.total;
//   totals.absenceDeduction += payroll.deductions.absence;
//   totals.lateDeduction    += payroll.deductions.late;
//   totals.earlyDeduction   += payroll.deductions.earlyLeave;
//   totals.transitDeduction += payroll.deductions.transit;
//   totals.overtimeTotal    += payroll.overtime?.total ?? 0;
//   totals.bonusTotal       += payroll.bonus?.total    ?? 0;
//   totals.expectedWorkingDays += payroll.expectedWorkingDays;
//   totals.actualWorkingDays   += payroll.actualWorkingDays;
//   totals.unpaidDays          += payroll.unpaidDays;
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

// function buildRankings(employees, topLimit) {
//   const top = (arr, n) => [...arr].slice(0, n);
//   const commitmentScore = e =>
//     e.metrics.workingDays - e.metrics.unpaidLeaveDays
//     - (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60;

//   return {
//     topLate: top(
//       [...employees].sort((a,b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes), topLimit
//     ).map(e => ({ userId: e.userId, name: e.name, totalLateMinutes: e.metrics.totalLateMinutes })),

//     topAbsent: top(
//       [...employees].sort((a,b) => b.metrics.absentDays - a.metrics.absentDays), topLimit
//     ).map(e => ({ userId: e.userId, name: e.name, absentDays: e.metrics.absentDays })),

//     topCommitted: top(
//       [...employees].sort((a,b) => commitmentScore(b) - commitmentScore(a)), topLimit
//     ).map(e => ({
//       userId: e.userId, name: e.name,
//       workingDays: e.metrics.workingDays,
//       score: Number(commitmentScore(e).toFixed(2))
//     })),

//     topOvertime: top(
//       [...employees]
//         .filter(e => (e.payroll.overtime?.total ?? 0) > 0)
//         .sort((a,b) => (b.payroll.overtime?.total ?? 0) - (a.payroll.overtime?.total ?? 0)),
//       topLimit
//     ).map(e => ({ userId: e.userId, name: e.name, overtimeTotal: e.payroll.overtime?.total ?? 0 })),

//     topBonus: top(
//       [...employees]
//         .filter(e => (e.payroll.bonus?.total ?? 0) > 0)
//         .sort((a,b) => (b.payroll.bonus?.total ?? 0) - (a.payroll.bonus?.total ?? 0)),
//       topLimit
//     ).map(e => ({ userId: e.userId, name: e.name, bonusTotal: e.payroll.bonus?.total ?? 0 }))
//   };
// }

// /* ============================================================
//    👤  SINGLE-USER MONTH PROCESSOR
// ============================================================ */
// async function processUserMonth(user, y, m, includeDays) {
//   const uid = String(user._id);

//   // ✅ Payroll + Attendance في نفس الوقت
//   const [rawPayrollResult, monthSummaryResult] = await Promise.allSettled([
//     calcPayrollForUser(user._id, y, m),
//     recalculateMonthForUser(user._id, y, m, { mode: 'readonly' })
//   ]);

//   if (rawPayrollResult.status === 'rejected') {
//     throw Object.assign(
//       new Error(`payroll: ${rawPayrollResult.reason?.message}`),
//       { userId: uid, phase: 'payroll' }
//     );
//   }

//   const payroll   = normalisePayroll(rawPayrollResult.value, y, m);
//   let   attStats  = emptyAttendanceStats();
//   let   monthDays = [];

//   if (monthSummaryResult.status === 'fulfilled') {
//     monthDays = monthSummaryResult.value?.days || [];
//     for (const d of monthDays) accumulateDayIntoStats(attStats, d);
//     attStats.remoteWorkDays = monthDays.filter(
//       d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE'
//     ).length;
//     attStats.onsiteWorkDays = monthDays.filter(
//       d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE'
//     ).length;
//   } else {
//     console.warn(`[companyReport] attendance ${uid} ${y}/${m}:`, monthSummaryResult.reason?.message);
//   }

//   return {
//     userId:   uid,
//     name:     user.name,
//     email:    user.email,
//     branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
//     departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
//     payroll,
//     metrics: attStats,
//     days: includeDays ? monthDays : undefined
//   };
// }

// /* ============================================================
//    📋  USER QUERY + PAYROLL FILTER
// ============================================================ */
// function buildUserFilter(branchId, departmentId) {
//   const filter = { currentEmploymentStatus: 'active', isActive: true };
//   if (branchId     && branchId     !== 'all') filter.branches    = new mongoose.Types.ObjectId(String(branchId));
//   if (departmentId && departmentId !== 'all') filter.departments = new mongoose.Types.ObjectId(String(departmentId));
//   return filter;
// }

// /* ============================================================
//    📅  buildCompanyMonthReport
// ============================================================ */
// async function buildCompanyMonthReport({
//   year, month, branchId, departmentId,
//   topLimit    = DEFAULT_TOP_LIMIT,
//   batchSize   = DEFAULT_BATCH_SIZE,
//   includeDays = false,
//   payrollApprovedOnly = true   // ✅ الافتراضي: approved فقط
// }) {
//   const y = Number(year);
//   const m = Number(month);

//   if (
//     !Number.isInteger(y) || y < 2000 || y > 2100 ||
//     !Number.isInteger(m) || m < 1    || m > 12
//   ) throw new Error('buildCompanyMonthReport: invalid year or month');

//   const userFilter        = buildUserFilter(branchId, departmentId);
//   const totalUsersMatched = await User.countDocuments(userFilter);

//   if (totalUsersMatched > MAX_USERS_IN_REPORT) {
//     console.warn(`[buildCompanyMonthReport] ⚠️ ${totalUsersMatched} users — capped at ${MAX_USERS_IN_REPORT}`);
//   }

//   // ✅ جيب الـ approved payroll users مرة واحدة قبل الـ batches
//   const approvedSet = payrollApprovedOnly
//     ? await getApprovedPayrollUserIds(y, m)
//     : null;

//   const employees     = [];
//   const skipped       = [];   // active لكن مش approved
//   const errors        = [];
//   const companyTotals = emptyCompanyTotals();
//   const limit         = Math.min(totalUsersMatched, MAX_USERS_IN_REPORT);

//   for (let skip = 0; skip < limit; skip += batchSize) {
//     const batch = await User.find(userFilter)
//       .skip(skip).limit(batchSize)
//       .populate('branches',    'name')
//       .populate('departments', 'name')
//       .lean();

//     // ✅ فلتر: شيل الموظفين اللي مش approved (لو payrollApprovedOnly)
//     const eligible = approvedSet
//       ? batch.filter(u => approvedSet.has(u._id.toString()))
//       : batch;

//     // سجّل الـ skipped عشان يظهروا في الـ meta
//     if (approvedSet) {
//       batch
//         .filter(u => !approvedSet.has(u._id.toString()))
//         .forEach(u => skipped.push({ userId: String(u._id), name: u.name, reason: 'payroll_not_approved' }));
//     }

//     const settled = await Promise.allSettled(
//       eligible.map(u => processUserMonth(u, y, m, includeDays))
//     );

//     settled.forEach((result, idx) => {
//       if (result.status === 'fulfilled') {
//         const emp = result.value;
//         employees.push(emp);
//         accumulateIntoCompany(companyTotals, emp.payroll, emp.metrics);
//       } else {
//         const uid = String(eligible[idx]._id);
//         const msg = result.reason?.message || String(result.reason);
//         errors.push({ userId: uid, error: msg });
//         console.error(`[buildCompanyMonthReport] ❌ ${uid}`, msg);
//       }
//     });
//   }

//   roundObject(companyTotals);

//   return {
//     period:   { year: y, month: m },
//     branchId: branchId     || 'all',
//     deptId:   departmentId || 'all',
//     totals:   companyTotals,
//     employees,
//     rankings: buildRankings(employees, topLimit),
//     meta: {
//       totalUsersMatched,
//       totalUsersIncluded:       employees.length,
//       totalUsersSkipped:        skipped.length,
//       totalUsersFailed:         errors.length,
//       payrollApprovedOnly,
//       batchSize,
//       includeDays,
//       generatedAt: new Date()
//     },
//     skipped: skipped.length ? skipped : undefined,
//     errors:  errors.length  ? errors  : undefined
//   };
// }

// /* ============================================================
//    📆  buildCompanyYearReport
// ============================================================ */
// async function buildCompanyYearReport({
//   year, branchId, departmentId,
//   topLimit    = DEFAULT_TOP_LIMIT,
//   batchSize   = DEFAULT_BATCH_SIZE,
//   includeDays = false,
//   payrollApprovedOnly = true
// }) {
//   const y = Number(year);
//   if (!Number.isInteger(y) || y < 2000 || y > 2100) {
//     throw new Error('buildCompanyYearReport: invalid year');
//   }

//   const months          = [];
//   const yearTotals      = emptyCompanyTotals();
//   const employeeYearMap = new Map();
//   const allMonths       = Array.from({ length: 12 }, (_, i) => i + 1);

//   // ✅ Parallel: max 3 months at a time
//   for (let i = 0; i < allMonths.length; i += MAX_PARALLEL_MONTHS) {
//     const monthBatch = allMonths.slice(i, i + MAX_PARALLEL_MONTHS);

//     const settled = await Promise.allSettled(
//       monthBatch.map(m => buildCompanyMonthReport({
//         year: y, month: m, branchId, departmentId,
//         topLimit, batchSize, includeDays, payrollApprovedOnly
//       }))
//     );

//     settled.forEach((result, idx) => {
//       const m = monthBatch[idx];

//       if (result.status === 'rejected') {
//         console.error(`[buildCompanyYearReport] ❌ month ${m}:`, result.reason?.message);
//         months.push({ month: m, error: result.reason?.message });
//         return;
//       }

//       const monthReport = result.value;
//       months.push({
//         month:     m,
//         totals:    monthReport.totals,
//         employees: monthReport.employees.map(e => ({
//           userId: e.userId, name: e.name,
//           payroll: e.payroll, metrics: e.metrics
//         }))
//       });

//       for (const key of Object.keys(yearTotals)) {
//         if (typeof monthReport.totals[key] === 'number') {
//           yearTotals[key] = (yearTotals[key] || 0) + monthReport.totals[key];
//         }
//       }

//       for (const emp of monthReport.employees) {
//         if (!employeeYearMap.has(emp.userId)) {
//           employeeYearMap.set(emp.userId, {
//             userId: emp.userId, name: emp.name,
//             email: emp.email, branches: emp.branches, departments: emp.departments,
//             metrics: emptyAttendanceStats(),
//             payroll: {
//               baseSalary: 0, netSalary: 0,
//               deductions: { absence:0, late:0, earlyLeave:0, transit:0, total:0 },
//               overtime: { total: 0 }, bonus: { total: 0 },
//               expectedWorkingDays: 0, actualWorkingDays: 0, unpaidDays: 0
//             }
//           });
//         }
//         const entry = employeeYearMap.get(emp.userId);
//         for (const k of Object.keys(entry.metrics)) {
//           entry.metrics[k] = (entry.metrics[k] || 0) + (emp.metrics[k] || 0);
//         }
//         const ep = entry.payroll, mp = emp.payroll;
//         ep.baseSalary            += mp.baseSalary;
//         ep.netSalary             += mp.netSalary;
//         ep.deductions.absence    += mp.deductions.absence;
//         ep.deductions.late       += mp.deductions.late;
//         ep.deductions.earlyLeave += mp.deductions.earlyLeave;
//         ep.deductions.transit    += mp.deductions.transit;
//         ep.deductions.total      += mp.deductions.total;
//         ep.overtime.total        += mp.overtime?.total ?? 0;
//         ep.bonus.total           += mp.bonus?.total    ?? 0;
//         ep.expectedWorkingDays   += mp.expectedWorkingDays;
//         ep.actualWorkingDays     += mp.actualWorkingDays;
//         ep.unpaidDays            += mp.unpaidDays;
//       }
//     });
//   }

//   months.sort((a, b) => a.month - b.month);
//   roundObject(yearTotals);

//   return {
//     period:    { year: y },
//     branchId:  branchId     || 'all',
//     deptId:    departmentId || 'all',
//     totals:    yearTotals,
//     months,
//     employees: Array.from(employeeYearMap.values()),
//     rankings:  buildRankings(Array.from(employeeYearMap.values()), topLimit),
//     meta:      { batchSize, includeDays, payrollApprovedOnly, generatedAt: new Date() }
//   };
// }

// module.exports = { buildCompanyMonthReport, buildCompanyYearReport };








// //=========================================================================================================
// /**
//  * helpers/reports/buildCompanyReports.js
//  *
//  * ✅ KEY FIX: بدل calcPayrollForUser (يحسب من أول) — بنجيب PayrollRun المحفوظ مباشرة
//  *    ده بيضمن إن الأرقام في الريبورت exact زي اللي generated/approved في payroll
//  * ✅ pagination: page + limit من الباك مش الفرونت
//  * ✅ scope enforcement: branchId/departmentId filter صارم
//  */

// const mongoose = require('mongoose');
// const User         = require('../../models/User');
// const PayrollRun   = require('../../models/PayrollRun');
// const DailyAttendanceSummary = require('../../models/DailyAttendanceSummary');
// const scopeGuard = require('../../security/scopeGuard');

// const {
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   roundObject,
// } = require('./reportHelpers');

// /* ============================================================
//    CONSTANTS
// ============================================================ */
// const DEFAULT_PAGE_SIZE   = Number(process.env.REPORT_PAGE_SIZE    || 50);
// const MAX_PAGE_SIZE       = Number(process.env.REPORT_MAX_PAGE_SIZE || 200);
// const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT    || 10);
// const MAX_PARALLEL_MONTHS = 3;

// /* ============================================================
//    DATE HELPERS
// ============================================================ */
// function monthStart(y, m) { return new Date(y, m - 1, 1, 0, 0, 0, 0); }
// function monthEnd(y, m)   { return new Date(y, m,     1, 0, 0, 0, 0); }

// /* ============================================================
//    USER FILTER BUILDER  — active only + scope
// ============================================================ */
// function buildUserFilter(branchId, departmentId) {
//   const filter = {
//     currentEmploymentStatus: 'active',
//     //isActive: true,
//   };
//   if (branchId     && branchId     !== 'all')
//     filter.branches    = new mongoose.Types.ObjectId(String(branchId));
//   if (departmentId && departmentId !== 'all')
//     filter.departments = new mongoose.Types.ObjectId(String(departmentId));
//   return filter;
// }

// /* ============================================================
//    ✅ FETCH PAYROLL RUNS FOR A BATCH — single query
//    بدل ما نعمل calcPayrollForUser لكل موظف — نجيب كل الـ PayrollRuns
//    في query واحدة
// ============================================================ */
// async function fetchPayrollRunsForUsers(userIds, year, month, approvedOnly) {
//   const query = {
//     user: { $in: userIds },
//     'period.year':  year,
//     'period.month': month,
//   };
//   if (approvedOnly) query.status = 'approved';
//   // لو مش approved only — بناخد approved أو draft (آخر واحد generated)
//   const runs = await PayrollRun.find(query)
//     .sort({ createdAt: -1 })
//     .lean();

//   // Map: userId → latest run
//   const map = new Map();
//   for (const run of runs) {
//     const uid = run.user.toString();
//     if (!map.has(uid)) map.set(uid, run); // already sorted desc
//   }
//   return map;
// }

// /* ============================================================
//    FETCH ATTENDANCE STATS FOR A BATCH — single query
// ============================================================ */
// async function fetchAttendanceForUsers(userIds, year, month) {
//   const start = monthStart(year, month);
//   const end   = monthEnd(year, month);

//   const days = await DailyAttendanceSummary.find({
//     user: { $in: userIds },
//     date: { $gte: start, $lt: end },
//   }).lean();

//   // Group by userId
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
//     overtime: {
//       total:     run.overtime?.total     ?? 0,
//       breakdown: run.overtime?.breakdown ?? [],
//     },
//     bonus: {
//       total:     run.bonus?.total     ?? 0,
//       breakdown: run.bonus?.breakdown ?? [],
//     },
//     details: {
//       paidLeaveDays:      run.details?.paidLeaveDays      ?? 0,
//       approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0,
//       absences:           run.details?.absences           ?? 0,
//       lateDeductionDays:  run.details?.lateDeductionDays  ?? 0,
//     },
//     generatedAt:  run.generatedAt  || null,
//     approvedAt:   run.approvedAt   || null,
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
//     totals.baseSalary       += payroll.baseSalary;
//     totals.netSalary        += payroll.netSalary;
//     totals.totalDeductions  += payroll.deductions.total;
//     totals.absenceDeduction += payroll.deductions.absence;
//     totals.lateDeduction    += payroll.deductions.late;
//     totals.earlyDeduction   += payroll.deductions.earlyLeave;
//     totals.transitDeduction += payroll.deductions.transit;
//     totals.overtimeTotal    += payroll.overtime?.total    ?? 0;
//     totals.bonusTotal       += payroll.bonus?.total       ?? 0;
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

//   const withPayroll = employees.filter(e => e.payroll);

//   const commitmentScore = e =>
//     e.metrics.workingDays
//     - e.metrics.unpaidLeaveDays
//     - (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60;

//   return {
//     topLate: top(
//       [...employees].sort((a,b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes)
//     ).map(e => ({ userId:e.userId, name:e.name, totalLateMinutes:e.metrics.totalLateMinutes })),

//     topAbsent: top(
//       [...employees].sort((a,b) => b.metrics.absentDays - a.metrics.absentDays)
//     ).map(e => ({ userId:e.userId, name:e.name, absentDays:e.metrics.absentDays })),

//     topCommitted: top(
//       [...employees].sort((a,b) => commitmentScore(b) - commitmentScore(a))
//     ).map(e => ({
//       userId:e.userId, name:e.name,
//       workingDays:e.metrics.workingDays,
//       score: Number(commitmentScore(e).toFixed(2)),
//     })),

//     topOvertime: top(
//       [...withPayroll]
//         .filter(e => (e.payroll.overtime?.total ?? 0) > 0)
//         .sort((a,b) => (b.payroll.overtime?.total ?? 0) - (a.payroll.overtime?.total ?? 0))
//     ).map(e => ({ userId:e.userId, name:e.name, overtimeTotal:e.payroll.overtime?.total ?? 0 })),

//     topBonus: top(
//       [...withPayroll]
//         .filter(e => (e.payroll.bonus?.total ?? 0) > 0)
//         .sort((a,b) => (b.payroll.bonus?.total ?? 0) - (a.payroll.bonus?.total ?? 0))
//     ).map(e => ({ userId:e.userId, name:e.name, bonusTotal:e.payroll.bonus?.total ?? 0 })),
//   };
// }

// /* ============================================================
//    buildCompanyMonthReport
//    params:
//      year, month, branchId?, departmentId?
//      payrollApprovedOnly (default: true)
//      page (default: 1), limit (default: 50)
//      topLimit (default: 10)
// ============================================================ */
// async function buildCompanyMonthReport({
//   year, month,
//   branchId, departmentId,
//   admin,
//   payrollApprovedOnly = true,
//   page      = 1,
//   limit     = DEFAULT_PAGE_SIZE,
//   topLimit  = DEFAULT_TOP_LIMIT,
//   includeDays = false,
// }) {
//   const y = Number(year);
//   const m = Number(month);

//   if (
//     !Number.isInteger(y) || y < 2000 || y > 2100 ||
//     !Number.isInteger(m) || m < 1    || m > 12
//   ) throw new Error('buildCompanyMonthReport: invalid year or month');

//   const pageNum  = Math.max(Number(page)  || 1, 1);
//   const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
//   const skip     = (pageNum - 1) * pageSize;

//   // const userFilter = buildUserFilter(branchId, departmentId);


// let userFilter = buildUserFilter(branchId, departmentId);

// /* ===== enforce admin scope ===== */

// const scopedUserIds = await scopeGuard.getScopedUserIds(admin);

// if (scopedUserIds) {
//   userFilter._id = { $in: scopedUserIds };
// }





//   /* ── 1. Count total active employees matching filter ── */
//   const totalEmployees = await User.countDocuments(userFilter);

//   /* ── 2. Fetch this page of users ───────────────────── */
//   const users = await User.find(userFilter)
//     .sort({ name: 1 })
//     .skip(skip)
//     .limit(pageSize)
//     .populate('branches',    'name')
//     .populate('departments', 'name')
//     .lean();

//   const userIds = users.map(u => u._id);

//    const payrollRuns = await PayrollRun.find({
//   user: { $in: userIds },
//   'period.year': year,
//   'period.month': month
// })
// .select('user status')
// .lean();

// const payrollStatusMap = new Map(
//   payrollRuns.map(r => [r.user.toString(), r.status])
// );
//   /* ── 3. Bulk fetch PayrollRuns + Attendance ─────────
//      ✅ Single query per resource — not per user
//   ─────────────────────────────────────────────────── */
//   const [payrollMap, attendanceMap] = await Promise.all([
//     fetchPayrollRunsForUsers(userIds, y, m, payrollApprovedOnly),
//     fetchAttendanceForUsers(userIds, y, m),
//   ]);

//   /* ── 4. Build employee rows ─────────────────────────── */
//   const employees     = [];
//   const skipped       = [];  // no payroll
//   const companyTotals = emptyCompanyTotals();

//   for (const user of users) {
//     const uid     = user._id.toString();
//     const runRaw  = payrollMap.get(uid);
//     const days    = attendanceMap.get(uid) || [];

//     // Skip if payrollApprovedOnly and no approved payroll
//     if (payrollApprovedOnly && !runRaw) {
//       skipped.push({
//         userId: uid,
//         name:   user.name,
//         reason: 'no_approved_payroll',
//       });
//       continue;
//     }

//     // Attendance stats
//     const attStats = emptyAttendanceStats();
//     for (const d of days) accumulateDayIntoStats(attStats, d);
//     attStats.remoteWorkDays = days.filter(
//       d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE'
//     ).length;
//     attStats.onsiteWorkDays = days.filter(
//       d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE'
//     ).length;
//     roundObject(attStats);

//     const payroll = normaliseStoredPayroll(runRaw);
// const payrollStatus =
//   payrollStatusMap.get(uid) || 'not_generated';


//     const emp = {
//       userId:      uid,
//       name:        user.name,
//       email:       user.email,
//       branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
//       departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
//       payroll,
      
//   payrollStatus,
//    metrics: attStats,

//   ...(includeDays && { days })
//     };

//     employees.push(emp);
//     accumulateIntoCompany(companyTotals, payroll, attStats);
//   }

//   roundObject(companyTotals);

//   return {
//     period:    { year: y, month: m },
//     branchId:  branchId     || 'all',
//     deptId:    departmentId || 'all',
//     totals:    companyTotals,
//     employees,
//     rankings:  buildRankings(employees, topLimit),
//     skipped:   skipped.length ? skipped : undefined,
//     pagination: {
//       page:         pageNum,
//       limit:        pageSize,
//       total:        totalEmployees,
//       totalPages:   Math.ceil(totalEmployees / pageSize),
//       hasMore:      pageNum * pageSize < totalEmployees,
//     },
//     meta: {
//       totalUsersMatched:  totalEmployees,
//       totalUsersIncluded: employees.length,
//       totalUsersSkipped:  skipped.length,
//       payrollApprovedOnly,
//       includeDays,
//       generatedAt: new Date(),
//     },
//   };
// }

// /* ============================================================
//    buildCompanyYearReport
//    ✅ نفس المنطق — يجيب PayrollRuns المحفوظة لكل شهر
// ============================================================ */
// async function buildCompanyYearReport({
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

//   const allMonths = Array.from({ length: 12 }, (_, i) => i + 1);
//   const months        = [];
//   const yearTotals    = emptyCompanyTotals();
//   const empYearMap    = new Map();  // userId → accumulated

//   /* ── Process months in parallel batches of 3 ── */
//   for (let i = 0; i < allMonths.length; i += MAX_PARALLEL_MONTHS) {
//     const batch = allMonths.slice(i, i + MAX_PARALLEL_MONTHS);

//     const settled = await Promise.allSettled(
//       batch.map(m => buildCompanyMonthReport({
//         year: y, month: m,
//         branchId, departmentId,
//         admin,
//         payrollApprovedOnly,
//         page: 1, limit: 9999,  // year report: جيب كل الموظفين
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
//       months.push({
//         month:    m,
//         totals:   monthReport.totals,
//         skipped:  monthReport.skipped,
//         meta:     monthReport.meta,
//       });

//       // Accumulate year totals
//       for (const key of Object.keys(yearTotals)) {
//         if (typeof monthReport.totals[key] === 'number') {
//           yearTotals[key] = (yearTotals[key] || 0) + monthReport.totals[key];
//         }
//       }

//       // Accumulate per-employee year data
//       for (const emp of monthReport.employees) {
//         if (!empYearMap.has(emp.userId)) {
//           empYearMap.set(emp.userId, {
//             userId:      emp.userId,
//             name:        emp.name,
//             email:       emp.email,
//             branches:    emp.branches,
//             departments: emp.departments,
//             metrics: emptyAttendanceStats(),
//             payroll: {
//               baseSalary: 0, netSalary: 0,
//               deductions: { absence:0, late:0, earlyLeave:0, transit:0, total:0 },
//               overtime:   { total: 0 },
//               bonus:      { total: 0 },
//               expectedWorkingDays: 0,
//               actualWorkingDays:   0,
//             },
//           });
//         }

//         const entry = empYearMap.get(emp.userId);

//         // Accumulate metrics
//         for (const k of Object.keys(entry.metrics)) {
//           entry.metrics[k] = (entry.metrics[k] || 0) + (emp.metrics[k] || 0);
//         }

//         // Accumulate payroll (only if run exists)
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

//   // Apply page/limit on the year employees list
//   const pageNum  = Math.max(Number(page)  || 1, 1);
//   const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
//   const pagedEmps = allEmployees.slice((pageNum-1)*pageSize, pageNum*pageSize);

//   return {
//     period:   { year: y },
//     branchId: branchId     || 'all',
//     deptId:   departmentId || 'all',
//     totals:   yearTotals,
//     months,
//     employees: pagedEmps,
//     rankings:  buildRankings(allEmployees, topLimit),
//     pagination: {
//       page:       pageNum,
//       limit:      pageSize,
//       total:      allEmployees.length,
//       totalPages: Math.ceil(allEmployees.length / pageSize),
//       hasMore:    pageNum * pageSize < allEmployees.length,
//     },
//     meta: {
//       payrollApprovedOnly,
//       includeDays,
//       generatedAt: new Date(),
//     },
//   };
// }

// module.exports = { buildCompanyMonthReport, buildCompanyYearReport };

//-------------------------------------------------------------------------------------------------------------







/* ============================================================
   helpers/reports/buildCompanyReports.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const User                   = require('../../models/User');
const PayrollRun             = require('../../models/PayrollRun');
const DailyAttendanceSummary = require('../../models/DailyAttendanceSummary');
const scopeGuard             = require('../../security/scopeGuard');

const { emptyAttendanceStats, accumulateDayIntoStats, roundObject } = require('./reportHelpers');

const DEFAULT_PAGE_SIZE   = Number(process.env.REPORT_PAGE_SIZE    || 50);
const MAX_PAGE_SIZE       = Number(process.env.REPORT_MAX_PAGE_SIZE || 200);
const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT    || 10);
const MAX_PARALLEL_MONTHS = 3;

/* ============================================================
   DATE HELPERS
============================================================ */
function monthStart(y, m) { return new Date(y, m - 1, 1, 0, 0, 0, 0); }
function monthEnd(y, m)   { return new Date(y, m,     1, 0, 0, 0, 0); }

/* ============================================================
   USER FILTER BUILDER
============================================================ */
function buildUserFilter(branchId, departmentId, tenantId) {
  const filter = { currentEmploymentStatus: 'active' };
  // ✅ tenantId في الـ filter
  if (tenantId) filter.tenantId = tenantId;
  if (branchId     && branchId     !== 'all') filter.branches    = new mongoose.Types.ObjectId(String(branchId));
  if (departmentId && departmentId !== 'all') filter.departments = new mongoose.Types.ObjectId(String(departmentId));
  return filter;
}

/* ============================================================
   FETCH PAYROLL RUNS — single query
   ✅ tenantId في الـ PayrollRun query
============================================================ */
async function fetchPayrollRunsForUsers(userIds, year, month, approvedOnly, tenantId) {
  const query = {
    user:           { $in: userIds },
    'period.year':  year,
    'period.month': month,
  };
  if (approvedOnly) query.status = 'approved';
  // ✅ tenantId في الـ query
  if (tenantId) query.tenantId = tenantId;

  const runs = await PayrollRun.find(query).sort({ createdAt: -1 }).lean();

  const map = new Map();
  for (const run of runs) {
    const uid = run.user.toString();
    if (!map.has(uid)) map.set(uid, run);
  }
  return map;
}

/* ============================================================
   FETCH ATTENDANCE STATS — single query
   ✅ tenantId في الـ DailyAttendanceSummary query
============================================================ */
async function fetchAttendanceForUsers(userIds, year, month, tenantId) {
  const start = monthStart(year, month);
  const end   = monthEnd(year, month);

  const query = { user: { $in: userIds }, date: { $gte: start, $lt: end } };
  // ✅ tenantId في الـ query
  if (tenantId) query.tenantId = tenantId;

  const days = await DailyAttendanceSummary.find(query).lean();

  const map = new Map();
  for (const day of days) {
    const uid = day.user.toString();
    if (!map.has(uid)) map.set(uid, []);
    map.get(uid).push(day);
  }
  return map;
}

/* ============================================================
   NORMALISE PayrollRun → report shape
============================================================ */
function normaliseStoredPayroll(run) {
  if (!run) return null;
  return {
    id:     String(run._id),
    status: run.status || 'draft',
    baseSalary:          run.baseSalary          ?? 0,
    dailySalary:         run.dailySalary         ?? 0,
    hourlySalary:        run.hourlySalary        ?? 0,
    netSalary:           run.netSalary           ?? 0,
    expectedWorkingDays: run.expectedWorkingDays ?? 0,
    actualWorkingDays:   run.actualWorkingDays   ?? 0,
    deductions: {
      absence:    run.deductions?.absence    ?? 0,
      late:       run.deductions?.late       ?? 0,
      earlyLeave: run.deductions?.earlyLeave ?? 0,
      transit:    run.deductions?.transit    ?? 0,
      total:      run.deductions?.total      ?? 0,
    },
    overtime: { total: run.overtime?.total ?? 0, breakdown: run.overtime?.breakdown ?? [] },
    bonus:    { total: run.bonus?.total    ?? 0, breakdown: run.bonus?.breakdown    ?? [] },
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

/* ============================================================
   COMPANY TOTALS
============================================================ */
function emptyCompanyTotals() {
  return {
    baseSalary: 0, netSalary: 0, totalDeductions: 0,
    absenceDeduction: 0, lateDeduction: 0, earlyDeduction: 0,
    transitDeduction: 0, overtimeTotal: 0, bonusTotal: 0,
    expectedWorkingDays: 0, actualWorkingDays: 0,
    workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
    absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
    invalidDays: 0, remoteWorkDays: 0, onsiteWorkDays: 0,
    totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
    totalTransitDeductionMinutes: 0,
    totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0,
  };
}

function accumulateIntoCompany(totals, payroll, attStats) {
  if (payroll) {
    totals.baseSalary          += payroll.baseSalary;
    totals.netSalary           += payroll.netSalary;
    totals.totalDeductions     += payroll.deductions.total;
    totals.absenceDeduction    += payroll.deductions.absence;
    totals.lateDeduction       += payroll.deductions.late;
    totals.earlyDeduction      += payroll.deductions.earlyLeave;
    totals.transitDeduction    += payroll.deductions.transit;
    totals.overtimeTotal       += payroll.overtime?.total ?? 0;
    totals.bonusTotal          += payroll.bonus?.total    ?? 0;
    totals.expectedWorkingDays += payroll.expectedWorkingDays;
    totals.actualWorkingDays   += payroll.actualWorkingDays;
  }
  totals.workingDays     += attStats.workingDays;
  totals.paidLeaveDays   += attStats.paidLeaveDays;
  totals.unpaidLeaveDays += attStats.unpaidLeaveDays;
  totals.absentDays      += attStats.absentDays;
  totals.holidayDays     += attStats.holidayDays;
  totals.nonWorkingDays  += attStats.nonWorkingDays;
  totals.invalidDays     += attStats.invalidDays;
  totals.remoteWorkDays  += attStats.remoteWorkDays;
  totals.onsiteWorkDays  += attStats.onsiteWorkDays;
  totals.totalLateMinutes             += attStats.totalLateMinutes;
  totals.totalEarlyLeaveMinutes       += attStats.totalEarlyLeaveMinutes;
  totals.totalTransitDeductionMinutes += attStats.totalTransitDeductionMinutes;
  totals.totalEarlyArrivalMinutes     += attStats.totalEarlyArrivalMinutes;
  totals.totalLateDepartureMinutes    += attStats.totalLateDepartureMinutes;
}

/* ============================================================
   RANKINGS
============================================================ */
function buildRankings(employees, topLimit) {
  const top = arr => [...arr].slice(0, topLimit);
  const withPayroll    = employees.filter(e => e.payroll);
  const commitmentScore = e =>
    e.metrics.workingDays - e.metrics.unpaidLeaveDays -
    (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60;

  return {
    topLate: top([...employees].sort((a,b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes))
      .map(e => ({ userId:e.userId, name:e.name, totalLateMinutes:e.metrics.totalLateMinutes })),
    topAbsent: top([...employees].sort((a,b) => b.metrics.absentDays - a.metrics.absentDays))
      .map(e => ({ userId:e.userId, name:e.name, absentDays:e.metrics.absentDays })),
    topCommitted: top([...employees].sort((a,b) => commitmentScore(b) - commitmentScore(a)))
      .map(e => ({ userId:e.userId, name:e.name, workingDays:e.metrics.workingDays, score:Number(commitmentScore(e).toFixed(2)) })),
    topOvertime: top([...withPayroll].filter(e => (e.payroll.overtime?.total ?? 0) > 0).sort((a,b) => (b.payroll.overtime?.total??0) - (a.payroll.overtime?.total??0)))
      .map(e => ({ userId:e.userId, name:e.name, overtimeTotal:e.payroll.overtime?.total ?? 0 })),
    topBonus: top([...withPayroll].filter(e => (e.payroll.bonus?.total ?? 0) > 0).sort((a,b) => (b.payroll.bonus?.total??0) - (a.payroll.bonus?.total??0)))
      .map(e => ({ userId:e.userId, name:e.name, bonusTotal:e.payroll.bonus?.total ?? 0 })),
  };
}

/* ============================================================
   buildCompanyMonthReport
   ✅ tenantId parameter مضاف
============================================================ */
async function buildCompanyMonthReport({
  tenantId,
  year, month,
  branchId, departmentId,
  admin,
  payrollApprovedOnly = true,
  page     = 1,
  limit    = DEFAULT_PAGE_SIZE,
  topLimit = DEFAULT_TOP_LIMIT,
  includeDays = false,
}) {
  const y = Number(year), m = Number(month);
  if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12)
    throw new Error('buildCompanyMonthReport: invalid year or month');

  const pageNum  = Math.max(Number(page)  || 1, 1);
  const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  const skip     = (pageNum - 1) * pageSize;

  // ✅ tenantId في الـ user filter
  let userFilter = buildUserFilter(branchId, departmentId, tenantId);

  const scopedUserIds = await scopeGuard.getScopedUserIds(admin);
  if (scopedUserIds) userFilter._id = { $in: scopedUserIds };

  const totalEmployees = await User.countDocuments(userFilter);

  const users = await User.find(userFilter)
    .sort({ name: 1 }).skip(skip).limit(pageSize)
    .populate('branches', 'name').populate('departments', 'name').lean();

  const userIds = users.map(u => u._id);

  // ✅ tenantId في الـ PayrollRun status query
  const payrollStatusQuery = {
    user:           { $in: userIds },
    'period.year':  year,
    'period.month': month,
  };
  if (tenantId) payrollStatusQuery.tenantId = tenantId;

  const payrollRuns = await PayrollRun.find(payrollStatusQuery).select('user status').lean();
  const payrollStatusMap = new Map(payrollRuns.map(r => [r.user.toString(), r.status]));

  // ✅ tenantId ممرر لكل الـ fetch functions
  const [payrollMap, attendanceMap] = await Promise.all([
    fetchPayrollRunsForUsers(userIds, y, m, payrollApprovedOnly, tenantId),
    fetchAttendanceForUsers(userIds, y, m, tenantId),
  ]);

  const employees     = [];
  const skipped       = [];
  const companyTotals = emptyCompanyTotals();

  for (const user of users) {
    const uid    = user._id.toString();
    const runRaw = payrollMap.get(uid);
    const days   = attendanceMap.get(uid) || [];

    if (payrollApprovedOnly && !runRaw) {
      skipped.push({ userId: uid, name: user.name, reason: 'no_approved_payroll' });
      continue;
    }

    const attStats = emptyAttendanceStats();
    for (const d of days) accumulateDayIntoStats(attStats, d);
    attStats.remoteWorkDays = days.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
    attStats.onsiteWorkDays = days.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
    roundObject(attStats);

    const payroll       = normaliseStoredPayroll(runRaw);
    const payrollStatus = payrollStatusMap.get(uid) || 'not_generated';

    employees.push({
      userId:      uid,
      name:        user.name,
      email:       user.email,
      branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
      departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
      payroll, payrollStatus, metrics: attStats,
      ...(includeDays && { days }),
    });

    accumulateIntoCompany(companyTotals, payroll, attStats);
  }

  roundObject(companyTotals);

  return {
    period:   { year: y, month: m },
    branchId: branchId     || 'all',
    deptId:   departmentId || 'all',
    totals:   companyTotals,
    employees,
    rankings: buildRankings(employees, topLimit),
    skipped:  skipped.length ? skipped : undefined,
    pagination: {
      page: pageNum, limit: pageSize, total: totalEmployees,
      totalPages: Math.ceil(totalEmployees / pageSize),
      hasMore:    pageNum * pageSize < totalEmployees,
    },
    meta: {
      totalUsersMatched:  totalEmployees,
      totalUsersIncluded: employees.length,
      totalUsersSkipped:  skipped.length,
      payrollApprovedOnly, includeDays,
      generatedAt: new Date(),
    },
  };
}

/* ============================================================
   buildCompanyYearReport
   ✅ tenantId ممرر لكل الـ month reports
============================================================ */
async function buildCompanyYearReport({
  tenantId,
  year, branchId, departmentId,
  admin,
  payrollApprovedOnly = true,
  topLimit  = DEFAULT_TOP_LIMIT,
  page      = 1,
  limit     = DEFAULT_PAGE_SIZE,
  includeDays = false,
}) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 2000 || y > 2100)
    throw new Error('buildCompanyYearReport: invalid year');

  const allMonths  = Array.from({ length: 12 }, (_, i) => i + 1);
  const months     = [];
  const yearTotals = emptyCompanyTotals();
  const empYearMap = new Map();

  for (let i = 0; i < allMonths.length; i += MAX_PARALLEL_MONTHS) {
    const batch = allMonths.slice(i, i + MAX_PARALLEL_MONTHS);

    const settled = await Promise.allSettled(
      // ✅ tenantId ممرر لكل month report
      batch.map(m => buildCompanyMonthReport({
        tenantId,
        year: y, month: m,
        branchId, departmentId, admin,
        payrollApprovedOnly,
        page: 1, limit: 9999,
        topLimit, includeDays,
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
      months.push({ month: m, totals: monthReport.totals, skipped: monthReport.skipped, meta: monthReport.meta });

      for (const key of Object.keys(yearTotals)) {
        if (typeof monthReport.totals[key] === 'number')
          yearTotals[key] = (yearTotals[key] || 0) + monthReport.totals[key];
      }

      for (const emp of monthReport.employees) {
        if (!empYearMap.has(emp.userId)) {
          empYearMap.set(emp.userId, {
            userId: emp.userId, name: emp.name, email: emp.email,
            branches: emp.branches, departments: emp.departments,
            metrics: emptyAttendanceStats(),
            payroll: { baseSalary:0, netSalary:0, deductions:{absence:0,late:0,earlyLeave:0,transit:0,total:0}, overtime:{total:0}, bonus:{total:0}, expectedWorkingDays:0, actualWorkingDays:0 },
          });
        }

        const entry = empYearMap.get(emp.userId);
        for (const k of Object.keys(entry.metrics))
          entry.metrics[k] = (entry.metrics[k] || 0) + (emp.metrics[k] || 0);

        if (emp.payroll) {
          const ep = entry.payroll, mp = emp.payroll;
          ep.baseSalary            += mp.baseSalary;
          ep.netSalary             += mp.netSalary;
          ep.deductions.absence    += mp.deductions.absence;
          ep.deductions.late       += mp.deductions.late;
          ep.deductions.earlyLeave += mp.deductions.earlyLeave;
          ep.deductions.transit    += mp.deductions.transit;
          ep.deductions.total      += mp.deductions.total;
          ep.overtime.total        += mp.overtime?.total ?? 0;
          ep.bonus.total           += mp.bonus?.total    ?? 0;
          ep.expectedWorkingDays   += mp.expectedWorkingDays;
          ep.actualWorkingDays     += mp.actualWorkingDays;
        }
      }
    });
  }

  months.sort((a, b) => a.month - b.month);
  roundObject(yearTotals);

  const allEmployees = Array.from(empYearMap.values());
  const pageNum  = Math.max(Number(page)  || 1, 1);
  const pageSize = Math.min(Number(limit) || DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
  const pagedEmps = allEmployees.slice((pageNum-1)*pageSize, pageNum*pageSize);

  return {
    period:   { year: y },
    branchId: branchId     || 'all',
    deptId:   departmentId || 'all',
    totals:   yearTotals,
    months, employees: pagedEmps,
    rankings: buildRankings(allEmployees, topLimit),
    pagination: {
      page: pageNum, limit: pageSize, total: allEmployees.length,
      totalPages: Math.ceil(allEmployees.length / pageSize),
      hasMore:    pageNum * pageSize < allEmployees.length,
    },
    meta: { payrollApprovedOnly, includeDays, generatedAt: new Date() },
  };
}

module.exports = { buildCompanyMonthReport, buildCompanyYearReport };