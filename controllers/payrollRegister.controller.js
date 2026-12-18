const mongoose = require('mongoose');
const Tenant = require('../models/Tenant');
const PayrollExport = require('../models/PayrollExport');
const Log = require('../models/Log');
const Branch = require('../models/Branch');

const Attachment = require('../models/Attachment');

const scopeGuard = require('../security/scopeGuard');
const { normalizeCurrency } = require('../helpers/currency');
const { loadRegister } = require('../helpers/payroll/payrollRegister');
const generateExcel = require('../helpers/reports/excel/payroll/generatePayrollRegisterExcel');

const isId = (v) => mongoose.Types.ObjectId.isValid(v);
const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseParams(src = {}) {
  const year = Number(src.year), month = Number(src.month);
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12)
    return { error: 'Valid year and month are required' };
  if (src.branchId && !isId(src.branchId)) return { error: 'Invalid branchId' };
  if (src.departmentId && !isId(src.departmentId)) return { error: 'Invalid departmentId' };
  const currency = normalizeCurrency(src.currency || undefined);
  if (currency === false) return { error: 'Invalid currency' };
  return {
    value: {
      year, month,
      branchId: src.branchId || null,
      departmentId: src.departmentId || null,
      currency: currency || null,
      includeBank: src.includeBank === true || src.includeBank === 'true',
    },
  };
}

const fail = (res, err, tag) => {
  if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
  console.error(`[PayrollRegister:${tag}]`, err);
  return res.status(500).json({ message: 'Failed to build payroll register' });
};

/* GET /api/payroll/register  → ملخص + صفحة صفوف (JSON) */
exports.previewRegister = async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store, private');
    const p = parseParams(req.query);
    if (p.error) return res.status(400).json({ message: p.error });

    const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 25, 1), 100);

    const data = await loadRegister({ ...p.value, includeBank: false, tenantId: req.tenantId, admin: req.user });

    const flat = data.groups.flatMap((g) => [...g.single, ...g.multi]);
    const rows = flat.slice((page - 1) * limit, page * limit)
      .map(({ runId, code, name, branches, isMulti, payrollBranchName, currency, paymentMethod, exportedBefore, m }) =>
        ({ runId, code, name, branches, isMulti, payrollBranchName, currency, paymentMethod, exportedBefore, m }));


      const runIds = rows.map((r) => r.runId).filter(Boolean).map((i) => new mongoose.Types.ObjectId(String(i)));
const pc = runIds.length ? await Attachment.aggregate([
  { $match: { tenantId: new mongoose.Types.ObjectId(String(req.tenantId)), subjectType: 'payrollRun',
              status: { $in: ['active', 'pending_delete'] }, subjectId: { $in: runIds } } },
  { $group: { _id: '$subjectId', n: { $sum: 1 } } },
]) : [];
const proofMap = new Map(pc.map((c) => [String(c._id), c.n]));


    res.json({
      groups: data.groups.map((g) => ({
        currency: g.currency, count: g.count, multiBranchCount: g.multi.length, totals: g.totals,
      })),
      // rows,
       rows: rows.map((r) => ({ ...r, proofCount: proofMap.get(String(r.runId)) || 0 })),
       
      pagination: { page, limit, total: flat.length, pages: Math.max(1, Math.ceil(flat.length / limit)) },
      infoOnlyCount: data.infoOnly.length,
      warnings: { ...data.warnings, previouslyExported: data.warnings.previouslyExported.slice(0, 50),
                  previouslyExportedCount: data.warnings.previouslyExported.length },
      timezone: req.tenantTimezone,
    });
  } catch (err) { fail(res, err, 'preview'); }
};

/* POST /api/payroll/register/export → Excel (يختم الدفعة) */
exports.exportRegister = async (req, res) => {
  try {
    const p = parseParams(req.body);
    if (p.error) return res.status(400).json({ message: p.error });

    const isGlobal = scopeGuard.isGlobalAdmin(req.user);
    if (p.value.includeBank && !isGlobal)
      return res.status(403).json({ message: 'Only Global Admin can export bank data' });

    const data = await loadRegister({ ...p.value, tenantId: req.tenantId, admin: req.user });
    if (!data.runIds.length)
      return res.status(404).json({ message: 'No approved payroll found for the selected filters' });

    const dupes = data.warnings.previouslyExported;
    if (dupes.length && req.body.confirmReexport !== true)
      return res.status(409).json({
        code: 'ALREADY_EXPORTED',
        message: 'Some employees were already exported in a previous batch for this month',
        count: dupes.length,
        employees: dupes.slice(0, 50),
      });

    // رقم مرجعي atomic
    const tenant = await Tenant.findOneAndUpdate(
      { _id: req.tenantId }, { $inc: { payrollExportCounter: 1 } },
      { new: true, projection: { payrollExportCounter: 1 } }
    ).lean();
    const { year, month } = p.value;
    const reference = `PR-${year}-${String(month).padStart(2, '0')}-${String(tenant.payrollExportCounter).padStart(4, '0')}`;

    let scopeLabel = isGlobal ? 'All branches' : 'Your branches';
    if (p.value.branchId) {
      const b = await Branch.findOne({ _id: p.value.branchId, tenantId: req.tenantId }).select('name').lean();
      scopeLabel = b?.name || scopeLabel;
    }

    const meta = {
      reference, scopeLabel,
      periodLabel: `${MONTHS[month]} ${year}`,
      exportedBy: req.user.name || req.user.email || 'System',
      tz: req.tenantTimezone || 'UTC',
    };

    const buffer = await generateExcel(data, meta, { includeBank: p.value.includeBank });

    await PayrollExport.create({
      tenantId: req.tenantId, reference, period: { year, month },
      filters: { payrollBranch: p.value.branchId, department: p.value.departmentId, currency: p.value.currency },
      includeBank: p.value.includeBank,
      runIds: data.runIds, employeesCount: data.runIds.length,
      totals: data.groups.map((g) => ({ currency: g.currency, count: g.count, net: g.totals.net })),
      exportedBy: req.user._id, exportedByName: req.user.name || null,
    });

    // audit (بدون أي قيم حساسة). fail-closed لو فيه بيانات بنك
    const audit = Log.create({
      tenantId: req.tenantId, userId: req.user._id,
      action: p.value.includeBank ? 'exportPayrollRegisterWithBank' : 'exportPayrollRegister',
      status: 'success', reason: reference,
      metadata: { year, month, employees: data.runIds.length, reexport: dupes.length > 0,
                  branchId: p.value.branchId, departmentId: p.value.departmentId },
    });
    if (p.value.includeBank) await audit; else audit.catch(() => {});

    const file = `payroll_register_${year}-${String(month).padStart(2, '0')}_${reference}.xlsx`;
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${file}"`,
      'Cache-Control': 'no-store, private',
    });
    res.end(Buffer.from(buffer));
  } catch (err) { fail(res, err, 'export'); }
};




/* GET /api/payroll/register/batches?year=&month= → الدفعات + عدد إثباتات كل واحدة */
exports.listBatches = async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store, private');
    const year = Number(req.query.year), month = Number(req.query.month);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12)
      return res.status(400).json({ message: 'Valid year and month are required' });

    const q = { tenantId: req.tenantId, 'period.year': year, 'period.month': month };
    if (!scopeGuard.isGlobalAdmin(req.user))
      q['filters.payrollBranch'] = { $in: [...scopeGuard.getAllowedBranchesSet(req.user)] };

    const batches = await PayrollExport.find(q)
      .select('reference createdAt employeesCount totals exportedByName filters.payrollBranch')
      .sort({ createdAt: -1 }).limit(100).lean();
const tenantOid = new mongoose.Types.ObjectId(String(req.tenantId));

    const counts = batches.length
      ? await Attachment.aggregate([
          { $match: { tenantId:tenantOid , subjectType: 'payrollExport', status: { $in: ['active', 'pending_delete'] },
                      subjectId: { $in: batches.map((b) => b._id) } } },
          { $group: { _id: '$subjectId', n: { $sum: 1 } } },
        ])
      : [];
    const map = new Map(counts.map((c) => [String(c._id), c.n]));

    res.json({ data: batches.map((b) => ({ ...b, proofCount: map.get(String(b._id)) || 0 })) });
  } catch (e) {
    console.error('[listBatches]', e);
    res.status(500).json({ message: 'Failed to load batches' });
  }
};