
// helpers/calculateYearlySickReset.js
// ✅ tenantId ممرر لـ getEffectiveLeaveSettings
// ✅ timezone passed من الخارج + fallback آمن

const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant');

const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');
const { resolveTimezone } = require('./normalizeDay');

module.exports = async function calculateYearlySickReset({
  user,
  targetYear,
  tenantId,
  timezone,
   branchId 
}) {
  if (!user || !targetYear) {
    throw new Error('user and targetYear are required');
  }

  // ===============================
  // ✅ resolve timezone (safe)
  // ===============================
  let tz = timezone;

if (!tz) {
  const [branch, tenant] = await Promise.all([
    branchId
      // ? Branch.findById(branchId).select('timezone').lean()
      // : null,

      ? Branch.findOne({
          _id: branchId,
          tenantId
        }).select('timezone').lean()
      : null,
    tenantId
      ? Tenant.findById(tenantId).select('timezone').lean()
      : null,
  ]);

  tz = resolveTimezone(branch, tenant);


    if (process.env.NODE_ENV !== 'production') {
    console.warn('⚠️ Fallback timezone used in calculateYearlySickReset', {
      userId: user._id,
      tenantId,
    });
  }
  }

  // ===============================
  // ✅ get policy
  // ===============================
  const settings = await getEffectiveLeaveSettings({
    tenantId,
    userId:   user._id,
    role:     user.role || null,
    //branchId: user.branches?.[0] || null,
    branchId: branchId || null,
   
   date:new Date(
  Date.UTC(targetYear, 0, 1, 0, 0, 0, 0)
),
 //   new Date(`${targetYear}-01-01`),
   // date:     new Date(),
    timezone: tz,
  });

  const baseSickDays = Number(settings?.sickDays ?? 0);

  // ===============================
  // ✅ result
  // ===============================
  return {
    year: targetYear,
    sick: {
      total: baseSickDays,
      usedPaid: 0,
    },
    meta: {
      baseSickDays,
      policySnapshot: settings,
    },
  };
};