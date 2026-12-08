const mongoose = require('mongoose');
const EntityHistory = require('../models/EntityHistory');

const ExcelJS = require('exceljs');
const buildHistorySheet = require('../helpers/reports/excel/shared/historySheet');
const { attachNames, attachEntityNames } = require('../helpers/history/historyPresenter');

const Department = require('../models/Department');
const User = require('../models/User');
const scopeGuard = require('../security/scopeGuard');
const { TRACKED_USER_FIELDS } = require('../helpers/history/trackedChanges');
const { localDateStringToUTC } = require('../helpers/normalizeDay');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);
const ALLOWED_FIELDS = new Set([...TRACKED_USER_FIELDS, 'manager', 'managedDepartment']);
// const bucketOf = (f) => (f === 'branches' ? 'br' : f === 'departments' ? 'dp' : null);

// تحويل ids → أسماء (3 queries كحد أقصى للصفحة كلها)
// async function attachNames(tenantId, rows) {
//   const ids = { br: new Set(), dp: new Set() };
//   for (const r of rows) {
//     const b = bucketOf(r.field);
//     if (!b) continue;
//     [r.oldValue, r.newValue].flat().forEach((v) => v && ids[b].add(String(v)));
//   }
//   const [br, dp] = await Promise.all([
//     ids.br.size ? Branch.find({ tenantId, _id: { $in: [...ids.br] } }).select('name').lean() : [],
//     ids.dp.size ? Department.find({ tenantId, _id: { $in: [...ids.dp] } }).select('name').lean() : [],
//   ]);
//   const map = new Map([...br, ...dp].map((d) => [String(d._id), d.name]));
//   const names = (v) => [v].flat().filter(Boolean).map((id) => map.get(String(id)) || null);

//   return rows.map((r) => {
//     if (r.field === 'manager') return { ...r, oldNames: [r.meta?.oldName ?? null], newNames: [r.meta?.newName ?? null] };
//     if (bucketOf(r.field))     return { ...r, oldNames: names(r.oldValue), newNames: names(r.newValue) };
//     return r;
//   });
// }

// async function runQuery(req, res, base) {
//   const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
//   const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

//   const q = { tenantId: req.tenantId, ...base };

//   const { field, changedBy, from, to } = req.query;
//   if (field) {
//     if (!ALLOWED_FIELDS.has(field)) return res.status(400).json({ message: 'Invalid field' });
//     q.field = field;
//   }
//   if (changedBy) {
//     if (!isValidId(changedBy)) return res.status(400).json({ message: 'Invalid changedBy' });
//     q.changedBy = changedBy;
//   }
//   if (from || to) {
//     q.createdAt = {};
//     if (from) { const d = new Date(from); if (isNaN(d)) return res.status(400).json({ message: 'Invalid from' }); q.createdAt.$gte = d; }
//     if (to)   { const d = new Date(to);   if (isNaN(d)) return res.status(400).json({ message: 'Invalid to' });   q.createdAt.$lte = d; }
//   }

//   const [rows, total] = await Promise.all([
//     EntityHistory.find(q)
//       .select('-tenantId -__v')
//       .sort({ createdAt: -1, _id: -1 })
//       .skip((page - 1) * limit).limit(limit)
//       .lean(),
//     EntityHistory.countDocuments(q),
//   ]);

//   return res.json({
//     data: await attachNames(req.tenantId, rows),
//     pagination: { page, limit, total, pages: Math.ceil(total / limit) },
//     timezone: req.tenantTimezone,           // الفرونت يعرض createdAt بالتايم زون ده
//   });
// }

const EXPORT_MAX = 5000;

function buildQuery(req, base) {
  const q = { tenantId: req.tenantId, ...base };
  const { field, changedBy, from, to } = req.query;

  if (field) {
    if (!ALLOWED_FIELDS.has(field)) return { error: 'Invalid field' };
    q.field = field;
  }
  if (changedBy) {
    if (!isValidId(changedBy)) return { error: 'Invalid changedBy' };
    q.changedBy = changedBy;
  }
//   if (from || to) {
//     q.createdAt = {};
//     for (const [key, op] of [['from', '$gte'], ['to', '$lte']]) {
//       if (!req.query[key]) continue;
//       const d = new Date(req.query[key]);
//       if (isNaN(d)) return { error: `Invalid ${key}` };
//       q.createdAt[op] = d;
//     }
//   }

if (from || to) {
  const tz = req.tenantTimezone || 'UTC';
  const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
  q.createdAt = {};

  if (from) {
    const d = DATE_ONLY.test(from) ? localDateStringToUTC(from, tz) : new Date(from);
    if (!d || isNaN(d)) return { error: 'Invalid from' };
    q.createdAt.$gte = d;                       // بداية اليوم بتوقيت الشركة
  }
  if (to) {
    let d;
    if (DATE_ONLY.test(to)) {
      // نهاية اليوم = بداية اليوم التالي (حصري) بتوقيت الشركة
      const next = new Date(`${to}T00:00:00.000Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      d = localDateStringToUTC(next.toISOString().slice(0, 10), tz);
      if (!d || isNaN(d)) return { error: 'Invalid to' };
      q.createdAt.$lt = d;
    } else {
      d = new Date(to);
      if (isNaN(d)) return { error: 'Invalid to' };
      q.createdAt.$lte = d;
    }
  }
}

  return { q };
}


const slug = (s) => String(s || '').trim()
  .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').replace(/\s+/g, '_').slice(0, 60);

function setDownloadHeaders(res, base) {
  const full  = `${base}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  const ascii = full.replace(/[^\x20-\x7E]/g, '_');          // fallback للأسماء العربي
  res.setHeader('Content-Disposition',
    `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(full)}`);
}

async function sendExcel(req, res, q, { withEntity, fileLabel, title , subject }) {
  const rows = await EntityHistory.find(q)
    .select('-tenantId -__v')
    .sort({ createdAt: -1, _id: -1 })
    .limit(EXPORT_MAX + 1)
    .lean();

  const truncated = rows.length > EXPORT_MAX;
  if (truncated) rows.pop();

  let data = await attachNames(req.tenantId, rows);
  if (withEntity) data = await attachEntityNames(req.tenantId, data);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'WorkGuard';
  wb.created = new Date();

  buildHistorySheet(wb, data, {
    tz: req.tenantTimezone || 'UTC',
    title, subject, showEntity: withEntity, truncated, allowEmpty: true,
    generatedBy: req.user?.name || req.user?.email || null,
  });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

  setDownloadHeaders(res, fileLabel); 
//   res.setHeader('Content-Disposition',
//     `attachment; filename="${fileLabel}_${new Date().toISOString().slice(0, 10)}.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
}

async function runQuery(req, res, base, { withEntity = false, fileLabel = 'history', title = 'Change History',subject = null } = {}) {
  const { q, error } = buildQuery(req, base);
  if (error) return res.status(400).json({ message: error });

  if (req.query.format === 'excel') return sendExcel(req, res, q, { withEntity, fileLabel, title , subject});

  const page  = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

  const [rows, total] = await Promise.all([
    EntityHistory.find(q)
      .select('-tenantId -__v')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit).limit(limit)
      .lean(),
    EntityHistory.countDocuments(q),
  ]);

  let data = await attachNames(req.tenantId, rows);
  if (withEntity) data = await attachEntityNames(req.tenantId, data);

  return res.json({
    data,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    timezone: req.tenantTimezone,
  });
}

/* GET /api/users/:id/history */
exports.getUserHistory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });
    if (!(await scopeGuard.canAccessUser(req.user, id))) return res.sendStatus(404);
//     if (!(await User.exists({ _id: id, tenantId: req.tenantId }))) return res.sendStatus(404);

// return runQuery(req, res, { entityType: 'user', entityId: id },
//   { fileLabel: 'employee_history', title: 'Employee Change History' });
const u = await User.findOne({ _id: id, tenantId: req.tenantId }).select('name').lean();
if (!u) return res.sendStatus(404);

return runQuery(req, res, { entityType: 'user', entityId: id }, {
  fileLabel: `employee_history_${slug(u.name)}`,
  title: 'Employee Change History',
  subject: { label: 'Employee', name: u.name },
});

    // return runQuery(req, res, { entityType: 'user', entityId: id });
  } catch (err) {
    console.error('[getUserHistory]', err);
    res.status(500).json({ message: 'Failed to fetch history' });
  }
};

/* GET /api/departments/:id/history */
exports.getDepartmentHistory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ message: 'Invalid id' });
    const dept = await Department.findOne({ _id: id, tenantId: req.tenantId }).select('name branches').lean();
    if (!dept) return res.sendStatus(404);
    if (req.user.adminScope?.type === 'BRANCH') {
      const mine = req.user.adminScope.branches.map(String);
      if (!dept.branches.some((b) => mine.includes(String(b)))) return res.sendStatus(404);
    }
   return runQuery(req, res, { entityType: 'department', entityId: id }, {
  fileLabel: `department_history_${slug(dept.name)}`,
  title: 'Department Change History',
  subject: { label: 'Department', name: dept.name },
});

  } catch (err) {
    console.error('[getDepartmentHistory]', err);
    res.status(500).json({ message: 'Failed to fetch history' });
  }
};

/* GET /api/reports/history?entityType=user|department&field=&changedBy=&from=&to=&page=&limit= */
exports.getHistoryReport = async (req, res) => {
  try {
    const { entityType } = req.query;
    if (!['user', 'department'].includes(entityType))
      return res.status(400).json({ message: 'entityType must be user or department' });

    const base = { entityType };
    if (entityType === 'user') {
      const scoped = await scopeGuard.getScopedUserIds(req.user);
      if (scoped) base.entityId = { $in: scoped };
    } else if (req.user.adminScope?.type === 'BRANCH') {
      const depts = await Department.find({
        tenantId: req.tenantId, branches: { $in: req.user.adminScope.branches },
      }).select('_id').lean();
      base.entityId = { $in: depts.map((d) => d._id) };
    }

    const { entityId } = req.query;
if (entityId) {
  if (!isValidId(entityId)) return res.status(400).json({ message: 'Invalid entityId' });
  const allowed = base.entityId?.$in;
  if (allowed && !allowed.some((x) => String(x) === String(entityId)))
    return res.status(403).json({ message: 'Outside your scope' });
  base.entityId = new mongoose.Types.ObjectId(entityId);
}

    return runQuery(req, res, base,
  { withEntity: true, fileLabel: `history_${entityType}`, title: 'Company Change History Report' });
  } catch (err) {
    console.error('[getHistoryReport]', err);
    res.status(500).json({ message: 'Failed to fetch history report' });
  }
};