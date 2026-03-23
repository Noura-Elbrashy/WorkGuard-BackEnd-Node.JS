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

const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

module.exports = async function calculateYearlySickReset({ user, targetYear, tenantId }) {
  if (!user || !targetYear) throw new Error('user and targetYear are required');

  // ✅ tenantId ممرر
  const settings = await getEffectiveLeaveSettings({
    tenantId,
    userId:   user._id,
    role:     user.role   || null,
    branchId: user.branch || null,
  });

  const baseSickDays = Number(settings?.sickDays ?? 0);

  return {
    year: targetYear,
    sick: { total: baseSickDays, usedPaid: 0 },
    meta: { baseSickDays, policySnapshot: settings },
  };
};