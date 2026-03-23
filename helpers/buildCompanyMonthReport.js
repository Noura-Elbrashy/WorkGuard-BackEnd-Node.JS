//no need




// helpers/buildCompanyMonthReport.js

// const mongoose = require('mongoose');
// const User = require('../models/User');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');

// const MAX_USERS_IN_REPORT = Number(process.env.REPORT_MAX_EMPLOYEES || 200);
// const DEFAULT_TOP_LIMIT = 10;

// /**
//  * 📊 buildCompanyMonthReport
//  *
//  * تقرير شهري مجمّع على مستوى:
//  *  - كل الموظفين أو فرع معيّن
//  *  - يستخدم:
//  *      - calcPayrollForUser → فلوس / خصومات
//  *      - recalculateMonthForUser → تصنيف الأيام (working / leave / absent...)
//  *
//  * @param {Object} opts
//  * @param {Number|String} opts.year    - السنة (مثلاً 2025)
//  * @param {Number|String} opts.month   - الشهر 1-12
//  * @param {String} [opts.branchId]     - اختيار فرع معيّن (id) أو all
//  * @param {Number} [opts.topLimit=10]  - عدد الناس في Top 10 / Top N
//  */
// async function buildCompanyMonthReport({
//   year,
//   month,
//   branchId,
//   topLimit = DEFAULT_TOP_LIMIT,
//   batchSize = 200, 
// }) {
//   const y = Number(year);
//   const m = Number(month);

//   if (!Number.isInteger(y) || y < 1970 || !Number.isInteger(m) || m < 1 || m > 12) {
//     throw new Error('Invalid year or month in buildCompanyMonthReport');
//   }

//   const userFilter = { isActive: { $ne: false } };
//   if (branchId && branchId !== 'all') {
//     userFilter.branches = new mongoose.Types.ObjectId(branchId);
//   }

//   const totalUsersMatched = await User.countDocuments(userFilter);

//   const employees = [];

//   const companyTotals = {
//     baseSalary: 0,
//     netSalary: 0,
//     totalDeductions: 0,
//     absenceDeduction: 0,
//     lateDeduction: 0,
//     earlyDeduction: 0,
//     transitDeduction: 0,

//     expectedWorkingDays: 0,
//     actualWorkingDays: 0,
//     unpaidDays: 0,

//     workingDays: 0,
//     paidLeaveDays: 0,
//     unpaidLeaveDays: 0,
//     absentDays: 0,
//     offDays: 0,
//     invalidDays: 0,

//     totalLateMinutes: 0,
//     totalEarlyMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//   };

//   // 🔁 Pagination loop
//   for (let skip = 0; skip < totalUsersMatched; skip += batchSize) {
//     const usersBatch = await User.find(userFilter)
//       .skip(skip)
//       .limit(batchSize)
//       .populate('branches', 'name')
//       .lean();

//     for (const user of usersBatch) {
//       let payroll;
//       let monthSummary;

//       try {
//         payroll = await calcPayrollForUser(user._id, y, m);
//       } catch {
//         continue;
//       }

//       try {
//         monthSummary = await recalculateMonthForUser(user._id, y, m);
//       } catch {
//         monthSummary = null;
//       }

//       const totalLateMinutes = payroll.details?.totalLateMinutes || 0;
//       const totalEarlyMinutes = payroll.details?.totalEarlyMinutes || 0;
//       const totalTransitDeductionMinutes = payroll.details?.totalTransitDeductionMinutes || 0;

//       const msTotals = monthSummary?.totals || {};
//       const workingDays = msTotals.workingDays || 0;
//       const paidLeaveDays = msTotals.paidLeaveDays || 0;
//       const unpaidLeaveDays = msTotals.unpaidLeaveDays || 0;
//       const absentDays = msTotals.absentDays || 0;
//       const offDays = msTotals.offDays || 0;
//       const invalidDays = msTotals.invalidDays || 0;

//       const employeeRow = {
//         userId: user._id.toString(),
//         name: user.name,
//         email: user.email,
//         branches: (user.branches || []).map((b) => ({
//           id: b._id,
//           name: b.name,
//         })),
//         payroll,
//         monthSummary,
//         metrics: {
//           totalLateMinutes,
//           totalEarlyMinutes,
//           totalTransitDeductionMinutes,
//           workingDays,
//           paidLeaveDays,
//           unpaidLeaveDays,
//           absentDays,
//           offDays,
//           invalidDays,
//         },
//       };

//       employees.push(employeeRow);

//       // company totals
//       companyTotals.baseSalary += payroll.baseSalary || 0;
//       companyTotals.netSalary += payroll.netSalary || 0;
//       companyTotals.totalDeductions += payroll.totalDeductions || 0;
//       companyTotals.absenceDeduction += payroll.absenceDeduction || 0;
//       companyTotals.lateDeduction += payroll.lateDeduction || 0;
//       companyTotals.earlyDeduction += payroll.earlyDeduction || 0;
//       companyTotals.transitDeduction += payroll.transitDeduction || 0;

//       companyTotals.expectedWorkingDays += payroll.expectedWorkingDays || 0;
//       companyTotals.actualWorkingDays += payroll.actualWorkingDays || 0;
//       companyTotals.unpaidDays += payroll.payrollUnpaidDays || 0;

//       companyTotals.workingDays += workingDays;
//       companyTotals.paidLeaveDays += paidLeaveDays;
//       companyTotals.unpaidLeaveDays += unpaidLeaveDays;
//       companyTotals.absentDays += absentDays;
//       companyTotals.offDays += offDays;
//       companyTotals.invalidDays += invalidDays;

//       companyTotals.totalLateMinutes += totalLateMinutes;
//       companyTotals.totalEarlyMinutes += totalEarlyMinutes;
//       companyTotals.totalTransitDeductionMinutes += totalTransitDeductionMinutes;
//     }
//   }

//   // Top Late
//   const topLate = [...employees]
//     .sort((a, b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes)
//     .slice(0, topLimit);

//   // Top Committed
//   const topCommitted = [...employees]
//     .sort((a, b) => {
//       const scoreA =
//         a.metrics.workingDays -
//         a.metrics.unpaidLeaveDays -
//         (a.metrics.totalLateMinutes + a.metrics.totalEarlyMinutes) / 60;

//       const scoreB =
//         b.metrics.workingDays -
//         b.metrics.unpaidLeaveDays -
//         (b.metrics.totalLateMinutes + b.metrics.totalEarlyMinutes) / 60;

//       return scoreB - scoreA;
//     })
//     .slice(0, topLimit);

//   return {
//     period: { year: y, month: m },
//     branchId: branchId || 'all',
//     totals: companyTotals,
//     employees,
//     meta: {
//       totalUsersMatched,
//       totalUsersIncluded: employees.length,
//       batchSize,
//     },
//     topLate,
//     topCommitted,
//   };
// }


// module.exports = buildCompanyMonthReport;


'use strict';

/**
 * ============================================================
 * buildCompanyMonthReport
 * ============================================================
 *
 * Company-wide monthly attendance + payroll report.
 *
 * SOURCE OF TRUTH:
 *   DailyAttendanceSummary  (via recalculateMonthForUser – readonly)
 *   calcPayrollForUser      (salary / deductions)
 *
 * Design rules:
 *  • recalculateMonthForUser is called with mode='readonly'
 *    → Reports NEVER trigger recalculation.
 *    → Use recalculateMonthForAllUsers({ mode:'smart' }) in cron first.
 *  • Users are processed in configurable batches.
 *  • All field names match calcPayrollForUser's current output shape.
 */

const mongoose = require('mongoose');
const User     = require('../models/User');
const calcPayrollForUser              = require('../helpers/calcPayrollForUser');
const { recalculateMonthForUser }     = require('../helpers/recalculateMonthForUser');

/* ============================================================
   📌 CONSTANTS
============================================================ */

const DEFAULT_BATCH_SIZE  = Number(process.env.REPORT_BATCH_SIZE   || 50);
const DEFAULT_TOP_LIMIT   = Number(process.env.REPORT_TOP_LIMIT    || 10);
const MAX_USERS_IN_REPORT = Number(process.env.REPORT_MAX_EMPLOYEES || 500);

/* ============================================================
   🛠️  HELPERS
============================================================ */

/** Zero-filled company totals object */
function emptyCompanyTotals() {
  return {
    // Salary
    baseSalary:       0,
    netSalary:        0,
    totalDeductions:  0,
    absenceDeduction: 0,
    lateDeduction:    0,
    earlyDeduction:   0,
    transitDeduction: 0,
    overtimeTotal:    0,
    bonusTotal:       0,

    // Working days
    expectedWorkingDays: 0,
    actualWorkingDays:   0,
    unpaidDays:          0,

    // Day classification (decisionType = source of truth)
    workingDays:     0,
    paidLeaveDays:   0,
    unpaidLeaveDays: 0,
    absentDays:      0,
    holidayDays:     0,
    nonWorkingDays:  0,
    invalidDays:     0,
    remoteWorkDays:  0,
    onsiteWorkDays:  0,

    // Deduction minutes
    totalLateMinutes:             0,
    totalEarlyLeaveMinutes:       0,
    totalTransitDeductionMinutes: 0,
    totalEarlyArrivalMinutes:     0,
    totalLateDepartureMinutes:    0
  };
}

/**
 * Build per-employee metrics from monthSummary.totals.
 * SOURCE OF TRUTH = decisionType (mirrors recalculateMonthForUser).
 */
function buildEmployeeMetrics(monthSummary) {
  const t = monthSummary?.totals || {};
  const days = monthSummary?.days || [];

  let remoteWorkDays = 0;
  let onsiteWorkDays = 0;

  for (const d of days) {
    if (d.decisionType !== 'WORKING_DAY') continue;
    if (d.workMode === 'REMOTE') remoteWorkDays++;
    else onsiteWorkDays++;
  }

  return {
    workingDays:     t.workingDays     || 0,
    paidLeaveDays:   t.paidLeaveDays   || 0,
    unpaidLeaveDays: t.unpaidLeaveDays || 0,
    absentDays:      t.absentDays      || 0,
    holidayDays:     t.holidayDays     || 0,
    nonWorkingDays:  t.nonWorkingDays  || 0,
    invalidDays:     t.invalidDays     || 0,
    remoteWorkDays,
    onsiteWorkDays,

    totalLateMinutes:             t.totalLateMinutes             || 0,
    totalEarlyLeaveMinutes:       t.totalEarlyLeaveMinutes       || 0,
    totalTransitDeductionMinutes: t.totalTransitDeductionMinutes || 0,
    totalEarlyArrivalMinutes:     t.totalEarlyArrivalMinutes     || 0,
    totalLateDepartureMinutes:    t.totalLateDepartureMinutes    || 0
  };
}

/**
 * Normalise payroll output → consistent field names regardless of
 * whether calcPayrollForUser returns old-shape or new-shape.
 */
function normalisePayroll(p) {
  return {
    baseSalary:       Number(p.baseSalary  || 0),
    netSalary:        Number(p.netSalary   || 0),

    deductions: {
      absence:    p.deductions?.absence    ?? p.absenceDeduction  ?? 0,
      late:       p.deductions?.late       ?? p.lateDeduction      ?? 0,
      earlyLeave: p.deductions?.earlyLeave ?? p.earlyDeduction     ?? 0,
      transit:    p.deductions?.transit    ?? p.transitDeduction   ?? 0,
      total:      p.deductions?.total      ?? p.totalDeductions    ?? 0
    },

    overtimeTotal: p.overtime?.total ?? 0,
    bonusTotal:    p.bonus?.total    ?? 0,

    expectedWorkingDays: p.expectedWorkingDays || 0,
    actualWorkingDays:   p.actualWorkingDays   || 0,
    unpaidDays:          p.details?.approvedUnpaidDays ?? p.payrollUnpaidDays ?? 0
  };
}

/* ============================================================
   📊  ACCUMULATE into companyTotals
============================================================ */

function accumulateTotals(totals, payroll, metrics) {
  totals.baseSalary       += payroll.baseSalary;
  totals.netSalary        += payroll.netSalary;
  totals.totalDeductions  += payroll.deductions.total;
  totals.absenceDeduction += payroll.deductions.absence;
  totals.lateDeduction    += payroll.deductions.late;
  totals.earlyDeduction   += payroll.deductions.earlyLeave;
  totals.transitDeduction += payroll.deductions.transit;
  totals.overtimeTotal    += payroll.overtimeTotal;
  totals.bonusTotal       += payroll.bonusTotal;

  totals.expectedWorkingDays += payroll.expectedWorkingDays;
  totals.actualWorkingDays   += payroll.actualWorkingDays;
  totals.unpaidDays          += payroll.unpaidDays;

  totals.workingDays     += metrics.workingDays;
  totals.paidLeaveDays   += metrics.paidLeaveDays;
  totals.unpaidLeaveDays += metrics.unpaidLeaveDays;
  totals.absentDays      += metrics.absentDays;
  totals.holidayDays     += metrics.holidayDays;
  totals.nonWorkingDays  += metrics.nonWorkingDays;
  totals.invalidDays     += metrics.invalidDays;
  totals.remoteWorkDays  += metrics.remoteWorkDays;
  totals.onsiteWorkDays  += metrics.onsiteWorkDays;

  totals.totalLateMinutes             += metrics.totalLateMinutes;
  totals.totalEarlyLeaveMinutes       += metrics.totalEarlyLeaveMinutes;
  totals.totalTransitDeductionMinutes += metrics.totalTransitDeductionMinutes;
  totals.totalEarlyArrivalMinutes     += metrics.totalEarlyArrivalMinutes;
  totals.totalLateDepartureMinutes    += metrics.totalLateDepartureMinutes;
}

/* ============================================================
   🏆  RANKINGS
============================================================ */

function buildRankings(employees, topLimit) {
  // Most late
  const topLate = [...employees]
    .sort((a, b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes)
    .slice(0, topLimit)
    .map(e => ({
      userId:          e.userId,
      name:            e.name,
      totalLateMinutes: e.metrics.totalLateMinutes
    }));

  // Most absent
  const topAbsent = [...employees]
    .sort((a, b) => b.metrics.absentDays - a.metrics.absentDays)
    .slice(0, topLimit)
    .map(e => ({
      userId:     e.userId,
      name:       e.name,
      absentDays: e.metrics.absentDays
    }));

  // Most committed (working days – unpaid – (late+early)/60)
  const topCommitted = [...employees]
    .sort((a, b) => {
      const score = e =>
        e.metrics.workingDays
        - e.metrics.unpaidLeaveDays
        - (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60;
      return score(b) - score(a);
    })
    .slice(0, topLimit)
    .map(e => ({
      userId:      e.userId,
      name:        e.name,
      workingDays: e.metrics.workingDays,
      score: Number((
        e.metrics.workingDays
        - e.metrics.unpaidLeaveDays
        - (e.metrics.totalLateMinutes + e.metrics.totalEarlyLeaveMinutes) / 60
      ).toFixed(2))
    }));

  // Top overtime earners
  const topOvertime = [...employees]
    .sort((a, b) => b.payroll.overtimeTotal - a.payroll.overtimeTotal)
    .filter(e => e.payroll.overtimeTotal > 0)
    .slice(0, topLimit)
    .map(e => ({
      userId:        e.userId,
      name:          e.name,
      overtimeTotal: e.payroll.overtimeTotal
    }));

  return { topLate, topAbsent, topCommitted, topOvertime };
}

/* ============================================================
   🚀  MAIN EXPORT
============================================================ */

/**
 * buildCompanyMonthReport
 *
 * @param {Object}          opts
 * @param {Number|String}   opts.year
 * @param {Number|String}   opts.month         1–12
 * @param {String}          [opts.branchId]    filter by branch ('all' or ObjectId string)
 * @param {Number}          [opts.topLimit=10] top N for rankings
 * @param {Number}          [opts.batchSize=50]
 * @param {Boolean}         [opts.includeDays=false]
 *   true  → include full day breakdown per employee (heavy — use for Excel exports)
 *   false → totals + metrics only (default — use for dashboards)
 *
 * @returns {Promise<CompanyMonthReport>}
 *
 * @example
 * // Dashboard
 * const report = await buildCompanyMonthReport({ year: 2025, month: 3 });
 *
 * // Branch-specific Excel export with day breakdown
 * const report = await buildCompanyMonthReport({
 *   year: 2025, month: 3,
 *   branchId: '64abc...',
 *   includeDays: true
 * });
 */
async function buildCompanyMonthReport({
  year,
  month,
  branchId,
  topLimit   = DEFAULT_TOP_LIMIT,
  batchSize  = DEFAULT_BATCH_SIZE,
  includeDays = false
}) {
  /* ── 0. Validate ─────────────────────────────────────────── */
  const y = Number(year);
  const m = Number(month);

  if (
    !Number.isInteger(y) || y < 2000 || y > 2100 ||
    !Number.isInteger(m) || m < 1    || m > 12
  ) throw new Error('buildCompanyMonthReport: invalid year or month');

  /* ── 1. User filter ──────────────────────────────────────── */
  const userFilter = {
    // Use currentEmploymentStatus (indexed) to find active employees
    currentEmploymentStatus: 'active'
  };

  if (branchId && branchId !== 'all') {
    userFilter.branches = new mongoose.Types.ObjectId(String(branchId));
  }

  const totalUsersMatched = await User.countDocuments(userFilter);

  if (totalUsersMatched > MAX_USERS_IN_REPORT) {
    console.warn(
      `[buildCompanyMonthReport] ⚠️ ${totalUsersMatched} users matched — ` +
      `capped at ${MAX_USERS_IN_REPORT}. Use branchId to narrow scope.`
    );
  }

  /* ── 2. Process users in batches ─────────────────────────── */
  const employees    = [];
  const errors       = [];
  const companyTotals = emptyCompanyTotals();

  const limit = Math.min(totalUsersMatched, MAX_USERS_IN_REPORT);

  for (let skip = 0; skip < limit; skip += batchSize) {
    const usersBatch = await User.find(userFilter)
      .skip(skip)
      .limit(batchSize)
      .populate('branches', 'name')
      .lean();

    // Process each batch in parallel
    const settled = await Promise.allSettled(
      usersBatch.map(async (user) => {
        const uid = String(user._id);

        /* ── Payroll ─────────────────────────── */
        let rawPayroll;
        try {
          rawPayroll = await calcPayrollForUser(user._id, y, m);
        } catch (err) {
          // No payroll data → skip user silently (left employment, etc.)
          throw Object.assign(
            new Error(`payroll failed: ${err.message}`),
            { userId: uid, phase: 'payroll' }
          );
        }

        const payroll = normalisePayroll(rawPayroll);

        /* ── Month summary (READ ONLY — no recalculation) ─── */
        let monthSummary = null;
        try {
          monthSummary = await recalculateMonthForUser(
            user._id, y, m, { mode: 'readonly' }
          );
        } catch (err) {
          console.warn(
            `[buildCompanyMonthReport] ⚠️ summary failed for ${uid}:`,
            err.message
          );
        }

        const metrics = buildEmployeeMetrics(monthSummary);

        return {
          userId:   uid,
          name:     user.name,
          email:    user.email,
          branches: (user.branches || []).map(b => ({ id: b._id, name: b.name })),
          payroll,
          metrics,
          // Full day rows — only if explicitly requested (Excel exports)
          days: includeDays ? (monthSummary?.days || []) : undefined
        };
      })
    );

    settled.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        const emp = result.value;
        employees.push(emp);
        accumulateTotals(companyTotals, emp.payroll, emp.metrics);

      } else {
        const err = result.reason;
        const uid = String(usersBatch[idx]._id);
        errors.push({ userId: uid, error: err?.message || String(err) });
        console.error(`[buildCompanyMonthReport] ❌ user ${uid}`, err?.message);
      }
    });
  }

  /* ── 3. Rankings ─────────────────────────────────────────── */
  const rankings = buildRankings(employees, topLimit);

  /* ── 4. Round company totals ─────────────────────────────── */
  for (const key of Object.keys(companyTotals)) {
    if (typeof companyTotals[key] === 'number') {
      companyTotals[key] = Number(companyTotals[key].toFixed(2));
    }
  }

  /* ── 5. Return ───────────────────────────────────────────── */
  return {
    period:   { year: y, month: m },
    branchId: branchId || 'all',

    // Company-wide aggregated totals
    totals: companyTotals,

    // Per-employee rows
    employees,

    // Rankings
    rankings,

    // Report meta
    meta: {
      totalUsersMatched,
      totalUsersIncluded: employees.length,
      totalUsersFailed:   errors.length,
      batchSize,
      includeDays,
      generatedAt: new Date()
    },

    // Non-fatal errors
    errors: errors.length ? errors : undefined
  };
}

module.exports = buildCompanyMonthReport;