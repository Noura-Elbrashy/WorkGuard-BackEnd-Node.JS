// // يحسب:
// // annualBase
// // usedLastYear
// // carryover
// // finalBalance

// const Leave = require('../models/leave.model');
// const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

// module.exports = async function calculateYearlyLeaveReset({
//   user,
//   targetYear,
//   session
// }) {
//   const lastYear = targetYear - 1;

//   const settings = await getEffectiveLeaveSettings({
//     userId: user._id,
//     role: user.role || null,
//     branchId: user.branch || null
//   });

//   const annualBase = Number(settings?.annualDays || 0);
//   const carryoverLimit = Number(settings?.carryoverLimit || 0);

//   const lastYearLeaves = await Leave.find({
//     user: user._id,
//     leaveType: 'annual',
//     status: 'approved',
//     leaveYear: lastYear
//   }).session(session).lean();

//   const usedPaidDays = lastYearLeaves.reduce(
//     (sum, leave) => sum + Number(leave.metadata?.paidDays || 0),
//     0
//   );

//   const remainingFromLastYear = Math.max(
//     0,
//     annualBase - usedPaidDays
//   );

//   const carriedOverDays = Math.min(
//     remainingFromLastYear,
//     carryoverLimit
//   );

//   const finalAnnualBalance = annualBase + carriedOverDays;

//   return {
//     targetYear,
//     annualBase,
//     usedPaidDays,
//     remainingFromLastYear,
//     carryoverLimit,
//     carriedOverDays,
//     finalAnnualBalance,
//     policySnapshot: settings
//   };
// };


//=====================================================================================================


// // helpers/calculateYearlyAnnualReset.js

// const Leave = require('../models/leave.model');
// const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

// /**
//  * 🧮 Calculate Annual Leave Reset for a User-Year
//  *
//  * ✔ Respects policy priority
//  * ✔ Applies carryoverLimit
//  * ✔ NO DB writes (pure calculation)
//  * ✔ Output is UserLeaveYear-ready
//  */
// module.exports = async function calculateYearlyAnnualReset({
//   user,
//   targetYear,
//   session
// }) {
//   if (!user || !targetYear) {
//     throw new Error('user and targetYear are required');
//   }

//   const lastYear = targetYear - 1;

//   /* =========================
//      Resolve effective policy
//   ========================= */
//   const settings = await getEffectiveLeaveSettings({
//     userId: user._id,
//     role: user.role || null,
//     branchId: user.branch || null
//   });

//   const annualBase = Number(settings?.annualDays ?? 0);
//   const carryoverLimit = Number(settings?.carryoverLimit ?? 0);

//   /* =========================
//      Sum last year usage
//   ========================= */
//   const lastYearLeaves = await Leave.find({
//     user: user._id,
//     leaveType: 'annual',
//     status: 'approved',
//     leaveYear: lastYear
//   })
//     .session(session || null)
//     .lean();

//   const usedPaidDays = lastYearLeaves.reduce(
//     (sum, leave) => sum + Number(leave.metadata?.paidDays || 0),
//     0
//   );

//   /* =========================
//      Carryover calculation
//   ========================= */
//   const remainingFromLastYear = Math.max(
//     0,
//     annualBase - usedPaidDays
//   );

//   const carriedOverDays = Math.min(
//     remainingFromLastYear,
//     carryoverLimit
//   );

//   const finalAnnualBalance = annualBase + carriedOverDays;

//   /* =========================
//      Return UserLeaveYear payload
//   ========================= */
//   return {
//     year: targetYear,

//     annual: {
//       total: finalAnnualBalance,
//       usedPaid: 0,
//       // usedUnpaid: 0
//     },

//     meta: {
//       annualBase,
//       usedPaidLastYear: usedPaidDays,
//       remainingFromLastYear,
//       carryoverLimit,
//       carriedOverDays,
//       policySnapshot: settings
//     }
//   };
// };

//----------------------------------------------------------------------------------------------

















// helpers/calculateYearlyAnnualReset.js
// ✅ tenantId في كل query — بنحسب داخل الشركة بس

// const Leave  = require('../models/leave.model');
// const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');

// module.exports = async function calculateYearlyAnnualReset({ user, targetYear, session, tenantId ,timezone }) {
//   if (!user || !targetYear) throw new Error('user and targetYear are required');

//   const lastYear = targetYear - 1;

//   // ✅ tenantId ممرر لـ getEffectiveLeaveSettings
//   const settings = await getEffectiveLeaveSettings({
//     tenantId,
//     userId:   user._id,
//     role:     user.role   || null,
//    branchId: user.branches?.[0] || null,
//    date: new Date(),
//    timezone, 

//   });

//   const annualBase     = Number(settings?.annualDays    ?? 0);
//   const carryoverLimit = Number(settings?.carryoverLimit ?? 0);

//   // ✅ tenantId في الـ Leave.find
//   const leaveQuery = {
//     user:      user._id,
//     leaveType: 'annual',
//     status:    'approved',
//     leaveYear: lastYear,
//   };
//   if (tenantId) leaveQuery.tenantId = tenantId;

//   const lastYearLeaves = await Leave.find(leaveQuery).session(session || null).lean();

//   const usedPaidDays = lastYearLeaves.reduce(
//     (sum, leave) => sum + Number(leave.metadata?.paidDays || 0), 0
//   );

//   const remainingFromLastYear = Math.max(0, annualBase - usedPaidDays);
//   const carriedOverDays       = Math.min(remainingFromLastYear, carryoverLimit);
//   const finalAnnualBalance    = annualBase + carriedOverDays;

//   return {
//     year:   targetYear,
//     annual: { total: finalAnnualBalance, usedPaid: 0 },
//     meta: {
//       annualBase, usedPaidLastYear: usedPaidDays,
//       remainingFromLastYear, carryoverLimit, carriedOverDays,
//       policySnapshot: settings,
//     },
//   };
// };


// helpers/calculateYearlyAnnualReset.js
// ✅ tenantId في كل query — بنحسب داخل الشركة بس
// ✅ timezone passed من الخارج (source of truth)
// ✅ fallback آمن لو timezone مش متبعت

const Leave  = require('../models/leave.model');
const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant');

const getEffectiveLeaveSettings = require('./getEffectiveLeaveSettings');
const { resolveTimezone } = require('./normalizeDay');

module.exports = async function calculateYearlyAnnualReset({
  user,
  targetYear,
  session,
  tenantId,
  timezone,
  branchId,
}) {
  if (!user || !targetYear) {
    throw new Error('user and targetYear are required');
  }

  const lastYear = targetYear - 1;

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

    console.warn('⚠️ Fallback timezone used in calculateYearlyAnnualReset', {
      userId: user._id,
      tenantId,
    });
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
    //date:     new Date(),
    // date: new Date(`${targetYear}-01-01`),
    date: new Date(
  Date.UTC(targetYear, 0, 1, 0, 0, 0, 0)
)
,
    timezone: tz,
  });

  const annualBase     = Number(settings?.annualDays ?? 0);
  const carryoverLimit = Number(settings?.carryoverLimit ?? 0);

  // ===============================
  // ✅ fetch last year leaves
  // ===============================
  const leaveQuery = {
    user:      user._id,
    leaveType: 'annual',
    status:    'approved',
    leaveYear: lastYear,
  };

  if (tenantId) leaveQuery.tenantId = tenantId;

  const lastYearLeaves = await Leave.find(leaveQuery)
    .session(session || null)
    .lean();

  const usedPaidDays = lastYearLeaves.reduce(
    (sum, leave) => sum + Number(leave.metadata?.paidDays || 0),
    0
  );

  // ===============================
  // ✅ calculations
  // ===============================
  const remainingFromLastYear = Math.max(0, annualBase - usedPaidDays);
  const carriedOverDays       = Math.min(remainingFromLastYear, carryoverLimit);
  const finalAnnualBalance    = annualBase + carriedOverDays;

  // ===============================
  // ✅ result
  // ===============================
  return {
    year: targetYear,
    annual: {
      total: finalAnnualBalance,
      usedPaid: 0,
    },
    meta: {
      annualBase,
      usedPaidLastYear: usedPaidDays,
      remainingFromLastYear,
      carryoverLimit,
      carriedOverDays,
      policySnapshot: settings,
    },
  };
};
