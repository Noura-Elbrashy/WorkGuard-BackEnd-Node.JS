

// /**
//  * ============================================================
//  * reportHelpers.js
//  * ============================================================
//  * Shared utilities for buildUserReportData & buildCompanyReports.
//  * Import only what you need — no side-effects.
//  */

// /* ============================================================
//    🛠️  DATE
// ============================================================ */

// /** "YYYY-MM-DD" — stable, no timezone shift */
// function toIsoDate(d) {
//   const dt = new Date(d);
//   return [
//     dt.getFullYear(),
//     String(dt.getMonth() + 1).padStart(2, '0'),
//     String(dt.getDate()).padStart(2, '0')
//   ].join('-');
// }

// /** "Sunday", "Monday", … */
// function getWeekdayName(d) {
//   return new Date(d).toLocaleDateString('en-US', { weekday: 'long' });
// }

// /**
//  * Generate [{year, month}] array covering [start … end] inclusive.
//  * Used to drive the month-by-month loops.
//  */
// function monthRange(start, end) {
//   const months = [];
//   let y = start.getFullYear();
//   let m = start.getMonth() + 1;
//   const endY = end.getFullYear();
//   const endM = end.getMonth() + 1;

//   while (y < endY || (y === endY && m <= endM)) {
//     months.push({ year: y, month: m });
//     m++;
//     if (m > 12) { m = 1; y++; }
//   }
//   return months;
// }

// /* ============================================================
//    📅  DATE RANGE RESOLVER
// ============================================================ */

// /**
//  * Resolves user-facing filter params into a concrete period object.
//  *
//  * Priority:
//  *  1. from + to   → custom
//  *  2. year + month → single month
//  *  3. year only   → full year
//  *  4. nothing     → hire date → today
//  */
// function resolveDateRange({ from, to, year, month, user }) {
//   let start, end, type, label;
//   let y = null, m = null;

//   if (from && to) {
//     start = new Date(from);  start.setHours( 0,  0,  0,   0);
//     end   = new Date(to);    end.setHours(23, 59, 59, 999);
//     type  = 'custom';
//     label = `${toIsoDate(start)} → ${toIsoDate(end)}`;

//   } else if (year && month) {
//     y = Number(year); m = Number(month);
//     start = new Date(y, m - 1,  1,  0,  0,  0,   0);
//     end   = new Date(y, m,      0, 23, 59, 59, 999);
//     type  = 'month';
//     label = `${String(m).padStart(2,'0')}/${y}`;

//   } else if (year) {
//     y     = Number(year);
//     start = new Date(y,  0,  1,  0,  0,  0,   0);
//     end   = new Date(y, 11, 31, 23, 59, 59, 999);
//     type  = 'year';
//     label = `Year ${y}`;

//   } else {
//     const hire = user.employmentStartDate || user.hireDate || user.createdAt || new Date();
//     start = new Date(hire); start.setHours( 0,  0,  0,   0);
//     end   = new Date();     end.setHours(23, 59, 59, 999);
//     type  = 'full';
//     label = `${toIsoDate(start)} → ${toIsoDate(end)}`;
//   }

//   return { start, end, type, label, year: y, month: m };
// }

// /* ============================================================
//    📊  ATTENDANCE STATS  (from day rows)
// ============================================================ */

// /** Zero-filled stats object — used by both user & company helpers */
// function emptyAttendanceStats() {
//   return {
//     workingDays:     0,
//     paidLeaveDays:   0,
//     unpaidLeaveDays: 0,
//     absentDays:      0,
//     holidayDays:     0,
//     nonWorkingDays:  0,
//     invalidDays:     0,
//     remoteWorkDays:  0,
//     onsiteWorkDays:  0,

//     totalLateMinutes:             0,
//     totalEarlyLeaveMinutes:       0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes:     0,
//     totalLateDepartureMinutes:    0
//   };
// }

// /**
//  * Accumulate one day row into a stats object (mutates stats in place).
//  * SOURCE OF TRUTH = decisionType.
//  */
// function accumulateDayIntoStats(stats, d) {
//   if (!d.decisionType) return;

//   switch (d.decisionType) {
//     case 'WORKING_DAY':
//       stats.workingDays++;
//       if (d.workMode === 'REMOTE') stats.remoteWorkDays++;
//       else stats.onsiteWorkDays++;
//       break;
//     case 'ABSENT_NO_PERMISSION': stats.absentDays++;      break;
//     case 'LEAVE_PAID':           stats.paidLeaveDays++;   break;
//     case 'LEAVE_UNPAID':         stats.unpaidLeaveDays++; break;
//     case 'NON_WORKING_DAY':
//       stats.nonWorkingDays++;
//       if (d.nonWorkingReason === 'HOLIDAY') stats.holidayDays++;
//       break;
//   }

//   if (d.allInvalid) stats.invalidDays++;

//   stats.totalLateMinutes             += d.lateMinutes             || 0;
//   stats.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes       || 0;
//   stats.totalTransitDeductionMinutes += d.transitDeductionMinutes || 0;
//   stats.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes     || 0;
//   stats.totalLateDepartureMinutes    += d.lateDepartureMinutes    || 0;
// }

// /** Build stats from a full days array */
// function buildAttendanceStats(days) {
//   const stats = emptyAttendanceStats();
//   for (const d of days) accumulateDayIntoStats(stats, d);
//   return stats;
// }

// /** Merge two stats objects → new object */
// function mergeStats(a, b) {
//   const result = emptyAttendanceStats();
//   for (const key of Object.keys(result)) {
//     result[key] = (a[key] || 0) + (b[key] || 0);
//   }
//   return result;
// }

// /* ============================================================
//    💰  PAYROLL NORMALISER
// ============================================================ */

// /**
//  * Normalise calcPayrollForUser output → consistent shape.
//  * Handles both old field names and new deductions object.
//  */
// function normalisePayroll(p, y, m) {
//   return {
//     year:  y,
//     month: m,

//     baseSalary:  Number(p.baseSalary  || 0),
//     dailySalary: Number(p.dailySalary || 0),
//     netSalary:   Number(p.netSalary   || 0),

//     deductions: {
//       absence:    Number(p.deductions?.absence    ?? p.absenceDeduction  ?? 0),
//       late:       Number(p.deductions?.late       ?? p.lateDeduction      ?? 0),
//       earlyLeave: Number(p.deductions?.earlyLeave ?? p.earlyDeduction     ?? 0),
//       transit:    Number(p.deductions?.transit    ?? p.transitDeduction   ?? 0),
//       total:      Number(p.deductions?.total      ?? p.totalDeductions    ?? 0)
//     },

//     overtime: p.overtime || null,
//     bonus:    p.bonus    || null,

//     expectedWorkingDays: p.expectedWorkingDays || 0,
//     actualWorkingDays:   p.actualWorkingDays   || 0,
//     unpaidDays: p.details?.approvedUnpaidDays ?? p.payrollUnpaidDays ?? 0,

//     details: p.details || null,
//     audit:   p.audit   || null
//   };
// }

// /** Zero-filled payroll totals — used by year aggregation */
// function emptyPayrollTotals() {
//   return {
//     baseSalary: 0, netSalary: 0, totalDeductions: 0,
//     absence: 0, late: 0, earlyLeave: 0, transit: 0,
//     overtimeTotal: 0, bonusTotal: 0
//   };
// }

// /** Accumulate one month payroll item into totals (mutates in place) */
// function accumulatePayrollItem(totals, p) {
//   totals.baseSalary      += p.baseSalary;
//   totals.netSalary       += p.netSalary;
//   totals.totalDeductions += p.deductions.total;
//   totals.absence         += p.deductions.absence;
//   totals.late            += p.deductions.late;
//   totals.earlyLeave      += p.deductions.earlyLeave;
//   totals.transit         += p.deductions.transit;
//   totals.overtimeTotal   += p.overtime?.total ?? 0;
//   totals.bonusTotal      += p.bonus?.total    ?? 0;
// }

// /** Round all numeric values in an object to 2 decimals (mutates) */
// function roundObject(obj) {
//   for (const k of Object.keys(obj)) {
//     if (typeof obj[k] === 'number') obj[k] = Number(obj[k].toFixed(2));
//   }
//   return obj;
// }

// /* ============================================================
//    📤  EXPORTS
// ============================================================ */
// module.exports = {
//   toIsoDate,
//   getWeekdayName,
//   monthRange,
//   resolveDateRange,
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   buildAttendanceStats,
//   mergeStats,
//   normalisePayroll,
//   emptyPayrollTotals,
//   accumulatePayrollItem,
//   roundObject
// };

'use strict';
/**
 * helpers/reports/reportHelpers.js
 * ─────────────────────────────────────────────────────────────
 * Shared helpers used by buildCompanyReports + buildUserReportData
 */

/* ══════════════════════════════════════════════════════════════
   emptyAttendanceStats
══════════════════════════════════════════════════════════════ */
function emptyAttendanceStats() {
  return {
    workingDays:                  0,
    paidLeaveDays:                0,
    unpaidLeaveDays:              0,
    absentDays:                   0,
    holidayDays:                  0,
    nonWorkingDays:               0,
    // invalidDays:                  0,
    remoteWorkDays:               0,
    onsiteWorkDays:               0,
    totalLateMinutes:             0,
    totalEarlyLeaveMinutes:       0,
    totalTransitDeductionMinutes: 0,
    totalEarlyArrivalMinutes:     0,
    totalLateDepartureMinutes:    0,
  };
}

/* ══════════════════════════════════════════════════════════════
   accumulateDayIntoStats
   DailyAttendanceSummary decisionType values:
     WORKING_DAY | ABSENT_NO_PERMISSION | LEAVE_UNPAID | LEAVE_PAID
     NON_WORKING_DAY | NO_DATA
══════════════════════════════════════════════════════════════ */
function accumulateDayIntoStats(stats, day) {
  switch (day.decisionType) {
    case 'WORKING_DAY':           stats.workingDays++;      break;
    case 'LEAVE_PAID':            stats.paidLeaveDays++;    break;
    case 'LEAVE_UNPAID':          stats.unpaidLeaveDays++;  break;
    case 'ABSENT_NO_PERMISSION':  stats.absentDays++;       break;
    case 'NON_WORKING_DAY':
      if (day.nonWorkingReason === 'HOLIDAY') stats.holidayDays++;
      else stats.nonWorkingDays++;
      break;
      case 'NO_DATA':
  // خارج فترة التوظيف — لا نحسبه
  break;
    // case 'NO_DATA':  stats.invalidDays++;      break;
    default: break;
  }

  // if (typeof day.lateMinutes === 'number')
  //   stats.totalLateMinutes += day.lateMinutes;

  // if (typeof day.earlyLeaveMinutes === 'number')
  //   stats.totalEarlyLeaveMinutes += day.earlyLeaveMinutes;

  // if (typeof day.transitDeductionMinutes === 'number')
  //   stats.totalTransitDeductionMinutes += day.transitDeductionMinutes;
if (typeof day.totalLateMinutes === 'number') {
  stats.totalLateMinutes += day.totalLateMinutes;
}

if (typeof day.totalEarlyLeaveMinutes === 'number') {
  stats.totalEarlyLeaveMinutes += day.totalEarlyLeaveMinutes;
}
  if (typeof day.totalTransitDeductionMinutes === 'number')
  stats.totalTransitDeductionMinutes += day.totalTransitDeductionMinutes;

  
  if (typeof day.earlyArrivalMinutes === 'number')
    stats.totalEarlyArrivalMinutes += day.earlyArrivalMinutes;

  if (typeof day.lateDepartureMinutes === 'number')
    stats.totalLateDepartureMinutes += day.lateDepartureMinutes;
}

/* ══════════════════════════════════════════════════════════════
   normalisePayroll
   يحوّل نتيجة calcPayrollForUser لشكل ثابت
══════════════════════════════════════════════════════════════ */
function normalisePayroll(rawResult, year, month) {
  if (!rawResult) {
    return {
      baseSalary: 0, netSalary: 0,
      deductions: { absence:0, late:0, earlyLeave:0, transit:0, total:0 },
      overtime:   { total: 0 }, bonus: { total: 0 },
      expectedWorkingDays: 0, actualWorkingDays: 0, unpaidDays: 0,
      year, month
    };
  }

  // Support both flat and nested formats
  const d = rawResult.deductions || {};
  return {
    baseSalary: rawResult.baseSalary ?? 0,
    netSalary:  rawResult.netSalary  ?? 0,
    deductions: {
      absence:    d.absence   ?? d.absenceDeduction  ?? 0,
      late:       d.late      ?? d.lateDeduction      ?? 0,
      earlyLeave: d.earlyLeave?? d.earlyDeduction     ?? 0,
      transit:    d.transit   ?? d.transitDeduction   ?? 0,
      total: d.total ?? (
        (d.absence ?? 0) + (d.late ?? 0) + (d.earlyLeave ?? 0) + (d.transit ?? 0)
      )
    },
    overtime:            rawResult.overtime   || { total: 0 },
    bonus:               rawResult.bonus      || { total: 0 },
    expectedWorkingDays: rawResult.expectedWorkingDays ?? 0,
    actualWorkingDays:   rawResult.actualWorkingDays   ?? 0,
    unpaidDays:          rawResult.unpaidDays          ?? 0,
    year, month
  };
}

/* ══════════════════════════════════════════════════════════════
   roundObject — يقرّب كل الأرقام لـ 2 decimal
══════════════════════════════════════════════════════════════ */
function roundObject(obj, dec = 2) {
  const factor = 10 ** dec;
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'number') {
      obj[key] = Math.round(obj[key] * factor) / factor;
    }
  }
  return obj;
}

module.exports = {
  emptyAttendanceStats,
  accumulateDayIntoStats,
  normalisePayroll,
  roundObject
};