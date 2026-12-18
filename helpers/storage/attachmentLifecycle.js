const Attachment = require('../../models/Attachment');
const Tenant = require('../../models/Tenant');
const PlatformCounter = require('../../models/PlatformCounter');
const Log = require('../../models/Log');
const r2Service = require('./r2Service');
const quota = require('./storageQuota');
const { CATEGORIES, CATEGORY_KEYS, computeExpiry, addMonths } = require('./attachmentPolicy');

const GRACE_DAYS = Number(process.env.STORAGE_PURGE_GRACE_DAYS || 7);
const BATCH = 500;

/** مسح فعلي (idempotent): الملف من R2 ثم السجل ثم تحرير الحيز */
async function purgeOne(att, { by = null, reason = 'retention' } = {}) {
  if (att.legalHold) return false;
  await r2Service.deleteObject(att.storageKey);

  const res = await Attachment.updateOne(
    { _id: att._id, status: { $ne: 'deleted' } },
    { $set: { status: 'deleted', deletedAt: new Date(), deletedBy: by, deleteReason: reason, storageKey: null } }
  );
  if (!res.modifiedCount) return false;

  if (att.status === 'pending') await quota.release(att.tenantId, att.size || 0);
  else await quota.free(att.tenantId, att.size || 0);
  return true;
}

/** 1) رفع اتبدأ ولم يكتمل */
async function cleanupPending() {
  const cutoff = new Date(Date.now() - 2 * 3600 * 1000);
  const docs = await Attachment.find({ status: 'pending', createdAt: { $lt: cutoff } }).limit(BATCH).lean();
  let n = 0;
  for (const d of docs) if (await purgeOne(d, { reason: 'abandoned_upload' }).catch(() => false)) n++;
  return n;
}

/** 2) المنتهي ينتقل لمهلة التنبيه */
async function markExpired() {
  const now = new Date();
  const docs = await Attachment.find({
    status: 'active', legalHold: { $ne: true }, expiresAt: { $ne: null, $lte: now },
  }).select('_id tenantId').limit(BATCH).lean();
  if (!docs.length) return 0;

  const deleteAt = new Date(now.getTime() + GRACE_DAYS * 86400000);
  await Attachment.updateMany(
    { _id: { $in: docs.map((d) => d._id) }, status: 'active' },
    { $set: { status: 'pending_delete', deleteAt } }
  );

  const perTenant = new Map();
  docs.forEach((d) => perTenant.set(String(d.tenantId), (perTenant.get(String(d.tenantId)) || 0) + 1));
  await Promise.all([...perTenant].map(([tenantId, count]) =>
    Log.create({
      tenantId, action: 'attachmentRetentionNotice', status: 'warning', requiresAttention: true,
      reason: `${count} document(s) reached their retention period and will be deleted on ${deleteAt.toISOString().slice(0, 10)}`,
      metadata: { count, deleteAt },
    }).catch(() => {})
  ));
  return docs.length;
}

/** 3) المسح بعد المهلة */
async function purgeDue() {
  const docs = await Attachment.find({
    status: 'pending_delete', legalHold: { $ne: true }, deleteAt: { $lte: new Date() },
  }).limit(BATCH).lean();
  let n = 0;
  for (const d of docs) if (await purgeOne(d, { reason: 'retention' }).catch(() => false)) n++;
  return n;
}

/** 4) تصحيح العدّادات (أسبوعيًا في وقت هادي) */
async function reconcileUsage() {
  const rows = await Attachment.aggregate([
    { $match: { status: { $in: ['active', 'pending_delete', 'pending'] } } },
    { $group: {
      _id: '$tenantId',
      used: { $sum: { $cond: [{ $ne: ['$status', 'pending'] }, '$size', 0] } },
      reserved: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, '$size', 0] } },
      files: { $sum: { $cond: [{ $ne: ['$status', 'pending'] }, 1, 0] } },
    } },
  ]);

  await Tenant.updateMany({ 'storage.usedBytes': { $gt: 0 } }, { $set: { 'storage.usedBytes': 0, 'storage.reservedBytes': 0, 'storage.fileCount': 0 } });
  if (rows.length) {
    await Tenant.bulkWrite(rows.map((r) => ({
      updateOne: { filter: { _id: r._id }, update: { $set: { 'storage.usedBytes': r.used, 'storage.reservedBytes': r.reserved, 'storage.fileCount': r.files } } },
    })));
  }

  
  await PlatformCounter.updateOne(
    { _id: 'storage' },
    { $set: { usedBytes: rows.reduce((s, r) => s + r.used, 0), reservedBytes: rows.reduce((s, r) => s + r.reserved, 0) } },
    { upsert: true }
  );
  return rows.length;
}

/** ربط انتهاء الخدمة بمدد "بعد انتهاء التوظيف". endedAt=null عند إعادة التعيين */
async function rescheduleEmploymentDocs(tenantId, userId, endedAt, overrides = {}) {
  const cats = CATEGORY_KEYS.filter((c) => CATEGORIES[c].retention.mode === 'afterEmployment');
  await Promise.all(cats.map((category) =>
    Attachment.updateMany(
      { tenantId, userId, category, status: 'active' },
      { $set: { expiresAt: endedAt ? computeExpiry({ category, overrides, employmentEndedAt: endedAt }) : null } }
    )
  ));
}

/** عند حذف موظف نهائيًا */
async function purgeUserAttachments(tenantId, userId) {
  const docs = await Attachment.find({ tenantId, userId, status: { $in: ['active', 'pending_delete', 'pending'] } }).lean();
  for (const d of docs) await purgeOne({ ...d, legalHold: false }, { reason: 'user_deleted' }).catch(() => {});
}

module.exports = {
  purgeOne, cleanupPending, markExpired, purgeDue, reconcileUsage,
  rescheduleEmploymentDocs, purgeUserAttachments, GRACE_DAYS, addMonths,
};