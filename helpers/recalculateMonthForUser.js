
// //helpers/recalculateMonth.js
// const mongoose               = require('mongoose');
// const Tenant                 = require('../models/Tenant');
// const User                   = require('../models/User');
// const PayrollRun             = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const recalculateDayForUser  = require('./recalculateDayForUser');
// const { normalizeDay ,getDayBoundaries}       = require('./normalizeDay'); // ✅

// /* ============================================================
//    📌 CONSTANTS
// ============================================================ */
// const MAX_PARALLEL_USERS = 3;
// const SMART_STALE_HOURS  = 24;

// /* ============================================================
//    🛠️ DATE HELPERS
//    ✅ UTC methods بدل local
// ============================================================ */
// function toIsoDate(d) {
//   const dt = new Date(d);
//   return [
//     dt.getUTCFullYear(),
//     String(dt.getUTCMonth() + 1).padStart(2, '0'),
//     String(dt.getUTCDate()).padStart(2, '0'),
//   ].join('-'); // ✅ UTC
// }

// // ✅ weekday بـ UTC (dayStart جاي من normalizeDay → UTC midnight)
// function getWeekdayName(d) {
//   return new Date(d).toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' });
// }

// /* ============================================================
//    👔 EMPLOYMENT HELPERS
//    ✅ normalizeDay بدل setHours
// ============================================================ */
// function isInsideEmployment(date, periods, tz = 'UTC') {
//   const ts = date.getTime();
//   return periods.some(p => {
//     const s = normalizeDay(p.start, tz).getTime(); // ✅
//     const e = p.end ? normalizeDay(p.end, tz).getTime() : Infinity; // ✅
//     return p.status === 'active' && ts >= s && ts <= e;
//   });
// }

// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status || 'active' }));
//   }
//   return [{ start: new Date(user.createdAt), end: null, status: 'active' }];
// }

// /* ============================================================
//    🔒 PAYROLL LOCK
// ============================================================ */
// async function isMonthPayrollLocked(userId, year, month, tenantId) {
//   const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
//   if (tenantId) query.tenantId = tenantId;
//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// }

// /* ============================================================
//    🎯 SMART MODE
// ============================================================ */
// function needsSmartRecalc(summary) {
//   if (!summary)               return true;
//   if (!summary.decisionType)  return true;
//   if (summary.dayStatus === 'unprocessed') return true;
//   if (SMART_STALE_HOURS > 0 && summary.updatedAt) {
//     const ageHours = (Date.now() - new Date(summary.updatedAt).getTime()) / 3_600_000;
//     if (ageHours > SMART_STALE_HOURS) return true;
//   }
//   return false;
// }

// /* ============================================================
//    🗂️ SUMMARY → DAY ROW
// ============================================================ */
// function summaryToRow(summary, iso, weekday, isWorkingDay) {
//   return {
//     date: iso, weekday,
//     isWorkingDay:             summary.isWorkingDay             ?? isWorkingDay,
//     decisionType:             summary.decisionType             || null,
//     dayStatus:                summary.dayStatus                || 'unprocessed',
//     workMode:                 summary.workMode                 || null,
//     hasCheckIn:               summary.hasCheckIn               || false,
//     hasCheckOut:              summary.hasCheckOut              || false,
//     firstCheckInTime:         summary.firstCheckInTime         || null,
//     lastCheckOutTime:         summary.lastCheckOutTime         || null,
//     lateMinutes:              summary.totalLateMinutes         || 0,
//     earlyLeaveMinutes:        summary.totalEarlyLeaveMinutes   || 0,
//     transitDeductionMinutes:  summary.totalTransitDeductionMinutes || 0,
//     gaps: summary.gaps || [],
// totalGapMinutes: summary.totalGapMinutes || 0,
//     earlyArrivalMinutes:      summary.earlyArrivalMinutes      || 0,
//     lateDepartureMinutes:     summary.lateDepartureMinutes     || 0,
//     allInvalid:               summary.allInvalid               || false,
//     hasInvalidRecords:        summary.hasInvalidRecords        || false,
//     branchesVisited:          summary.branchesVisited          || [],
//     transits:                 summary.transits                 || [],
//     absenceSnapshot:          summary.absenceSnapshot          || null,
//     attendedWhileNotWorking:  summary.attendedWhileNotWorking  || false,
//     attendanceInfo:           summary.attendanceInfo           || null,
//     hasConflict:              summary.hasConflict              || false,
//     effectiveWorkingDay:      summary.effectiveWorkingDay      || false,
//     nonWorkingReason:         summary.nonWorkingReason         || null,
//     attendancePolicySnapshot: summary.attendancePolicySnapshot || null,
//     adminNotes:               summary.adminNotes               || [],
//     summaryUpdatedAt:         summary.updatedAt                || null,
//   };
// }

// /* ============================================================
//    📊 BUILD TOTALS
// ============================================================ */
// function buildTotals(days) {
//   const t = {
//     workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
//     absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
//     invalidDays: 0, unprocessedDays: 0,
//     totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//     totalGapMinutes: 0,
//     totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0,
//   };

//   for (const d of days) {
//     if (!d.decisionType) { if (d.dayStatus === 'unprocessed') t.unprocessedDays++; continue; }
//     switch (d.decisionType) {
//       case 'WORKING_DAY':          t.workingDays++;     break;
//       case 'ABSENT_NO_PERMISSION': t.absentDays++;      break;
//       case 'LEAVE_PAID':           t.paidLeaveDays++;   break;
//       case 'LEAVE_UNPAID':         t.unpaidLeaveDays++; break;
//       case 'NON_WORKING_DAY':
//         t.nonWorkingDays++;
//         if (d.nonWorkingReason === 'HOLIDAY') t.holidayDays++;
//         break;
//     }
//     if (d.allInvalid) t.invalidDays++;
//     t.totalLateMinutes             += d.lateMinutes;
//     t.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes;
//     t.totalTransitDeductionMinutes += d.transitDeductionMinutes;
//     t.totalGapMinutes += d.totalGapMinutes || 0;
//     t.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes;
//     t.totalLateDepartureMinutes    += d.lateDepartureMinutes;
//   }
//   return t;
// }

// /* ============================================================
//    🔄 SEQUENTIAL DAY RUNNER
// ============================================================ */
// async function runDaysSequentially(tasks) {
//   const results = [];
//   for (const fn of tasks) {
//     try { await fn(); results.push({ status: 'fulfilled' }); }
//     catch (err) { results.push({ status: 'rejected', reason: err }); }
//   }
//   return results;
// }

// /* ============================================================
//    🚀 recalculateMonthForUser
// ============================================================ */
// async function recalculateMonthForUser(userId, year, month, opts = {}) {
//   if (!userId) throw new Error('recalculateMonthForUser: userId is required');

//   year  = Number(year);
//   month = Number(month);

//   if (!Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
//       !Number.isInteger(month) || month < 1    || month > 12)
//     throw new Error('recalculateMonthForUser: invalid year or month');

//   const VALID_MODES = ['smart', 'force', 'readonly'];
//   const { mode = 'smart', stopOnError = false, session = null, tenantId = null } = opts;

//   if (!VALID_MODES.includes(mode)) throw new Error(`recalculateMonthForUser: invalid mode "${mode}"`);

//   const userObjectId = new mongoose.Types.ObjectId(String(userId));

//   const locked = await isMonthPayrollLocked(userObjectId, year, month, tenantId);
//   if (locked && mode === 'force')
//     throw new Error(`recalculateMonthForUser: Payroll approved for ${year}/${month}. Use mode='readonly' to view locked data.`);

//   // ─── جيب tenant timezone ──────────────────────────────────
//   let tz = 'UTC';
//   if (tenantId) {
//     const tenant = await Tenant.findById(tenantId).select('timezone').lean();
//     tz = tenant?.timezone || 'UTC'; // ✅ branch tz بيتحسب في recalculateDayForUser
//   }

//   const userQuery = { _id: userObjectId };
//   if (tenantId) userQuery.tenantId = tenantId;

//   const user = await User.findOne(userQuery)
//     .select('workingDaysNames employmentHistory createdAt')
//     .lean();
//   if (!user) throw new Error(`recalculateMonthForUser: user ${userId} not found`);

//   const employmentPeriods = getEmploymentPeriods(user);
//   const workingDaysNames  = Array.isArray(user.workingDaysNames) ? user.workingDaysNames : [];

//   // ✅ today, monthStart, monthEnd بـ normalizeDay + UTC
//   //const today      = normalizeDay(new Date(), tz);
//   const today = normalizeDay(new Date(), tz).getTime();


//   // const monthStart = new Date(Date.UTC(year, month - 1, 1));  // ✅ UTC
//   // const monthEnd   = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)); // ✅ UTC

// // ✅ الصح
// const monthStart = new Date(Date.UTC(year, month - 1, 1));  // أول يوم UTC midnight
// const monthEnd   = new Date(Date.UTC(year, month, 0));      // آخر يوم UTC midnight

// const lastDay = new Date(Date.UTC(year, month, 0));




//   const eligibleDays = [];
//   // const cursor       = new Date(monthStart); // UTC midnight أول يوم في الشهر
// // ✅ الصح — cursor يبدأ من UTC midnight أول يوم
// const cursor = new Date(Date.UTC(year, month - 1, 1));

//   while (cursor <= monthEnd) {
//     if (cursor.getTime() <= today && isInsideEmployment(cursor, employmentPeriods, tz)) {
//       // const iso     = toIsoDate(cursor);
//      // const iso = normalizeDay(cursor, tz).toISOString().slice(0, 10);

//       const iso = cursor.toISOString().slice(0, 10);

//       const weekday = new Date(cursor).toLocaleString('en-US', {
//   weekday: 'long',
//   timeZone: tz
// });

//       eligibleDays.push({
//         iso,
//         //date:        new Date(cursor),
//         date: normalizeDay(cursor, tz),
//         weekday,
//         isWorkingDay: workingDaysNames.includes(weekday),
//       });
//     }
//     cursor.setUTCDate(cursor.getUTCDate() + 1); // ✅ UTC
//   }

//   const summaryQuery = { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } };
//   if (tenantId) summaryQuery.tenantId = tenantId;

//   const existingSummaries = await DailyAttendanceSummary.find(summaryQuery).lean().session(session);
//   const summaryMap = {};
//   existingSummaries.forEach(s => { summaryMap[
//     //toIsoDate(s.date)
//    normalizeDay(s.date, tz).toISOString().slice(0,10)
//   ] = s; });

//   let daysToProcess = [];
//   if (mode !== 'readonly' && !locked) {
//     daysToProcess = eligibleDays.filter(({ iso }) =>
//       mode === 'force' ? true : needsSmartRecalc(summaryMap[iso])
//     );
//   }

//   const errors = [];

//   if (daysToProcess.length > 0) {
//     console.log(`[recalculateMonthForUser] 🔄 user=${userId} | ${year}/${String(month).padStart(2,'0')} | mode=${mode} | processing ${daysToProcess.length} day(s)`);

//     // ✅ recalculateDayForUser بيعمل branch tz resolve هو نفسه
//     const tasks = daysToProcess.map(({ date }) => async () => {
//      await recalculateDayForUser(
//   userObjectId,
//   tenantId,
//   date,
//   null,
//   session
// );
//     });

//     const settled = await runDaysSequentially(tasks);

//     settled.forEach((result, i) => {
//       if (result.status === 'rejected') {
//         const err = result.reason;
//         const iso = daysToProcess[i].iso;
//         if (err?.message?.includes('Payroll approved')) {
//           errors.push({ date: iso, error: 'PAYROLL_LOCKED', skipped: true });
//           return;
//         }
//         if (stopOnError) throw err;
//         errors.push({ date: iso, error: err?.message || String(err) });
//         console.error(`[recalculateMonthForUser] ❌ ${iso}`, err?.message);
//       }
//     });

//     const freshSummaries = await DailyAttendanceSummary.find(summaryQuery).lean().session(session);
//     freshSummaries.forEach(s => { summaryMap[
      
//       //toIsoDate(s.date)
//      normalizeDay(s.date, tz).toISOString().slice(0,10)
//     ] = s; });
//   }

//   const days = eligibleDays.map(({ iso, weekday, isWorkingDay }) => {
//     const summary  = summaryMap[iso];
//     const dayError = errors.find(e => e.date === iso);
//     if (!summary) {
//       return {
//         date: iso, weekday, isWorkingDay,
//         decisionType: null, dayStatus: 'unprocessed',
//         lateMinutes: 0, earlyLeaveMinutes: 0,
//         transitDeductionMinutes: 0, 
//         totalGapMinutes: 0,
// gaps: [],
//         earlyArrivalMinutes: 0, lateDepartureMinutes: 0,
//         adminNotes: ['Not processed yet'],
//         error: dayError?.error || null,
//       };
//     }
//     const row = summaryToRow(summary, iso, weekday, isWorkingDay);
//     if (dayError) row.recalcError = dayError.error;
//     return row;
//   });

//   days.sort((a, b) => b.date.localeCompare(a.date));

//   return {
//     userId: String(userId), year, month, mode,
//     payrollLocked:      locked,
//     recalculated:       daysToProcess.length > 0,
//     processedDaysCount: daysToProcess.length,
//     processedAt:        new Date(),
//     errors:             errors.length ? errors : undefined,
//     totals:             buildTotals(days),
//     days,
//   };
// }

// /* ============================================================
//    🌍 recalculateMonthForAllUsers
// ============================================================ */
// async function recalculateMonthForAllUsers(year, month, opts = {}) {
//   const { mode = 'smart', stopOnError = false, tenantId = null } = opts;

//   year  = Number(year);
//   month = Number(month);

//   if (!Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
//       !Number.isInteger(month) || month < 1    || month > 12)
//     throw new Error('recalculateMonthForAllUsers: invalid year or month');

//   const userQuery = { isActive: true, currentEmploymentStatus: 'active' };
//   if (tenantId) userQuery.tenantId = tenantId;

//   const users = await User.find(userQuery).select('_id').lean();
//   if (!users.length) return { year, month, mode, totalUsers: 0, results: [], errors: [] };

//   console.log(`[recalculateMonthForAllUsers] 🚀 mode=${mode} | ${year}/${String(month).padStart(2,'0')} | users: ${users.length}`);

//   const results = [];
//   const errors  = [];

//   for (let i = 0; i < users.length; i += MAX_PARALLEL_USERS) {
//     const batch = users.slice(i, i + MAX_PARALLEL_USERS);

//     const settled = await Promise.allSettled(
//       batch.map(u => recalculateMonthForUser(u._id, year, month, { mode, tenantId }))
//     );

//     settled.forEach((result, idx) => {
//       const uid = String(batch[idx]._id);
//       if (result.status === 'fulfilled') {
//         const r = result.value;
//         results.push({ userId: uid, mode: r.mode, processedDaysCount: r.processedDaysCount, payrollLocked: r.payrollLocked, totals: r.totals, hasErrors: !!(r.errors?.length) });
//       } else {
//         const err = result.reason;
//         if (stopOnError) throw err;
//         errors.push({ userId: uid, error: err?.message || String(err) });
//         console.error(`[recalculateMonthForAllUsers] ❌ user ${uid}`, err?.message);
//       }
//     });
//   }

//   console.log(`[recalculateMonthForAllUsers] ✅ Done | success=${results.length} errors=${errors.length}`);

//   return {
//     year, month, mode, totalUsers: users.length,
//     successCount: results.length,
//     errorCount:   errors.length,
//     processedAt:  new Date(),
//     results,
//     errors: errors.length ? errors : undefined,
//   };
// }

// module.exports = { recalculateMonthForUser, recalculateMonthForAllUsers };


//helpers/recalculateMonth.js
const mongoose               = require('mongoose');
const Tenant                 = require('../models/Tenant');
const User                   = require('../models/User');
const Branch                 = require('../models/Branch');
const PayrollRun             = require('../models/PayrollRun');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const recalculateDayForUser  = require('./recalculateDayForUser');
const { normalizeDay, getDayBoundaries } = require('./normalizeDay');

const { workforceFilter } = require('./workforce');
/* ============================================================
   📌 CONSTANTS
============================================================ */
const MAX_PARALLEL_USERS = 3;
const SMART_STALE_HOURS  = 24;

/* ============================================================
   🛠️ DATE HELPERS
   ✅ UTC methods only — consistent with recalculateDayForUser
============================================================ */
function toIsoDate(d) {
  const dt = new Date(d);
  return [
    dt.getUTCFullYear(),
    String(dt.getUTCMonth() + 1).padStart(2, '0'),
    String(dt.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

/* ============================================================
   👔 EMPLOYMENT HELPERS
   ✅ normalizeDay بدل setHours — consistent with recalculateDayForUser
============================================================ */
function isInsideEmployment(date, periods, tz = 'UTC') {
  const ts = date.getTime();
  return periods.some(p => {
    const s = normalizeDay(p.start, tz).getTime();
    const e = p.end ? normalizeDay(p.end, tz).getTime() : Infinity;
    return p.status === 'active' && ts >= s && ts <= e;
  });
}

function getEmploymentPeriods(user) {
  if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
    return user.employmentHistory
      .filter(h => h.startDate)
      .map(h => ({
        start:  new Date(h.startDate),
        end:    h.endDate ? new Date(h.endDate) : null,
        status: h.status || 'active',
      }));
  }
  return [{ start: new Date(user.createdAt), end: null, status: 'active' }];
}

/* ============================================================
   🔒 PAYROLL LOCK
============================================================ */
async function isMonthPayrollLocked(userId, year, month, tenantId) {
  const query = {
    user: userId,
    'period.year': year,
    'period.month': month,
    status: 'approved',
  };
  if (tenantId) query.tenantId = tenantId;
  const run = await PayrollRun.findOne(query).lean();
  return !!run;
}

/* ============================================================
   🎯 SMART MODE — stale check
============================================================ */
function needsSmartRecalc(summary) {
  if (!summary)                                return true;
  if (!summary.decisionType)                   return true;
  if (summary.dayStatus === 'unprocessed')     return true;
  if (SMART_STALE_HOURS > 0 && summary.updatedAt) {
    const ageHours = (Date.now() - new Date(summary.updatedAt).getTime()) / 3_600_000;
    if (ageHours > SMART_STALE_HOURS)          return true;
  }
  return false;
}

/* ============================================================
   🗂️ SUMMARY → DAY ROW
   ✅ كل الحقول متطابقة مع calculatedData في recalculateDayForUser
============================================================ */
function summaryToRow(summary, iso, weekday, isWorkingDay) {
  return {
    date:    iso,
    weekday,

    // ── working day / status ───────────────────────────────
    isWorkingDay:             summary.isWorkingDay             ?? isWorkingDay,
    decisionType:             summary.decisionType             || null,
    dayStatus:                summary.dayStatus                || 'unprocessed',
    effectiveWorkingDay:      summary.effectiveWorkingDay      || false,
    nonWorkingReason:         summary.nonWorkingReason         || null,
    workMode:                 summary.workMode                 || null,

    // ── check-in / check-out ───────────────────────────────
    hasCheckIn:               summary.hasCheckIn               || false,
    hasCheckOut:              summary.hasCheckOut              || false,
    firstCheckInTime:         summary.firstCheckInTime         || null,
    lastCheckOutTime:         summary.lastCheckOutTime         || null,

    // ✅ timezone لأول وآخر سجل — جديد متوافق مع recalculateDayForUser
    firstCheckInTimezone:     summary.firstCheckInTimezone     || null,
    lastCheckOutTimezone:     summary.lastCheckOutTimezone     || null,
    shiftTimezone:            summary.shiftTimezone            || null,

    // ── deductions ────────────────────────────────────────
    lateMinutes:              summary.totalLateMinutes         || 0,
    earlyLeaveMinutes:        summary.totalEarlyLeaveMinutes   || 0,
    transitDeductionMinutes:  summary.totalTransitDeductionMinutes || 0,

    // ✅ gaps — متوافق مع recalculateDayForUser (gaps array + totalGapDeductionMinutes)
    gaps:                     summary.gaps                     || [],
    totalGapMinutes:          summary.totalGapMinutes          || 0,

    // ── overtime indicators ────────────────────────────────
    earlyArrivalMinutes:      summary.earlyArrivalMinutes      || 0,
    lateDepartureMinutes:     summary.lateDepartureMinutes     || 0,

    // ── validity flags ────────────────────────────────────
    allInvalid:               summary.allInvalid               || false,
    hasInvalidRecords:        summary.hasInvalidRecords        || false,
    hasIncompleteRecord:      summary.hasIncompleteRecord      || false,

    // ── branches / transits ───────────────────────────────
    branchesVisited:          summary.branchesVisited          || [],
    transits:                 summary.transits                 || [],

    // ── leave / absence ───────────────────────────────────
    absenceSnapshot:          summary.absenceSnapshot          || null,

    // ── conflict / non-working attendance ─────────────────
    attendedWhileNotWorking:  summary.attendedWhileNotWorking  || false,
    attendanceInfo:           summary.attendanceInfo           || null,
    hasConflict:              summary.hasConflict              || false,

    // ── overtime & bonus totals ───────────────────────────
    // ✅ موجودين في calculatedData عبر dayOvertimeEntries
    overtime:                 summary.overtime                 || { total: 0, entries: [] },
    bonus:                    summary.bonus                    || { total: 0, entries: [] },
    hasOvertime:              summary.hasOvertime              || false,
    hasBonus:                 summary.hasBonus                 || false,

    // ── policy snapshot ───────────────────────────────────
    attendancePolicySnapshot: summary.attendancePolicySnapshot || null,

    // ── meta ──────────────────────────────────────────────
    adminNotes:               summary.adminNotes               || [],
    summaryUpdatedAt:         summary.updatedAt                || null,
  };
}

/* ============================================================
   📊 BUILD TOTALS
   ✅ إضافة totalGapMinutes + overtime/bonus
============================================================ */
function buildTotals(days) {
  const t = {
    // day-type counts
    workingDays:      0,
    paidLeaveDays:    0,
    unpaidLeaveDays:  0,
    absentDays:       0,
    holidayDays:      0,
    nonWorkingDays:   0,
    invalidDays:      0,
    unprocessedDays:  0,

    // time deductions
    totalLateMinutes:              0,
    totalEarlyLeaveMinutes:        0,
    totalTransitDeductionMinutes:  0,
    totalGapMinutes:               0,   // ✅ جديد

    // overtime-related
    totalEarlyArrivalMinutes:  0,
    totalLateDepartureMinutes: 0,

    // money totals
    totalOvertimeAmount: 0,   // ✅ جديد
    totalBonusAmount:    0,   // ✅ جديد
  };

  for (const d of days) {
    if (!d.decisionType) {
      if (d.dayStatus === 'unprocessed') t.unprocessedDays++;
      continue;
    }

    switch (d.decisionType) {
      case 'WORKING_DAY':          t.workingDays++;     break;
      case 'ABSENT_NO_PERMISSION': t.absentDays++;      break;
      case 'LEAVE_PAID':           t.paidLeaveDays++;   break;
      case 'LEAVE_UNPAID':         t.unpaidLeaveDays++; break;
      case 'NON_WORKING_DAY':
        t.nonWorkingDays++;
        if (d.nonWorkingReason === 'HOLIDAY') t.holidayDays++;
        break;
    }

    if (d.allInvalid) t.invalidDays++;

    t.totalLateMinutes             += d.lateMinutes              || 0;
    t.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes        || 0;
    t.totalTransitDeductionMinutes += d.transitDeductionMinutes  || 0;
    t.totalGapMinutes              += d.totalGapMinutes          || 0;  // ✅
    t.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes      || 0;
    t.totalLateDepartureMinutes    += d.lateDepartureMinutes     || 0;
    t.totalOvertimeAmount          += d.overtime?.total          || 0;  // ✅
    t.totalBonusAmount             += d.bonus?.total             || 0;  // ✅
  }

  return t;
}

/* ============================================================
   🔄 SEQUENTIAL DAY RUNNER — unchanged
============================================================ */
async function runDaysSequentially(tasks) {
  const results = [];
  for (const fn of tasks) {
    try   { await fn(); results.push({ status: 'fulfilled' }); }
    catch (err) { results.push({ status: 'rejected', reason: err }); }
  }
  return results;
}

/* ============================================================
   🚀 recalculateMonthForUser
============================================================ */
async function recalculateMonthForUser(userId, year, month, opts = {}) {
  if (!userId) throw new Error('recalculateMonthForUser: userId is required');

  year  = Number(year);
  month = Number(month);

  if (
    !Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
    !Number.isInteger(month) || month < 1    || month > 12
  ) throw new Error('recalculateMonthForUser: invalid year or month');

  const VALID_MODES = ['smart', 'force', 'readonly'];
  const {
    mode        = 'smart',
    stopOnError = false,
    session     = null,
    tenantId    = null,
  } = opts;

  if (!VALID_MODES.includes(mode))
    throw new Error(`recalculateMonthForUser: invalid mode "${mode}"`);

  const userObjectId = new mongoose.Types.ObjectId(String(userId));

  // ── payroll lock ──────────────────────────────────────────
  const locked = await isMonthPayrollLocked(userObjectId, year, month, tenantId);
  if (locked && mode === 'force')
    throw new Error(
      `recalculateMonthForUser: Payroll approved for ${year}/${month}. Use mode='readonly' to view locked data.`
    );

  // ── tenant TZ ─────────────────────────────────────────────
  // ✅ متوافق: recalculateDayForUser يحسب effectiveTZ/shiftTZ نفسه
  //    هنا نجيب tenantTZ فقط للاستخدام في isInsideEmployment + cursor loop
  let tenantTZ = 'UTC';
  if (tenantId) {
    const tenant = await Tenant.findById(tenantId).select('timezone').lean();
    tenantTZ = tenant?.timezone || 'UTC';
  }

  // ── user (workTimezone needed for shiftTZ — same logic as recalculateDayForUser) ──
  const userQuery = { _id: userObjectId };
  if (tenantId) userQuery.tenantId = tenantId;

  const user = await User.findOne(userQuery)
    .select('workingDaysNames workTimezone branches employmentHistory createdAt')
    .lean();
  if (!user) throw new Error(`recalculateMonthForUser: user ${userId} not found`);

  // ✅ shiftTZ: workTimezone الموظف → tenantTZ (نفس منطق recalculateDayForUser)
  const shiftTZ = user.workTimezone || tenantTZ;

  // ── effective branch TZ for display / summary key ─────────
  // ✅ نحسبها هنا للاستخدام في summaryMap key فقط
  //    recalculateDayForUser هو المسؤول عن حساب effectiveTZ للـ records
  const isMultiBranch    = Array.isArray(user.branches) && user.branches.length > 1;
  const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

  let effectiveTZ = tenantTZ;
  if (effectiveBranchId && mongoose.Types.ObjectId.isValid(effectiveBranchId)) {
    const branchDoc = await Branch.findById(effectiveBranchId).select('timezone').lean();
    effectiveTZ = branchDoc?.timezone || tenantTZ;
  }

  // ✅ TZ المستخدم في getDayBoundaries داخل recalculateDayForUser هو shiftTZ
  //    → نستخدم shiftTZ في normalizeDay هنا للتوافق مع dayStart هناك
  const calcTZ = shiftTZ;

  const employmentPeriods = getEmploymentPeriods(user);
  const workingDaysNames  = Array.isArray(user.workingDaysNames) ? user.workingDaysNames : [];

  // ── date range ────────────────────────────────────────────
  const today      = normalizeDay(new Date(), calcTZ).getTime();
  const monthStart = new Date(Date.UTC(year, month - 1, 1));
  const monthEnd   = new Date(Date.UTC(year, month, 0));

  // ── eligible days loop ────────────────────────────────────
  const eligibleDays = [];
  const cursor = new Date(Date.UTC(year, month - 1, 1));

  while (cursor <= monthEnd) {
    if (
      cursor.getTime() <= today &&
      isInsideEmployment(cursor, employmentPeriods, calcTZ)
    ) {
      const iso = cursor.toISOString().slice(0, 10);

      // ✅ weekday بـ shiftTZ — نفس ما يفعله recalculateDayForUser (step 9)
      const weekday = new Date(cursor).toLocaleString('en-US', {
        weekday:  'long',
        timeZone: calcTZ,
      });

      eligibleDays.push({
        iso,
        date:        normalizeDay(cursor, calcTZ), // ✅ نفس dayStart في recalculateDayForUser
        weekday,
        isWorkingDay: workingDaysNames.includes(weekday),
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  // ── fetch existing summaries ──────────────────────────────
  const summaryQuery = {
    user: userObjectId,
    date: { $gte: monthStart, $lte: monthEnd },
  };
  if (tenantId) summaryQuery.tenantId = tenantId;

  const existingSummaries = await DailyAttendanceSummary.find(summaryQuery).lean().session(session);

  // ✅ summaryMap key: نفس dayStart المحسوب بـ calcTZ (= shiftTZ)
  //    هذا يضمن تطابق المفتاح مع ما يحفظه recalculateDayForUser
  const summaryMap = {};
  existingSummaries.forEach(s => {
    // ✅ s.date already normalized UTC midnight by recalculateDayForUser
    //    re-applying normalizeDay risks TZ drift → use raw ISO directly
    summaryMap[s.date.toISOString().slice(0, 10)] = s;
  });

  // ── decide which days to process ──────────────────────────
  let daysToProcess = [];
  if (mode !== 'readonly' && !locked) {
    daysToProcess = eligibleDays.filter(({ iso }) =>
      mode === 'force' ? true : needsSmartRecalc(summaryMap[iso])
    );
  }

  const errors = [];

  // ── process days ──────────────────────────────────────────
  if (daysToProcess.length > 0) {
    // console.log(
    //   `[recalculateMonthForUser] 🔄 user=${userId} | ${year}/${String(month).padStart(2, '0')}` +
    //   ` | mode=${mode} | processing ${daysToProcess.length} day(s)`
    // );

    const tasks = daysToProcess.map(({ date }) => async () => {
      await recalculateDayForUser(
        userObjectId,
        tenantId,
        date,
        null,   // tzFromCheck — recalculateDayForUser يحله بنفسه
        session
      );
    });

    const settled = await runDaysSequentially(tasks);

    settled.forEach((result, i) => {
      if (result.status === 'rejected') {
        const err = result.reason;
        const iso = daysToProcess[i].iso;
        if (err?.message?.includes('Payroll approved')) {
          errors.push({ date: iso, error: 'PAYROLL_LOCKED', skipped: true });
          return;
        }
        if (stopOnError) throw err;
        errors.push({ date: iso, error: err?.message || String(err) });
        console.error(`[recalculateMonthForUser] ❌ ${iso}`, err?.message);
      }
    });

    // ── reload summaries after processing ─────────────────
    const freshSummaries = await DailyAttendanceSummary.find(summaryQuery).lean().session(session);
    freshSummaries.forEach(s => {
      // ✅ same: already normalized, no re-normalization needed
      summaryMap[s.date.toISOString().slice(0, 10)] = s;
    });
  }

  // ── build days array ──────────────────────────────────────
  const days = eligibleDays.map(({ iso, weekday, isWorkingDay }) => {
    const summary  = summaryMap[iso];
    const dayError = errors.find(e => e.date === iso);

    if (!summary) {
      return {
        date: iso, weekday, isWorkingDay,
        decisionType:           null,
        dayStatus:              'unprocessed',
        effectiveWorkingDay:    false,
        nonWorkingReason:       null,
        workMode:               null,
        hasCheckIn:             false,
        hasCheckOut:            false,
        firstCheckInTime:       null,
        lastCheckOutTime:       null,
        firstCheckInTimezone:   null,
        lastCheckOutTimezone:   null,
        shiftTimezone:          null,
        lateMinutes:            0,
        earlyLeaveMinutes:      0,
        transitDeductionMinutes:0,
        gaps:                   [],
        totalGapMinutes:        0,
        earlyArrivalMinutes:    0,
        lateDepartureMinutes:   0,
        allInvalid:             false,
        hasInvalidRecords:      false,
        hasIncompleteRecord:    false,
        branchesVisited:        [],
        transits:               [],
        absenceSnapshot:        null,
        attendedWhileNotWorking:false,
        attendanceInfo:         null,
        hasConflict:            false,
        overtime:               { total: 0, entries: [] },
        bonus:                  { total: 0, entries: [] },
        hasOvertime:            false,
        hasBonus:               false,
        attendancePolicySnapshot: null,
        adminNotes:             ['Not processed yet'],
        error:                  dayError?.error || null,
      };
    }

    const row = summaryToRow(summary, iso, weekday, isWorkingDay);
    if (dayError) row.recalcError = dayError.error;
    return row;
  });

  days.sort((a, b) => b.date.localeCompare(a.date));

  return {
    userId:             String(userId),
    year,
    month,
    mode,
    payrollLocked:      locked,
    recalculated:       daysToProcess.length > 0,
    processedDaysCount: daysToProcess.length,
    processedAt:        new Date(),
    errors:             errors.length ? errors : undefined,
    totals:             buildTotals(days),
    days,
  };
}

/* ============================================================
   🌍 recalculateMonthForAllUsers
============================================================ */
async function recalculateMonthForAllUsers(year, month, opts = {}) {
  const { mode = 'smart', stopOnError = false, tenantId = null } = opts;

  year  = Number(year);
  month = Number(month);

  if (
    !Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
    !Number.isInteger(month) || month < 1    || month > 12
  ) throw new Error('recalculateMonthForAllUsers: invalid year or month');

const userQuery = { 
 // isActive: true, 
  currentEmploymentStatus: 'active', ...workforceFilter() };


  // const userQuery = { isActive: true, currentEmploymentStatus: 'active' };
  if (tenantId) userQuery.tenantId = tenantId;

  const users = await User.find(userQuery).select('_id').lean();


  if (!users.length) return { year, month, mode, totalUsers: 0, results: [], errors: [] };

  // console.log(
  //   `[recalculateMonthForAllUsers] 🚀 mode=${mode} | ${year}/${String(month).padStart(2, '0')} | users: ${users.length}`
  // );

  const results = [];
  const errors  = [];

  for (let i = 0; i < users.length; i += MAX_PARALLEL_USERS) {
    const batch   = users.slice(i, i + MAX_PARALLEL_USERS);
    const settled = await Promise.allSettled(
      batch.map(u =>
        recalculateMonthForUser(u._id, year, month, { mode, tenantId })
      )
    );

    settled.forEach((result, idx) => {
      const uid = String(batch[idx]._id);
      if (result.status === 'fulfilled') {
        const r = result.value;
        results.push({
          userId:            uid,
          mode:              r.mode,
          processedDaysCount:r.processedDaysCount,
          payrollLocked:     r.payrollLocked,
          totals:            r.totals,
          hasErrors:         !!(r.errors?.length),
        });
      } else {
        const err = result.reason;
        if (stopOnError) throw err;
        errors.push({ userId: uid, error: err?.message || String(err) });
        console.error(`[recalculateMonthForAllUsers] ❌ user ${uid}`, err?.message);
      }
    });
  }

  // console.log(
  //   `[recalculateMonthForAllUsers] ✅ Done | success=${results.length} errors=${errors.length}`
  // );

  return {
    year,
    month,
    mode,
    totalUsers:    users.length,
    successCount:  results.length,
    errorCount:    errors.length,
    processedAt:   new Date(),
    results,
    errors:        errors.length ? errors : undefined,
  };
}

module.exports = { recalculateMonthForUser, recalculateMonthForAllUsers };