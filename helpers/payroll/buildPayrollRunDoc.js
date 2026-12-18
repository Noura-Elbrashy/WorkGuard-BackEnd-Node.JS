// helpers/payroll/buildPayrollRunDoc.js
// مصدر واحد لتحويل ناتج calcPayrollForUser → document الـ PayrollRun.
// بيستبدل النسخ اليدوي المكرر في generatePayroll / bulkGeneratePayroll / autoGeneratePayroll.job
// أي حقل مالي جديد في المستقبل يتضاف هنا مرة واحدة.

const idOf = (x) => x?._id || x;

function buildEmployeeSnapshot(user, baseSalary) {
  return {
    name: user.name, email: user.email, phone: user.phone, role: user.role,
    salary: baseSalary,
    currency: user.currency || null,
    workStartTime: user.workStartTime, workEndTime: user.workEndTime,
    workingDaysNames: user.workingDaysNames, workingHoursPerDay: user.workingHoursPerDay,
    requiredWorkingDays: user.requiredWorkingDays, isNightShift: user.isNightShift,
    workTimezone: user.workTimezone || null,
    allowedTransitMinutes: user.allowedTransitMinutes ?? null,
    employmentStartDate: user.employmentStartDate, employmentHistory: user.employmentHistory,
    branches:    (user.branches    || []).map(b => ({ _id: idOf(b), name: b?.name || null })),
    departments: (user.departments || []).map(d => ({ _id: idOf(d), name: d?.name || null })),
    adminScope: user.adminScope,
  };
}

/**
 * @param {object} p
 * @param {object} p.payroll    ناتج calcPayrollForUser
 * @param {object} p.user       الموظف (lean؛ branches/departments populated أو ids)
 * @param {Array}  p.policies   سياسات الحضور (بعد enrich لو متاح)
 * @param {string} p.timezone   للعرض فقط
 */
function buildPayrollRunDoc({
  tenantId, userId, year, month, payroll, user, policies,
  timezone, generatedAt = new Date(), generatedBy = null,
}) {
  return {
    tenantId,
    user: userId,
    period: { year, month },
currency: payroll.currency ?? user?.currency ?? null,
payrollBranch: payroll.payrollBranch ?? idOf(user?.branches?.[0]) ?? null,

    baseSalary:   payroll.baseSalary,
    dailySalary:  payroll.dailySalary,
    hourlySalary: payroll.hourlySalary,
    expectedWorkingDays: payroll.expectedWorkingDays,
    actualWorkingDays:   payroll.actualWorkingDays,

    deductions: payroll.deductions,
    overtime:   payroll.overtime,
    bonus:      payroll.bonus,
    allowances: payroll.allowances || { total: 0, breakdown: [] },
    advances:   payroll.advances   || { total: 0, breakdown: [] },

    netSalary: payroll.netSalary,
    // currency: user.currency || null,
    // currency:payroll.currency ?? user.currency,
    // الرقم الخام للنظام — مرجع تدقيقي، والـ Manual Adjustment بيتصفّر مع كل generate
    netSalaryBeforeAdjustment: payroll.netSalary,
    manualAdjustment: { amount: 0, reason: null, appliedBy: null, appliedAt: null },

    details: payroll.details,
    policyTimeline: policies || payroll.audit?.policies || [],
    audit: {
      source:   payroll.audit?.source || null,
      daily:    payroll.audit?.daily || [],
      policies: policies || payroll.audit?.policies || [],
    },
    employeeSnapshot: buildEmployeeSnapshot(user, payroll.baseSalary),

    timezone,
    generatedAt,
    ...(generatedBy ? { generatedBy } : {}),
    generatedFrom: 'system',
  };
}

module.exports = { buildPayrollRunDoc, buildEmployeeSnapshot };