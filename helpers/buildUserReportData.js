//no need

// // helpers/buildUserReportData.js

// const mongoose = require('mongoose');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');

// /**
//  * 🔎 Helper: رجّع اسم اليوم (Monday, Tuesday...) كقيمة ثابتة
//  */
// function getWeekdayName(date) {
//   return date.toLocaleDateString('en-US', { weekday: 'long' });
// }

// /**
//  * 🔧 Helper: رجّع ISO date من نوع YYYY-MM-DD
//  */
// function toIsoDate(date) {
//   const d = new Date(date);
//   d.setHours(0, 0, 0, 0);
//   return d.toISOString().slice(0, 10);
// }

// /**
//  * 🧠 تصنيف اليوم Day Type حسب سجلات الحضور:
//  *
//  * priority:
//  * 1) لو فيه record valid بـ dayStatus = "working"     → "working"
//  * 2) لو فيه "leave_paid"                              → "leave_paid"
//  * 3) لو فيه "absent" معمول من الإجازة (leave_unpaid) → "leave_unpaid"
//  * 4) لو مفيش أي valid records:
//  *    - لو اليوم من أيام العمل للموظف                → "absent"
//  *    - لو مش يوم عمل                                 → "off"
//  * 5) لو مفيش غير سجلات invalid                       → "invalid"
//  */
// function classifyDay({ records, isWorkingDay }) {
//   const valid = records.filter((r) => !r.invalidated);
//   const invalidOnly = records.length > 0 && valid.length === 0;

//   if (valid.length === 0) {
//     if (invalidOnly) return 'invalid';
//     return isWorkingDay ? 'absent' : 'off';
//   }

//   // فيه سجلات valid
//   const hasWorking = valid.some((r) => r.dayStatus === 'working');
//   if (hasWorking) return 'working';

//   const hasLeavePaid = valid.some((r) => r.dayStatus === 'leave_paid');
//   if (hasLeavePaid) return 'leave_paid';

//   // unpaid leave (absent نازل من approveLeave)
//   // const unpaidLeaveRecord = valid.find(
//   //   (r) =>
//   //     r.dayStatus === 'absent' &&
//   //     r.metadata &&
//   //     r.metadata.source === 'auto.approveLeave_v2'
//   // );
//   // if (unpaidLeaveRecord) return 'leave_unpaid';
// const hasUnpaidLeave = valid.some(r =>
//   ['leave_unpaid', 'unpaid_leave', 'absent'].includes(r.dayStatus)
// );

// if (hasUnpaidLeave) return 'leave_unpaid';

//   // أي حالة تانية نتعامل معاها كـ غياب
//   return 'absent';
// }

// /**
//  * 🗓️ تحديد الفترة المطلوبة بناءً على:
//  *  - from & to → فترة مخصصة
//  *  - year & month → شهر محدد
//  *  - year فقط → سنة كاملة
//  *  - بدون أي حاجة → من تاريخ توظيف الموظف لحد النهاردة
//  */
// function resolveDateRange({ from, to, year, month, user }) {
//   const now = new Date();
//   let start;
//   let end;
//   let type;
//   let label;
//   let y = null;
//   let m = null;

//   if (from && to) {
//     start = new Date(from);
//     end = new Date(to);
//     start.setHours(0, 0, 0, 0);
//     end.setHours(23, 59, 59, 999);
//     type = 'custom';
//     label = `${toIsoDate(start)} → ${toIsoDate(end)}`;
//   } else if (year && month) {
//     y = Number(year);
//     m = Number(month);
//     start = new Date(y, m - 1, 1, 0, 0, 0, 0);
//     end = new Date(y, m, 0, 23, 59, 59, 999);
//     type = 'month';
//     label = `Month ${m}/${y}`;
//   } else if (year) {
//     y = Number(year);
//     start = new Date(y, 0, 1, 0, 0, 0, 0);
//     end = new Date(y, 11, 31, 23, 59, 59, 999);
//     type = 'year';
//     label = `Year ${y}`;
//   } else {
//     const hire =
//       user.hireDate ||
//       user.employmentStartDate ||
//       user.createdAt ||
//       new Date();
//     start = new Date(hire);
//     start.setHours(0, 0, 0, 0);
//     end = new Date();
//     end.setHours(23, 59, 59, 999);
//     type = 'full';
//     label = `From ${toIsoDate(start)} until ${toIsoDate(end)}`;
//   }

//   return { start, end, type, label, year: y, month: m };
// }

// /**
//  * 📊 buildUserReportData
//  *
//  * - يرجع بيانات موحدة لاستخدامها في PDF / Excel:
//  *   - userBasic
//  *   - period
//  *   - attendanceStats (working, absent, leave, late, early, transit, workHours…)
//  *   - days (breakdown يوم بيوم)
//  *   - attendanceRecords (كل السجلات الخام)
//  *   - payroll (للشهر أو السنة لو متوفر)
//  */
// async function buildUserReportData({ userId, from, to, year, month }) {
//   if (!userId) {
//     throw new Error('userId is required in buildUserReportData');
//   }

//   const userObjectId = new mongoose.Types.ObjectId(userId);

//   const user = await User.findById(userObjectId)
//     .populate('branches', 'name')
//     .lean();

//   if (!user) {
//     throw new Error('User not found');
//   }

//   const workingDaysNames = Array.isArray(user.workingDaysNames)
//     ? user.workingDaysNames
//     : [];

//   // حدد الفترة
//   const period = resolveDateRange({ from, to, year, month, user });

//   // نجيب سجلات الحضور في الفترة
//   const attendanceRecords = await Attendance.find({
//     user: userObjectId,
//     checkInTime: { $gte: period.start, $lte: period.end },
//   })
//     .populate('branch', 'name')
//     .sort({ checkInTime: 1 })
//     .lean();

//   // نجمعهم في map باليوم ISO
//   const byDay = {};
//   for (const att of attendanceRecords) {
//     if (!att.checkInTime) continue;
//     const d = new Date(att.checkInTime);
//     d.setHours(0, 0, 0, 0);
//     const iso = toIsoDate(d);

//     if (!byDay[iso]) byDay[iso] = [];
//     byDay[iso].push(att);
//   }

//   // نلف على الفترة يوم بيوم ونبني summary
//   const days = [];
//   const startCursor = new Date(period.start);
//   startCursor.setHours(0, 0, 0, 0);
//   const endCursor = new Date(period.end);
//   endCursor.setHours(23, 59, 59, 999);

//   let cursor = new Date(startCursor);

//   let totalLateMinutes = 0;
//   let totalEarlyLeaveMinutes = 0;
//   let totalTransitDeductionMinutes = 0;
//   let totalWorkMinutes = 0;

//   let workingDays = 0;
//   let paidLeaveDays = 0;
//   let unpaidLeaveDays = 0;
//   let absentDays = 0;
//   let offDays = 0;
//   let invalidDays = 0;

//   while (cursor.getTime() <= endCursor.getTime()) {
//     const iso = toIsoDate(cursor);
//     const weekday = getWeekdayName(cursor);
//     const records = byDay[iso] || [];

//     const isWorkingDay = workingDaysNames.includes(weekday);

//     const dayType = classifyDay({ records, isWorkingDay });

//     const validRecords = records.filter((r) => !r.invalidated);

//     const dayLate = validRecords.reduce(
//       (sum, r) => sum + (Number(r.lateMinutes) || 0),
//       0
//     );
//     const dayEarly = validRecords.reduce(
//       (sum, r) => sum + (Number(r.earlyLeaveMinutes) || 0),
//       0
//     );
//     const dayTransit = validRecords.reduce(
//       (sum, r) => sum + (Number(r.transitDeductionMinutes) || 0),
//       0
//     );
//     const dayWorkMinutes = validRecords.reduce(
//       (sum, r) => sum + (Number(r.durationMinutes) || 0),
//       0
//     );

//     totalLateMinutes += dayLate;
//     totalEarlyLeaveMinutes += dayEarly;
//     totalTransitDeductionMinutes += dayTransit;
//     totalWorkMinutes += dayWorkMinutes;

//     switch (dayType) {
//       case 'working':
//         workingDays += 1;
//         break;
//       case 'leave_paid':
//         paidLeaveDays += 1;
//         break;
//       case 'leave_unpaid':
//         unpaidLeaveDays += 1;
//         break;
//       case 'absent':
//         absentDays += 1;
//         break;
//       case 'off':
//         offDays += 1;
//         break;
//       case 'invalid':
//         invalidDays += 1;
//         break;
//       default:
//         break;
//     }

//     days.push({
//       date: iso,
//       weekday,
//       dayType,
//       isWorkingDay,
//       lateMinutes: dayLate,
//       earlyLeaveMinutes: dayEarly,
//       transitDeductionMinutes: dayTransit,
//       workMinutes: dayWorkMinutes,
//       workHours: Math.round((dayWorkMinutes / 60) * 100) / 100,
//       records,
//     });

//     cursor.setDate(cursor.getDate() + 1);
//   }

//   const attendanceStats = {
//     workingDays,
//     paidLeaveDays,
//     unpaidLeaveDays,
//     absentDays,
//     offDays,
//     invalidDays,
//     totalLateMinutes,
//     totalEarlyLeaveMinutes,
//     totalTransitDeductionMinutes,
//     totalWorkMinutes,
//     totalWorkHours: Math.round((totalWorkMinutes / 60) * 100) / 100,
//   };

//   // 📌 Payroll:
//   // - لو شهر محدد → نستخدم calcPayrollForUser مرة واحدة
//   // - لو سنة كاملة → نلف على الـ 12 شهر
//   // - غير ذلك (custom / full) → نكتفي بالـ stats بدون بايرول مفصل
//   let payroll = null;

//   if (period.type === 'month' && period.year && period.month) {
//     try {
//       const p = await calcPayrollForUser(userId, period.year, period.month);
//       payroll = {
//         mode: 'month',
//         items: [p],
//         totals: {
//           totalBaseSalary: p.baseSalary,
//           totalNetSalary: p.netSalary,
//           totalDeductions: p.totalDeductions,
//           totalAbsenceDeduction: p.absenceDeduction,
//           totalLateDeduction: p.lateDeduction,
//           totalEarlyDeduction: p.earlyDeduction,
//           totalTransitDeduction: p.transitDeduction,
//         },
//       };
//     } catch (e) {
//       console.warn('calcPayrollForUser (month) failed in buildUserReportData:', e.message);
//     }
//   } else if (period.type === 'year' && period.year) {
//     const items = [];
//     let totalBaseSalary = 0;
//     let totalNetSalary = 0;
//     let totalDeductions = 0;
//     let totalAbsenceDeduction = 0;
//     let totalLateDeduction = 0;
//     let totalEarlyDeduction = 0;
//     let totalTransitDeduction = 0;

//     for (let mth = 1; mth <= 12; mth++) {
//       try {
//         const p = await calcPayrollForUser(userId, period.year, mth);
//         items.push(p);
//         totalBaseSalary += p.baseSalary;
//         totalNetSalary += p.netSalary;
//         totalDeductions += p.totalDeductions;
//         totalAbsenceDeduction += p.absenceDeduction;
//         totalLateDeduction += p.lateDeduction;
//         totalEarlyDeduction += p.earlyDeduction;
//         totalTransitDeduction += p.transitDeduction;
//       } catch (e) {
//         // ممكن تكون شهور الموظف مش شغال فيها أو بيانات ناقصة → نتجاهلها
//         continue;
//       }
//     }

//     if (items.length) {
//       payroll = {
//         mode: 'year',
//         items,
//         totals: {
//           totalBaseSalary,
//           totalNetSalary,
//           totalDeductions,
//           totalAbsenceDeduction,
//           totalLateDeduction,
//           totalEarlyDeduction,
//           totalTransitDeduction,
//         },
//       };
//     }
//   }

//   const userBasic = {
//     _id: user._id,
//     name: user.name,
//     email: user.email,
//     salary: Number(user.salary || 0),
//     branches: (user.branches || []).map((b) => ({
//       id: b._id,
//       name: b.name,
//     })),
//     workingDaysNames,
//     hireDate: user.hireDate || user.employmentStartDate || user.createdAt || null,
//   };

//   return {
//     userBasic,
//     period,
//     attendanceStats,
//     days,
//     attendanceRecords,
//     payroll,
//   };
// }

// module.exports = buildUserReportData;


'use strict';

/**
 * ============================================================
 * buildUserReportData
 * ============================================================
 *
 * Unified data builder for PDF / Excel / API reports — single user.
 *
 * SOURCE OF TRUTH:
 *   DailyAttendanceSummary (via recalculateMonthForUser)
 *   calcPayrollForUser     (for salary / deductions)
 *
 * ⚠️  Legacy classifyDay() from raw Attendance records is REMOVED.
 *     All day classification now comes from decisionType.
 */

const mongoose = require('mongoose');
const User = require('../models/User');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const { recalculateMonthForUser } = require('../helpers/recalculateMonthForUser');

/* ============================================================
   🛠️  HELPERS
============================================================ */

function toIsoDate(d) {
  const dt = new Date(d);
  return [
    dt.getFullYear(),
    String(dt.getMonth() + 1).padStart(2, '0'),
    String(dt.getDate()).padStart(2, '0')
  ].join('-');
}

function getWeekdayName(d) {
  return new Date(d).toLocaleDateString('en-US', { weekday: 'long' });
}

/* ============================================================
   📅  DATE RANGE RESOLVER
============================================================ */

/**
 * Resolves the requested period into { start, end, type, label, year, month }.
 *
 * Priority:
 *  1. from + to   → custom range
 *  2. year + month → single month
 *  3. year only   → full year
 *  4. nothing     → hire date → today
 */
function resolveDateRange({ from, to, year, month, user }) {
  let start, end, type, label;
  let y = null, m = null;

  if (from && to) {
    start = new Date(from);  start.setHours(0,  0,  0,   0);
    end   = new Date(to);    end.setHours(23, 59, 59, 999);
    type  = 'custom';
    label = `${toIsoDate(start)} → ${toIsoDate(end)}`;

  } else if (year && month) {
    y = Number(year); m = Number(month);
    start = new Date(y, m - 1,  1,  0,  0,  0,   0);
    end   = new Date(y, m,      0, 23, 59, 59, 999);
    type  = 'month';
    label = `${String(m).padStart(2,'0')}/${y}`;

  } else if (year) {
    y     = Number(year);
    start = new Date(y,  0,  1,  0,  0,  0,   0);
    end   = new Date(y, 11, 31, 23, 59, 59, 999);
    type  = 'year';
    label = `Year ${y}`;

  } else {
    const hire = user.employmentStartDate || user.hireDate || user.createdAt || new Date();
    start = new Date(hire); start.setHours(0, 0, 0, 0);
    end   = new Date();     end.setHours(23, 59, 59, 999);
    type  = 'full';
    label = `${toIsoDate(start)} → ${toIsoDate(end)}`;
  }

  return { start, end, type, label, year: y, month: m };
}

/* ============================================================
   📊  STATS BUILDER  (from month summary rows)
============================================================ */

/**
 * Aggregates day rows (from recalculateMonthForUser) into totals.
 * SOURCE OF TRUTH = decisionType (mirrors calcPayrollForUser logic).
 */
function buildAttendanceStats(days) {
  const stats = {
    // Day counts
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

    // OT minutes (amounts in payroll)
    totalEarlyArrivalMinutes:  0,
    totalLateDepartureMinutes: 0,
  };

  for (const d of days) {
    if (!d.decisionType) continue;

    switch (d.decisionType) {
      case 'WORKING_DAY':
        stats.workingDays++;
        if (d.workMode === 'REMOTE') stats.remoteWorkDays++;
        else stats.onsiteWorkDays++;
        break;
      case 'ABSENT_NO_PERMISSION': stats.absentDays++;      break;
      case 'LEAVE_PAID':           stats.paidLeaveDays++;   break;
      case 'LEAVE_UNPAID':         stats.unpaidLeaveDays++; break;
      case 'NON_WORKING_DAY':
        stats.nonWorkingDays++;
        if (d.nonWorkingReason === 'HOLIDAY') stats.holidayDays++;
        break;
    }

    if (d.allInvalid) stats.invalidDays++;

    stats.totalLateMinutes             += d.lateMinutes             || 0;
    stats.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes       || 0;
    stats.totalTransitDeductionMinutes += d.transitDeductionMinutes || 0;
    stats.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes     || 0;
    stats.totalLateDepartureMinutes    += d.lateDepartureMinutes    || 0;
  }

  return stats;
}

/* ============================================================
   💰  PAYROLL BUILDER
============================================================ */

/**
 * Fetches payroll for one month and normalises the shape.
 * Returns null on failure (month not worked, no data, etc.)
 */
async function fetchMonthPayroll(userId, y, m) {
  try {
    const p = await calcPayrollForUser(userId, y, m);

    return {
      year:  y,
      month: m,

      baseSalary:  p.baseSalary,
      dailySalary: p.dailySalary,
      netSalary:   p.netSalary,

      deductions: {
        absence:   p.deductions?.absence   ?? p.absenceDeduction  ?? 0,
        late:      p.deductions?.late      ?? p.lateDeduction      ?? 0,
        earlyLeave:p.deductions?.earlyLeave?? p.earlyDeduction     ?? 0,
        transit:   p.deductions?.transit   ?? p.transitDeduction   ?? 0,
        total:     p.deductions?.total     ?? p.totalDeductions    ?? 0
      },

      overtime: p.overtime || null,
      bonus:    p.bonus    || null,

      expectedWorkingDays: p.expectedWorkingDays,
      actualWorkingDays:   p.actualWorkingDays,

      details: p.details || null,
      audit:   p.audit   || null
    };
  } catch {
    return null;
  }
}

/* ============================================================
   🚀  MAIN EXPORT
============================================================ */

/**
 * buildUserReportData
 *
 * @param {Object}  opts
 * @param {String}  opts.userId       - required
 * @param {String}  [opts.from]       - custom range start (ISO string)
 * @param {String}  [opts.to]         - custom range end   (ISO string)
 * @param {Number}  [opts.year]
 * @param {Number}  [opts.month]      - if provided with year → single month
 * @param {'smart'|'force'|'readonly'} [opts.mode='readonly']
 *   Controls recalculateMonthForUser:
 *   'readonly' → fast, no writes   (default for reports)
 *   'smart'    → fill missing days
 *   'force'    → full recompute    (use only after data corrections)
 *
 * @returns {Promise<UserReportData>}
 */
async function buildUserReportData({
  userId,
  from,
  to,
  year,
  month,
  mode = 'readonly'
}) {
  if (!userId) throw new Error('buildUserReportData: userId is required');

  const userObjectId = new mongoose.Types.ObjectId(String(userId));

  /* ── 1. Load user ────────────────────────────────────────── */
  const user = await User.findById(userObjectId)
    .populate('branches', 'name')
    .lean();

  if (!user) throw new Error(`buildUserReportData: user ${userId} not found`);

  const workingDaysNames = Array.isArray(user.workingDaysNames)
    ? user.workingDaysNames : [];

  /* ── 2. Resolve period ───────────────────────────────────── */
  const period = resolveDateRange({ from, to, year, month, user });

  /* ── 3. Collect month summaries ──────────────────────────── */
  // For multi-month ranges we iterate month by month
  const allDays = [];

  const startY = period.start.getFullYear();
  const startM = period.start.getMonth() + 1;
  const endY   = period.end.getFullYear();
  const endM   = period.end.getMonth() + 1;

  let cy = startY, cm = startM;

  while (cy < endY || (cy === endY && cm <= endM)) {
    const monthReport = await recalculateMonthForUser(
      userObjectId, cy, cm, { mode }
    );

    // filter days that fall inside [period.start, period.end]
    const periodStartIso = toIsoDate(period.start);
    const periodEndIso   = toIsoDate(period.end);

    for (const d of (monthReport.days || [])) {
      if (d.date >= periodStartIso && d.date <= periodEndIso) {
        allDays.push(d);
      }
    }

    cm++;
    if (cm > 12) { cm = 1; cy++; }
  }

  // Sort oldest → newest for display
  allDays.sort((a, b) => a.date.localeCompare(b.date));

  /* ── 4. Build attendance stats ───────────────────────────── */
  const attendanceStats = buildAttendanceStats(allDays);

  /* ── 5. Build payroll ────────────────────────────────────── */
  let payroll = null;

  if (period.type === 'month' && period.year && period.month) {
    // Single month → one payroll entry
    const p = await fetchMonthPayroll(userId, period.year, period.month);
    if (p) {
      payroll = {
        mode: 'month',
        items: [p],
        totals: {
          baseSalary:       p.baseSalary,
          netSalary:        p.netSalary,
          totalDeductions:  p.deductions.total,
          absence:          p.deductions.absence,
          late:             p.deductions.late,
          earlyLeave:       p.deductions.earlyLeave,
          transit:          p.deductions.transit,
          overtimeTotal:    p.overtime?.total  ?? 0,
          bonusTotal:       p.bonus?.total     ?? 0
        }
      };
    }

  } else if (period.type === 'year' && period.year) {
    // Full year → 12 months
    const items = [];
    const totals = {
      baseSalary: 0, netSalary: 0, totalDeductions: 0,
      absence: 0, late: 0, earlyLeave: 0, transit: 0,
      overtimeTotal: 0, bonusTotal: 0
    };

    for (let mth = 1; mth <= 12; mth++) {
      const p = await fetchMonthPayroll(userId, period.year, mth);
      if (!p) continue;

      items.push(p);
      totals.baseSalary      += p.baseSalary;
      totals.netSalary       += p.netSalary;
      totals.totalDeductions += p.deductions.total;
      totals.absence         += p.deductions.absence;
      totals.late            += p.deductions.late;
      totals.earlyLeave      += p.deductions.earlyLeave;
      totals.transit         += p.deductions.transit;
      totals.overtimeTotal   += p.overtime?.total ?? 0;
      totals.bonusTotal      += p.bonus?.total    ?? 0;
    }

    if (items.length) payroll = { mode: 'year', items, totals };

  }
  // custom / full → no payroll breakdown (too wide a range)

  /* ── 6. Compose user basic ───────────────────────────────── */
  const userBasic = {
    _id:             user._id,
    name:            user.name,
    email:           user.email,
    salary:          Number(user.salary || 0),
    role:            user.role,
    branches:        (user.branches || []).map(b => ({ id: b._id, name: b.name })),
    workingDaysNames,
    workStartTime:   user.workStartTime  || null,
    workEndTime:     user.workEndTime    || null,
    isNightShift:    user.isNightShift   || false,
    hireDate:        user.employmentStartDate || user.hireDate || user.createdAt || null,
    currentStatus:   user.currentEmploymentStatus || 'active'
  };

  /* ── 7. Return ───────────────────────────────────────────── */
  return {
    userBasic,
    period,

    // aggregated counts & minutes
    attendanceStats,

    // day-by-day detail (decisionType is source of truth)
    days: allDays,

    // salary / deductions
    payroll,

    // report meta
    generatedAt: new Date(),
    mode
  };
}

module.exports = buildUserReportData;