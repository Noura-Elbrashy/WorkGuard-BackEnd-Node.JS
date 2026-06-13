// const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

// module.exports = async function calculateYearlySickReset({ user, targetYear }) {
//   const role = user.role || null;
//   const branchId = user.branch || null;

//   const settings = await getEffectiveLeaveSettings({
//     userId: user._id,
//     role,
//     branchId
//   });

//   const baseSickDays = Number(settings?.sickDays ?? 10);

//   return {
//     targetYear,
//     baseSickDays,
//     finalSickBalance: baseSickDays
//   };
// };

//====================================================================




// // helpers/calculateYearlySickReset.js

// const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

// /**
//  * 🩺 Calculate Sick Leave Reset for a User-Year
//  *
//  * ✔ Respects policy priority
//  * ✔ No carryover
//  * ✔ NO DB writes
//  * ✔ Output is UserLeaveYear-ready
//  */
// module.exports = async function calculateYearlySickReset({
//   user,
//   targetYear
// }) {
//   if (!user || !targetYear) {
//     throw new Error('user and targetYear are required');
//   }

//   const settings = await getEffectiveLeaveSettings({
//     userId: user._id,
//     role: user.role || null,
//     branchId: user.branch || null
//   });

//   const baseSickDays = Number(settings?.sickDays ?? 0);

//   return {
//     year: targetYear,

//     sick: {
//       total: baseSickDays,
//       usedPaid: 0
//     },

//     meta: {
//       baseSickDays,
//       policySnapshot: settings
//     }
//   };
// };
//--------------------------------------------------------------------------------------------------















// helpers/calculateYearlySickReset.js
// ✅ tenantId ممرر لـ getEffectiveLeaveSettings

// const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

// module.exports = async function calculateYearlySickReset({ user, targetYear, tenantId ,timezone }) {
//   if (!user || !targetYear) throw new Error('user and targetYear are required');

//   // ✅ tenantId ممرر
//   const settings = await getEffectiveLeaveSettings({
//     tenantId,
//     userId:   user._id,
//     role:     user.role   || null,
//     branchId: user.branches?.[0] || null,
//     date: new Date(),
//     timezone,
//   });

//   const baseSickDays = Number(settings?.sickDays ?? 0);

//   return {
//     year: targetYear,
//     sick: { total: baseSickDays, usedPaid: 0 },
//     meta: { baseSickDays, policySnapshot: settings },
//   };
// };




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
      ? Branch.findById(branchId).select('timezone').lean()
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