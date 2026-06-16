// 'use strict';

// /**
//  * ============================================================
//  * buildUserReportData
//  * ============================================================
//  *
//  * Unified data builder for PDF / Excel / API — single user.
//  * Supports: month | year | custom range | full employment period.
//  *
//  * SOURCE OF TRUTH:
//  *   DailyAttendanceSummary  (via recalculateMonthForUser)
//  *   calcPayrollForUser      (salary / deductions)
//  *
//  * KEY DESIGN:
//  *  • Single month-by-month loop that collects BOTH attendance
//  *    days AND payroll in one pass → no duplicate DB calls.
//  *  • Each month item in payroll.items carries its own
//  *    attendanceStats for drill-down in annual reports.
//  *  • mode='readonly' by default — reports never trigger recalc.
//  */

// const mongoose = require('mongoose');
// const User = require('../../models/User');
// const calcPayrollForUser = require('../calcPayrollForUser');
// const { recalculateMonthForUser } = require('../recalculateMonthForUser');

// const {
//   toIsoDate,
//   monthRange,
//   resolveDateRange,
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   buildAttendanceStats,
//   normalisePayroll,
//   emptyPayrollTotals,
//   accumulatePayrollItem,
//   roundObject
// } = require('./reportHelpers');

// /* ============================================================
//    🔄  SINGLE MONTH DATA LOADER
//    Loads attendance days + payroll for one calendar month.
//    Returns null for payroll if the user wasn't employed / no data.
// ============================================================ */

// async function loadMonthData(userId, year, month, mode, periodStartIso, periodEndIso) {
//   // ── Attendance (DailyAttendanceSummary) ──────────────────
//   let monthDays = [];
//   try {
//     const monthReport = await recalculateMonthForUser(
//       userId, year, month, { mode }
//     );

//     for (const d of (monthReport.days || [])) {
//       // Clip to the actual requested period (handles partial months
//       // at the start/end of custom or full ranges)
//       if (d.date >= periodStartIso && d.date <= periodEndIso) {
//         monthDays.push(d);
//       }
//     }
//   } catch (err) {
//     console.warn(`[buildUserReportData] attendance ${year}/${month}:`, err.message);
//   }

//   // ── Payroll ───────────────────────────────────────────────
//   let payrollItem = null;
//   try {
//     const raw = await calcPayrollForUser(userId, year, month);
//     payrollItem = normalisePayroll(raw, year, month);
//   } catch {
//     // Month not worked, no policy, payroll locked, etc. → skip
//   }

//   // Attach per-month attendance stats to the payroll item
//   // so annual reports can show month-by-month breakdown
//   if (payrollItem) {
//     payrollItem.attendanceStats = buildAttendanceStats(monthDays);
//   }

//   return { year, month, days: monthDays, payrollItem };
// }

// /* ============================================================
//    🚀  MAIN EXPORT
// ============================================================ */

// /**
//  * buildUserReportData
//  *
//  * @param {Object}  opts
//  * @param {String}  opts.userId
//  * @param {String}  [opts.from]        custom range start (ISO string)
//  * @param {String}  [opts.to]          custom range end   (ISO string)
//  * @param {Number}  [opts.year]
//  * @param {Number}  [opts.month]       if with year → single month report
//  * @param {'smart'|'force'|'readonly'} [opts.mode='readonly']
//  *
//  * @returns {Promise<UserReportData>}
//  *
//  * @example
//  * // Monthly report
//  * await buildUserReportData({ userId, year: 2025, month: 3 });
//  *
//  * // Annual report
//  * await buildUserReportData({ userId, year: 2025 });
//  *
//  * // Custom range
//  * await buildUserReportData({ userId, from: '2025-01-15', to: '2025-03-31' });
//  *
//  * // Force recompute before generating (after data correction)
//  * await buildUserReportData({ userId, year: 2025, month: 3, mode: 'force' });
//  */
// async function buildUserReportData({
//   userId,
//   from,
//   to,
//   year,
//   month,
//   mode = 'readonly'
// }) {
//   if (!userId) throw new Error('buildUserReportData: userId is required');

//   const userObjectId = new mongoose.Types.ObjectId(String(userId));

//   /* ── 1. Load user ────────────────────────────────────────── */
//   const user = await User.findById(userObjectId)
//     .populate('branches', 'name')
//     .lean();

//   if (!user) throw new Error(`buildUserReportData: user ${userId} not found`);

//   /* ── 2. Resolve period ───────────────────────────────────── */
//   const period = resolveDateRange({ from, to, year, month, user });

//   const periodStartIso = toIsoDate(period.start);
//   const periodEndIso   = toIsoDate(period.end);

//   /* ── 3. Build month list ─────────────────────────────────── */
//   const months = monthRange(period.start, period.end);

//   /* ── 4. Single loop — attendance + payroll together ─────── */
//   const allDays       = [];          // all day rows across the period
//   const payrollItems  = [];          // one item per month (if available)
//   const payrollTotals = emptyPayrollTotals();
//   const yearlyStats   = emptyAttendanceStats(); // grand total stats

//   // Process months sequentially — each month is one attendance query
//   // + one payroll query = 2 DB calls per month (not per day)
//   for (const { year: y, month: m } of months) {
//     const { days, payrollItem } = await loadMonthData(
//       userObjectId, y, m, mode, periodStartIso, periodEndIso
//     );

//     // Accumulate days
//     allDays.push(...days);
//     for (const d of days) accumulateDayIntoStats(yearlyStats, d);

//     // Accumulate payroll
//     if (payrollItem) {
//       payrollItems.push(payrollItem);
//       accumulatePayrollItem(payrollTotals, payrollItem);
//     }
//   }

//   // Sort days oldest → newest for rendering
//   allDays.sort((a, b) => a.date.localeCompare(b.date));

//   /* ── 5. Assemble payroll output ──────────────────────────── */
//   let payroll = null;

//   if (payrollItems.length) {
//     roundObject(payrollTotals);

//     if (period.type === 'month') {
//       // Single month — keep full audit trail in items[0]
//       payroll = {
//         mode:   'month',
//         items:  payrollItems,
//         totals: payrollTotals
//       };
//     } else if (period.type === 'year') {
//       // Annual — items have per-month attendanceStats for drill-down
//       payroll = {
//         mode:   'year',
//         year:   period.year,
//         items:  payrollItems,   // [{year,month,netSalary,deductions,attendanceStats,...}]
//         totals: payrollTotals
//       };
//     } else {
//       // custom / full — provide items + totals, consumers decide display
//       payroll = {
//         mode:   period.type,
//         items:  payrollItems,
//         totals: payrollTotals
//       };
//     }
//   }

//   /* ── 6. User basic ───────────────────────────────────────── */
//   const userBasic = {
//     _id:           user._id,
//     name:          user.name,
//     email:         user.email,
//     salary:        Number(user.salary || 0),
//     role:          user.role,
//     branches:      (user.branches || []).map(b => ({ id: b._id, name: b.name })),
//     workingDaysNames: Array.isArray(user.workingDaysNames) ? user.workingDaysNames : [],
//     workStartTime: user.workStartTime || null,
//     workEndTime:   user.workEndTime   || null,
//     isNightShift:  user.isNightShift  || false,
//     hireDate:      user.employmentStartDate || user.hireDate || user.createdAt || null,
//     currentStatus: user.currentEmploymentStatus || 'active'
//   };

//   /* ── 7. Return ───────────────────────────────────────────── */
//   return {
//     userBasic,
//     period,

//     // Grand total attendance stats for the full period
//     attendanceStats: yearlyStats,

//     // Day-by-day detail — decisionType is source of truth
//     days: allDays,

//     // Salary / deductions — null if no payroll data exists
//     payroll,

//     // Report meta
//     generatedAt: new Date(),
//     mode
//   };
// }

// module.exports = buildUserReportData;

//========================================================================================================















// /**
//  * helpers/reports/buildUserReportData.js
//  * ─────────────────────────────────────────────────────────────
//  * يبني بيانات تقرير موظف واحد — شهري كامل
//  *
//  * يرجع:
//  * {
//  *   userBasic        — بيانات الموظف
//  *   period           — { type:'month', year, month }
//  *   payrollStatus    — 'approved' | 'draft' | 'not_generated'
//  *   payrollRun       — PayrollRun doc (أو null)
//  *   attendanceStats  — ملخص إحصائي للشهر
//  *   days             — DailyAttendanceSummary[] مرتبة بالتاريخ
//  *   leaves           — Leave[] approved للشهر ده
//  *   overtime         — OvertimeEntry[] approved للشهر
//  *   leaveBalance     — UserLeaveYear للسنة دي
//  * }
//  *
//  * RULES:
//  *  • الموظف لازم يكون currentEmploymentStatus = 'active'
//  *  • requireApprovedPayroll=true (default): لازم PayrollRun approved
//  *    لو false: بيرجع البيانات حتى لو draft أو مفيش payroll خالص
//  *  • mode='readonly' → مفيش recalc
//  */

// const mongoose = require('mongoose');
// const User  = require('../../models/User');
// const PayrollRun  = require('../../models/PayrollRun');
// const Leave = require('../../models/leave.model');
// const OvertimeEntry  = require('../../models/OvertimeEntry');
// const UserLeaveYear  = require('../../models/UserLeaveYear');
// const DailyAttendanceSummary = require('../../models/DailyAttendanceSummary');
// const normalizeDay = require('../../helpers/normalizeDay');
// const {
//   emptyAttendanceStats,
//   accumulateDayIntoStats,
//   roundObject
// } = require('./reportHelpers');

// /* ══════════════════════════════════════════════════════════════
//    DATE HELPERS — بدون timezone مشاكل
// ══════════════════════════════════════════════════════════════ */
// function monthStart(y, m) {
//   return new Date(y, m - 1, 1, 0, 0, 0, 0);
// }
// function monthEnd(y, m) {
//   return new Date(y, m, 1, 0, 0, 0, 0); // exclusive
// }

// /* ══════════════════════════════════════════════════════════════
//    PAYROLL HELPERS
// ══════════════════════════════════════════════════════════════ */
// function normalisePayrollRun(run) {
//   if (!run) return null;
//   return {
//     id:     String(run._id),
//     status: run.status || 'draft',

//     // Salary
//     baseSalary:          run.baseSalary          ?? 0,
//     dailySalary:         run.dailySalary         ?? 0,
//     hourlySalary:        run.hourlySalary        ?? 0,
//     netSalary:           run.netSalary           ?? 0,
//     expectedWorkingDays: run.expectedWorkingDays ?? 0,
//     actualWorkingDays:   run.actualWorkingDays   ?? 0,

//     // Deductions
//     deductions: {
//       absence:   run.deductions?.absence   ?? 0,
//       late:      run.deductions?.late      ?? 0,
//       earlyLeave:run.deductions?.earlyLeave?? 0,
//       transit:   run.deductions?.transit   ?? 0,
//       total:     run.deductions?.total     ?? 0,
//     },

//     // Overtime
//     overtime: {
//       total:     run.overtime?.total     ?? 0,
//       breakdown: run.overtime?.breakdown ?? [],
//     },

//     // Bonus
//     bonus: {
//       total:     run.bonus?.total     ?? 0,
//       breakdown: run.bonus?.breakdown ?? [],
//     },

//     // Details
//     details: {
//       paidLeaveDays:      run.details?.paidLeaveDays      ?? 0,
//       approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0,
//       absences:           run.details?.absences           ?? 0,
//       lateDeductionDays:  run.details?.lateDeductionDays  ?? 0,
//     },

//     // Policy timeline
//     policyTimeline: run.policyTimeline ?? [],

//     // Audit
//     generatedAt:  run.generatedAt  || null,
//     generatedBy:  run.generatedBy  || null,
//     regeneratedAt:run.regeneratedAt|| null,
//     approvedAt:   run.approvedAt   || null,
//     approvedBy:   run.approvedBy   || null,
//     notes:        run.notes        || null,
//   };
// }

// /* ══════════════════════════════════════════════════════════════
//    LEAVES HELPER
// ══════════════════════════════════════════════════════════════ */
// function normaliseLeaves(leaves) {
//   return (leaves || []).map(l => ({
//     id:          String(l._id),
//     leaveType:   l.leaveType,
//     startDate:   l.startDate,
//     endDate:     l.endDate,
//     totalDays:   l.totalDays,
//     isPaid:      l.isPaid,
//     status:      l.status,
//     reason:      l.reason || null,
//     decidedBy:   l.decidedBy || null,
//     decidedAt:   l.decidedAt || null,
//   }));
// }

// /* ══════════════════════════════════════════════════════════════
//    OVERTIME HELPER
// ══════════════════════════════════════════════════════════════ */
// function normaliseOvertime(entries) {
//   return (entries || []).map(e => ({
//     id:           String(e._id),
//     date:         e.date,
//     type:         e.type,
//     source:       e.source,
//     status:       e.status,
//     minutes:      e.minutes,
//     cappedMinutes:e.cappedMinutes,
//     amount:       e.amount,
//     rateType:     e.rateType,
//     multiplier:   e.multiplier,
//     fixedRatePerHour: e.fixedRatePerHour || null,
//     hourlySalary: e.hourlySalary,
//     notes:        e.notes || null,
//   }));
// }

// /* ══════════════════════════════════════════════════════════════
//    LEAVE BALANCE HELPER
// ══════════════════════════════════════════════════════════════ */
// function normaliseLeaveBalance(lyDoc) {
//   if (!lyDoc) return null;
//   return {
//     year: lyDoc.year,
//     annual: {
//       total:     lyDoc.annual?.total    ?? 0,
//       usedPaid:  lyDoc.annual?.usedPaid ?? 0,
//       remaining: (lyDoc.annual?.total ?? 0) - (lyDoc.annual?.usedPaid ?? 0),
//     },
//     sick: {
//       total:     lyDoc.sick?.total    ?? 0,
//       usedPaid:  lyDoc.sick?.usedPaid ?? 0,
//       remaining: (lyDoc.sick?.total ?? 0) - (lyDoc.sick?.usedPaid ?? 0),
//     },
//     unpaid: {
//       absentDays:      lyDoc.unpaid?.absentDays      ?? 0,
//       unpaidLeaveDays: lyDoc.unpaid?.unpaidLeaveDays ?? 0,
//     },
//     policySnapshot: lyDoc.policySnapshot || null,
//     effectiveFrom:  lyDoc.effectiveFrom  || null,
//     effectiveTo:    lyDoc.effectiveTo    || null,
//   };
// }

// /* ══════════════════════════════════════════════════════════════
//    DAY NORMALISER — يضيف weekday label
// ══════════════════════════════════════════════════════════════ */
// const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

// function normaliseDays(days) {
//   return days.map(d => {
//    // const dateObj = new Date(d.date);
//    const dateObj = normalizeDay(d.date);

//     const y = dateObj.getFullYear();
//     const m = String(dateObj.getMonth() + 1).padStart(2, '0');
//     const day = String(dateObj.getDate()).padStart(2, '0');

//     return {
//       date: `${y}-${m}-${day}`,
//       weekday:     WEEKDAYS[dateObj.getDay()],
//       decisionType:d.decisionType,
//       dayStatus:   d.dayStatus,
//       workMode:    d.workMode || 'ONSITE',

//       // Check-in / out
//       hasCheckIn:       d.hasCheckIn  || false,
//       hasCheckOut:      d.hasCheckOut || false,
//       firstCheckInTime: d.firstCheckInTime  || null,
//       lastCheckOutTime: d.lastCheckOutTime  || null,

//       // Minutes
//       totalLateMinutes:             d.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       d.totalEarlyLeaveMinutes       || 0,
//       totalTransitDeductionMinutes: d.totalTransitDeductionMinutes || 0,
//       earlyArrivalMinutes:          d.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         d.lateDepartureMinutes         || 0,

//       // Context
//       nonWorkingReason: d.nonWorkingReason || null,
//       adminNotes:       d.adminNotes       || [],
//       adminOverride:    d.adminOverride?.applied ? {
//         decision:   d.adminOverride.decision,
//         decidedBy:  d.adminOverride.decidedBy,
//         decidedAt:  d.adminOverride.decidedAt,
//         reason:     d.adminOverride.reason,
//       } : null,

//       // Transits
//       transits: (d.transits || []).map(t => ({
//         fromBranchName:   t.fromBranchName || null,
//         toBranchName:     t.toBranchName   || null,
//         gapMinutes:       t.gapMinutes     || 0,
//         threshold:        t.threshold      || 0,
//         deductionMinutes: t.deductionMinutes || 0,
//         paid:             t.paid           || false,
//       })),

//       // Policy snapshot for this day
//       policyGrace: d.attendancePolicySnapshot?.grace || null,
//       policyRates: d.attendancePolicySnapshot?.rates || null,

//       // Branches visited
//       branchesVisited: (d.branchesVisited || []).map(b => ({
//         id: b.branch, name: b.name
//       })),

//       attendanceCount: d.attendanceCount || 0,
//       allInvalid:      d.allInvalid      || false,
//       payrollLocked:   d.payrollLocked   || false,
//     };
//   });
// }

// /* ══════════════════════════════════════════════════════════════
//    MAIN
// ══════════════════════════════════════════════════════════════ */
// async function buildUserReportData(userId, year, month, options = {}) {
//   const {
//     requireApprovedPayroll = true,
//     includeLeaves          = true,
//     includeOvertime        = true,
//     includeLeaveBalance    = true,
//   } = options;

//   const y   = Number(year);
//   const m   = Number(month);
//   const uid = new mongoose.Types.ObjectId(String(userId));

//   if (
//     !Number.isInteger(y) || y < 2000 || y > 2100 ||
//     !Number.isInteger(m) || m < 1    || m > 12
//   ) throw Object.assign(new Error('Invalid year or month'), { statusCode: 400 });

//   /* ── 1. الموظف ──────────────────────────────── */
//   const user = await User.findById(uid)
//     .populate('branches',    'name')
//     .populate('departments', 'name')
//     .populate('adminScope.branches', 'name')
//     .lean();

//   if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });

//   const empStatus = user.currentEmploymentStatus || 'active';
//   if (empStatus !== 'active') {
//     throw Object.assign(
//       new Error(`Employee is not active (status: ${empStatus})`),
//       { statusCode: 403, employmentStatus: empStatus }
//     );
//   }

//   /* ── 2. الـ queries الموازية ─────────────────── */
//   const start = monthStart(y, m);
//   const end   = monthEnd(y, m);

//   const queries = [
//     // [0] PayrollRun — جيب آخر واحد للشهر ده (draft أو approved)
//     PayrollRun.findOne({
//       user: uid,
//       'period.year':  y,
//       'period.month': m,
//     }).sort({ createdAt: -1 }).lean(),

//     // [1] DailyAttendanceSummary — كل أيام الشهر
//     DailyAttendanceSummary.find({
//       user: uid,
//       date: { $gte: start, $lt: end }
//     }).sort({ date: 1 }).lean(),
//   ];

//   if (includeLeaves) {
//     queries.push(
//       // [2] Leaves — approved/pending للشهر
//       Leave.find({
//         user: uid,
//         status: { $in: ['approved', 'pending'] },
//         $or: [
//           { startDate: { $gte: start, $lt: end } },
//           { endDate:   { $gte: start, $lt: end } },
//           { startDate: { $lt: start }, endDate: { $gte: end } },
//         ]
//       }).sort({ startDate: 1 }).lean()
//     );
//   }

//   if (includeOvertime) {
//     queries.push(
//       // [3] OvertimeEntries — approved للشهر
//       OvertimeEntry.find({
//         user:   uid,
//         date:   { $gte: start, $lt: end },
//         status: 'approved',
//       }).sort({ date: 1 }).lean()
//     );
//   }

//   if (includeLeaveBalance) {
//     queries.push(
//       // [4] UserLeaveYear — السنة دي
//       UserLeaveYear.findOne({ user: uid, year: y }).lean()
//     );
//   }

//   const results = await Promise.all(queries);

//   let qi = 0;
//   const payrollRunRaw  = results[qi++];
//   const daysRaw        = results[qi++];
//   const leavesRaw      = includeLeaves       ? results[qi++] : [];
//   const overtimeRaw    = includeOvertime     ? results[qi++] : [];
//   const leaveYearRaw   = includeLeaveBalance ? results[qi++] : null;

//   /* ── 3. PayrollRun status ────────────────────── */
//   let payrollStatus = 'not_generated';
//   if (payrollRunRaw) {
//     payrollStatus = payrollRunRaw.status; // 'draft' | 'approved'
//   }

//   // if (requireApprovedPayroll && payrollStatus !== 'approved') {
//   //   throw Object.assign(
//   //     new Error(
//   //       payrollStatus === 'not_generated'
//   //         ? `No payroll found for ${y}/${String(m).padStart(2,'0')}`
//   //         : `Payroll is not approved yet (status: ${payrollStatus})`
//   //     ),
//   //     { statusCode: 404, payrollStatus, noApprovedPayroll: true }
//   //   );
//   // }

//   /* ── 4. حساب attendance stats ────────────────── */
//   const attStats = emptyAttendanceStats();
//   for (const d of daysRaw) accumulateDayIntoStats(attStats, d);
//   attStats.remoteWorkDays = daysRaw.filter(
//     d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE'
//   ).length;
//   attStats.onsiteWorkDays = daysRaw.filter(
//     d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE'
//   ).length;
//   roundObject(attStats);

//   /* ── 5. UserBasic ────────────────────────────── */
//   const userBasic = {
//     id:               String(user._id),
//     name:             user.name,
//     email:            user.email,
//     role:             user.role,
//     salary:           user.salary,
//     workStartTime:    user.workStartTime,
//     workEndTime:      user.workEndTime,
//     workingDaysNames: user.workingDaysNames || [],
//     workingHoursPerDay: user.workingHoursPerDay || 8,
//     isNightShift:     user.isNightShift || false,
//     branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
//     departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
//     currentStatus:        empStatus,
//     employmentStartDate:  user.employmentStartDate || null,
//     employmentHistory: user.employmentHistory || [],
//      // 🔴 admin scope
//  // adminScope: user.adminScope || null,
//   adminScope: user.adminScope
//   ? {
//       type: user.adminScope.type,
//       branches: (user.adminScope.branches || []).map(b => ({
//         id: b._id,
//         name: b.name
//       }))
//     }
//   : null,
//   };

//   return {
//     userBasic,
//     period:        { type: 'month', year: y, month: m },
//     payrollStatus,
//     payrollRun:    normalisePayrollRun(payrollRunRaw),
//     attendanceStats: attStats,
//     days:          normaliseDays(daysRaw),
//     leaves:        normaliseLeaves(leavesRaw),
//     overtime:      normaliseOvertime(overtimeRaw),
//     leaveBalance:  normaliseLeaveBalance(leaveYearRaw),
//   };
// }

// module.exports = buildUserReportData;

//---------------------------------------------------------------------------------










/**
 * helpers/reports/buildUserReportData.js
 * ─────────────────────────────────────────────────────────────
 * يبني بيانات تقرير موظف واحد — شهري كامل
 *
 * يرجع:
 * {
 *   userBasic        — بيانات الموظف
 *   period           — { type:'month', year, month }
 *   payrollStatus    — 'approved' | 'draft' | 'not_generated'
 *   payrollRun       — PayrollRun doc (أو null)
 *   attendanceStats  — ملخص إحصائي للشهر
 *   days             — DailyAttendanceSummary[] مرتبة بالتاريخ
 *   leaves           — Leave[] approved للشهر ده
 *   overtime         — OvertimeEntry[] approved للشهر
 *   leaveBalance     — UserLeaveYear للسنة دي
 * }
 *
 * RULES:
 *  • الموظف لازم يكون currentEmploymentStatus = 'active'
 *  • requireApprovedPayroll=true (default): لازم PayrollRun approved
 *    لو false: بيرجع البيانات حتى لو draft أو مفيش payroll خالص
 *  • mode='readonly' → مفيش recalc
 */



/* ============================================================
   helpers/reports/buildUserReportData.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const User                   = require('../../../models/User');
const PayrollRun             = require('../../../models/PayrollRun');
const Leave                  = require('../../../models/leave.model');
const OvertimeEntry          = require('../../../models/OvertimeEntry');
const UserLeaveYear          = require('../../../models/UserLeaveYear');
const DailyAttendanceSummary = require('../../../models/DailyAttendanceSummary');
const Feedback               = require('../../../models/Feedback');

const normaliseDays = require('../shared/normaliseDays');

const enrichPoliciesWithBranchNames =
  require('../../payroll/enrichPoliciesWithBranchNames');

const Tenant = require('../../../models/Tenant');


const {normalizeDay,resolveTimezone,isValidTimezone} = require('../../normalizeDay');
const { emptyAttendanceStats, accumulateDayIntoStats, roundObject } = require('../shared/reportHelpers');

/* ============================================================
   DATE HELPERS
============================================================ */
// ✅ بعد
function monthStart(y, m) { return new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0)); }
function monthEnd(y, m)   { return new Date(Date.UTC(y, m,     1, 0, 0, 0, 0)); }

/* ============================================================
   NORMALISERS — pure functions، مش محتاجين تغيير
============================================================ */
function normalisePayrollRun(run) {
  if (!run) return null;
  return {
    id: String(run._id), status: run.status || 'draft',
    baseSalary: run.baseSalary ?? 0, dailySalary: run.dailySalary ?? 0,
    hourlySalary: run.hourlySalary ?? 0, netSalary: run.netSalary ?? 0,
    expectedWorkingDays: run.expectedWorkingDays ?? 0, actualWorkingDays: run.actualWorkingDays ?? 0,
    deductions: { absence: run.deductions?.absence ?? 0, late: run.deductions?.late ?? 0, earlyLeave: run.deductions?.earlyLeave ?? 0, transit: run.deductions?.transit ?? 0,gap:       run.deductions?.gap       ?? 0,  total: run.deductions?.total ?? 0 },
    overtime: { total: run.overtime?.total ?? 0, breakdown: run.overtime?.breakdown ?? [] },
    bonus:    { total: run.bonus?.total    ?? 0, breakdown: run.bonus?.breakdown    ?? [] },
    details: { paidLeaveDays: run.details?.paidLeaveDays ?? 0, approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0, absences: run.details?.absences ?? 0, lateDeductionDays: run.details?.lateDeductionDays ?? 0 },
    policyTimeline: run.policyTimeline ?? [],
    generatedAt: run.generatedAt || null, generatedBy: run.generatedBy || null,
    regeneratedAt: run.regeneratedAt || null, approvedAt: run.approvedAt || null,
    approvedBy: run.approvedBy || null, notes: run.notes || null,
  };
}

function normaliseLeaves(leaves) {
  return (leaves || []).map(l => ({
    id: String(l._id), leaveType: l.leaveType, startDate: l.startDate,
    endDate: l.endDate, totalDays: l.totalDays, isPaid: l.isPaid,
    status: l.status, reason: l.reason || null, decidedBy: l.decidedBy?.name || null,decidedAt: l.decidedAt || null,
  }));
}

function normaliseOvertime(entries) {
  return (entries || []).map(e => ({
    id: String(e._id), date: e.date, policyName: e.policyName || null,
policyVersion: e.policyVersion || null,type: e.type, source: e.source, status: e.status,
    minutes: e.minutes, cappedMinutes: e.cappedMinutes, amount: e.amount,
    rateType: e.rateType, multiplier: e.multiplier, fixedRatePerHour: e.fixedRatePerHour || null,
    hourlySalary: e.hourlySalary, 
    notes: e.notes || null,
      // ✅ policy snapshot للعرض حتى لو السياسة اتحذفت
    // policySnapshot: e.policySnapshot ? {
    //   policyId:   e.policySnapshot.policyId  || null,
    //   name:       e.policySnapshot.name      || null,
    //   scope:      e.policySnapshot.scope     || null,
    //   timezone:   e.policySnapshot.timezone  || null,
    //   capturedAt: e.policySnapshot.capturedAt || null,
    // } : null,
policySnapshot: e.policySnapshot || null,
  }));
}

function normaliseLeaveBalance(lyDoc) {
  if (!lyDoc) return null;
  return {
    year: lyDoc.year,
    annual: { total: lyDoc.annual?.total ?? 0, usedPaid: lyDoc.annual?.usedPaid ?? 0, remaining: (lyDoc.annual?.total ?? 0) - (lyDoc.annual?.usedPaid ?? 0) },
    sick:   { total: lyDoc.sick?.total   ?? 0, usedPaid: lyDoc.sick?.usedPaid   ?? 0, remaining: (lyDoc.sick?.total   ?? 0) - (lyDoc.sick?.usedPaid   ?? 0) },
    unpaid: { absentDays: lyDoc.unpaid?.absentDays ?? 0, unpaidLeaveDays: lyDoc.unpaid?.unpaidLeaveDays ?? 0 },
    policySnapshot: lyDoc.policySnapshot || null, effectiveFrom: lyDoc.effectiveFrom || null, effectiveTo: lyDoc.effectiveTo || null,
  };
}

// const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];


function normaliseFeedback(entries) {
  return (entries || []).map(f => ({
    id:                String(f._id),
    message:           f.message,
    isWarning:         f.isWarning         || false,
    visibleToEmployee: f.visibleToEmployee || false,
    createdBy:         f.createdBy         || null,
    createdAt:         f.createdAt         || null,
    isEdited:          f.isEdited          || false,
    editedAt:          f.editedAt          || null,
  }));
};
// function normaliseDays(days,timezone) {
//   return days.map(d => {
//     // const dateObj = normalizeDay(d.date);
//     // const y = dateObj.getFullYear(),
//     //  mo = String(dateObj.getMonth()+1).padStart(2,'0'), 
//     //  dy = String(dateObj.getDate()).padStart(2,'0');



// // ✅ بعد — استخدم UTC methods
// const dateObj = normalizeDay(d.date, timezone);
// if (!dateObj) return null;
// const y  = dateObj.getUTCFullYear();
// const mo = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
// const dy = String(dateObj.getUTCDate()).padStart(2, '0');
// // weekday:

// const weekday = WEEKDAYS[dateObj.getUTCDay()];

//     return {
//       date: `${y}-${mo}-${dy}`, 
//       weekday: weekday,
//      // WEEKDAYS[dateObj.getDay()],
//       decisionType: d.decisionType, dayStatus: d.dayStatus, workMode: d.workMode || 'ONSITE',
//        shiftTimezone: d.shiftTimezone || timezone, 
//       hasCheckIn: d.hasCheckIn || false, hasCheckOut: d.hasCheckOut || false,
//       hasIncompleteRecord: d.hasIncompleteRecord || false,
//       workingRecordsCount: d.workingRecordsCount || 0, 
//       firstCheckInTime: d.firstCheckInTime || null, lastCheckOutTime: d.lastCheckOutTime || null,
//         firstCheckInTimezone: d.firstCheckInTimezone || null,  // ✅ جديد
//       lastCheckOutTimezone: d.lastCheckOutTimezone || null,
//       totalLateMinutes: d.totalLateMinutes || 0, totalEarlyLeaveMinutes: d.totalEarlyLeaveMinutes || 0,
//       totalTransitDeductionMinutes: d.totalTransitDeductionMinutes || 0,
//       totalGapDeductionMinutes:
//   (d.gaps || []).reduce(
//     (s, g) => s + (g.deductionMinutes || 0),
//     0
//   ),
//       earlyArrivalMinutes: d.earlyArrivalMinutes || 0, lateDepartureMinutes: d.lateDepartureMinutes || 0,
//       totalGapMinutes:
//   (d.gaps || []).reduce(
//     (s, g) => s + (g.gapMinutes || 0),
//     0
//   ),
//       //  totalGapMinutes: d.totalGapMinutes || 0,
//       gaps: (d.gaps || []).map(g => ({
//         gapMinutes:       g.gapMinutes       || 0,
//         deductionMinutes: g.deductionMinutes || 0,
//       })),
//       nonWorkingReason: d.nonWorkingReason || null, adminNotes: d.adminNotes || [],
//       adminOverride: d.adminOverride?.applied ? { decision: d.adminOverride.decision, decidedBy: d.adminOverride.decidedBy, decidedAt: d.adminOverride.decidedAt, reason: d.adminOverride.reason } : null,
//       transits: (d.transits || []).map(t => ({ fromBranchName: t.fromBranchName||null, toBranchName: t.toBranchName||null, gapMinutes: t.gapMinutes||0, threshold: t.threshold||0, deductionMinutes: t.deductionMinutes||0, paid: t.paid||false })),
//       policyGrace: d.attendancePolicySnapshot?.grace || null,
//        policyRates: d.attendancePolicySnapshot?.rates || null,

//        policySnapshot: d.attendancePolicySnapshot
//   ? {
//       policyId: d.attendancePolicySnapshot.policyId || null,
//       name: d.attendancePolicySnapshot.name || null,
//       scope: d.attendancePolicySnapshot.scope || null,
//       timezone: d.attendancePolicySnapshot.timezone || timezone,
//       version: d.attendancePolicySnapshot.version || null,

//       effectiveFrom:
//         d.attendancePolicySnapshot.effectiveFrom || null,

//       effectiveTo:
//         d.attendancePolicySnapshot.effectiveTo || null,

//       grace: d.attendancePolicySnapshot.grace || {},

//       rates: d.attendancePolicySnapshot.rates || {},

//       absence: d.attendancePolicySnapshot.absence || {},
//     }
//   : null,

//       branchesVisited: (d.branchesVisited || []).map(b => ({ id: b.branch, name: b.name })),
//       attendanceCount: d.attendanceCount || 0, allInvalid: d.allInvalid || false, payrollLocked: d.payrollLocked || false,
//     };
//   }).filter(Boolean);
// }

/* ============================================================
   MAIN
   ✅ tenantId في الـ options
============================================================ */
async function buildUserReportData(userId, year, month, options = {}) {
  const {
    tenantId,                        // ✅ مطلوب دايماً
    requireApprovedPayroll = true,
    includeLeaves          = true,
    includeOvertime        = true,
    includeLeaveBalance    = true,
     includeFeedback        = true, 
     timezone ,
  } = options;

      let tz = timezone;

if (!tz || !isValidTimezone(tz)) {
  const tenant = tenantId
    ? await Tenant.findById(tenantId).select('timezone').lean()
    : null;

  tz = resolveTimezone(null, tenant);
}

  const y   = Number(year), m = Number(month);
  const uid = new mongoose.Types.ObjectId(String(userId));

  if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12)
    throw Object.assign(new Error('Invalid year or month'), { statusCode: 400 });

  // ✅ tenantId في الـ User query
  const userQuery = { _id: uid };
  if (tenantId) userQuery.tenantId = tenantId;

  const user = await User.findOne(userQuery)
    .populate('branches', 'name').populate('departments', 'name').populate('adminScope.branches', 'name').lean();

  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });



  const empStatus = user.currentEmploymentStatus || 'active';
  if (empStatus !== 'active')
    throw Object.assign(new Error(`Employee is not active (status: ${empStatus})`), { statusCode: 403, employmentStatus: empStatus });

  const start = monthStart(y, m), end = monthEnd(y, m);

  // ✅ tenantId في كل الـ queries
  const tenantFilter = tenantId ? { tenantId } : {};

  const queries = [
    // [0] PayrollRun
    PayrollRun.findOne({ user: uid, 'period.year': y, 'period.month': m, ...tenantFilter }).sort({ createdAt: -1 }).populate('generatedBy', 'name email')
.populate('regeneratedBy', 'name email')
.populate('approvedBy', 'name email')
.sort({ createdAt: -1 }).lean(),

    // [1] DailyAttendanceSummary
    DailyAttendanceSummary.find({ user: uid, date: { $gte: start, $lt: end }, ...tenantFilter }).sort({ date: 1 }).lean(),
  ];

  if (includeLeaves) {
    queries.push(
      // [2] Leaves
      Leave.find({
        user: uid,
        status: { $in: ['approved', 'pending'] },
        $or: [
          { startDate: { $gte: start, $lt: end } },
          { endDate:   { $gte: start, $lt: end } },
          { startDate: { $lt: start }, endDate: { $gte: end } },
        ],
        ...tenantFilter,
      }).populate('decidedBy', 'name email').sort({ startDate: 1 }).lean()
    );
  }

  if (includeOvertime) {
    queries.push(
      // [3] OvertimeEntries
      OvertimeEntry.find({ user: uid, date: { $gte: start, $lt: end }, status: 'approved', ...tenantFilter }).sort({ date: 1 }).lean()
    );
  }

  if (includeLeaveBalance) {
    queries.push(
      // [4] UserLeaveYear
      UserLeaveYear.findOne({ user: uid, year: y, ...tenantFilter }).lean()
    );
  }

    if (includeFeedback) {
    queries.push(
      // ✅ بنجيب الـ feedback اللي مش محذوف فقط
      Feedback.find({
        user: uid, isDeleted: { $ne: true }, ...tenantFilter,
      }).sort({ createdAt: -1 }).lean()
    );
  }

  const results = await Promise.all(queries);

  let qi = 0;
  const payrollRunRaw = results[qi++];
  const daysRaw       = results[qi++];
  const leavesRaw     = includeLeaves       ? results[qi++] : [];
  const overtimeRaw   = includeOvertime     ? results[qi++] : [];

//   const overtimePolicies = [
//   ...new Map(
//     (overtimeRaw || [])
//       .filter(e => e.policySnapshot)
//       .map(e => {
//         const p = e.policySnapshot;

//         return [
//           `${p.policyId}-${p.version}`,
//           {
//             ...p,

//             effectiveFrom:
//               p.effectiveFrom || null,

//             effectiveTo:
//               p.effectiveTo || null,

//             rules:
//               p.rules || [],

//             monthlyCapMinutes:
//               p.monthlyCapMinutes || null,
//           }
//         ];
//       })
//   ).values()
// ];

  const leaveYearRaw  = includeLeaveBalance ? results[qi++] : null;
const feedbackRaw   = includeFeedback     ? results[qi++] : [];  

  let payrollStatus = 'not_generated';
  if (payrollRunRaw) payrollStatus = payrollRunRaw.status;

  // const attStats = emptyAttendanceStats();
  // for (const d of daysRaw) accumulateDayIntoStats(attStats, d);
  // ✅ بعد — normalise الأول، وبعدين accumulate
const normalisedDays = normaliseDays(daysRaw, tz);

const attStats = emptyAttendanceStats();
for (const d of normalisedDays) accumulateDayIntoStats(attStats, d);


  // attStats.remoteWorkDays = daysRaw.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
  // attStats.onsiteWorkDays = daysRaw.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
  // ✅ في الـ attStats
attStats.remoteWorkDays = normalisedDays.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
attStats.onsiteWorkDays = normalisedDays.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
  roundObject(attStats);

  const userBasic = {
    id: String(user._id), name: user.name, email: user.email, role: user.role,
    salary: user.salary, workStartTime: user.workStartTime, workEndTime: user.workEndTime,
        workTimezone:     user.workTimezone || null,  

    workingDaysNames: user.workingDaysNames || [], workingHoursPerDay: user.workingHoursPerDay || 8,
    isNightShift: user.isNightShift || false,
    branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
    departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
    currentStatus: empStatus, employmentStartDate: user.employmentStartDate || null,
    employmentHistory: user.employmentHistory || [],
    adminScope: user.adminScope ? { type: user.adminScope.type, branches: (user.adminScope.branches || []).map(b => ({ id: b._id, name: b.name })) } : null,
  };
 // ── Feedback summary ─────────────────────────────────────
  const allFeedback = normaliseFeedback(feedbackRaw);
  const feedbackSummary = {
    total:    allFeedback.length,
    warnings: allFeedback.filter(f => f.isWarning).length,
    notes:    allFeedback.filter(f => !f.isWarning).length,
    entries:  allFeedback,
  };






// console.log(
//   'OT policies:',
//   payrollRunRaw?.overtime?.policyTimeline
// );

// console.log(
//   'Bonus policies:',
//   payrollRunRaw?.bonus?.policyTimeline
// );

  return {
    userBasic,
    period:         { type: 'month', year: y, month: m },
    payrollStatus,
    payrollRun:     normalisePayrollRun(payrollRunRaw),
    attendanceStats: attStats,
    // days:  normaliseDays(daysRaw,tz),
    // ✅ في الـ return
days: normalisedDays,  // ← بدل normaliseDays(daysRaw, tz)
    leaves:         normaliseLeaves(leavesRaw),
    overtime:       normaliseOvertime(overtimeRaw),
    leaveBalance:   normaliseLeaveBalance(leaveYearRaw),
     feedback:        feedbackSummary, 
attendancePolicies:
  await enrichPoliciesWithBranchNames(
    payrollRunRaw?.policyTimeline || [],
    tenantId
  ),
  // overtimePolicies,
  // overtimePolicies:
  // payrollRunRaw?.overtime?.policyTimeline || [],
overtimePolicies:
  await enrichPoliciesWithBranchNames(
    payrollRunRaw?.overtime?.policyTimeline || [],
    tenantId
  ),
// bonusPolicies:
//   payrollRunRaw?.bonus?.policyTimeline || [],

bonusPolicies:
  await enrichPoliciesWithBranchNames(
    payrollRunRaw?.bonus?.policyTimeline || [],
    tenantId
  ),
  
  allowedTransitMinutes:
  user.allowedTransitMinutes ?? null,
     timezone: tz,
  };
}

module.exports = buildUserReportData;