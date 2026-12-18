const Tenant = require('../../models/Tenant');
const PlatformCounter = require('../../models/PlatformCounter');

const MB = 1024 * 1024, GB = 1024 * MB;
const DEFAULT_QUOTA = Number(process.env.STORAGE_DEFAULT_QUOTA_MB || 200) * MB;
const PLATFORM_CAP  = Number(process.env.STORAGE_PLATFORM_CAP_GB || 0) * GB;   // 0 = بدون سقف (غير مفضّل)

/** نقطة ربط مع الباقات: لو عندك حد تخزين في الاشتراك رجّعيه هنا بدل null */
async function planQuotaBytes(/* tenantId */) { return null; }

async function getQuota(tenant) {
  return tenant?.storageQuotaBytesOverride ?? (await planQuotaBytes(tenant?._id)) ?? DEFAULT_QUOTA;
}

const ensurePlatform = () =>
  PlatformCounter.updateOne({ _id: 'storage' }, { $setOnInsert: { usedBytes: 0, reservedBytes: 0 } }, { upsert: true });

/** يحجز مساحة ذريًا (شركة + منصة). يرجّع { ok, reason?, quota, used } */
async function reserve(tenantId, size) {
  const tenant = await Tenant.findById(tenantId).select('storage storageQuotaBytesOverride').lean();
  if (!tenant) return { ok: false, reason: 'TENANT_NOT_FOUND' };
  const quota = await getQuota(tenant);

  if (PLATFORM_CAP) {
    await ensurePlatform();
    const p = await PlatformCounter.findOneAndUpdate(
      { _id: 'storage', $expr: { $lte: [{ $add: ['$usedBytes', '$reservedBytes', size] }, PLATFORM_CAP] } },
      { $inc: { reservedBytes: size } }
    );
    if (!p) return { ok: false, reason: 'PLATFORM_CAP', quota };
  }

  const t = await Tenant.findOneAndUpdate(
    {
      _id: tenantId,
      $expr: {
        $lte: [{ $add: [{ $ifNull: ['$storage.usedBytes', 0] }, { $ifNull: ['$storage.reservedBytes', 0] }, size] }, quota],
      },
    },
    { $inc: { 'storage.reservedBytes': size } },
    { new: true, projection: { storage: 1 } }
  ).lean();

  if (!t) {
    if (PLATFORM_CAP) await PlatformCounter.updateOne({ _id: 'storage' }, { $inc: { reservedBytes: -size } });
    return { ok: false, reason: 'TENANT_QUOTA', quota, used: tenant.storage?.usedBytes || 0 };
  }
  return { ok: true, quota };
}

/** إلغاء حجز (رفع فشل/اتلغى) */
async function release(tenantId, size) {
  await Tenant.updateOne({ _id: tenantId }, { $inc: { 'storage.reservedBytes': -size } });
  if (PLATFORM_CAP) await PlatformCounter.updateOne({ _id: 'storage' }, { $inc: { reservedBytes: -size } });
}

/** تثبيت: من محجوز إلى مستخدم */
async function commit(tenantId, reservedSize, actualSize) {
  const t = await Tenant.findOneAndUpdate(
    { _id: tenantId },
    { $inc: { 'storage.reservedBytes': -reservedSize, 'storage.usedBytes': actualSize, 'storage.fileCount': 1 } },
    { new: true, projection: { storage: 1, storageQuotaBytesOverride: 1 } }
  ).lean();
  if (PLATFORM_CAP)
    await PlatformCounter.updateOne({ _id: 'storage' }, { $inc: { reservedBytes: -reservedSize, usedBytes: actualSize } });
  const quota = await getQuota(t);
  return { used: t?.storage?.usedBytes || 0, quota, pct: quota ? Math.round(((t?.storage?.usedBytes || 0) / quota) * 100) : 0 };
}

/** تحرير مساحة مستخدمة (مسح) */
async function free(tenantId, size) {
  const t = await Tenant.findOneAndUpdate(
    { _id: tenantId },
    { $inc: { 'storage.usedBytes': -size, 'storage.fileCount': -1 } },
    { new: true, projection: { storage: 1, storageQuotaBytesOverride: 1 } }
  ).lean();
  if (PLATFORM_CAP) await PlatformCounter.updateOne({ _id: 'storage' }, { $inc: { usedBytes: -size } });

  // إعادة تفعيل تنبيه الـ 80% لما الاستخدام ينزل تحت 70%
  if (t?.storage?.warned80) {
    const quota = await getQuota(t);
    if ((t.storage.usedBytes || 0) < quota * 0.7)
      await Tenant.updateOne({ _id: tenantId }, { $set: { 'storage.warned80': false } });
  }
}

async function usageOf(tenantId) {
  const t = await Tenant.findById(tenantId).select('storage storageQuotaBytesOverride').lean();
  const quota = await getQuota(t);
  const used = Math.max(0, t?.storage?.usedBytes || 0);
  return { usedBytes: used, quotaBytes: quota, fileCount: t?.storage?.fileCount || 0, percent: quota ? Math.min(100, Math.round((used / quota) * 100)) : 0 };
}

module.exports = { reserve, release, commit, free, usageOf, getQuota };