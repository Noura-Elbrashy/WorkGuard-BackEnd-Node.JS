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

const mongoose = require('mongoose');
const User   = require('../models/User');
const UserLeaveYear = require('../models/UserLeaveYear');
const PayrollRun           = require('../models/PayrollRun');
const Log                  = require('../models/Log');
const calculateYearlyLeaveReset = require('../helpers/calculateYearlyAnnualReset');
const calculateYearlySickReset  = require('../helpers/calculateYearlySickReset');

module.exports = async function yearlyLeaveYearResetJob(job) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const now        = new Date();
    const targetYear = now.getFullYear();
    console.log(`[LeaveYearReset] Starting reset for year ${targetYear}`);

    // ✅ بنجيب tenantId مع كل user
    const users = await User.find({ isActive: true }).select('+tenantId').session(session);

    for (const user of users) {
      // ✅ tenantId من الـ user object
      const tenantId = user.tenantId;

      try {
        // ✅ tenantId في الـ PayrollRun query
        const payrollLocked = await PayrollRun.exists({
          tenantId,
          user:           user._id,
          'period.year':  targetYear,
          status:         'approved',
        }).session(session);

        if (payrollLocked) continue;

        // ✅ tenantId في الـ UserLeaveYear query
        const exists = await UserLeaveYear.findOne({
          tenantId,
          user: user._id,
          year: targetYear,
        }).session(session);

        if (exists) {
          await Log.create([{
            tenantId,
            userId:   user._id,
            action:   'yearlyLeaveYearReset',
            status:   'skipped',
            reason:   'UserLeaveYear already exists',
            metadata: { year: targetYear },
          }], { session });
          continue;
        }

        // ✅ tenantId ممرر للـ helpers
        const annualCalc = await calculateYearlyLeaveReset({ user, targetYear, session, tenantId });
        const sickCalc   = await calculateYearlySickReset({ user, targetYear, tenantId });

        // ✅ tenantId في الـ new UserLeaveYear
        const yearDoc = new UserLeaveYear({
          tenantId,
          user:   user._id,
          year:   targetYear,
          annual: { total: annualCalc.annual?.total ?? 0, usedPaid: 0 },
          sick:   { total: sickCalc.sick?.total     ?? 0, usedPaid: 0 },
          unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
          effectiveFrom:    new Date(targetYear, 0,  1,  0,  0,  0,   0),
          effectiveTo:      new Date(targetYear, 11, 31, 23, 59, 59, 999),
          generatedFrom:    'system',
          lastCalculatedAt: now,
        });

        await yearDoc.save({ session });

        // ✅ tenantId في الـ Log
        await Log.create([{
          tenantId,
          userId:   user._id,
          action:   'yearlyLeaveYearReset',
          status:   'success',
          metadata: { year: targetYear, annual: annualCalc, sick: sickCalc },
        }], { session });

        console.log(`[LeaveYearReset] User ${user._id} → Annual: ${yearDoc.annual.total}, Sick: ${yearDoc.sick.total}`);

      } catch (userErr) {
        console.error(`[LeaveYearReset] Failed for user ${user._id}:`, userErr.message);
        await Log.create([{
          tenantId,
          userId:   user._id,
          action:   'yearlyLeaveYearReset',
          status:   'error',
          reason:   userErr.message,
          metadata: { year: targetYear },
        }], { session });
      }
    }

    await session.commitTransaction();
    session.endSession();
    console.log(`[LeaveYearReset] Completed for year ${targetYear}`);

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error('[LeaveYearReset] Job failed:', err);
    throw err;
  }
};