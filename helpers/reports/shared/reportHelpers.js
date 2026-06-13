

// /**
//  * helpers/reports/reportHelpers.js
//  * ─────────────────────────────────────────────────────────────
//  * Shared helpers used by buildCompanyReports + buildUserReportData
//  */

// /* ══════════════════════════════════════════════════════════════
//    emptyAttendanceStats
// ══════════════════════════════════════════════════════════════ */
// function emptyAttendanceStats() {
//   return {
//     workingDays:                  0,
//     paidLeaveDays:                0,
//     unpaidLeaveDays:              0,
//     absentDays:                   0,
//     holidayDays:                  0,
//     nonWorkingDays:               0,
//     // invalidDays:                  0,
//     remoteWorkDays:               0,
//     onsiteWorkDays:               0,
//     totalLateMinutes:             0,
//     totalEarlyLeaveMinutes:       0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes:     0,
//     totalLateDepartureMinutes:    0,
//   };
// }

// /* ══════════════════════════════════════════════════════════════
//    accumulateDayIntoStats
//    DailyAttendanceSummary decisionType values:
//      WORKING_DAY | ABSENT_NO_PERMISSION | LEAVE_UNPAID | LEAVE_PAID
//      NON_WORKING_DAY | NO_DATA
// ══════════════════════════════════════════════════════════════ */
// function accumulateDayIntoStats(stats, day) {
//   if (!day || !day.decisionType) return;


//   switch (day.decisionType) {
//     case 'WORKING_DAY':           stats.workingDays++;      break;
//     case 'LEAVE_PAID':            stats.paidLeaveDays++;    break;
//     case 'LEAVE_UNPAID':          stats.unpaidLeaveDays++;  break;
//     case 'ABSENT_NO_PERMISSION':  stats.absentDays++;       break;
//     case 'NON_WORKING_DAY':
//       if (day.nonWorkingReason === 'HOLIDAY') stats.holidayDays++;
//       else stats.nonWorkingDays++;
//       break;
//       case 'NO_DATA':
//   // خارج فترة التوظيف — لا نحسبه
//   break;
//     // case 'NO_DATA':  stats.invalidDays++;      break;
//     default:
//   if (process.env.NODE_ENV !== 'production') {
//     console.warn('Unknown decisionType:', day.decisionType);
//   }
  
//     //default: break;
//   }

//   // if (typeof day.lateMinutes === 'number')
//   //   stats.totalLateMinutes += day.lateMinutes;

//   // if (typeof day.earlyLeaveMinutes === 'number')
//   //   stats.totalEarlyLeaveMinutes += day.earlyLeaveMinutes;

//   // if (typeof day.transitDeductionMinutes === 'number')
//   //   stats.totalTransitDeductionMinutes += day.transitDeductionMinutes;
// if (typeof day.totalLateMinutes === 'number') {
//   stats.totalLateMinutes += day.totalLateMinutes;
// }

// if (typeof day.totalEarlyLeaveMinutes === 'number') {
//   stats.totalEarlyLeaveMinutes += day.totalEarlyLeaveMinutes;
// }
//   if (typeof day.totalTransitDeductionMinutes === 'number')
//   stats.totalTransitDeductionMinutes += day.totalTransitDeductionMinutes;

  
//   if (typeof day.earlyArrivalMinutes === 'number')
//     stats.totalEarlyArrivalMinutes += day.earlyArrivalMinutes;

//   if (typeof day.lateDepartureMinutes === 'number')
//     stats.totalLateDepartureMinutes += day.lateDepartureMinutes;
// }

// /* ══════════════════════════════════════════════════════════════
//    normalisePayroll
//    يحوّل نتيجة calcPayrollForUser لشكل ثابت
// ══════════════════════════════════════════════════════════════ */
// function normalisePayroll(rawResult, year, month) {
//   if (!rawResult) {
//     return {
//       baseSalary: 0, netSalary: 0,
//       deductions: { absence:0, late:0, earlyLeave:0, transit:0, total:0 },
//       overtime:   { total: 0 }, bonus: { total: 0 },
//       expectedWorkingDays: 0, actualWorkingDays: 0, unpaidDays: 0,
//       year, month
//     };
//   }

//   // Support both flat and nested formats
//   const d = rawResult.deductions || {};
//   return {
//     baseSalary: rawResult.baseSalary ?? 0,
//     netSalary:  rawResult.netSalary  ?? 0,
//     deductions: {
//       absence:    d.absence   ?? d.absenceDeduction  ?? 0,
//       late:       d.late      ?? d.lateDeduction      ?? 0,
//       earlyLeave: d.earlyLeave?? d.earlyDeduction     ?? 0,
//       transit:    d.transit   ?? d.transitDeduction   ?? 0,
//       total: d.total ?? (
//         (d.absence ?? 0) + (d.late ?? 0) + (d.earlyLeave ?? 0) + (d.transit ?? 0)
//       )
//     },
//     overtime:            rawResult.overtime   || { total: 0 },
//     bonus:               rawResult.bonus      || { total: 0 },
//     expectedWorkingDays: rawResult.expectedWorkingDays ?? 0,
//     actualWorkingDays:   rawResult.actualWorkingDays   ?? 0,
//     unpaidDays:          rawResult.unpaidDays          ?? 0,
//     year, month
//   };
// }

// /* ══════════════════════════════════════════════════════════════
//    roundObject — يقرّب كل الأرقام لـ 2 decimal
// ══════════════════════════════════════════════════════════════ */
// // function roundObject(obj, dec = 2) {
// //   const factor = 10 ** dec;
// //   for (const key of Object.keys(obj)) {
// //     if (typeof obj[key] === 'number') {
// //       obj[key] = Math.round(obj[key] * factor) / factor;
// //     }
// //   }
// //   return obj;
// // }
// function roundObject(obj, dec = 2) {
//   const factor = 10 ** dec;

//   for (const key of Object.keys(obj)) {
//     if (typeof obj[key] === 'number') {
//       obj[key] = Math.round(obj[key] * factor) / factor;
//     } else if (typeof obj[key] === 'object' && obj[key] !== null) {
//       roundObject(obj[key], dec); // 👈 recursion
//     }
//   }

//   return obj;
// }

// module.exports = {
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   normalisePayroll,
//   roundObject
// };


















/* ══════════════════════════════════════════════════════════════
   reportHelpers.js  —  v3 Professional
   
   ✅ Uses correct User model fields:
      - employmentStartDate  (not hireDate)
      - employmentEndedAt    (not terminationDate)
      - currentEmploymentStatus: active | resigned | terminated | suspended
      - employmentHistory[]  for precise period checking
   
   ✅ Reports display dates using tenant timezone for consistency.
   ✅ No duplicate calculations for multi-branch employees
══════════════════════════════════════════════════════════════ */

/* ──────────────────────────────────────────────────────────
   emptyAttendanceStats
────────────────────────────────────────────────────────── */
function emptyAttendanceStats() {
  return {
    workingDays: 0,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    absentDays: 0,
    daysWithNoViolations: 0,
    holidayDays: 0,
    nonWorkingDays: 0,
    invalidDays: 0,
    remoteWorkDays: 0,
    onsiteWorkDays: 0,
    totalLateMinutes: 0,
    totalEarlyLeaveMinutes: 0,
    totalTransitDeductionMinutes: 0,
    totalGapMinutes: 0,
    totalEarlyArrivalMinutes: 0,
    totalLateDepartureMinutes: 0,
   
    totalGapDeductionMinutes: 0,
daysWithBreakViolations: 0,

daysWithLate: 0,
daysWithEarlyLeave: 0,
perfectAttendanceDays: 0,

daysWithIncompleteRecords: 0,
daysWithInvalidRecords: 0,
  };
}

/* ──────────────────────────────────────────────────────────
   accumulateDayIntoStats
────────────────────────────────────────────────────────── */
function accumulateDayIntoStats(stats, day) {
  if (!day || !day.decisionType) return;

  switch (day.decisionType) {
    case 'WORKING_DAY':          stats.workingDays++;     break;
    case 'LEAVE_PAID':           stats.paidLeaveDays++;   break;
    case 'LEAVE_UNPAID':         stats.unpaidLeaveDays++; break;
    case 'ABSENT_NO_PERMISSION': stats.absentDays++;      break;
    case 'NON_WORKING_DAY':
      if (day.nonWorkingReason === 'HOLIDAY') stats.holidayDays++;
      else stats.nonWorkingDays++;
      break;
    case 'NO_DATA':
      // Outside employment period — skip entirely
      break;
    default:
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[reportHelpers] Unknown decisionType:', day.decisionType);
      }
      break;
  }

  if (typeof day.totalLateMinutes === 'number')
    stats.totalLateMinutes += day.totalLateMinutes;
  if (typeof day.totalEarlyLeaveMinutes === 'number')
    stats.totalEarlyLeaveMinutes += day.totalEarlyLeaveMinutes;
  if (typeof day.totalTransitDeductionMinutes === 'number')
    stats.totalTransitDeductionMinutes += day.totalTransitDeductionMinutes;
  if (typeof day.totalGapMinutes === 'number')
  stats.totalGapMinutes += day.totalGapMinutes;
if (typeof day.totalGapDeductionMinutes === 'number')
  stats.totalGapDeductionMinutes += Number(day.totalGapDeductionMinutes || 0);

  if (typeof day.earlyArrivalMinutes === 'number')
    stats.totalEarlyArrivalMinutes += day.earlyArrivalMinutes;
  if (typeof day.lateDepartureMinutes === 'number')
    stats.totalLateDepartureMinutes += day.lateDepartureMinutes;
  if ((day.totalGapMinutes || 0) > 0)
  stats.daysWithBreakViolations++;

const hasViolations =
  (day.totalLateMinutes || 0) > 0 ||
  (day.totalEarlyLeaveMinutes || 0) > 0 ||
  (day.totalGapMinutes || 0) > 0 ||
  (day.totalTransitDeductionMinutes || 0) > 0;


  stats.daysWithNoViolations =
  stats.daysWithNoViolations || 0;
  
if (
  day.decisionType === 'WORKING_DAY' &&
  !hasViolations
) {


  stats.daysWithNoViolations++;
}

if ((day.totalLateMinutes || 0) > 0)
  stats.daysWithLate++;

if ((day.totalEarlyLeaveMinutes || 0) > 0)
  stats.daysWithEarlyLeave++;

if (day.hasIncompleteRecord)
  stats.daysWithIncompleteRecords++;

if (day.allInvalid)
  stats.daysWithInvalidRecords++;
  if (day.allInvalid)
  stats.invalidDays++;


const perfect =
  day.decisionType === 'WORKING_DAY' &&
  !day.hasIncompleteRecord &&
  !day.allInvalid &&
  (day.totalLateMinutes || 0) === 0 &&
  (day.totalEarlyLeaveMinutes || 0) === 0 &&
  (day.totalGapMinutes || 0) === 0
   &&
  (day.totalTransitDeductionMinutes || 0) === 0;

if (perfect)
  stats.perfectAttendanceDays++;


}



/* ──────────────────────────────────────────────────────────
   wasEmployedDuringPeriod
   
   Uses actual User model fields:
     employmentStartDate  → when they started
     employmentEndedAt    → when they left (null = still active)
     employmentHistory[]  → [{startDate, endDate, status, reason}]

   Logic (priority order):
   1. If employmentHistory exists → check any entry overlaps the period
   2. Fallback → employmentStartDate / employmentEndedAt flat fields  
   3. No date data at all → include (safe default)
────────────────────────────────────────────────────────── */
// function wasEmployedDuringPeriod(user, year, month) {
//   const periodStart = month
//     ? new Date(Date.UTC(year, month - 1, 1))
//     : new Date(Date.UTC(year, 0, 1));

//   const periodEnd = month
//     ? new Date(Date.UTC(year, month, 1))     // exclusive
//     : new Date(Date.UTC(year + 1, 0, 1));    // exclusive

//   /* ── Strategy 1: employmentHistory ── */
//   const history = user.employmentHistory;
//   if (Array.isArray(history) && history.length > 0) {
//     return history.some(entry => {
//       if (!entry.startDate) return false;
//       const entryStart = new Date(entry.startDate);
//       const entryEnd   = entry.endDate ? new Date(entry.endDate) : null;
//       if (entryStart >= periodEnd)          return false; // started after period
//       if (entryEnd && entryEnd <= periodStart) return false; // ended before period
//       return true;
//     });
//   }

//   /* ── Strategy 2: flat fields ── */
//   if (user.employmentStartDate) {
//     const started = new Date(user.employmentStartDate);
//     if (started >= periodEnd) return false;
//   }
//   if (user.employmentEndedAt) {
//     const ended = new Date(user.employmentEndedAt);
//     if (ended <= periodStart) return false;
//   }

//   return true;
// }
// function wasEmployedDuringPeriod(user, year, month) {
//   const periodStart = month
//     ? new Date(Date.UTC(year, month - 1, 1))
//     : new Date(Date.UTC(year, 0, 1));
 
//   const periodEnd = month
//     ? new Date(Date.UTC(year, month, 1))       // exclusive
//     : new Date(Date.UTC(year + 1, 0, 1));      // exclusive
 
//   /* ── Strategy 1: employmentHistory (most accurate) ── */
//   const history = user.employmentHistory;
//   if (Array.isArray(history) && history.length > 0) {
//     return history.some(entry => {
//       if (!entry.startDate) return false;
 
//       const entryStart = new Date(entry.startDate);
//       const entryEnd   = entry.endDate ? new Date(entry.endDate) : null;
 
//       // Entry started after the period ended → skip
//       if (entryStart >= periodEnd) return false;
 
//       // Entry ended before the period started → skip
//       if (entryEnd && entryEnd <= periodStart) return false;
 
//       return true;
//     });
//   }
 
//   /* ── Strategy 2: flat fields ── */
//   // ⚠️ CRITICAL FIX: if NO date info at all → EXCLUDE (was: include)
//   // Rationale: an employee with zero date data is likely a bad record
//   // and should not pollute reports. It's safer to exclude and investigate.
//   const hasAnyDateInfo =
//     user.employmentStartDate ||
//     user.employmentEndedAt   ||
//     user.currentEmploymentStatus;
 
//   if (!hasAnyDateInfo) {
//     // No data at all — exclude from report to avoid noise
//     if (process.env.NODE_ENV !== 'production') {
//       console.warn(
//         `[wasEmployedDuringPeriod] No date info for user ${user._id} (${user.name}) — excluding from report`
//       );
//     }
//     return false;
//   }
 
//   // Check start date
//   if (user.employmentStartDate) {
//     const started = new Date(user.employmentStartDate);
//     if (isNaN(started.getTime())) {
//       // Invalid date — log and exclude
//       console.warn(`[wasEmployedDuringPeriod] Invalid employmentStartDate for ${user.name}`);
//       return false;
//     }
//     // Started after the period → not yet employed
//     if (started >= periodEnd) return false;
//   }
 
//   // Check end date
//   if (user.employmentEndedAt) {
//     const ended = new Date(user.employmentEndedAt);
//     if (!isNaN(ended.getTime())) {
//       // Ended before the period started → no longer employed
//       if (ended <= periodStart) return false;
//     }
//   }
 
//   // ── Strategy 3: status-based inference ──
//   // If no end date but status is terminated/resigned,
//   // we can't know WHEN they left — include conservatively
//   // (payroll data will be empty if they had none that month)
//   return true;
// }



function wasEmployedDuringPeriod(
  user,
  year,
  month
) {
  const periodStart = month
    ? new Date(Date.UTC(year, month - 1, 1))
    : new Date(Date.UTC(year, 0, 1));

  const periodEnd = month
    ? new Date(
        Date.UTC(
          year,
          month,
          0,
          23,
          59,
          59,
          999
        )
      )
    : new Date(
        Date.UTC(
          year,
          11,
          31,
          23,
          59,
          59,
          999
        )
      );

  const history = Array.isArray(
    user.employmentHistory
  )
    ? user.employmentHistory
    : [];

  // لو مفيش history
  // fallback قديم
  if (!history.length) {

    const start =
      user.employmentStartDate
        ? new Date(
            user.employmentStartDate
          )
        : null;

    const end =
      user.employmentEndedAt
        ? new Date(
            user.employmentEndedAt
          )
        : null;

    if (start && start > periodEnd)
      return false;

    if (end && end < periodStart)
      return false;

    return true;
  }

  // لازم يكون فيه overlap
  // مع active/suspended فقط

  return history.some(entry => {

    // resigned/terminated
    // مش considered employed
    if (
      [
        'terminated',
        'resigned'
      ].includes(entry.status)
    ) {
      return false;
    }

    const entryStart = entry.startDate
      ? new Date(entry.startDate)
      : null;

    const entryEnd = entry.endDate
      ? new Date(entry.endDate)
      : null;

    // invalid
    if (!entryStart)
      return false;

    // started after report
    if (entryStart > periodEnd)
      return false;

    // ended before report
    if (
      entryEnd &&
      entryEnd < periodStart
    ) {
      return false;
    }

    return true;
  });
}



/* ──────────────────────────────────────────────────────────
   resolveTimezone
   Priority: Branch.timezone → Tenant.timezone → 'UTC'
────────────────────────────────────────────────────────── */
function isValidTimezone(tz) {
  if (!tz) return false;
  try { Intl.DateTimeFormat(undefined, { timeZone: tz }); return true; }
  catch { return false; }
}

// function resolveTimezone(branchTimezone, tenantTimezone) {
//   if (isValidTimezone(branchTimezone)) return branchTimezone;
//   if (isValidTimezone(tenantTimezone))  return tenantTimezone;
//   return 'UTC';
// }
function resolveTimezone(
  branchTimezone,
  tenantTimezone
) {
  if (isValidTimezone(tenantTimezone))
    return tenantTimezone;

  return 'UTC';
}
/* ──────────────────────────────────────────────────────────
   normalisePayroll — PayrollRun → consistent shape
────────────────────────────────────────────────────────── */
function normalisePayroll(rawResult, year, month) {
  if (!rawResult) {
    return {
      baseSalary: 0, netSalary: 0,
      deductions: { absence: 0, late: 0, earlyLeave: 0, transit: 0, total: 0 },
      overtime: { total: 0 }, bonus: { total: 0 },
      expectedWorkingDays: 0, actualWorkingDays: 0, unpaidDays: 0,
      year, month,
    };
  }
  const d = rawResult.deductions || {};
  return {
    baseSalary: rawResult.baseSalary ?? 0,
    netSalary:  rawResult.netSalary  ?? 0,
    deductions: {
      absence:    d.absence    ?? d.absenceDeduction  ?? 0,
      late:       d.late       ?? d.lateDeduction      ?? 0,
      earlyLeave: d.earlyLeave ?? d.earlyDeduction     ?? 0,
      transit:    d.transit    ?? d.transitDeduction   ?? 0,
      gap:
  d.gap ??
  d.gapDeduction ??
  0,
      total: d.total ?? (
        (d.absence ?? 0) +
(d.late ?? 0) +
(d.earlyLeave ?? 0) +
(d.transit ?? 0) +
(d.gap ?? 0)
      ),
    },
    overtime:            rawResult.overtime || { total: 0 },
    bonus:               rawResult.bonus    || { total: 0 },
    expectedWorkingDays: rawResult.expectedWorkingDays ?? 0,
    actualWorkingDays:   rawResult.actualWorkingDays   ?? 0,
    unpaidDays:          rawResult.unpaidDays          ?? 0,
    year, month,
  };
}

/* ──────────────────────────────────────────────────────────
   roundObject — recursive, 2 decimal places
────────────────────────────────────────────────────────── */
function roundObject(obj, dec = 2) {
  const factor = 10 ** dec;
  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'number') {
      obj[key] = Math.round(obj[key] * factor) / factor;
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      roundObject(obj[key], dec);
    }
  }
  return obj;
}

/* ──────────────────────────────────────────────────────────
   formatEmploymentStatus
────────────────────────────────────────────────────────── */
function formatEmploymentStatus(status) {
  const map = {
    active:     'Active',
    resigned:   'Resigned',
    terminated: 'Terminated',
    suspended:  'Suspended',
  };
  return map[status] || status || 'Unknown';
}

module.exports = {
  emptyAttendanceStats,
  accumulateDayIntoStats,
  normalisePayroll,
  roundObject,
  wasEmployedDuringPeriod,
  resolveTimezone,
  isValidTimezone,
  formatEmploymentStatus,
};