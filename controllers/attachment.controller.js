const mongoose = require('mongoose');
const Attachment = require('../models/Attachment');
const Tenant = require('../models/Tenant');
const User = require('../models/User');
const Leave = require('../models/leave.model');
const PayrollRun = require('../models/PayrollRun');
const SalaryAdvance = require('../models/SalaryAdvance');
const PayrollExport = require('../models/PayrollExport');
const Log = require('../models/Log');
const scopeGuard = require('../security/scopeGuard');
const { isR2Configured } = require('../config/r2');
const r2Service = require('../helpers/storage/r2Service');
const quota = require('../helpers/storage/storageQuota');
const lifecycle = require('../helpers/storage/attachmentLifecycle');
const { sniffMime } = require('../helpers/storage/magicBytes');
const {
  CATEGORIES, CATEGORY_KEYS, ALLOWED_MIME, DEFAULT_MAX_PER_SUBJECT, computeExpiry, effectiveMonths,
} = require('../helpers/storage/attachmentPolicy');

const isId = (v) => mongoose.Types.ObjectId.isValid(v);
const err = (status, message, code) => Object.assign(new Error(message), { status, code });
const noStore = (res) => res.set('Cache-Control', 'no-store, private');
const cleanName = (s) => String(s || 'file').replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_').trim().slice(0, 120) || 'file';

const dto = (a) => ({
  id: a._id, category: a.category, originalName: a.originalName, mimeType: a.mimeType, size: a.size,
  note: a.note, status: a.status, uploadedByName: a.uploadedByName, createdAt: a.createdAt,
  expiresAt: a.expiresAt, deleteAt: a.deleteAt, legalHold: a.legalHold,
});

const audit = (req, action, att, extra = {}) =>
  Log.create({
    tenantId: req.tenantId, userId: req.user._id, action, status: 'success',
    metadata: { attachmentId: att._id, category: att.category, userId: att.userId, ...extra },
  });

/* ───────── subject + authorization ───────── */
async function loadSubject(req, type, id) {
  if (!isId(id)) throw err(400, 'Invalid subjectId');
  const q = { _id: id, tenantId: req.tenantId };
  if (type === 'user') {
    const u = await User.findOne(q).select('currentEmploymentStatus employmentEndedAt').lean();
    return u && { type, id, userId: u._id, employmentEndedAt: u.currentEmploymentStatus === 'active' ? null : u.employmentEndedAt };
  }
  if (type === 'leave') {
    const l = await Leave.findOne(q).select('user status').lean();
    return l && { type, id, userId: l.user, status: l.status };
  }
  if (type === 'advance') {
    const a = await SalaryAdvance.findOne(q).select('user').lean();
    return a && { type, id, userId: a.user };
  }
  if (type === 'payrollExport') {
    const e = await PayrollExport.findOne(q).select('filters.payrollBranch').lean();
    return e && { type, id, userId: null, branchScope: e.filters?.payrollBranch || null };
  }

    if (type === 'payrollRun') {
    const r = await PayrollRun.findOne(q).select('user status').lean();
    return r && { type, id, userId: r.user, status: r.status };
  }

  return null;
}

async function can(req, policy, subj, mode /* view | upload | manage */) {
  const isAdmin = req.user.role === 'admin';
  const self = subj.userId && String(subj.userId) === String(req.user._id);
  if (self && mode === 'view' && policy.selfView) return true;
  if (self && mode === 'upload' && policy.selfUpload) return true;
  if (!isAdmin) return false;
  if (scopeGuard.isGlobalAdmin(req.user)) return true;
  if (policy.view === 'global') return false;
  if (subj.type === 'payrollExport')
    return !!subj.branchScope && scopeGuard.getAllowedBranchesSet(req.user).has(String(subj.branchScope));
  return subj.userId ? scopeGuard.canAccessUser(req.user, subj.userId) : false;
}

const handle = (fn) => async (req, res) => {
  try {
    noStore(res);
    await fn(req, res);
  } catch (e) {
    if (e.status) return res.status(e.status).json({ message: e.message, ...(e.code && { code: e.code }) });
    console.error('[Attachment]', e);
    res.status(500).json({ message: 'Attachment operation failed' });
  }
};

/* ───────── POST /attachments/upload-url ───────── */
exports.requestUpload = handle(async (req, res) => {
  if (!isR2Configured()) throw err(503, 'File storage is not configured');

  const { category, subjectId, filename, mimeType, note } = req.body || {};
  const size = Number(req.body?.size);
  const policy = CATEGORIES[category];
  if (!policy) throw err(400, `category must be one of: ${CATEGORY_KEYS.join(', ')}`);
  if (!ALLOWED_MIME[mimeType]) throw err(400, 'Only PDF, JPG, PNG or WebP files are allowed');
  if (!Number.isInteger(size) || size <= 0) throw err(400, 'Invalid file size');
  if (size > policy.maxBytes) throw err(413, `File too large (max ${Math.round(policy.maxBytes / 1048576)}MB)`, 'FILE_TOO_LARGE');

  const subj = await loadSubject(req, policy.subject, subjectId);
  if (!subj) throw err(404, 'Not found');
  if (!(await can(req, policy, subj, 'upload'))) throw err(403, 'Not allowed');
  if (policy.subject === 'leave' && !['pending', 'approved'].includes(subj.status))
    throw err(400, 'Proof can only be attached to a pending or approved leave');

    if (policy.subject === 'payrollRun' && subj.status !== 'approved')
    throw err(400, 'Proof can only be attached to an approved payroll');

  const count = await Attachment.countDocuments({
    tenantId: req.tenantId, subjectType: policy.subject, subjectId, category, status: { $in: ['pending', 'active', 'pending_delete'] },
  });
  if (count >= (policy.maxPerSubject || DEFAULT_MAX_PER_SUBJECT))
    throw err(409, 'Maximum number of files reached for this item', 'SUBJECT_LIMIT');

  const r = await quota.reserve(req.tenantId, size);
  if (!r.ok)
    throw err(r.reason === 'PLATFORM_CAP' ? 503 : 413,
      r.reason === 'PLATFORM_CAP' ? 'Storage is temporarily unavailable' : 'Storage quota exceeded. Delete old files or upgrade your plan.',
      r.reason === 'PLATFORM_CAP' ? 'STORAGE_UNAVAILABLE' : 'STORAGE_QUOTA_EXCEEDED');

  try {
    const _id = new mongoose.Types.ObjectId();
    const year = new Date().getUTCFullYear();
    const storageKey = `t/${req.tenantId}/${category}/${year}/${_id}.${ALLOWED_MIME[mimeType]}`;

    await Attachment.create({
      _id, tenantId: req.tenantId, category, subjectType: policy.subject, subjectId,
      userId: subj.userId, branchScope: subj.branchScope || null,
      storageKey, originalName: cleanName(filename), mimeType, size,
      note: note ? String(note).slice(0, 300) : null,
      uploadedBy: req.user._id, uploadedByName: req.user.name || null,
    });

    const uploadUrl = await r2Service.presignPut({ key: storageKey, contentType: mimeType, size });
    res.status(201).json({ id: _id, uploadUrl, headers: { 'Content-Type': mimeType }, expiresIn: 300 });
  } catch (e) {
    await quota.release(req.tenantId, size).catch(() => {});
    throw e;
  }
});

/* ───────── POST /attachments/:id/confirm ───────── */
exports.confirmUpload = handle(async (req, res) => {
  if (!isId(req.params.id)) throw err(400, 'Invalid id');
  const att = await Attachment.findOne({ _id: req.params.id, tenantId: req.tenantId, uploadedBy: req.user._id }).lean();
  if (!att) throw err(404, 'Not found');
  if (att.status !== 'pending') return res.json({ data: dto(att) });   // idempotent

  const reject = async (status, message, code) => {
    await lifecycle.purgeOne(att, { by: req.user._id, reason: code || 'rejected_upload' }).catch(() => {});
    throw err(status, message, code);
  };

  const meta = await r2Service.head(att.storageKey);
  if (!meta) throw err(409, 'Upload not found. Please retry.', 'UPLOAD_MISSING');
  if (meta.size !== att.size) await reject(400, 'File size mismatch', 'SIZE_MISMATCH');

  const real = require('../helpers/storage/magicBytes').sniffMime(await r2Service.firstBytes(att.storageKey));
  if (!real || real !== att.mimeType) await reject(400, 'File content does not match its type', 'TYPE_MISMATCH');

  const tenant = await Tenant.findById(req.tenantId).select('documentRetention').lean();
  let employmentEndedAt = null;
  if (att.subjectType === 'user') {
    const u = await User.findOne({ _id: att.userId, tenantId: req.tenantId }).select('currentEmploymentStatus employmentEndedAt').lean();
    employmentEndedAt = u?.currentEmploymentStatus === 'active' ? null : u?.employmentEndedAt || null;
  }

  const activated = await Attachment.findOneAndUpdate(
    { _id: att._id, status: 'pending' },
    { $set: {
      status: 'active', activatedAt: new Date(),
      expiresAt: computeExpiry({ category: att.category, overrides: tenant?.documentRetention, employmentEndedAt }),
    } },
    { new: true }
  ).lean();
  if (!activated) return res.json({ data: dto(att) });

  const usage = await quota.commit(req.tenantId, att.size, att.size);
  if (usage.pct >= 80) {
    const r = await Tenant.updateOne({ _id: req.tenantId, 'storage.warned80': { $ne: true } }, { $set: { 'storage.warned80': true } });
    if (r.modifiedCount)
      Log.create({ tenantId: req.tenantId, action: 'storageQuotaWarning', status: 'warning', requiresAttention: true,
        reason: `Storage usage reached ${usage.pct}%`, metadata: usage }).catch(() => {});
  }

  audit(req, 'attachmentUpload', activated).catch(() => {});
  res.status(201).json({ data: dto(activated), usage });
});

/* ───────── GET /attachments?subjectType&subjectId&category? ───────── */
exports.list = handle(async (req, res) => {
  const { subjectType, subjectId, category } = req.query;
  const cats = CATEGORY_KEYS.filter((c) => CATEGORIES[c].subject === subjectType && (!category || c === category));
  if (!cats.length) throw err(400, 'Invalid subjectType');

  const subj = await loadSubject(req, subjectType, subjectId);
  if (!subj) throw err(404, 'Not found');

  const visible = [];
  for (const c of cats) if (await can(req, CATEGORIES[c], subj, 'view')) visible.push(c);
  if (!visible.length) throw err(403, 'Not allowed');

  const rows = await Attachment.find({
    tenantId: req.tenantId, subjectType, subjectId, category: { $in: visible }, status: { $in: ['active', 'pending_delete'] },
  }).sort({ createdAt: -1 }).limit(100).lean();

   const stateOk =
    subjectType === 'leave' ? ['pending', 'approved'].includes(subj.status)
    : subjectType === 'payrollRun' ? subj.status === 'approved'
    : true;
  const canUpload = stateOk
    ? (await Promise.all(visible.map(async (c) => (await can(req, CATEGORIES[c], subj, 'upload')) && c))).filter(Boolean)
    : [];
  res.json({ data: rows.map(dto), canUpload });
});

/* ───────── GET /attachments/:id/url?inline=1 ───────── */
exports.getUrl = handle(async (req, res) => {
  if (!isId(req.params.id)) throw err(400, 'Invalid id');
  const att = await Attachment.findOne({ _id: req.params.id, tenantId: req.tenantId, status: { $in: ['active', 'pending_delete'] } }).lean();
  if (!att) throw err(404, 'Not found');

  const policy = CATEGORIES[att.category];
  const subj = { type: att.subjectType, userId: att.userId, branchScope: att.branchScope };
  if (!(await can(req, policy, subj, 'view'))) throw err(404, 'Not found');

  if (policy.audit) await audit(req, 'attachmentView', att);   // fail-closed للفئات الحساسة

  const url = await r2Service.presignGet({
    key: att.storageKey, filename: att.originalName, mime: att.mimeType, inline: req.query.inline === '1',
  });
  res.json({ url, expiresIn: 60 });
});

/* ───────── DELETE /attachments/:id ───────── */
exports.remove = handle(async (req, res) => {
  if (!isId(req.params.id)) throw err(400, 'Invalid id');
  const att = await Attachment.findOne({ _id: req.params.id, tenantId: req.tenantId, status: { $in: ['active', 'pending_delete', 'pending'] } }).lean();
  if (!att) throw err(404, 'Not found');
  if (att.legalHold) throw err(409, 'This file is under legal hold', 'LEGAL_HOLD');

  const policy = CATEGORIES[att.category];
  const subj = { type: att.subjectType, userId: att.userId, branchScope: att.branchScope };
  const own = String(att.uploadedBy) === String(req.user._id) && policy.selfUpload;
  if (!own && !(await can(req, policy, subj, 'manage'))) throw err(403, 'Not allowed');

  const ok = await lifecycle.purgeOne(att, { by: req.user._id, reason: 'manual' });
  if (!ok) throw err(409, 'Could not delete the file');
  audit(req, 'attachmentDelete', att).catch(() => {});
  res.json({ message: 'Deleted' });
});

/* ───────── PATCH /attachments/:id/keep   (أدمن عام: إبقاء دائم) ───────── */
/* ───────── PATCH /attachments/:id/hold   body { hold: boolean } ───────── */
const globalOnly = (req) => { if (!scopeGuard.isGlobalAdmin(req.user)) throw err(403, 'Global Admin only'); };

exports.keep = handle(async (req, res) => {
  globalOnly(req);
  const att = await Attachment.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, status: { $in: ['active', 'pending_delete'] } },
    { $set: { status: 'active', expiresAt: null, deleteAt: null } }, { new: true }
  ).lean();
  if (!att) throw err(404, 'Not found');
  audit(req, 'attachmentUpload', att, { action: 'keep_permanently' }).catch(() => {});
  res.json({ data: dto(att) });
});

exports.hold = handle(async (req, res) => {
  globalOnly(req);
  const hold = req.body?.hold === true;
  const att = await Attachment.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenantId, status: { $in: ['active', 'pending_delete'] } },
    { $set: { legalHold: hold, ...(hold && { status: 'active', deleteAt: null }) } }, { new: true }
  ).lean();
  if (!att) throw err(404, 'Not found');
  res.json({ data: dto(att) });
});

/* ───────── GET/PUT /attachments/settings (أدمن عام) ───────── */
exports.getSettings = handle(async (req, res) => {
  const [usage, tenant] = await Promise.all([
    quota.usageOf(req.tenantId),
    Tenant.findById(req.tenantId).select('documentRetention').lean(),
  ]);
  const retention = Object.fromEntries(CATEGORY_KEYS.map((c) => [c, {
    months: effectiveMonths(c, tenant?.documentRetention),
    default: CATEGORIES[c].retention.months,
    mode: CATEGORIES[c].retention.mode,
    maxBytes: CATEGORIES[c].maxBytes,
  }]));
  res.json({ usage, retention });
});

exports.updateRetention = handle(async (req, res) => {
  globalOnly(req);
  const $set = {};
  for (const [cat, v] of Object.entries(req.body || {})) {
    if (!CATEGORIES[cat]) throw err(400, `Unknown category: ${cat}`);
    const months = v?.months === null ? null : Number(v?.months);
    if (months !== null && (!Number.isInteger(months) || months < 1 || months > 600))
      throw err(400, `months for ${cat} must be 1-600 or null (permanent)`);
    $set[`documentRetention.${cat}`] = { months };
  }
  if (!Object.keys($set).length) throw err(400, 'No valid settings provided');
  await Tenant.updateOne({ _id: req.tenantId }, { $set });
  Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'updateDocumentRetention', status: 'success', metadata: $set }).catch(() => {});
  res.json({ updated: Object.keys($set).length });
});