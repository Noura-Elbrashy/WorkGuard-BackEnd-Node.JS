// helpers/allowances/calcAllowances.js
// Pure — بدون DB. بيحسب كل بدل منفرداً، وكل سطر بيتقرّب لوحده،
// والـ total = مجموع السطور المقرّبة (فالـ breakdown دايماً يساوي الـ total).
//
// تعريف العدّادات (counters) — كلها من calcPayrollForUser:
//   baseSalary           المرتب الأساسي
//   employmentRatio      أيام التوظيف الفعلي ÷ الأيام المجدولة (0..1)
//   expectedWorkingDays  أيام العمل المتوقعة في الشهر (مقام الأجر اليومي)
//   actualWorkingDays    أيام WORKING_DAY (onsite + remote) — لا تشمل الإجازات المدفوعة
//   remoteWorkingDays    منهم: أيام عن بُعد
//   paidLeaveDays        إجازات مدفوعة (عدّاد منفصل، مش داخل actualWorkingDays)
//   absences             غياب بدون إذن
//   approvedUnpaidDays   إجازة معتمدة غير مدفوعة
// ⚠️ أيام الـ historical import بتتعد في actualWorkingDays (onsite) زي ما هي في الراتب.

const { partialMonthFactor } = require('../payroll/partialMonthFactor');
const { round2 } = require('./allowanceShared');

function calcLine(type, a, c) {
  const r = a.rules || {};
  const value = Number(a.value) || 0;
  let full = 0, factor = 1, days = null, unpaidDays = 0, amount = 0;

  if (r.calcMethod === 'per_day') {
    // بيتحسب على أيام الاستحقاق الفعلية بس → مفيش proration ولا خصم غياب (كانوا هيبقوا double)
    const remote = c.remoteWorkingDays || 0;
    const onsite = Math.max(0, (c.actualWorkingDays || 0) - remote);
    days   = onsite + (r.excludeRemoteDays ? 0 : remote) + (r.countPaidLeave ? (c.paidLeaveDays || 0) : 0);
    full   = value * days;
    amount = full;
  } else {
    full   = r.calcMethod === 'percent_of_base' ? (c.baseSalary * value) / 100 : value;
    factor = partialMonthFactor(r, c.employmentRatio);
    amount = full * factor;

    if (r.unpaidDayImpact === 'deduct' && c.expectedWorkingDays > 0) {
      unpaidDays = (c.absences || 0) + (c.approvedUnpaidDays || 0); // عدّادين منفصلين → مفيش تكرار
      amount    -= (full / c.expectedWorkingDays) * unpaidDays;
    }
  }

  amount = round2(Math.max(0, amount));
  if (amount <= 0) return null;

  return {
    typeId:       String(type._id),
    code:         type.code,
    name:         type.name,
    assignmentId: String(a._id),
    version:      a.version || 1,
    scope:        a.scope,
    scopeId:      a.scopeId || null,
    role:         a.role || null,
    calcMethod:   r.calcMethod,
    value,
    rules:        { ...r },                 // snapshot كامل للقواعد وقت الحساب
    inputs: {
      fullAmount: round2(full),
      factor:     Number(factor.toFixed(4)),
      days,
      unpaidDays,
    },
    taxTreatment:       r.taxTreatment || 'COUNTRY_RULE',
    insuranceTreatment: r.insuranceTreatment || 'COUNTRY_RULE',
    amount,
  };
}

function calcAllowances(applied, counters) {
  const breakdown = [];
  let totalCents = 0;

  for (const { type, assignment } of applied || []) {
    const line = calcLine(type, assignment, counters);
    if (!line) continue;
    breakdown.push(line);
    totalCents += Math.round(line.amount * 100);
  }

  breakdown.sort((x, y) => x.code.localeCompare(y.code));
  return { total: totalCents / 100, breakdown };
}

module.exports = { calcAllowances, calcLine };