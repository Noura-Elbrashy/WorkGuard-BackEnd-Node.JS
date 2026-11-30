// services/allowance.service.js
// كل منطق الأعمال: صلاحيات، versioning، منع التداخل، قفل الفترات المعتمدة، bulk، preview.
// الـ controllers رفيعة وبتستدعي الدوال دي بس.

const mongoose = require('mongoose');

const AllowanceType       = require('../models/AllowanceType');
const AllowanceAssignment = require('../models/AllowanceAssignment');
const PayrollRun          = require('../models/PayrollRun');
const User                = require('../models/User');
const Branch              = require('../models/Branch');
const Department          = require('../models/Department');
const Log                 = require('../models/Log');

const scopeGuard             = require('../security/scopeGuard');
const buildPolicyScopeFilter = require('../security/policyScopeFilter');
const { workforceFilter }    = require('../helpers/workforce');

const { loadAllowanceContext }  = require('../helpers/allowances/allowanceContext');
const { resolveUserAllowances } = require('../helpers/allowances/resolveUserAllowances');
const { normalizeRules, validateValue } = require('../validators/allowance.validator');
const { SCOPES, isValidYM, buildScopeKey, prevYM, nextYM, splitYM } = require('../helpers/allowances/allowanceShared');

const MAX_BULK = 5000;

/* ============================================================
   Errors + tx helper
============================================================ */
class AllowanceError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status; this.code = code; this.extra = extra;
  }
}

async function runInTx(fn) {
  const session = await mongoose.startSession();
  try {
    let out;
    await session.withTransaction(async () => { out = await fn(session); });
    return out;
  } finally {
    await session.endSession();
  }
}

const audit = (session, { tenantId, actor, action, reason, metadata }) =>
  Log.create([{ tenantId, userId: actor._id, action, status: 'success', reason, metadata }], { session });

/* ============================================================
   Guards
============================================================ */
async function assertTargetAccess(actor, tenantId, { scope, scopeId }) {
  if (scope === 'global' || scope === 'role') {
    if (!scopeGuard.isGlobalAdmin(actor))
      throw new AllowanceError(403, 'GLOBAL_ADMIN_ONLY', 'Only Global Admin can manage global and role allowances');
    return;
  }

  if (scope === 'branch') {
    const exists = await Branch.exists({ _id: scopeId, tenantId });
    if (!exists) throw new AllowanceError(404, 'BRANCH_NOT_FOUND', 'Branch not found');
    if (!(await scopeGuard.canAccessBranch(actor, scopeId)))
      throw new AllowanceError(403, 'OUT_OF_SCOPE', 'Branch outside your scope');
    return;
  }

  if (scope === 'department') {
    const dept = await Department.findOne({ _id: scopeId, tenantId }).select('branches').lean();
    if (!dept) throw new AllowanceError(404, 'DEPARTMENT_NOT_FOUND', 'Department not found');
    const allowedSet = scopeGuard.getAllowedBranchesSet(actor);
    const ok = scopeGuard.isGlobalAdmin(actor) || (dept.branches || []).some(b => allowedSet.has(String(b)));
    if (!ok) throw new AllowanceError(403, 'OUT_OF_SCOPE', 'Department outside your scope');
    return;
  }

  if (scope === 'user') {
    const u = await User.findOne({ _id: scopeId, tenantId }).select('branches').lean();
    if (!u) throw new AllowanceError(404, 'USER_NOT_FOUND', 'User not found');
    if (!scopeGuard.userWithinScope(actor, u))
      throw new AllowanceError(403, 'OUT_OF_SCOPE', 'User outside your scope');
  }
}

// أي تغيير يسري من ym ممنوع لو فيه run معتمد في ym أو بعده → الأرقام المعتمدة ما تتغيرش.
async function assertNotLocked(tenantId, ym, session) {
  const { year, month } = splitYM(ym);
  const locked = await PayrollRun.exists({
    tenantId, status: 'approved',
    $or: [{ 'period.year': { $gt: year } }, { 'period.year': year, 'period.month': { $gte: month } }],
  }).session(session);
  if (locked)
    throw new AllowanceError(409, 'PERIOD_LOCKED',
      'Payroll is already approved for this period or a later one. Changes must take effect after the last approved month.');
}

// بيعمل $inc على النوع → أي transaction تانية على نفس النوع بتتعارض وتتسلسل (يمنع overlap متزامن)
async function lockType(tenantId, typeId, session, { requireActive = true } = {}) {
  const q = { _id: typeId, tenantId };
  if (requireActive) q.active = true;
  const type = await AllowanceType.findOneAndUpdate(q, { $inc: { rev: 1 } }, { new: true, session }).lean();
  if (!type) throw new AllowanceError(404, 'TYPE_NOT_FOUND', 'Allowance type not found or inactive');
  return type;
}

const overlapQuery = ({ tenantId, typeId, scopeKeys, fromYM, toYM, excludeId }) => {
  const q = {
    tenantId, type: typeId, active: true,
    scopeKey: Array.isArray(scopeKeys) ? { $in: scopeKeys } : scopeKeys,
    $or: [{ toYM: null }, { toYM: { $gte: fromYM } }],
  };
  if (toYM != null) q.fromYM = { $lte: toYM };
  if (excludeId) q._id = { $ne: excludeId };
  return q;
};

/* ============================================================
   TYPES
============================================================ */
exports.createType = async ({ tenantId, actor, data }) => {
  const doc = await AllowanceType.create({ tenantId, ...data, createdBy: actor._id });
  Log.create({ tenantId, userId: actor._id, action: 'createAllowanceType', status: 'success', metadata: { typeId: doc._id, code: doc.code } }).catch(() => {});
  return doc;
};

exports.updateType = async ({ tenantId, actor, id, data }) => {
  const doc = await AllowanceType.findOneAndUpdate({ _id: id, tenantId }, { $set: data }, { new: true }).lean();
  if (!doc) throw new AllowanceError(404, 'TYPE_NOT_FOUND', 'Allowance type not found');
  Log.create({ tenantId, userId: actor._id, action: 'updateAllowanceType', status: 'success', metadata: { typeId: id, fields: Object.keys(data) } }).catch(() => {});
  return doc;
};

exports.listTypes = ({ tenantId, includeInactive = false }) =>
  AllowanceType.find({ tenantId, ...(includeInactive ? {} : { active: true }) })
    .select('code name description active createdAt').sort({ code: 1 }).lean();

/* ============================================================
   ASSIGNMENTS — create
============================================================ */
exports.createAssignment = ({ tenantId, actor, data }) =>
  runInTx(async (session) => {
    await assertTargetAccess(actor, tenantId, data);
    await lockType(tenantId, data.typeId, session);
    await assertNotLocked(tenantId, data.fromYM, session);

    const scopeKey = buildScopeKey(data);
    const clash = await AllowanceAssignment.findOne(
      overlapQuery({ tenantId, typeId: data.typeId, scopeKeys: scopeKey, fromYM: data.fromYM, toYM: data.toYM })
    ).select('fromYM toYM version').session(session).lean();

    if (clash)
      throw new AllowanceError(409, 'PERIOD_OVERLAP',
        'An active assignment for this type and scope already overlaps this period. Use revise or end it first.',
        { conflictId: clash._id, fromYM: clash.fromYM, toYM: clash.toYM });

    const [doc] = await AllowanceAssignment.create([{
      tenantId, type: data.typeId, scope: data.scope, scopeId: data.scopeId, role: data.role,
      value: data.value, excluded: data.excluded, rules: data.rules,
      fromYM: data.fromYM, toYM: data.toYM, createdBy: actor._id,
    }], { session });

    await audit(session, { tenantId, actor, action: 'createAllowanceAssignment',
      metadata: { assignmentId: doc._id, typeId: data.typeId, scopeKey, fromYM: data.fromYM, toYM: data.toYM } });
    return doc;
  });

/* ============================================================
   ASSIGNMENTS — revise (نسخة جديدة تسري من شهر معيّن؛ القديمة بتتقفل)
============================================================ */
exports.reviseAssignment = ({ tenantId, actor, id, data }) =>
  runInTx(async (session) => {
    const cur = await AllowanceAssignment.findOne({ _id: id, tenantId, active: true }).session(session);
    if (!cur) throw new AllowanceError(404, 'ASSIGNMENT_NOT_FOUND', 'Active assignment not found');

    await assertTargetAccess(actor, tenantId, cur);
    await lockType(tenantId, cur.type, session);

    const ym = data.effectiveFromYM;
    if (ym < cur.fromYM || (cur.toYM != null && ym > cur.toYM))
      throw new AllowanceError(400, 'OUT_OF_RANGE', `effectiveFromYM must fall within ${cur.fromYM}–${cur.toYM ?? 'open'}`);
    await assertNotLocked(tenantId, ym, session);

    const excluded = data.excluded ?? cur.excluded;
    const rulesRes = normalizeRules({ ...cur.rules.toObject(), ...(data.rules || {}) }, { excluded });
    if (rulesRes.error) throw new AllowanceError(400, 'INVALID_RULES', rulesRes.error);
    const valRes = validateValue(data.value ?? cur.value, rulesRes.value, excluded);
    if (valRes.error) throw new AllowanceError(400, 'INVALID_VALUE', valRes.error);

    const keepToYM = cur.toYM;

    // 1) نقفل القديمة الأول (عشان الـ unique partial index)
    if (cur.fromYM === ym) {
      await AllowanceAssignment.updateOne({ _id: cur._id, tenantId }, { $set: { active: false } }, { session });
    } else {
      await AllowanceAssignment.updateOne({ _id: cur._id, tenantId }, { $set: { toYM: prevYM(ym) } }, { session });
    }

    // 2) النسخة الجديدة
    const [next] = await AllowanceAssignment.create([{
      tenantId, type: cur.type, scope: cur.scope, scopeId: cur.scopeId, role: cur.role,
      value: valRes.value, excluded, rules: rulesRes.value,
      fromYM: ym, toYM: keepToYM, version: cur.version + 1, supersedes: cur._id, createdBy: actor._id,
    }], { session });

    await audit(session, { tenantId, actor, action: 'reviseAllowanceAssignment',
      metadata: { from: cur._id, to: next._id, effectiveFromYM: ym, oldValue: cur.value, newValue: next.value } });
    return next;
  });

/* ============================================================
   ASSIGNMENTS — end / cancel
   toYM >= fromYM → ينتهي بنهاية الشهر ده. toYM < fromYM → إلغاء (لسه ما بدأش).
============================================================ */
exports.endAssignment = ({ tenantId, actor, id, toYM }) =>
  runInTx(async (session) => {
    const cur = await AllowanceAssignment.findOne({ _id: id, tenantId, active: true }).session(session);
    if (!cur) throw new AllowanceError(404, 'ASSIGNMENT_NOT_FOUND', 'Active assignment not found');

    await assertTargetAccess(actor, tenantId, cur);
    await lockType(tenantId, cur.type, session, { requireActive: false });

    if (cur.toYM != null && toYM >= cur.toYM)
      throw new AllowanceError(400, 'NOT_SHORTER', 'New end must be earlier than the current end');

    const cancel = toYM < cur.fromYM;
    await assertNotLocked(tenantId, cancel ? cur.fromYM : nextYM(toYM), session);

    await AllowanceAssignment.updateOne({ _id: cur._id, tenantId },
      { $set: cancel ? { active: false } : { toYM } }, { session });

    await audit(session, { tenantId, actor, action: cancel ? 'cancelAllowanceAssignment' : 'endAllowanceAssignment',
      metadata: { assignmentId: cur._id, toYM } });
    return { id: cur._id, cancelled: cancel, toYM: cancel ? null : toYM };
  });

/* ============================================================
   BULK — preview + create (atomic)
============================================================ */
async function resolveBulkTargets(tenantId, actor, targets) {
  const q = { tenantId, currentEmploymentStatus: 'active', ...workforceFilter() };
  if (targets.userIds.length) q._id = { $in: targets.userIds };
  if (targets.branchId)       q.branches = targets.branchId;
  if (targets.departmentId)   q.departments = targets.departmentId;
  if (targets.role)           q.role = targets.role;

  const scoped = await scopeGuard.getScopedUserIds(actor);   // null = global admin
  if (scoped) q.$and = [{ _id: { $in: scoped } }];

  const users = await User.find(q).select('_id name').limit(MAX_BULK + 1).lean();
  if (users.length > MAX_BULK)
    throw new AllowanceError(400, 'TOO_MANY_TARGETS', `Bulk target exceeds ${MAX_BULK} employees. Narrow the filter.`);
  return users;
}

async function findBulkConflicts({ tenantId, data, users, session = null }) {
  if (!users.length) return new Set();
  const keys = users.map(u => `user:${u._id}`);
  const rows = await AllowanceAssignment.find(
    overlapQuery({ tenantId, typeId: data.typeId, scopeKeys: keys, fromYM: data.fromYM, toYM: data.toYM })
  ).select('scopeKey').session(session).lean();
  return new Set(rows.map(r => r.scopeKey));
}

exports.previewBulk = async ({ tenantId, actor, data }) => {
  const users = await resolveBulkTargets(tenantId, actor, data.targets);
  const conflicts = await findBulkConflicts({ tenantId, data, users });
  const willCreate = users.filter(u => !conflicts.has(`user:${u._id}`));
  return {
    matched: users.length,
    willCreate: willCreate.length,
    conflicts: conflicts.size,
    sample: willCreate.slice(0, 20).map(u => ({ _id: u._id, name: u.name })),
    conflictSample: users.filter(u => conflicts.has(`user:${u._id}`)).slice(0, 20).map(u => ({ _id: u._id, name: u.name })),
  };
};

exports.bulkCreate = ({ tenantId, actor, data }) =>
  runInTx(async (session) => {
    await lockType(tenantId, data.typeId, session);
    await assertNotLocked(tenantId, data.fromYM, session);

    const users = await resolveBulkTargets(tenantId, actor, data.targets);
    const conflicts = await findBulkConflicts({ tenantId, data, users, session });

    if (conflicts.size && !data.skipConflicts)
      throw new AllowanceError(409, 'BULK_CONFLICTS',
        `${conflicts.size} employee(s) already have an overlapping assignment. Resolve them or send skipConflicts=true.`,
        { conflicts: conflicts.size });

    const docs = users
      .filter(u => !conflicts.has(`user:${u._id}`))
      .map(u => ({
        tenantId, type: data.typeId, scope: 'user', scopeId: u._id, scopeKey: `user:${u._id}`,
        value: data.value, excluded: false, rules: data.rules,
        fromYM: data.fromYM, toYM: data.toYM, createdBy: actor._id,
      }));

    // insertMany + pre('validate') hook يشتغل لكل doc
    if (docs.length) await AllowanceAssignment.insertMany(docs, { session });

    await audit(session, { tenantId, actor, action: 'bulkCreateAllowanceAssignments',
      metadata: { typeId: data.typeId, created: docs.length, skipped: conflicts.size, fromYM: data.fromYM, toYM: data.toYM } });

    return { created: docs.length, skipped: conflicts.size };
  });

/* ============================================================
   READS
============================================================ */
exports.listAssignments = async ({ tenantId, actor, filters }) => {
  const page  = Math.max(parseInt(filters.page) || 1, 1);
  const limit = Math.min(parseInt(filters.limit) || 20, 100);

  const scopeQuery = await buildPolicyScopeFilter(actor);
  const q = { ...scopeQuery, tenantId };          // tenantId بعد الـ spread: مستحيل يتغطى

  q.active = filters.includeInactive === 'true' ? { $in: [true, false] } : true;

  // 🔒 كل فلاتر المستخدم تدخل في $and (مش keys مباشرة) عشان ما تكتبش فوق قيود الـ scope الراجعة من
  // buildPolicyScopeFilter (سواء $or أو scope/scopeId). وكلها strings متحقق منها — query-string ممكن يجيب
  // objects ({ type: { $ne: ... } }) فمنقبلش غير string.
  const isStr = (v) => typeof v === 'string' && v.length > 0;
  const bad = (m) => new AllowanceError(400, 'VALIDATION', m);
  const and = [];

  if (filters.type !== undefined && filters.type !== '') {
    if (!isStr(filters.type) || !mongoose.Types.ObjectId.isValid(filters.type)) throw bad('Invalid type');
    and.push({ type: filters.type });
  }
  if (filters.scope !== undefined && filters.scope !== '') {
    if (!isStr(filters.scope) || !SCOPES.includes(filters.scope)) throw bad('Invalid scope');
    and.push({ scope: filters.scope });
  }
  if (filters.userId !== undefined && filters.userId !== '') {
    if (!isStr(filters.userId) || !mongoose.Types.ObjectId.isValid(filters.userId)) throw bad('Invalid userId');
    and.push({ scopeKey: `user:${filters.userId}` });
  }
  if (filters.ym !== undefined && filters.ym !== '') {
    const ym = Number(filters.ym);
    if (!isValidYM(ym)) throw bad('Invalid ym');
    and.push({ fromYM: { $lte: ym }, $or: [{ toYM: null }, { toYM: { $gte: ym } }] });
  }
  if (and.length) q.$and = [...(q.$and || []), ...and];

  const [rows, total, types] = await Promise.all([
    AllowanceAssignment.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AllowanceAssignment.countDocuments(q),
    AllowanceType.find({ tenantId }).select('code name').lean(),
  ]);

  // أسماء الـ scope (فرع / قسم / موظف) — query واحد لكل نوع، مش لكل صف
  const idsOf = (scope) => [...new Set(rows.filter(r => r.scope === scope).map(r => String(r.scopeId)))];
  const [bIds, dIds, uIds] = [idsOf('branch'), idsOf('department'), idsOf('user')];
  const [branchDocs, deptDocs, userDocs] = await Promise.all([
    bIds.length ? Branch.find({ _id: { $in: bIds }, tenantId }).select('name').lean() : [],
    dIds.length ? Department.find({ _id: { $in: dIds }, tenantId }).select('name').lean() : [],
    uIds.length ? User.find({ _id: { $in: uIds }, tenantId }).select('name').lean() : [],
  ]);
  const nameMap = new Map([...branchDocs, ...deptDocs, ...userDocs].map(d => [String(d._id), d.name]));

  const typeMap = new Map(types.map(t => [String(t._id), t]));
  const data = rows.map(r => ({
    ...r,
    typeInfo:  typeMap.get(String(r.type)) || null,
    scopeName: r.scopeId ? (nameMap.get(String(r.scopeId)) || null) : null,
  }));
  return { data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

exports.getHistory = async ({ tenantId, actor, id }) => {
  // قراءة فقط: نفس رؤية القايمة بالظبط (أي صف ظاهر للأدمن، يشوف تاريخه). الإدارة (revise/end) لسه محكومة بـ assertTargetAccess.
  // $and عشان قيد الـ scope ما يتكتبش فوقه _id (مثلاً { _id: null } لأدمن مالوش فروع).
  const scopeQuery = await buildPolicyScopeFilter(actor);
  const cur = await AllowanceAssignment.findOne({ $and: [scopeQuery], _id: id, tenantId }).lean();
  if (!cur) throw new AllowanceError(404, 'ASSIGNMENT_NOT_FOUND', 'Assignment not found');

  return AllowanceAssignment.find({ tenantId, type: cur.type, scopeKey: cur.scopeKey })
    .select('value excluded rules fromYM toYM version supersedes active createdBy createdAt')
    .sort({ fromYM: 1, version: 1 }).lean();
};

// "إيه البدلات الفعلية لموظف في شهر معيّن، ومن أنهي scope؟ وليه ناقص بدل؟"
exports.effectivePreview = async ({ tenantId, actor, userId, year, month }) => {
  if (!(await scopeGuard.canAccessUser(actor, userId)))
    throw new AllowanceError(403, 'OUT_OF_SCOPE', 'User outside your scope');

  const user = await User.findOne({ _id: userId, tenantId }).select('role branches departments').lean();
  if (!user) throw new AllowanceError(404, 'USER_NOT_FOUND', 'User not found');

  const ctx = await loadAllowanceContext({ tenantId, year, month });
  const { applied, excluded } = resolveUserAllowances(ctx, user);

  const shape = ({ type, assignment: a }) => ({
    typeId: type._id, code: type.code, name: type.name,
    source: { scope: a.scope, scopeId: a.scopeId, role: a.role, assignmentId: a._id, version: a.version },
    calcMethod: a.rules.calcMethod, value: a.value, rules: a.rules, fromYM: a.fromYM, toYM: a.toYM,
  });

  return { period: { year, month }, applied: applied.map(shape), excluded: excluded.map(shape) };
};

exports.AllowanceError = AllowanceError;