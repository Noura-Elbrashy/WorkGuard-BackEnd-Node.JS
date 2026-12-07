// const Tenant        = require('../models/Tenant');
// const User          = require('../models/User');
// const OvertimeEntry = require('../models/OvertimeEntry');
// const cache         = require('../services/cacheService');
// const { sendOvertimePendingDigest } = require('../services/notifications/overtimeNotification.service');

// const DEFAULT_HOUR = Number(process.env.OT_DIGEST_HOUR || 20);   // 8 مساءً بتوقيت كل شركة
// const DRY_RUN = process.env.OT_DIGEST_DRY_RUN !== 'false';       process.env.OT_DIGEST_DRY_RUN !== 'false';  // الافتراضي: log فقط، مفيش إشعارات

// const hourIn = (tz) =>
//   Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', hour12: false }).format(new Date()));

// const dayKey = (tz) =>
//   new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC' }).format(new Date()); // YYYY-MM-DD

// /* ------------------------------------------------------------
//    Digest لشركة واحدة: 3 queries بس
// ------------------------------------------------------------ */
// async function digestForTenant(tenant) {
//   const tenantId = tenant._id;

//   // 1) عدد الـ pending لكل موظف
//   const perUser = await OvertimeEntry.aggregate([
//     { $match: { tenantId, status: 'pending' } },
//     { $group: { _id: '$user', entries: { $sum: 1 } } },
//   ]);
//   if (!perUser.length) return;

//   // 2) فروع الموظفين دول
//   const users = await User.find({ tenantId, _id: { $in: perUser.map(x => x._id) } })
//     .select('branches').lean();
//   const branchesByUser = new Map(users.map(u => [String(u._id), (u.branches || []).map(String)]));

//   // 3) الأدمنز
//   const admins = await User.find({
//     tenantId, role: 'admin',
//     isActive: true,
//     // workforceParticipation: { $ne: 'VIEW_CONTROL' },
//   }).select('_id name adminScope').lean();

//   // 4) الحساب في الـ memory بدون أي query إضافي
//    const digests = [];

//   for (const admin of admins) {
//     const isGlobal      = admin.adminScope?.type === 'GLOBAL';
//     const adminBranches = new Set((admin.adminScope?.branches || []).map(String));

//     let employees = 0, entries = 0;
//     for (const row of perUser) {
//       const inScope = isGlobal ||
//         (branchesByUser.get(String(row._id)) || []).some(b => adminBranches.has(b));
//       if (inScope) { employees++; entries += row.entries; }
//     }
//     if (!entries) continue;

//     if (DRY_RUN) {
//       console.log(`[OvertimeDigest][DRY] tenant=${tenantId} admin=${admin.name || admin._id} employees=${employees} entries=${entries}`);
//     } else {
//       digests.push({ adminId: admin._id, employees, entries });
//     }
//   }

//   if (digests.length) await sendOvertimePendingDigest({ tenantId, digests });
// }

// /* ------------------------------------------------------------
//    Dispatcher: بيتنادى كل ساعة من cronJobs.js
//    options.force    = يتخطى فحص الساعة والـ lock (للاختبار فقط)
//    options.tenantId = شركة واحدة بس (للاختبار فقط)
// ------------------------------------------------------------ */
// module.exports = async function overtimePendingDigestJob({ force = false, tenantId = null } = {}) {
//   const query = tenantId ? { _id: tenantId } : { status: 'active' };

//   const tenants = await Tenant.find(query)
//     .select('_id timezone jobSchedulePreferences.overtimeDigest')
//     .lean();

//   for (const tenant of tenants) {
//     const targetHour = tenant.jobSchedulePreferences?.overtimeDigest?.hour ?? DEFAULT_HOUR;

//     if (!force) {
//       if (hourIn(tenant.timezone) !== targetHour) continue;

//       // حماية من التكرار لو أكتر من instance (best-effort)
//       const lockKey = `ot-digest:${tenant._id}:${dayKey(tenant.timezone)}`;
//       if (await cache.get(lockKey)) continue;
//       await cache.set(lockKey, 1, 36 * 60 * 60);
//     }

//     try {
//       await digestForTenant(tenant);
//     } catch (err) {
//       console.warn('[OvertimeDigest] failed for tenant', String(tenant._id), err.message);
//     }
//   }
// };


// jobs/overtimePendingDigest.job.js
/**
 * Overtime Pending Digest
 *
 * Runs on a schedule (expected: hourly from cronJobs.js).
 * For each ACTIVE tenant whose local time is inside its digest window
 * (target hour .. target hour + WINDOW_HOURS), sends every admin a single
 * summary of the pending overtime entries inside their scope.
 *
 * Guarantees:
 *   - One digest per tenant per local day (done-marker written only AFTER success).
 *   - A failed send is retried on the next hourly run while the window is open.
 *   - Admin scope matches the dashboard: GLOBAL sees everyone, BRANCH admins see
 *     employees who belong to at least one of their branches (no double counting).
 *   - Overlapping executions are blocked (in-process flag + per-tenant lock).
 *   - Sends automatically at the scheduled time — no env flag needed.
 *
 * Env (all optional):
 *   OT_DIGEST_HOUR          default 20  (local hour, 0-23)
 *   OT_DIGEST_WINDOW_HOURS  default 3   (retry window after the target hour)
 *
 * Testing only (job arguments, never env):
 *   { force: true }   skip window/done/lock checks
 *   { dryRun: true }  build + log digests without sending or marking done
 *   { tenantId }      single tenant
 */

const Tenant        = require('../models/Tenant');
const User          = require('../models/User');
const OvertimeEntry = require('../models/OvertimeEntry');
const Log           = require('../models/Log');
const cache         = require('../services/cacheService');
const { sendOvertimePendingDigest } = require('../services/notifications/overtimeNotification.service');

const ACTION = 'overtime_pending_digest';

const DEFAULT_HOUR = (() => {
  const n = Number(process.env.OT_DIGEST_HOUR);
  return Number.isInteger(n) && n >= 0 && n <= 23 ? n : 20;
})();

const WINDOW_HOURS = (() => {
  const n = Number(process.env.OT_DIGEST_WINDOW_HOURS);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : 3;
})();

const DONE_TTL_SEC = 36 * 60 * 60;
const LOCK_TTL_SEC = 30 * 60;

let isRunning = false; // in-process overlap guard

/* ============================================================
   Time helpers
============================================================ */

/** Falls back to UTC when a tenant has a missing/invalid timezone. */
function safeTimezone(tz, tenantId) {
  if (!tz) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    console.warn(`[OvertimeDigest] invalid timezone "${tz}" for tenant ${tenantId} — using UTC`);
    return 'UTC';
  }
}

const localHour = (tz, date) =>
  Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(date)
  );

const localDay = (tz, date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(date); // YYYY-MM-DD

function resolveTargetHour(tenant) {
  const h = tenant.jobSchedulePreferences?.overtimeDigest?.hour;
  return Number.isInteger(h) && h >= 0 && h <= 23 ? h : DEFAULT_HOUR;
}

/**
 * Is "now" inside the tenant's digest window?
 * Returns the window's local start-day (used as the once-per-day key)
 * so a window crossing midnight (e.g. 23:00-02:00) is still ONE digest.
 */
function getWindow(tenant, now) {
  const timezone   = safeTimezone(tenant.timezone, tenant._id);
  const targetHour = resolveTargetHour(tenant);
  const elapsed    = (localHour(timezone, now) - targetHour + 24) % 24;

  if (elapsed >= WINDOW_HOURS) return null;

  const windowStart = new Date(now.getTime() - elapsed * 60 * 60 * 1000);
  return { timezone, targetHour, windowDay: localDay(timezone, windowStart) };
}

/* ============================================================
   Digest building (4 queries per tenant, rest in memory)
============================================================ */

async function buildDigests(tenantId) {
  // 1) pending entries per employee
  const perUserRaw = await OvertimeEntry.aggregate([
    { $match: { tenantId, status: 'pending' } },
    { $group: { _id: '$user', entries: { $sum: 1 } } },
  ]);
  if (!perUserRaw.length) return { digests: [], pendingEmployees: 0, pendingEntries: 0 };

  // 2) their branches (also drops deleted users / foreign ids)
  const users = await User.find({ tenantId, _id: { $in: perUserRaw.map((r) => r._id) } })
    .select('branches')
    .lean();

  const branchesByUser = new Map(users.map((u) => [String(u._id), (u.branches || []).map(String)]));
  const perUser = perUserRaw.filter((r) => branchesByUser.has(String(r._id)));
  if (!perUser.length) return { digests: [], pendingEmployees: 0, pendingEntries: 0 };

  // 3) admins who actually see the dashboard (same rule as dashboardRealtime)
  const admins = await User.find({
    tenantId,
    role: 'admin',
    isActive: true,
    workforceParticipation: { $ne: 'VIEW_CONTROL' },
  })
    .select('_id name adminScope')
    .lean();

  // 4) in-memory: branch -> Map(userId -> entries)
  const byBranch = new Map();
  for (const row of perUser) {
    const uid = String(row._id);
    for (const b of branchesByUser.get(uid)) {
      if (!byBranch.has(b)) byBranch.set(b, new Map());
      byBranch.get(b).set(uid, row.entries);
    }
  }

  const totalEntries = perUser.reduce((sum, r) => sum + r.entries, 0);
  const digests = [];

  for (const admin of admins) {
    let employees = 0;
    let entries = 0;

    if (admin.adminScope?.type === 'GLOBAL') {
      employees = perUser.length;
      entries   = totalEntries;
    } else {
      // Union across the admin's branches → an employee in 2 branches counts once
      const seen = new Map();
      for (const b of (admin.adminScope?.branches || []).map(String)) {
        const rows = byBranch.get(b);
        if (!rows) continue;
        for (const [uid, n] of rows) seen.set(uid, n);
      }
      employees = seen.size;
      for (const n of seen.values()) entries += n;
    }

    if (!entries) continue;
    digests.push({ adminId: admin._id, adminName: admin.name || String(admin._id), employees, entries });
  }

  return { digests, pendingEmployees: perUser.length, pendingEntries: totalEntries };
}

/* ============================================================
   Per-tenant processing
============================================================ */

async function processTenant(tenant, { force = false, dryRun = false, window } = {}) {
  const tenantId = tenant._id;
  const day = window?.windowDay;

  const doneKey = `ot-digest:done:${tenantId}:${day}`;
  const lockKey = `ot-digest:lock:${tenantId}`;

  const useLocks = !force && !dryRun;

  if (useLocks) {
    if (await cache.get(doneKey)) return { status: 'already_done' };
    if (await cache.get(lockKey)) return { status: 'locked' };
    await cache.set(lockKey, 1, LOCK_TTL_SEC);
  }

  try {
    const { digests, pendingEmployees, pendingEntries } = await buildDigests(tenantId);

    if (dryRun) {
      for (const d of digests) {
        console.log(
          `[OvertimeDigest][DRY] tenant=${tenantId} admin=${d.adminName} ` +
          `employees=${d.employees} entries=${d.entries}`
        );
      }
      // Dry run never marks the day as done, so it can be repeated safely.
      return { status: 'dry_run', admins: digests.length, pendingEmployees, pendingEntries };
    }

    if (digests.length) {
      await sendOvertimePendingDigest({
        tenantId,
        digests: digests.map(({ adminId, employees, entries }) => ({ adminId, employees, entries })),
      });
    }

    // Mark done only AFTER success (also when there was nothing to send).
    if (useLocks) await cache.set(doneKey, 1, DONE_TTL_SEC);

    return { status: 'sent', admins: digests.length, pendingEmployees, pendingEntries };
  } finally {
    if (useLocks) await cache.del(lockKey).catch(() => {});
  }
}

/* ============================================================
   Dispatcher
   options.force    = skips window/done/lock checks (testing only)
   options.dryRun   = log only, no send, no done-marker (testing only)
   options.tenantId = single tenant only            (testing only)
============================================================ */

module.exports = async function overtimePendingDigestJob({ force = false, dryRun = false, tenantId = null } = {}) {
  if (isRunning) {
    console.warn('[OvertimeDigest] Previous execution still running — skipping');
    return;
  }
  isRunning = true;

  const now = new Date();
  const startedAt = Date.now();

  try {
    const query = tenantId ? { _id: tenantId } : { status: 'active' };
    const tenants = await Tenant.find(query)
      .select('_id timezone jobSchedulePreferences.overtimeDigest')
      .lean();

    // Only tenants inside their window are touched
    const due = [];
    for (const tenant of tenants) {
      if (force) {
        due.push({ tenant, window: { timezone: safeTimezone(tenant.timezone, tenant._id), windowDay: localDay('UTC', now) } });
        continue;
      }
      try {
        const window = getWindow(tenant, now);
        if (window) due.push({ tenant, window });
      } catch (err) {
        console.warn(`[OvertimeDigest] schedule check failed for tenant ${tenant._id}:`, err.message);
      }
    }

    if (!due.length) return; // nothing due this run — stay quiet

    const totals = { sent: 0, alreadyDone: 0, locked: 0, dryRun: 0, failed: 0, admins: 0 };

    for (const { tenant, window } of due) {
      try {
        const result = await processTenant(tenant, { force, dryRun, window });

        switch (result.status) {
          case 'sent':         totals.sent++; totals.admins += result.admins; break;
          case 'dry_run':      totals.dryRun++; totals.admins += result.admins; break;
          case 'already_done': totals.alreadyDone++; break;
          case 'locked':       totals.locked++; break;
        }
      } catch (err) {
        // Not marked done → retried on the next hourly run while the window is open
        totals.failed++;
        console.error(`[OvertimeDigest] tenant ${tenant._id} failed:`, err.message);
        await Log.create({
          tenantId: tenant._id,
          action: ACTION,
          status: 'error',
          reason: err.message,
          metadata: { executedAt: now },
        }).catch(() => {});
      }
    }

    await Log.create({
      tenantId: null,
      action: ACTION,
      status: totals.failed ? 'error' : 'success',
      reason: dryRun ? 'Overtime digest finished (DRY RUN)' : 'Overtime digest finished',
      metadata: { ...totals, dueTenants: due.length, dryRun, durationMs: Date.now() - startedAt, executedAt: now },
    }).catch(() => {});

    console.log(
      `[OvertimeDigest] Done in ${Date.now() - startedAt}ms${dryRun ? ' (DRY RUN)' : ''} — ` +
      `due=${due.length} sent=${totals.sent} alreadyDone=${totals.alreadyDone} ` +
      `locked=${totals.locked} failed=${totals.failed} admins=${totals.admins}`
    );
  } finally {
    isRunning = false;
  }
};