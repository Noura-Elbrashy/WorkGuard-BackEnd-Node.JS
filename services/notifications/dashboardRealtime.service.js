// services/dashboardRealtime.service.js
const User = require('../../models/User');
const cache = require('../cacheService');
const { emitToUser } = require('../../sockets/socketManager');

const EVENT = 'dashboard:stats:changed';

// ── Server-side debounce لكل tenant+branch ──
// check-in بالمئات الصبح → نجمعهم ونبعت مرة واحدة كل ثانيتين
const pending = new Map(); // key -> { timer, tenantId, branchIds:Set }
const DEBOUNCE_MS = 2000;

async function flush(key) {
  const entry = pending.get(key);
  if (!entry) return;
  pending.delete(key);

  const { tenantId, branchIds } = entry;
  try {
    const or = [{ 'adminScope.type': 'GLOBAL' }];
    if (branchIds.size) {
      or.push({
        'adminScope.type': 'BRANCH',
        'adminScope.branches': { $in: [...branchIds] },
      });
    }

    const admins = await User.find({
      tenantId,
      role: 'admin',
      isActive: true,
      workforceParticipation: { $ne: 'VIEW_CONTROL' },
      $or: or,
    }).select('_id').lean();

    await Promise.all(
      admins.map(async (a) => {
        await cache.del(`dashboard:stats:${tenantId}:${a._id}`).catch(() => {});
        emitToUser(a._id, EVENT, {}); // حدث خفيف بدون بيانات
      })
    );
  } catch (err) {
    console.warn('[DashboardRealtime] flush failed:', err.message);
  }
}

/**
 * نادِها بعد أي تغيير يأثر على الأرقام. fire-and-forget، عمرها ما بترمي.
 * @param {string} tenantId
 * @param {string|string[]|null} branchId  الفرع المتأثر (أو مصفوفة فروع)
 */
function notifyDashboardChanged(tenantId, branchId = null) {
  try {
    if (!tenantId) return;
    const key = String(tenantId);
    let entry = pending.get(key);
    if (!entry) {
      entry = { tenantId, branchIds: new Set(), timer: null };
      entry.timer = setTimeout(() => flush(key), DEBOUNCE_MS);
      pending.set(key, entry);
    }
    [].concat(branchId || []).forEach(b => entry.branchIds.add(String(b)));
  } catch (err) {
    console.warn('[DashboardRealtime] notify failed:', err.message);
  }
}

module.exports = { notifyDashboardChanged };