// helpers/payroll/partialMonthFactor.js
// مصدر واحد لقاعدة "الشهر الجزئي" — بيستخدمه البونص والبدلات.
// (كان معرّف محلياً جوه calcPayrollForUser؛ انقليه هنا واعملي require.)

const PARTIAL_MONTH_MODES = ['prorate', 'none', 'full'];

function partialMonthFactor(rule, employmentRatio) {
  if (employmentRatio >= 1) return 1;
  const mode = PARTIAL_MONTH_MODES.includes(rule?.partialMonth) ? rule.partialMonth : 'prorate';
  if (mode === 'none') return 0;
  if (mode === 'full') return 1;
  return employmentRatio;
}

module.exports = { partialMonthFactor, PARTIAL_MONTH_MODES };