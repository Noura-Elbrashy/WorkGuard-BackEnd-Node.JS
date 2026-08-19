// const mongoose = require('mongoose');
// const User = require('../models/User');
// const UserLeaveYear = require('../models/UserLeaveYear');
// const PayrollRun = require('../models/PayrollRun');
// const Log = require('../models/Log');

// const calculateYearlyLeaveReset =
//   require('../helpers/calculateYearlyAnnualReset');
// const calculateYearlySickReset =
//   require('../helpers/calculateYearlySickReset');

// /**
//  * 🧾 Yearly Leave Year Reset (ANNUAL + SICK)
//  *
//  * - Creates UserLeaveYear for new year
//  * - Applies annual carryover
//  * - Resets sick leave
//  * - Respects payroll lock
//  * - Safe to re-run
//  */
// module.exports = async function yearlyLeaveYearResetJob(job) {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const now = new Date();
//     const targetYear = now.getFullYear();

//     console.log(
//       `[LeaveYearReset] Starting reset for year ${targetYear}`
//     );

//     const users = await User.find({ isActive: true }).session(session);

//     for (const user of users) {
//       try {
//         /* ============================
//            🛑 Payroll Lock Guard
//         ============================ */
//         const payrollLocked = await PayrollRun.exists({
//           user: user._id,
//           'period.year': targetYear,
//           status: 'approved'
//         }).session(session);

//         if (payrollLocked) {
//           continue;
//         }

//         /* ============================
//            🛑 Prevent Duplicate Year
//         ============================ */
//         const exists = await UserLeaveYear.findOne({
//           user: user._id,
//           year: targetYear
//         }).session(session);

//         // if (exists) {
//         //   continue;
//         // }
// if (exists) {
//   await Log.create([{
//     userId: user._id,
//     action: 'yearlyLeaveYearReset',
//     status: 'skipped',
//     reason: 'UserLeaveYear already exists',
//     metadata: { year: targetYear }
//   }], { session });
//   continue;
// }

//         /* ============================
//            📊 Calculate Annual Reset
//         ============================ */
//         const annualCalc = await calculateYearlyLeaveReset({
//           user,
//           targetYear,
//           session
//         });

//         /* ============================
//            🩺 Calculate Sick Reset
//         ============================ */
//         const sickCalc = await calculateYearlySickReset({
//           user,
//           targetYear
//         });

//         /* ============================
//            🧾 Create UserLeaveYear
//         ============================ */
//         const yearDoc = new UserLeaveYear({
//           user: user._id,
//           year: targetYear,

//           annual: {
//             total: annualCalc.finalAnnualBalance,
//             usedPaid: 0,
//             // usedUnpaid: 0
//           },

//           sick: {
//             total: sickCalc.finalSickBalance,
//             usedPaid: 0
//           },

//           unpaid: {
//             absentDays: 0,
//             unpaidLeaveDays: 0
//           },

//           effectiveFrom: new Date(targetYear, 0, 1),
//           effectiveTo: new Date(targetYear, 11, 31, 23, 59, 59, 999),

//           generatedFrom: 'system',
//           lastCalculatedAt: now
//         });

//         await yearDoc.save({ session });

//         /* ============================
//            🪵 Audit Log
//         ============================ */
//         await Log.create([{
//           userId: user._id,
//           action: 'yearlyLeaveYearReset',
//           status: 'success',
//           metadata: {
//             year: targetYear,
//             annual: annualCalc,
//             sick: sickCalc
//           }
//         }], { session });

//         console.log(
//           `[LeaveYearReset] User ${user._id} → Annual: ${annualCalc.finalAnnualBalance}, Sick: ${sickCalc.finalSickBalance}`
//         );

//       } catch (userErr) {
//         console.error(
//           `[LeaveYearReset] Failed for user ${user._id}:`,
//           userErr.message
//         );

//         await Log.create([{
//           userId: user._id,
//           action: 'yearlyLeaveYearReset',
//           status: 'error',
//           reason: userErr.message,
//           metadata: { year: targetYear }
//         }], { session });
//       }
//     }

//     await session.commitTransaction();
//     session.endSession();

//     console.log(
//       `[LeaveYearReset] Completed for year ${targetYear}`
//     );

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     console.error(
//       '[LeaveYearReset] Job failed:',
//       err
//     );
//     throw err;
//   }
// };


//---------------------------------------------------------------





// jobs/yearlyLeaveYearReset.job.js
// ✅ tenantId بنجيبه من كل user — الـ job بيشتغل على كل الشركات

// const mongoose = require('mongoose');
// const User   = require('../models/User');
// const UserLeaveYear = require('../models/UserLeaveYear');
// const PayrollRun           = require('../models/PayrollRun');
// const Log                  = require('../models/Log');
// const calculateYearlyLeaveReset = require('../helpers/calculateYearlyAnnualReset');
// const calculateYearlySickReset  = require('../helpers/calculateYearlySickReset');

// module.exports = async function yearlyLeaveYearResetJob(job) {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     // const now        = new Date();
//     // const targetYear = now.getFullYear();

  
// const now        = new Date();
// const targetYear = now.getUTCFullYear(); // ✅ UTC

//     console.log(`[LeaveYearReset] Starting reset for year ${targetYear}`);

//     // ✅ بنجيب tenantId مع كل user
//     const users = await User.find({ isActive: true }).select('+tenantId').session(session);

//     for (const user of users) {
//       // ✅ tenantId من الـ user object
//       const tenantId = user.tenantId;

//       try {
//         // ✅ tenantId في الـ PayrollRun query
//         const payrollLocked = await PayrollRun.exists({
//           tenantId,
//           user:           user._id,
//           'period.year':  targetYear,
//           status:         'approved',
//         }).session(session);

//         if (payrollLocked) continue;

//         // ✅ tenantId في الـ UserLeaveYear query
//         const exists = await UserLeaveYear.findOne({
//           tenantId,
//           user: user._id,
//           year: targetYear,
//         }).session(session);

//         if (exists) {
//           await Log.create([{
//             tenantId,
//             userId:   user._id,
//             action:   'yearlyLeaveYearReset',
//             status:   'skipped',
//             reason:   'UserLeaveYear already exists',
//             metadata: { year: targetYear },
//           }], { session });
//           continue;
//         }

//         // ✅ tenantId ممرر للـ helpers
//         const annualCalc = await calculateYearlyLeaveReset({ user, targetYear, session, tenantId });
//         const sickCalc   = await calculateYearlySickReset({ user, targetYear, tenantId });

//         // ✅ tenantId في الـ new UserLeaveYear
//         const yearDoc = new UserLeaveYear({
//           tenantId,
//           user:   user._id,
//           year:   targetYear,
//           annual: { total: annualCalc.annual?.total ?? 0, usedPaid: 0 },
//           sick:   { total: sickCalc.sick?.total     ?? 0, usedPaid: 0 },
//           unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
//           // effectiveFrom:    new Date(targetYear, 0,  1,  0,  0,  0,   0),
//           // effectiveTo:      new Date(targetYear, 11, 31, 23, 59, 59, 999),
//           // ✅ effectiveFrom و effectiveTo
// effectiveFrom:    new Date(Date.UTC(targetYear, 0,  1,  0,  0,  0,   0)),
// effectiveTo:      new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999)),

//           generatedFrom:    'system',
//           lastCalculatedAt: now,
//         });

//         await yearDoc.save({ session });

//         // ✅ tenantId في الـ Log
//         await Log.create([{
//           tenantId,
//           userId:   user._id,
//           action:   'yearlyLeaveYearReset',
//           status:   'success',
//           metadata: { year: targetYear, annual: annualCalc, sick: sickCalc },
//         }], { session });

//         console.log(`[LeaveYearReset] User ${user._id} → Annual: ${yearDoc.annual.total}, Sick: ${yearDoc.sick.total}`);

//       } catch (userErr) {
//         console.error(`[LeaveYearReset] Failed for user ${user._id}:`, userErr.message);
//         await Log.create([{
//           tenantId,
//           userId:   user._id,
//           action:   'yearlyLeaveYearReset',
//           status:   'error',
//           reason:   userErr.message,
//           metadata: { year: targetYear },
//         }], { session });
//       }
//     }

//     await session.commitTransaction();
//     session.endSession();
//     console.log(`[LeaveYearReset] Completed for year ${targetYear}`);

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error('[LeaveYearReset] Job failed:', err);
//     throw err;
//   }
// };


/*
//  * 🧾 Yearly Leave Year Reset (ANNUAL + SICK)
//  *
//  * - Creates UserLeaveYear for new year
//  * - Applies annual carryover
//  * - Resets sick leave
//  * - Respects payroll lock
//  * - Safe to re-run
//  * - Multi-tenant SaaS — tenantId in every query

multi-branch users
→ ignore branch policies

/////////////////////////////
"leaveYearResetNote1": "Annual and sick leave balances are automatically reset at the beginning of each year based on the employee's timezone, leave policy, and carryover rules.",

"leaveYearResetNote2": "Approved payroll periods are locked and excluded from automatic yearly leave recalculations.",

"leaveYearResetNote3": "Existing yearly leave records are skipped automatically to prevent duplicate leave balance generation.",

"leaveYearResetNote4": "Carryover limits, leave balances, and policy snapshots are preserved for historical and audit purposes."
"leaveYearResetNote1": "يتم إعادة تعيين أرصدة الإجازات السنوية والمرضية تلقائيًا في بداية كل عام بناءً على المنطقة الزمنية الخاصة بالموظف وسياسة الإجازات وقواعد ترحيل الرصيد.",

"leaveYearResetNote2": "يتم قفل الفترات المعتمدة من الرواتب واستبعادها من إعادة احتساب أرصدة الإجازات السنوية تلقائيًا.",

"leaveYearResetNote3": "يتم تجاهل سجلات سنوات الإجازات الموجودة مسبقًا تلقائيًا لمنع إنشاء أرصدة مكررة.",

"leaveYearResetNote4": "يتم الاحتفاظ بحدود ترحيل الرصيد وأرصدة الإجازات ونسخ السياسات لأغراض السجلات التاريخية والتدقيق."

*/



//YearlyLeaveYearReset.js
const mongoose = require('mongoose');
const User = require('../models/User');
const UserLeaveYear = require('../models/UserLeaveYear');
const PayrollRun = require('../models/PayrollRun');
const Log = require('../models/Log');

const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');
const { resolveTimezone } = require('../helpers/normalizeDay');
const { workforceFilter } = require('../helpers/workforce');

const calculateYearlyLeaveReset = require('../helpers/calculateYearlyAnnualReset');
const calculateYearlySickReset  = require('../helpers/calculateYearlySickReset');

const BATCH_SIZE = 20;

module.exports = async function yearlyLeaveYearResetJob(job) {
  const now = new Date();

  console.log(`[LeaveYearReset] Job started`);

  try {
    // ✅ بدون session (عشان performance)
    const users = await User.find({ isActive: true, ...workforceFilter() })
  .select('_id tenantId branches role')
  .lean();

    if (!users.length) {
      console.log('[LeaveYearReset] No users found');
      return;
    }

    
    const branchTimezoneCache = new Map();

    
    const results = { success: 0, skipped: 0, errors: 0 };

    for (let i = 0; i < users.length; i += BATCH_SIZE) {
      const batch = users.slice(i, i + BATCH_SIZE);

      await Promise.allSettled(
        batch.map(async (user) => {
          const { _id: userId, tenantId } = user;

          let session;

          try {
          //  const branchId = user.branches?.[0]?.toString() || 'global';
const userBranches = user.branches || [];

const branchId =
  userBranches.length === 1
    ? userBranches[0].toString()
    : null; 

    const cacheKey =
  `${tenantId}:${branchId || 'global'}`;
  
let tz;

// if (!branchTimezoneCache.has(branchId || 'global')) 
  if (!branchTimezoneCache.has(cacheKey)){
  const [tenant, branch] = await Promise.all([
    tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
    branchId
    // branchId !== 'global'
      ? Branch.findById(branchId).select('timezone').lean()
      : null,
  ]);

  tz = resolveTimezone(branch, tenant);
  branchTimezoneCache.set(cacheKey, tz);
} else {
  tz = branchTimezoneCache.get(cacheKey);
}

            // ✅ cache timezone per tenant
            // if (!tenantTimezoneCache.has(tenantId)) {
            //   const [tenant, branch] = await Promise.all([
            //     tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
            //     user.branches?.[0]
            //       ? Branch.findById(user.branches[0]).select('timezone').lean()
            //       : null,
            //   ]);

            //   tz = resolveTimezone(branch, tenant);
            //   tenantTimezoneCache.set(tenantId, tz);
            // } else {
            //   tz = tenantTimezoneCache.get(tenantId);
            // }

            // ✅ حساب السنة حسب timezone
            const parts = new Intl.DateTimeFormat('en-CA', {
              timeZone: tz,
              year: 'numeric'
            }).formatToParts(now);

            const targetYear = Number(parts.find(p => p.type === 'year').value);

            // ✅ check payroll locked
            const payrollLocked = await PayrollRun.exists({
              tenantId,
              user: userId,
              'period.year': targetYear,
              status: 'approved',
            });

            if (payrollLocked) {
              results.skipped++;
              return;
            }

            // ✅ check existing
            const exists = await UserLeaveYear.exists({
              tenantId,
              user: userId,
              year: targetYear,
            });

            if (exists) {
              results.skipped++;
              return;
            }

            // ✅ transaction per user
            session = await mongoose.startSession();
            session.startTransaction();

            try {
              const annualCalc = await calculateYearlyLeaveReset({
                user,
                targetYear,
                session,
                tenantId,
                timezone: tz,
                branchId
              });

              const sickCalc = await calculateYearlySickReset({
                user,
                targetYear,
                tenantId,
                timezone: tz,
                branchId
              });

              const yearDoc = new UserLeaveYear({
                tenantId,
                user: userId,
                year: targetYear,

                annual: {
                  total: annualCalc.annual?.total ?? 0,
                  usedPaid: 0
                },

                sick: {
                  total: sickCalc.sick?.total ?? 0,
                  usedPaid: 0
                },

                unpaid: {
                  absentDays: 0,
                  unpaidLeaveDays: 0
                },


                
policySnapshot: {
  scope:
    annualCalc.meta?.policySnapshot?._scope || null,

  scopeId:
    annualCalc.meta?.policySnapshot?._scopeId || null,

  annualDays:
    annualCalc.meta?.policySnapshot?.annualDays || 0,

  sickDays:
    sickCalc.meta?.policySnapshot?.sickDays || 0,

  carryoverLimit:
    annualCalc.meta?.policySnapshot?.carryoverLimit || 0,

  effectiveDate:
    new Date(
      Date.UTC(targetYear, 0, 1)
    ),

  timezoneSnapshot:
    annualCalc.meta?.policySnapshot?.timezoneSnapshot || null,

  source:
    'YearlyReset'
},




                effectiveFrom: new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0)),
                effectiveTo:   new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999)),

                generatedFrom: 'system',
                lastCalculatedAt: now,
              });

              await yearDoc.save({ session });

              await session.commitTransaction();
              results.success++;

            } catch (err) {
              await session.abortTransaction();
              throw err;
            } finally {
              session.endSession();
            }

          } catch (err) {
            results.errors++;

            console.error(`[LeaveYearReset] Failed for user ${userId}:`, err.message);

            Log.create({
              tenantId,
              userId,
              action: 'yearlyLeaveYearReset',
              status: 'error',
              reason: err.message,
              metadata: { userId: String(userId) },
            }).catch(() => {});
          }
        })
      );
    }

    await Log.create({
      tenantId: null,
      action: 'yearlyLeaveYearReset',
      status: 'success',
      reason: 'Yearly leave reset completed',
      metadata: results,
    }).catch(() => {});

    console.log(
      `[LeaveYearReset] Done — success=${results.success} skipped=${results.skipped} errors=${results.errors}`
    );

  } catch (err) {
    console.error('[LeaveYearReset] Job failed:', err);
    throw err;
  }
};