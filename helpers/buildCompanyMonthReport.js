// helpers/buildCompanyMonthReport.js

const mongoose = require('mongoose');
const User = require('../models/User');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');

const MAX_USERS_IN_REPORT = Number(process.env.REPORT_MAX_EMPLOYEES || 200);
const DEFAULT_TOP_LIMIT = 10;

/**
 * 📊 buildCompanyMonthReport
 *
 * تقرير شهري مجمّع على مستوى:
 *  - كل الموظفين أو فرع معيّن
 *  - يستخدم:
 *      - calcPayrollForUser → فلوس / خصومات
 *      - recalculateMonthForUser → تصنيف الأيام (working / leave / absent...)
 *
 * @param {Object} opts
 * @param {Number|String} opts.year    - السنة (مثلاً 2025)
 * @param {Number|String} opts.month   - الشهر 1-12
 * @param {String} [opts.branchId]     - اختيار فرع معيّن (id) أو all
 * @param {Number} [opts.topLimit=10]  - عدد الناس في Top 10 / Top N
 */
async function buildCompanyMonthReport({
  year,
  month,
  branchId,
  topLimit = DEFAULT_TOP_LIMIT,
  batchSize = 200, 
}) {
  const y = Number(year);
  const m = Number(month);

  if (!Number.isInteger(y) || y < 1970 || !Number.isInteger(m) || m < 1 || m > 12) {
    throw new Error('Invalid year or month in buildCompanyMonthReport');
  }

  const userFilter = { isActive: { $ne: false } };
  if (branchId && branchId !== 'all') {
    userFilter.branches = new mongoose.Types.ObjectId(branchId);
  }

  const totalUsersMatched = await User.countDocuments(userFilter);

  const employees = [];

  const companyTotals = {
    baseSalary: 0,
    netSalary: 0,
    totalDeductions: 0,
    absenceDeduction: 0,
    lateDeduction: 0,
    earlyDeduction: 0,
    transitDeduction: 0,

    expectedWorkingDays: 0,
    actualWorkingDays: 0,
    unpaidDays: 0,

    workingDays: 0,
    paidLeaveDays: 0,
    unpaidLeaveDays: 0,
    absentDays: 0,
    offDays: 0,
    invalidDays: 0,

    totalLateMinutes: 0,
    totalEarlyMinutes: 0,
    totalTransitDeductionMinutes: 0,
  };

  // 🔁 Pagination loop
  for (let skip = 0; skip < totalUsersMatched; skip += batchSize) {
    const usersBatch = await User.find(userFilter)
      .skip(skip)
      .limit(batchSize)
      .populate('branches', 'name')
      .lean();

    for (const user of usersBatch) {
      let payroll;
      let monthSummary;

      try {
        payroll = await calcPayrollForUser(user._id, y, m);
      } catch {
        continue;
      }

      try {
        monthSummary = await recalculateMonthForUser(user._id, y, m);
      } catch {
        monthSummary = null;
      }

      const totalLateMinutes = payroll.details?.totalLateMinutes || 0;
      const totalEarlyMinutes = payroll.details?.totalEarlyMinutes || 0;
      const totalTransitDeductionMinutes = payroll.details?.totalTransitDeductionMinutes || 0;

      const msTotals = monthSummary?.totals || {};
      const workingDays = msTotals.workingDays || 0;
      const paidLeaveDays = msTotals.paidLeaveDays || 0;
      const unpaidLeaveDays = msTotals.unpaidLeaveDays || 0;
      const absentDays = msTotals.absentDays || 0;
      const offDays = msTotals.offDays || 0;
      const invalidDays = msTotals.invalidDays || 0;

      const employeeRow = {
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        branches: (user.branches || []).map((b) => ({
          id: b._id,
          name: b.name,
        })),
        payroll,
        monthSummary,
        metrics: {
          totalLateMinutes,
          totalEarlyMinutes,
          totalTransitDeductionMinutes,
          workingDays,
          paidLeaveDays,
          unpaidLeaveDays,
          absentDays,
          offDays,
          invalidDays,
        },
      };

      employees.push(employeeRow);

      // company totals
      companyTotals.baseSalary += payroll.baseSalary || 0;
      companyTotals.netSalary += payroll.netSalary || 0;
      companyTotals.totalDeductions += payroll.totalDeductions || 0;
      companyTotals.absenceDeduction += payroll.absenceDeduction || 0;
      companyTotals.lateDeduction += payroll.lateDeduction || 0;
      companyTotals.earlyDeduction += payroll.earlyDeduction || 0;
      companyTotals.transitDeduction += payroll.transitDeduction || 0;

      companyTotals.expectedWorkingDays += payroll.expectedWorkingDays || 0;
      companyTotals.actualWorkingDays += payroll.actualWorkingDays || 0;
      companyTotals.unpaidDays += payroll.payrollUnpaidDays || 0;

      companyTotals.workingDays += workingDays;
      companyTotals.paidLeaveDays += paidLeaveDays;
      companyTotals.unpaidLeaveDays += unpaidLeaveDays;
      companyTotals.absentDays += absentDays;
      companyTotals.offDays += offDays;
      companyTotals.invalidDays += invalidDays;

      companyTotals.totalLateMinutes += totalLateMinutes;
      companyTotals.totalEarlyMinutes += totalEarlyMinutes;
      companyTotals.totalTransitDeductionMinutes += totalTransitDeductionMinutes;
    }
  }

  // Top Late
  const topLate = [...employees]
    .sort((a, b) => b.metrics.totalLateMinutes - a.metrics.totalLateMinutes)
    .slice(0, topLimit);

  // Top Committed
  const topCommitted = [...employees]
    .sort((a, b) => {
      const scoreA =
        a.metrics.workingDays -
        a.metrics.unpaidLeaveDays -
        (a.metrics.totalLateMinutes + a.metrics.totalEarlyMinutes) / 60;

      const scoreB =
        b.metrics.workingDays -
        b.metrics.unpaidLeaveDays -
        (b.metrics.totalLateMinutes + b.metrics.totalEarlyMinutes) / 60;

      return scoreB - scoreA;
    })
    .slice(0, topLimit);

  return {
    period: { year: y, month: m },
    branchId: branchId || 'all',
    totals: companyTotals,
    employees,
    meta: {
      totalUsersMatched,
      totalUsersIncluded: employees.length,
      batchSize,
    },
    topLate,
    topCommitted,
  };
}


module.exports = buildCompanyMonthReport;
