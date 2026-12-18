// helpers/payroll/advanceInstallments.js
//
// التحقق + بناء أقساط السلفة. بتتنادى من:
//   createAdvance  (أدمن ينشئ مباشرة)
//   approveRequest (أدمن يعتمد طلب موظف)
//
// مفيش كتابة هنا، قراءة وتحقق وبناء بس. بترجّع:
//   { ok: true,  count, startPeriod: {year, month}, installments }
//   { ok: false, status, body }   ← الكولر يعمل res.status(status).json(body)

const SalaryAdvance = require('../../models/SalaryAdvance');
const PayrollRun    = require('../../models/PayrollRun');
const { isWorkforceMember } = require('../workforce');
const { toCents, addMonths } = require('./salaryAdvanceCore');

const fail = (status, message, extra = {}) => ({ ok: false, status, body: { message, ...extra } });

// آخر قسط بياخد فرق التقريب → المجموع = المبلغ بالظبط
const buildInstallments = (amountCents, count, startYear, startMonth) => {
  const base = Math.floor(amountCents / count);
  return Array.from({ length: count }, (_, i) => ({
    ...addMonths(startYear, startMonth, i),
    amount: (i === count - 1 ? amountCents - base * (count - 1) : base) / 100,
    status: 'scheduled',
  }));
};

const periodsFilter = (installments) =>
  installments.map((i) => ({ 'period.year': i.year, 'period.month': i.month }));

/**
 * @param {object} p
 * @param {ObjectId} p.tenantId
 * @param {object}   p.user         lean: { _id, salary, workforceParticipation, currentEmploymentStatus }
 * @param {number}   p.amountCents  مبلغ السلفة بالقروش (متحقق منه قبل كده)
 * @param {*}        p.installmentsCount
 * @param {*}        p.startPeriod  { year, month }
 * @param {object}   p.settings     من getAdvanceSettings
 */
async function validateAndBuildInstallments({ tenantId, user, amountCents, installmentsCount, startPeriod, settings }) {
  /* ── 1) مدخلات الأقساط ── */
  const count = Number(installmentsCount);
  if (!Number.isInteger(count) || count < 1 || count > settings.maxInstallments)
    return fail(400, `installmentsCount must be between 1 and ${settings.maxInstallments}`);

  const sy = Number(startPeriod?.year), sm = Number(startPeriod?.month);
  if (!Number.isInteger(sy) || sy < 2000 || sy > 2100 || !Number.isInteger(sm) || sm < 1 || sm > 12)
    return fail(400, 'startPeriod must be { year, month }');

  /* ── 2) أهلية الموظف (بتتفحص وقت الاعتماد كمان، مش بس وقت الطلب) ── */
  if (!isWorkforceMember(user))
    return fail(400, 'This user does not participate in payroll');
  if (user.currentEmploymentStatus !== 'active')
    return fail(400, 'Employee is not active');

  const salary = Number(user.salary);
  if (!Number.isFinite(salary) || salary <= 0)
    return fail(400, 'Employee has no salary configured');


  if (!user.currency)
  return fail(400, 'Employee has no currency configured');


  /* ── 3) بناء الأقساط + السقف الشهري ── */
  const capPercent = settings.maxInstallmentPercent;
  const capCents   = Math.floor(salary * capPercent); // salary*100 قروش × percent/100

  const installments = buildInstallments(amountCents, count, sy, sm);
  const periods      = installments.map((i) => ({ year: i.year, month: i.month }));

  // استعلامين متوازيين، والتاني مقيّد بالشهور المعنية بس (مش بنسحب كل سلف الموظف)
  const [lockedRun, activeAdvances] = await Promise.all([
    PayrollRun.findOne({
      tenantId, user: user._id, status: 'approved', $or: periodsFilter(installments),
    }).select('period').lean(),

    SalaryAdvance.find({
      tenantId,
      user: user._id,
      status: { $in: ['approved', 'disbursed'] },
      installments: { $elemMatch: { status: 'scheduled', $or: periods } },
    }).select('installments').lean(),
  ]);

  // ممنوع قسط في شهر راتبه معتمد (مقفول)
  if (lockedRun)
    return fail(409, `Payroll already approved for ${lockedRun.period.month}/${lockedRun.period.year}. Choose a later start period.`);

  // سقف الخصم الشهري: الأقساط الموجودة + الجديد ≤ capPercent من الراتب
  const relevant = new Set(periods.map((p) => `${p.year}-${p.month}`));
  const existingByMonth = new Map();
  for (const adv of activeAdvances)
    for (const i of adv.installments) {
      if (i.status !== 'scheduled') continue;
      const k = `${i.year}-${i.month}`;
      if (relevant.has(k)) existingByMonth.set(k, (existingByMonth.get(k) || 0) + toCents(i.amount));
    }

  for (const inst of installments) {
    const total = (existingByMonth.get(`${inst.year}-${inst.month}`) || 0) + toCents(inst.amount);
    if (total > capCents)
      return fail(409, `Monthly advance deductions for ${inst.month}/${inst.year} would exceed ${capPercent}% of salary`, {
        maxMonthlyDeduction: capCents / 100,
        requestedForMonth: total / 100,
      });
  }

  return { ok: true, count, startPeriod: { year: sy, month: sm }, installments , currency: user.currency};
}

module.exports = { validateAndBuildInstallments, buildInstallments, periodsFilter };