// helpers/buildUserReportData.js

const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');

/**
 * 🔎 Helper: رجّع اسم اليوم (Monday, Tuesday...) كقيمة ثابتة
 */
function getWeekdayName(date) {
  return date.toLocaleDateString('en-US', { weekday: 'long' });
}

/**
 * 🔧 Helper: رجّع ISO date من نوع YYYY-MM-DD
 */
function toIsoDate(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

/**
 * 🧠 تصنيف اليوم Day Type حسب سجلات الحضور:
 *
 * priority:
 * 1) لو فيه record valid بـ dayStatus = "working"     → "working"
 * 2) لو فيه "leave_paid"                              → "leave_paid"
 * 3) لو فيه "absent" معمول من الإجازة (leave_unpaid) → "leave_unpaid"
 * 4) لو مفيش أي valid records:
 *    - لو اليوم من أيام العمل للموظف                → "absent"
 *    - لو مش يوم عمل                                 → "off"
 * 5) لو مفيش غير سجلات invalid                       → "invalid"
 */
function classifyDay({ records, isWorkingDay }) {
  const valid = records.filter((r) => !r.invalidated);
  const invalidOnly = records.length > 0 && valid.length === 0;

  if (valid.length === 0) {
    if (invalidOnly) return 'invalid';
    return isWorkingDay ? 'absent' : 'off';
  }

  // فيه سجلات valid
  const hasWorking = valid.some((r) => r.dayStatus === 'working');
  if (hasWorking) return 'working';

  const hasLeavePaid = valid.some((r) => r.dayStatus === 'leave_paid');
  if (hasLeavePaid) return 'leave_paid';

  // unpaid leave (absent نازل من approveLeave)
  // const unpaidLeaveRecord = valid.find(
  //   (r) =>
  //     r.dayStatus === 'absent' &&
  //     r.metadata &&
  //     r.metadata.source === 'auto.approveLeave_v2'
  // );
  // if (unpaidLeaveRecord) return 'leave_unpaid';
const hasUnpaidLeave = valid.some(r =>
  ['leave_unpaid', 'unpaid_leave', 'absent'].includes(r.dayStatus)
);

if (hasUnpaidLeave) return 'leave_unpaid';

  // أي حالة تانية نتعامل معاها كـ غياب
  return 'absent';
}

/**
 * 🗓️ تحديد الفترة المطلوبة بناءً على:
 *  - from & to → فترة مخصصة
 *  - year & month → شهر محدد
 *  - year فقط → سنة كاملة
 *  - بدون أي حاجة → من تاريخ توظيف الموظف لحد النهاردة
 */
function resolveDateRange({ from, to, year, month, user }) {
  const now = new Date();
  let start;
  let end;
  let type;
  let label;
  let y = null;
  let m = null;

  if (from && to) {
    start = new Date(from);
    end = new Date(to);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    type = 'custom';
    label = `${toIsoDate(start)} → ${toIsoDate(end)}`;
  } else if (year && month) {
    y = Number(year);
    m = Number(month);
    start = new Date(y, m - 1, 1, 0, 0, 0, 0);
    end = new Date(y, m, 0, 23, 59, 59, 999);
    type = 'month';
    label = `Month ${m}/${y}`;
  } else if (year) {
    y = Number(year);
    start = new Date(y, 0, 1, 0, 0, 0, 0);
    end = new Date(y, 11, 31, 23, 59, 59, 999);
    type = 'year';
    label = `Year ${y}`;
  } else {
    const hire =
      user.hireDate ||
      user.employmentStartDate ||
      user.createdAt ||
      new Date();
    start = new Date(hire);
    start.setHours(0, 0, 0, 0);
    end = new Date();
    end.setHours(23, 59, 59, 999);
    type = 'full';
    label = `From ${toIsoDate(start)} until ${toIsoDate(end)}`;
  }

  return { start, end, type, label, year: y, month: m };
}

/**
 * 📊 buildUserReportData
 *
 * - يرجع بيانات موحدة لاستخدامها في PDF / Excel:
 *   - userBasic
 *   - period
 *   - attendanceStats (working, absent, leave, late, early, transit, workHours…)
 *   - days (breakdown يوم بيوم)
 *   - attendanceRecords (كل السجلات الخام)
 *   - payroll (للشهر أو السنة لو متوفر)
 */
async function buildUserReportData({ userId, from, to, year, month }) {
  if (!userId) {
    throw new Error('userId is required in buildUserReportData');
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);

  const user = await User.findById(userObjectId)
    .populate('branches', 'name')
    .lean();

  if (!user) {
    throw new Error('User not found');
  }

  const workingDaysNames = Array.isArray(user.workingDaysNames)
    ? user.workingDaysNames
    : [];

  // حدد الفترة
  const period = resolveDateRange({ from, to, year, month, user });

  // نجيب سجلات الحضور في الفترة
  const attendanceRecords = await Attendance.find({
    user: userObjectId,
    checkInTime: { $gte: period.start, $lte: period.end },
  })
    .populate('branch', 'name')
    .sort({ checkInTime: 1 })
    .lean();

  // نجمعهم في map باليوم ISO
  const byDay = {};
  for (const att of attendanceRecords) {
    if (!att.checkInTime) continue;
    const d = new Date(att.checkInTime);
    d.setHours(0, 0, 0, 0);
    const iso = toIsoDate(d);

    if (!byDay[iso]) byDay[iso] = [];
    byDay[iso].push(att);
  }

  // نلف على الفترة يوم بيوم ونبني summary
  const days = [];
  const startCursor = new Date(period.start);
  startCursor.setHours(0, 0, 0, 0);
  const endCursor = new Date(period.end);
  endCursor.setHours(23, 59, 59, 999);

  let cursor = new Date(startCursor);

  let totalLateMinutes = 0;
  let totalEarlyLeaveMinutes = 0;
  let totalTransitDeductionMinutes = 0;
  let totalWorkMinutes = 0;

  let workingDays = 0;
  let paidLeaveDays = 0;
  let unpaidLeaveDays = 0;
  let absentDays = 0;
  let offDays = 0;
  let invalidDays = 0;

  while (cursor.getTime() <= endCursor.getTime()) {
    const iso = toIsoDate(cursor);
    const weekday = getWeekdayName(cursor);
    const records = byDay[iso] || [];

    const isWorkingDay = workingDaysNames.includes(weekday);

    const dayType = classifyDay({ records, isWorkingDay });

    const validRecords = records.filter((r) => !r.invalidated);

    const dayLate = validRecords.reduce(
      (sum, r) => sum + (Number(r.lateMinutes) || 0),
      0
    );
    const dayEarly = validRecords.reduce(
      (sum, r) => sum + (Number(r.earlyLeaveMinutes) || 0),
      0
    );
    const dayTransit = validRecords.reduce(
      (sum, r) => sum + (Number(r.transitDeductionMinutes) || 0),
      0
    );
    const dayWorkMinutes = validRecords.reduce(
      (sum, r) => sum + (Number(r.durationMinutes) || 0),
      0
    );

    totalLateMinutes += dayLate;
    totalEarlyLeaveMinutes += dayEarly;
    totalTransitDeductionMinutes += dayTransit;
    totalWorkMinutes += dayWorkMinutes;

    switch (dayType) {
      case 'working':
        workingDays += 1;
        break;
      case 'leave_paid':
        paidLeaveDays += 1;
        break;
      case 'leave_unpaid':
        unpaidLeaveDays += 1;
        break;
      case 'absent':
        absentDays += 1;
        break;
      case 'off':
        offDays += 1;
        break;
      case 'invalid':
        invalidDays += 1;
        break;
      default:
        break;
    }

    days.push({
      date: iso,
      weekday,
      dayType,
      isWorkingDay,
      lateMinutes: dayLate,
      earlyLeaveMinutes: dayEarly,
      transitDeductionMinutes: dayTransit,
      workMinutes: dayWorkMinutes,
      workHours: Math.round((dayWorkMinutes / 60) * 100) / 100,
      records,
    });

    cursor.setDate(cursor.getDate() + 1);
  }

  const attendanceStats = {
    workingDays,
    paidLeaveDays,
    unpaidLeaveDays,
    absentDays,
    offDays,
    invalidDays,
    totalLateMinutes,
    totalEarlyLeaveMinutes,
    totalTransitDeductionMinutes,
    totalWorkMinutes,
    totalWorkHours: Math.round((totalWorkMinutes / 60) * 100) / 100,
  };

  // 📌 Payroll:
  // - لو شهر محدد → نستخدم calcPayrollForUser مرة واحدة
  // - لو سنة كاملة → نلف على الـ 12 شهر
  // - غير ذلك (custom / full) → نكتفي بالـ stats بدون بايرول مفصل
  let payroll = null;

  if (period.type === 'month' && period.year && period.month) {
    try {
      const p = await calcPayrollForUser(userId, period.year, period.month);
      payroll = {
        mode: 'month',
        items: [p],
        totals: {
          totalBaseSalary: p.baseSalary,
          totalNetSalary: p.netSalary,
          totalDeductions: p.totalDeductions,
          totalAbsenceDeduction: p.absenceDeduction,
          totalLateDeduction: p.lateDeduction,
          totalEarlyDeduction: p.earlyDeduction,
          totalTransitDeduction: p.transitDeduction,
        },
      };
    } catch (e) {
      console.warn('calcPayrollForUser (month) failed in buildUserReportData:', e.message);
    }
  } else if (period.type === 'year' && period.year) {
    const items = [];
    let totalBaseSalary = 0;
    let totalNetSalary = 0;
    let totalDeductions = 0;
    let totalAbsenceDeduction = 0;
    let totalLateDeduction = 0;
    let totalEarlyDeduction = 0;
    let totalTransitDeduction = 0;

    for (let mth = 1; mth <= 12; mth++) {
      try {
        const p = await calcPayrollForUser(userId, period.year, mth);
        items.push(p);
        totalBaseSalary += p.baseSalary;
        totalNetSalary += p.netSalary;
        totalDeductions += p.totalDeductions;
        totalAbsenceDeduction += p.absenceDeduction;
        totalLateDeduction += p.lateDeduction;
        totalEarlyDeduction += p.earlyDeduction;
        totalTransitDeduction += p.transitDeduction;
      } catch (e) {
        // ممكن تكون شهور الموظف مش شغال فيها أو بيانات ناقصة → نتجاهلها
        continue;
      }
    }

    if (items.length) {
      payroll = {
        mode: 'year',
        items,
        totals: {
          totalBaseSalary,
          totalNetSalary,
          totalDeductions,
          totalAbsenceDeduction,
          totalLateDeduction,
          totalEarlyDeduction,
          totalTransitDeduction,
        },
      };
    }
  }

  const userBasic = {
    _id: user._id,
    name: user.name,
    email: user.email,
    salary: Number(user.salary || 0),
    branches: (user.branches || []).map((b) => ({
      id: b._id,
      name: b.name,
    })),
    workingDaysNames,
    hireDate: user.hireDate || user.employmentStartDate || user.createdAt || null,
  };

  return {
    userBasic,
    period,
    attendanceStats,
    days,
    attendanceRecords,
    payroll,
  };
}

module.exports = buildUserReportData;
