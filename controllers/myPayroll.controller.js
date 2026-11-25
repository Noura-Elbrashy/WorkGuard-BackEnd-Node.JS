/* ============================================================
   controllers/myPayroll.controller.js
   Employee self-service payroll (READ-ONLY)

   Security model:
   1. Identity comes ONLY from the token (req.user._id).
      Any userId / user / tenantId in query/body/params is never read.
   2. Only status === 'approved' runs are visible.
   3. Response is built through explicit DTO mappers (field by field),
      so new fields added to the model can never leak automatically.
   4. Same 404 for: not found / not yours / draft / not participating.
   5. Strict input validation (ObjectId, year, page, limit).
   6. Queries have maxTimeMS + lean + select (index-backed sort).
   7. no-store cache headers (sensitive financial data).
   ============================================================ */

const mongoose   = require('mongoose');
const PayrollRun = require('../models/PayrollRun');
const Log        = require('../models/Log');

const QUERY_TIMEOUT_MS = 5000;
const DEFAULT_LIMIT    = 12;
const MAX_LIMIT        = 24;

/* ── select whitelist (defense layer 1) ── */
const LIST_SELECT = [
  'period', 'status', 'timezone', 'approvedAt',
  'baseSalary', 'netSalary',
  'deductions.total', 'overtime.total', 'bonus.total','advances.total', 'allowances.total',
  'manualAdjustment.amount',
].join(' ');

const DETAIL_SELECT = [
  'period', 'status', 'timezone', 'approvedAt',
  'baseSalary', 'dailySalary', 'hourlySalary',
  'expectedWorkingDays', 'actualWorkingDays',
  'deductions.absence', 'deductions.late', 'deductions.earlyLeave',
  'deductions.transit', 'deductions.gap', 'deductions.notEmployed',
  'deductions.historical', 'deductions.total',
  'overtime.total', 'overtime.actualMinutes', 'overtime.paidMinutes',
  'bonus.total',

  'allowances.total',
  'allowances.breakdown.code', 'allowances.breakdown.name',
  'allowances.breakdown.calcMethod', 'allowances.breakdown.value',
  'allowances.breakdown.amount',
  'allowances.breakdown.inputs.fullAmount', 'allowances.breakdown.inputs.factor',
  'allowances.breakdown.inputs.days', 'allowances.breakdown.inputs.unpaidDays',

  'advances.total', 'advances.breakdown.dueAmount',
'advances.breakdown.deductedAmount', 'advances.breakdown.carriedAmount',


  'details.paidLeaveDays', 'details.approvedUnpaidDays',
  'details.absences', 'details.lateDeductionDays',
  'netSalary',
  'manualAdjustment.amount',
].join(' ');

/* ── DTO mappers (defense layer 2) ── */
const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);


const CALC_METHODS = new Set(['fixed', 'percent_of_base', 'per_day']);
const MAX_ALLOWANCE_ITEMS = 50;   // سقف أمان

const toAllowanceItemDTO = (l) => ({
  code:       typeof l?.code === 'string' ? l.code : null,
  name:       typeof l?.name === 'string' ? l.name.slice(0, 80) : null,
  calcMethod: CALC_METHODS.has(l?.calcMethod) ? l.calcMethod : null,
  value:      n(l?.value),                                   // المعدل: مبلغ | نسبة | قيمة اليوم
  amount:     n(l?.amount),                                  // اللي اتصرف فعلاً
  fullAmount: n(l?.inputs?.fullAmount),                      // قبل النسبة/الخصم
  prorationFactor: typeof l?.inputs?.factor === 'number' ? l.inputs.factor : 1,
  days:       l?.inputs?.days == null ? null : n(l.inputs.days),   // per_day فقط
  unpaidDays: n(l?.inputs?.unpaidDays),
});

const toListDTO = (r) => ({
  _id:        r._id,
  period:     { year: n(r.period?.year), month: n(r.period?.month) },
  status:     r.status,
  timezone:   r.timezone || 'UTC',
  approvedAt: r.approvedAt || null,
  baseSalary: n(r.baseSalary),
  netSalary:  n(r.netSalary),
  deductions: { total: n(r.deductions?.total) },
  overtime:   { total: n(r.overtime?.total) },
  bonus:      { total: n(r.bonus?.total) },
  advances: { total: n(r.advances?.total) },
  allowances: { total: n(r.allowances?.total) },

  manualAdjustment: n(r.manualAdjustment?.amount),
});

const toDetailDTO = (r) => ({
  _id:        r._id,
  period:     { year: n(r.period?.year), month: n(r.period?.month) },
  status:     r.status,
  timezone:   r.timezone || 'UTC',
  approvedAt: r.approvedAt || null,

  baseSalary:          n(r.baseSalary),
  dailySalary:         n(r.dailySalary),
  hourlySalary:        n(r.hourlySalary),
  expectedWorkingDays: n(r.expectedWorkingDays),
  actualWorkingDays:   n(r.actualWorkingDays),

  deductions: {
    absence:     n(r.deductions?.absence),
    late:        n(r.deductions?.late),
    earlyLeave:  n(r.deductions?.earlyLeave),
    transit:     n(r.deductions?.transit),
    gap:         n(r.deductions?.gap),
    notEmployed: n(r.deductions?.notEmployed),
    historical:  n(r.deductions?.historical),
    total:       n(r.deductions?.total),
  },

  overtime: {
    total:         n(r.overtime?.total),
    actualMinutes: n(r.overtime?.actualMinutes),
    paidMinutes:   n(r.overtime?.paidMinutes),
  },

  bonus: { total: n(r.bonus?.total) },

    allowances: {
    total: n(r.allowances?.total),
    items: (Array.isArray(r.allowances?.breakdown) ? r.allowances.breakdown : [])
      .slice(0, MAX_ALLOWANCE_ITEMS)
      .map(toAllowanceItemDTO),
  },

advances: {
  total: n(r.advances?.total),
  items: (Array.isArray(r.advances?.breakdown) ? r.advances.breakdown : []).map((i) => ({
    dueAmount: n(i.dueAmount),
    deductedAmount: n(i.deductedAmount),
    carriedAmount: n(i.carriedAmount),
  })),
},

  details: {
    paidLeaveDays:      n(r.details?.paidLeaveDays),
    approvedUnpaidDays: n(r.details?.approvedUnpaidDays),
    absences:           n(r.details?.absences),
    lateDeductionDays:  n(r.details?.lateDeductionDays),
  },

  netSalary:        n(r.netSalary),
  manualAdjustment: n(r.manualAdjustment?.amount), // amount only, no reason / admin name
});

/* ── helpers ── */
const noStore = (res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
};

const canSeeOwnPayroll = (req) =>
  !!req.tenantId &&
  !!req.user?._id &&
  req.user.workforceParticipation !== 'VIEW_CONTROL';

/* ============================================================
   GET /payroll/my
   query (all optional): year, page, limit
============================================================ */
exports.getMyPayrollRuns = async (req, res) => {
  try {
    noStore(res);

    const pageNum  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1), MAX_LIMIT);

    if (!canSeeOwnPayroll(req)) {
      return res.json({ data: [], pagination: { page: 1, pages: 0, total: 0 } });
    }

    // identity + tenant from token only
    const query = {
      tenantId: req.tenantId,
      user:     req.user._id,
      status:   'approved',
    };

    if (req.query.year !== undefined) {
      const y = Number(req.query.year);
      if (!Number.isInteger(y) || y < 2000 || y > 2100) {
        return res.status(400).json({ message: 'Invalid year' });
      }
      query['period.year'] = y;
    }

    const skip = (pageNum - 1) * limitNum;

    const [runs, total] = await Promise.all([
      PayrollRun.find(query)
        .select(LIST_SELECT)
        .sort({ 'period.year': -1, 'period.month': -1 })
        .skip(skip)
        .limit(limitNum)
        .maxTimeMS(QUERY_TIMEOUT_MS)
        .lean(),
      PayrollRun.countDocuments(query).maxTimeMS(QUERY_TIMEOUT_MS),
    ]);

    return res.json({
      data: runs.map(toListDTO),
      pagination: { page: pageNum, pages: Math.ceil(total / limitNum), total },
    });
  } catch (err) {
    console.error('[MyPayroll] list error:', err.message);
    return res.status(500).json({ message: 'Failed to load payroll' });
  }
};

/* ============================================================
   GET /payroll/my/:id
============================================================ */
exports.getMyPayrollRunById = async (req, res) => {
  try {
    noStore(res);

    const notFound = () => res.status(404).json({ message: 'Payroll not found' });

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return notFound();
    if (!canSeeOwnPayroll(req)) return notFound();

    const run = await PayrollRun.findOne({
      _id:      req.params.id,
      tenantId: req.tenantId,
      user:     req.user._id,
      status:   'approved',
    })
      .select(DETAIL_SELECT)
      .maxTimeMS(QUERY_TIMEOUT_MS)
      .lean();

    if (!run) return notFound();

    // audit trail (fire-and-forget)
    Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'viewOwnPayroll',
      status:   'success',
      metadata: { payrollRunId: run._id },
    }).catch(() => {});

    return res.json({ payrollRun: toDetailDTO(run) });
  } catch (err) {
    console.error('[MyPayroll] detail error:', err.message);
    return res.status(500).json({ message: 'Failed to load payroll' });
  }
};

/* ============================================================
   GET /payroll/my/:id/daily
   Daily Payroll Breakdown (read-only, own data, approved only)

============================================================ */

const ALLOWED_DAILY_STATUSES = new Set([
  'WORKING_DAY',
  'ABSENT_NO_PERMISSION',
  'LEAVE_UNPAID',
  'LEAVE_PAID',
  'NON_WORKING_DAY',
  'NO_DATA',
]);

const toDailyDTO = (entry) => {
  if (!entry || typeof entry !== 'object') return null;

  const date = entry.date ? new Date(entry.date) : null;

  if (!date || Number.isNaN(date.getTime())) return null;

  const deductions = entry.deductions || {};

  const overtimeEntries = Array.isArray(entry.overtime?.entries)
    ? entry.overtime.entries
        .filter((item) => item?.status === 'approved')
        .map((item) => ({
          type: item.type,
          minutes: n(item.cappedMinutes ?? item.minutes),
          rateType: item.rateType,
          multiplier: n(item.multiplier),
          amount: n(item.amount),
        }))
    : [];

  const status = ALLOWED_DAILY_STATUSES.has(entry.decisionType)
    ? entry.decisionType
    : null;

  return {
    date: date.toISOString(),
    status,
    decisionType: status,

    absenceDeduction: n(deductions.absence),
    lateDeduction: n(deductions.late),
    earlyLeaveDeduction: n(deductions.earlyLeave),
    transitDeduction: n(deductions.transit),
    gapDeduction: n(deductions.gap),
    notEmployedDeduction: n(deductions.notEmployed),

    // القيمة المحفوظة في إجمالي اليوم
    totalDeduction: n(entry.total),

    overtimeAmount: n(entry.overtime?.total),
    overtimeEntries,
    lateMinutes: n(entry.totalLateMinutes),
earlyLeaveMinutes: n(entry.totalEarlyLeaveMinutes),
transitMinutes: n(entry.totalTransitDeductionMinutes),
breakMinutes: n(entry.breakTime?.minutes),
gapMinutes: n(entry.totalGapMinutes),
gapDeductionMinutes: n(entry.totalGapMinutes),
  };
};

const toMonthlyBonusDTO = (bonus) => ({
  total: n(bonus?.total),

  entries: Array.isArray(bonus?.breakdown)
    ? bonus.breakdown
        .filter((item) => item?.status === 'approved')
        .map((item) => ({
          type: item.type,
          policyName: item.policyName,
          amount: n(item.amount),
        }))
    : [],
});


exports.getMyPayrollDaily = async (req, res) => {
  try {
    noStore(res);

    const notFound = () => res.status(404).json({ message: 'Payroll not found' });

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return notFound();
    if (!canSeeOwnPayroll(req)) return notFound();

    const run = await PayrollRun.findOne({
      _id:      req.params.id,
      tenantId: req.tenantId,
      user:     req.user._id,
      status:   'approved',
    })
        .select('period timezone audit.daily bonus.total bonus.breakdown allowances.total allowances.breakdown.code allowances.breakdown.name allowances.breakdown.calcMethod allowances.breakdown.value allowances.breakdown.amount allowances.breakdown.inputs.fullAmount allowances.breakdown.inputs.factor allowances.breakdown.inputs.days allowances.breakdown.inputs.unpaidDays')
      .maxTimeMS(QUERY_TIMEOUT_MS)
      .lean();

    if (!run) return notFound();

    Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'viewOwnPayroll',
  status: 'success',
  metadata: { payrollRunId: run._id },
}).catch(() => {});

    const days = (Array.isArray(run.audit?.daily) ? run.audit.daily : [])
      .slice(0, 31)                              // سقف أمان (شهر = 31 يوم)
      .map(toDailyDTO)
      .filter(Boolean)
      .sort((a, b) => a.date.localeCompare(b.date));

    return res.json({
      period: {
        year: n(run.period?.year),
        month: n(run.period?.month),
      },
      timezone: run.timezone || 'UTC',
      days,
      monthlyBonus: toMonthlyBonusDTO(run.bonus),
      monthlyAllowances: {
        total: n(run.allowances?.total),
        items: (Array.isArray(run.allowances?.breakdown) ? run.allowances.breakdown : [])
          .slice(0, MAX_ALLOWANCE_ITEMS)
          .map(toAllowanceItemDTO),
      },
    });
  } catch (err) {
    console.error('[MyPayroll] daily error:', err.message);
    return res.status(500).json({ message: 'Failed to load daily breakdown' });
  }
};