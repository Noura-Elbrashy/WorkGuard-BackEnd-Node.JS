// helpers/payroll/salaryAdvanceCore.js
//
// قلب ربط السلف بالـ payroll:
//   calcAdvanceDeductions    → قراءة فقط (بيتنادى من calcPayrollForUser)
//   findAdvanceMismatches    → فحص قبل الـ approve (الـ draft لسه مطابق لحالة السلف؟)
//   refreshDraftRunAdvances  → تحديث السلف فقط في draft run (من غير ما نلمس باقي الحساب)
//   refreshDraftRunsForUser  → نفس الفكرة لكل drafts موظف في شهور معينة
//   applyAdvancesForRuns     → تثبيت الأقساط (داخل transaction الـ approve لو اتمرر session)
//   refreshCarryTargets      → بعد الـ commit: تحديث drafts الشهور اللي اتضاف لها مرحَّل
//
// كل الأرقام بتتحسب بالقروش (integers) لتفادي أخطاء الـ float.

const SalaryAdvance = require('../../models/SalaryAdvance');
const PayrollRun    = require('../../models/PayrollRun');

const MAX_APPLY_RETRIES = 3;

/* ─────────────── money / period helpers ─────────────── */
const toCents = (n) => Math.round(Number(n) * 100);

const sumCents = (installments = [], status, field = 'amount') =>
  installments.reduce(
    (s, i) => (!status || i.status === status ? s + toCents(i[field] || 0) : s),
    0
  );

const periodIndex     = (year, month) => year * 12 + (month - 1);
const fromPeriodIndex = (idx) => ({ year: Math.floor(idx / 12), month: (idx % 12) + 1 });
const addMonths       = (year, month, offset) => fromPeriodIndex(periodIndex(year, month) + offset);

/* ============================================================
   1) CALC — قراءة فقط، مفيش أي كتابة
   available = صافي الراتب قبل السلف. اللي الراتب ما يتحملوش بيتحوّل carriedAmount
   (بيتضاف لقسط الشهر اللي بعده وقت الـ approve).
   لو الموظف عليه أكتر من سلفة في الشهر: الأقدم صرفًا بياخد الأولوية.
============================================================ */
async function calcAdvanceDeductions({ tenantId, userId, year, month, available , currency = null }) {
  const empty = { total: 0, breakdown: [] };
  if (!tenantId || !userId) return empty; // ما نسيبش query من غير tenant أبدًا

  const advances = await SalaryAdvance.find({
    tenantId,
    user: userId,
    status: 'disbursed',
    ...(currency ? { currency: { $in: [currency, null] } } : {}),
    installments: { $elemMatch: { year, month, status: 'scheduled' } },
  })
    .select('amount installments disbursedAt')
    .sort({ disbursedAt: 1, _id: 1 })
    .lean();

  if (!advances.length) return empty;

  // floor: عمرنا ما نخصم أكتر من اللي الراتب يتحمله
  let remaining = Math.max(0, Math.floor(Number(available) * 100 + 1e-6) || 0);
  let totalCents = 0;
  const breakdown = [];

  for (const adv of advances) {
    const inst = adv.installments.find(
      (i) => i.year === year && i.month === month && i.status === 'scheduled'
    );
    if (!inst) continue;

    const due      = toCents(inst.amount);
    const deducted = Math.min(due, remaining);
    remaining  -= deducted;
    totalCents += deducted;

    breakdown.push({
      advance:          adv._id,
      advanceAmount:    adv.amount,
      installmentYear:  year,
      installmentMonth: month,
      dueAmount:        due / 100,
      deductedAmount:   deducted / 100,
      carriedAmount:    (due - deducted) / 100,
    });
  }

  return { total: totalCents / 100, breakdown };
}

/* ============================================================
   2) MISMATCH CHECK — قبل الـ approve
   الـ draft اتحسب في لحظة معينة. لو السلف اتغيرت بعدها (اتصرفت/اتلغت/قسط اتزود
   بمرحَّل) فاعتماده هيسيب قسط من غير تثبيت أو يخصم سلفة ملغية.
   runs: [{ _id, user (ObjectId), period:{year,month}, advances:{breakdown} }]
   session (اختياري): القراءة تبقى جوه نفس transaction الـ approve.
   بيرجّع Set من run ids المختلفة.
============================================================ */
async function findAdvanceMismatches({ tenantId, runs, session = null }) {
  const mismatched = new Set();
  if (!runs?.length) return mismatched;

  const periods = new Map();
  for (const r of runs) periods.set(`${r.period.year}-${r.period.month}`, r.period);

  const advances = await SalaryAdvance.find({
    tenantId,
    user: { $in: runs.map((r) => r.user) },
    status: 'disbursed',
    $or: [...periods.values()].map((p) => ({
      installments: { $elemMatch: { year: p.year, month: p.month, status: 'scheduled' } },
    })),
  })
    .select('user installments')
    .session(session)
    .lean();

  const byUser = new Map();
  for (const adv of advances) {
    const k = String(adv.user);
    if (!byUser.has(k)) byUser.set(k, []);
    byUser.get(k).push(adv);
  }

  for (const run of runs) {
    const expected = new Map();
    for (const it of run.advances?.breakdown || [])
      expected.set(String(it.advance), toCents(it.dueAmount));

    const actual = new Map();
    for (const adv of byUser.get(String(run.user)) || []) {
      const inst = adv.installments.find(
        (i) => i.year === run.period.year && i.month === run.period.month && i.status === 'scheduled'
      );
      if (inst) actual.set(String(adv._id), toCents(inst.amount));
    }

    const same =
      expected.size === actual.size &&
      [...actual].every(([id, cents]) => expected.get(id) === cents);

    if (!same) mismatched.add(String(run._id));
  }

  return mismatched;
}

/* ============================================================
   3) REFRESH — تحديث السلف في draft run من غير regenerate كامل
   بيحسب السلف من جديد على أساس صافي الراتب الأصلي المخزن في الـ run نفسه، ويحدّث
   (advances / netSalaryBeforeAdjustment / netSalary) بس.
   ✅ الحضور والأوفرتايم والبونص والـ employeeSnapshot والـ Manual Adjustment ما بتتلمسش.
   ✅ compare-and-swap على updatedAt: لو حد عدّل الـ run في نفس اللحظة → 'conflict' (من غير كتابة)
   run لازم يحتوي: _id, user, period, status, advances, netSalary,
                    netSalaryBeforeAdjustment, manualAdjustment, updatedAt
   بيرجّع: 'refreshed' | 'unchanged' | 'conflict' | 'not_draft'
============================================================ */
const breakdownKey = (it) =>
  `${it.advance}|${toCents(it.dueAmount)}|${toCents(it.deductedAmount)}`;

const sameBreakdown = (a = [], b = []) => {
  const A = a.map(breakdownKey).sort();
  const B = b.map(breakdownKey).sort();
  return A.length === B.length && A.every((k, i) => k === B[i]);
};

async function refreshDraftRunAdvances({ tenantId, run }) {
  if (run.status !== 'draft') return 'not_draft';

  // صافي الراتب قبل السلف = الصافي المخزن + اللي اتخصم كسلف وقتها
  const baseNetCents =
    toCents(run.netSalaryBeforeAdjustment ?? run.netSalary ?? 0) +
    toCents(run.advances?.total || 0);

  const fresh = await calcAdvanceDeductions({
    tenantId,
    userId: run.user,
    year:   run.period.year,
    month:  run.period.month,
    currency: run.currency,
    available: baseNetCents / 100,
    
  });

  if (sameBreakdown(run.advances?.breakdown, fresh.breakdown)) return 'unchanged';

  const newTotalCents     = toCents(fresh.total);
  const newBeforeAdjCents = baseNetCents - newTotalCents;
  const manualCents       = toCents(run.manualAdjustment?.amount || 0);

  const res = await PayrollRun.updateOne(
    { _id: run._id, tenantId, status: 'draft', updatedAt: run.updatedAt },
    {
      $set: {
        advances: { total: newTotalCents / 100, breakdown: fresh.breakdown },
        netSalaryBeforeAdjustment: newBeforeAdjCents / 100,
        netSalary: (newBeforeAdjCents + manualCents) / 100,
      },
    }
  );

  return res.modifiedCount === 1 ? 'refreshed' : 'conflict';
}

const REFRESH_SELECT =
  '_id user period status advances netSalary netSalaryBeforeAdjustment manualAdjustment updatedAt currency';

// drafts موظف معيّن في شهور معينة (بعد صرف/إلغاء سلفة أو ترحيل قسط)
async function refreshDraftRunsForUser({ tenantId, userId, periods }) {
  const result = { refreshed: 0, conflicts: 0 };
  if (!tenantId || !userId || !periods?.length) return result;

  const unique = new Map(periods.map((p) => [`${p.year}-${p.month}`, p]));

  const runs = await PayrollRun.find({
    tenantId,
    user: userId,
    status: 'draft',
    $or: [...unique.values()].map((p) => ({ 'period.year': p.year, 'period.month': p.month })),
  }).select(REFRESH_SELECT).lean();

  for (const run of runs) {
    const outcome = await refreshDraftRunAdvances({ tenantId, run });
    if (outcome === 'refreshed') result.refreshed++;
    if (outcome === 'conflict')  result.conflicts++;
  }

  return result;
}

/* ============================================================
   4) APPLY — تثبيت الأقساط بعد قلب الـ run لـ approved
   لكل بند في run.advances.breakdown:
     - القسط يتحول deducted (بالمبلغ الفعلي) ويتربط بالـ run
     - المرحَّل بيتضاف لأول قسط scheduled بعده، أو بيتعمل قسط جديد بعد آخر قسط
     - لو مفيش scheduled تاني → السلفة completed
   الكتابة في update واحد بـ compare-and-swap على rev.
   session: لو اتمرر، كل القراءات/الكتابات جوه transaction الـ approve
            (أي WriteConflict بيتعامل معاه withTransaction بإعادة المحاولة).
   Idempotent: لو القسط مش scheduled خلاص → مفيش تأثير.
============================================================ */
async function applyInstallment({ tenantId, runId, item, session }) {
  for (let attempt = 0; attempt < MAX_APPLY_RETRIES; attempt++) {
    const adv = await SalaryAdvance.findOne({ _id: item.advance, tenantId })
      .select('status rev installments')
      .session(session)
      .lean();
    if (!adv) return { outcome: 'missing_advance' };

    const idx = adv.installments.findIndex(
      (i) => i.year === item.installmentYear && i.month === item.installmentMonth
    );
    if (idx === -1) return { outcome: 'missing_installment' };

    const current = adv.installments[idx];
    if (current.status !== 'scheduled') {
      return {
        outcome:
          current.payrollRun && String(current.payrollRun) === String(runId)
            ? 'already_applied'
            : 'installment_not_scheduled',
      };
    }
    if (adv.status !== 'disbursed') return { outcome: 'advance_not_active' };

    const dueCents      = toCents(current.amount);
    const deductedCents = Math.min(dueCents, Math.max(0, toCents(item.deductedAmount)));
    const carryCents    = dueCents - deductedCents;

    const installments = adv.installments.map((i) => ({ ...i }));
    installments[idx] = {
      ...current,
      status: 'deducted',
      deductedAmount: deductedCents / 100,
      carriedAmount:  carryCents / 100,
      payrollRun:     runId,
      deductedAt:     new Date(),
    };

    let carryTo = null;
    if (carryCents > 0) {
      const curIdx = periodIndex(current.year, current.month);
      let nextPos = -1;
      installments.forEach((i, k) => {
        if (i.status !== 'scheduled') return;
        const p = periodIndex(i.year, i.month);
        if (p > curIdx && (nextPos === -1 || p < periodIndex(installments[nextPos].year, installments[nextPos].month)))
          nextPos = k;
      });

      if (nextPos !== -1) {
        installments[nextPos].amount = (toCents(installments[nextPos].amount) + carryCents) / 100;
        carryTo = { year: installments[nextPos].year, month: installments[nextPos].month };
      } else {
        const lastIdx = Math.max(...installments.map((i) => periodIndex(i.year, i.month)));
        carryTo = fromPeriodIndex(lastIdx + 1);
        installments.push({
          ...carryTo,
          amount: carryCents / 100,
          status: 'scheduled',
          deductedAmount: 0,
          carriedAmount: 0,
          payrollRun: null,
          deductedAt: null,
        });
      }
    }

    const stillScheduled = installments.some((i) => i.status === 'scheduled');

    const res = await SalaryAdvance.updateOne(
      {
        _id: adv._id,
        tenantId,
        status: 'disbursed',
        ...(adv.rev == null ? { rev: { $exists: false } } : { rev: adv.rev }),
      },
      {
        $set: { installments, status: stillScheduled ? 'disbursed' : 'completed' },
        $inc: { rev: 1 },
      },
      { session }
    );

    if (res.modifiedCount === 1) return { outcome: 'applied', carryTo };
    // حد غيّر السلفة بين القراءة والكتابة → نعيد من الأول
  }
  throw new Error('Advance was modified concurrently, retries exhausted');
}

// runs: [{ _id, user, advances:{breakdown} }]
// بيرجّع { applied, issues:[{runId, advanceId, reason}], carryTargets:[{userId, year, month}] }
// issues غير فاضية = لازم الـ caller يلغي الـ transaction (الـ run يفضل draft)
async function applyAdvancesForRuns({ tenantId, runs, session = null }) {
  const result = { applied: 0, issues: [], carryTargets: [] };
  const targets = new Map();

  for (const run of runs || []) {
    for (const item of run.advances?.breakdown || []) {
      try {
        const { outcome, carryTo } = await applyInstallment({
          tenantId, runId: run._id, item, session,
        });

        if (outcome === 'applied' || outcome === 'already_applied') {
          result.applied++;
          if (carryTo)
            targets.set(`${run.user}|${carryTo.year}-${carryTo.month}`, {
              userId: run.user, ...carryTo,
            });
        } else {
          result.issues.push({ runId: String(run._id), advanceId: String(item.advance), reason: outcome });
        }
      } catch (err) {
        // أخطاء الـ transaction المؤقتة (WriteConflict) لازم توصل لـ withTransaction عشان يعيد المحاولة
        if (session && err?.hasErrorLabel?.('TransientTransactionError')) throw err;
        result.issues.push({
          runId: String(run._id),
          advanceId: String(item.advance),
          reason: err.message,
        });
      }
    }
  }

  result.carryTargets = [...targets.values()];
  return result;
}

// بعد الـ commit (best-effort): drafts الشهور اللي اتضاف لها مرحَّل.
// لو فشلت، فحص الـ approve هيلاقي الفرق ويحدّث وقتها.
async function refreshCarryTargets({ tenantId, targets }) {
  for (const t of targets || []) {
    try {
      await refreshDraftRunsForUser({
        tenantId,
        userId: t.userId,
        periods: [{ year: t.year, month: t.month }],
      });
    } catch (err) {
      console.warn('[SalaryAdvance] carry-over draft refresh failed:', err.message);
    }
  }
}


// الرصيد المتبقي = أقساط scheduled في سلف اتصرفت (لحظي). المبلغ بالجنيه لكل موظف.
async function getOutstandingAdvancesMap({ tenantId, userIds }) {
  const map = new Map();
  if (!tenantId || !userIds?.length) return map;

  const advances = await SalaryAdvance.find({
    tenantId, user: { $in: userIds }, status: 'disbursed',
  }).select('user installments').lean();

  const cents = new Map();
  for (const a of advances) {
    const k = String(a.user);
    cents.set(k, (cents.get(k) || 0) + sumCents(a.installments, 'scheduled'));
  }
  for (const [k, v] of cents) map.set(k, v / 100);
  return map;
}

module.exports = {
  toCents,
  sumCents,
  addMonths,
  calcAdvanceDeductions,
  findAdvanceMismatches,
  refreshDraftRunAdvances,
  refreshDraftRunsForUser,
  applyAdvancesForRuns,
  refreshCarryTargets,
  REFRESH_SELECT,
  getOutstandingAdvancesMap,
};