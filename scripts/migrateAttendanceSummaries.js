// // scripts/migrateAttendanceSummaries.js

// require('dotenv').config();
// const mongoose = require('mongoose');

// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');

// async function runMigration() {
//   await mongoose.connect(process.env.MONGO_URI);
//   console.log('✅ Connected to DB');

//   const users = await User.find({}).select('_id employmentHistory createdAt employmentEndedAt');

//   let deleted = 0;
//   let recalculated = 0;

//   for (const user of users) {
//     const userId = user._id;

//     // ===============================
//     // 🧑‍💼 Employment Periods
//     // ===============================
//     const periods =
//       Array.isArray(user.employmentHistory) && user.employmentHistory.length
//         ? user.employmentHistory.map(p => ({
//             start: new Date(p.startDate),
//             end: p.endDate ? new Date(p.endDate) : null
//           }))
//         : [{
//             start: new Date(user.createdAt),
//             end: user.employmentEndedAt
//               ? new Date(user.employmentEndedAt)
//               : null
//           }];

//     const isInsideEmployment = (date) =>
//       periods.some(p =>
//         date >= p.start && (!p.end || date <= p.end)
//       );

//     // ===============================
//     // 📅 All summaries for user
//     // ===============================
//     const summaries = await DailyAttendanceSummary.find({
//       user: userId
//     });

//     for (const summary of summaries) {
//       const day = new Date(summary.date);
//       day.setHours(0, 0, 0, 0);

//       // ❌ خارج فترة العمل → حذف
//       if (!isInsideEmployment(day)) {
//         await DailyAttendanceSummary.deleteOne({ _id: summary._id });
//         deleted++;
//         continue;
//       }

//       // 🔁 داخل فترة العمل → إعادة حساب
//       await recalculateDayForUser(userId, day);
//       recalculated++;
//     }
//   }

//   console.log('🧹 Migration finished');
//   console.log('🗑️ Deleted summaries:', deleted);
//   console.log('🔁 Recalculated summaries:', recalculated);

//   await mongoose.disconnect();
//   console.log('🔌 Disconnected');
// }

// // Run
// runMigration().catch(err => {
//   console.error('❌ Migration failed:', err);
//   process.exit(1);
// });



/**
 * 🔁 DailyAttendanceSummary Recalculation Migration
 *
 * - Recalculates summaries using the latest business logic
 * - Skips approved payroll periods
 * - Safe to re-run
 *
 * Usage:
 *   node scripts/migrate-recalculate-daily-summaries.js
 */



// ############################################
//2
// require('dotenv').config();
// const mongoose = require('mongoose');

// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const PayrollRun = require('../models/PayrollRun');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const normalizeDay = require('../helpers/normalizeDay');

// /* =========================
//    ⚙️ CONFIG
// ========================= */
// const MONTHS_BACK = 1;      // عدّليها لو حابة
// const DRY_RUN = false;      // خليها true الأول لو عايزة تجربة

// /* =========================
//    🧠 Helpers
// ========================= */
// function startOfDay(d) {
//   const x = new Date(d);
//   x.setHours(0, 0, 0, 0);
//   return x;
// }

// async function isPayrollApproved(userId, date) {
//   const year = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();

//   return !!run;
// }

// /* =========================
//    🚀 Main
// ========================= */
// (async () => {
//   try {
//     console.log('🔌 Connecting to MongoDB...');
//     await mongoose.connect(process.env.MONGO_URI);
//     console.log('✅ DB connected');

//     /* =========================
//        1️⃣ FIX legacy decisionType
//     ========================= */
//     console.log('🧩 Fixing legacy decisionType...');

//     const fixResult = await DailyAttendanceSummary.updateMany(
//       { decisionType: { $exists: false } },
//       [
//         {
//           $set: {
//             decisionType: {
//               $switch: {
//                 branches: [
//                   { case: { $eq: ['$dayStatus', 'working'] }, then: 'WORKING_DAY' },
//                   { case: { $eq: ['$dayStatus', 'absent'] }, then: 'ABSENT_NO_PERMISSION' },
//                   { case: { $eq: ['$dayStatus', 'leave_paid'] }, then: 'LEAVE_PAID' },
//                   { case: { $eq: ['$dayStatus', 'leave_unpaid'] }, then: 'LEAVE_UNPAID' },
//                   { case: { $eq: ['$dayStatus', 'holiday'] }, then: 'NON_WORKING_DAY' }
//                 ],
//                 default: 'NO_DATA'
//               }
//             }
//           }
//         }
//       ]
//     );

//     console.log(
//       `🧾 decisionType fixed → matched: ${fixResult.matchedCount}, modified: ${fixResult.modifiedCount}`
//     );

//     /* =========================
//        2️⃣ CLEAN legacy fields
//     ========================= */
//     console.log('🧹 Cleaning legacy fields...');

//     const cleanResult = await DailyAttendanceSummary.updateMany(
//       {},
//       {
//         $unset: {
//           absenceSnapshot: 1,
//           early: 1
//         }
//       }
//     );

//     console.log(
//       `🧽 Legacy fields cleaned → matched: ${cleanResult.matchedCount}, modified: ${cleanResult.modifiedCount}`
//     );

//     /* =========================
//        3️⃣ FULL RECALCULATION
//     ========================= */
//     console.log('🔄 Starting recalculation...');

//     const users = await User.find({}, '_id').lean();

//     const today = startOfDay(new Date());
//     const startDate = startOfDay(new Date());
//     startDate.setMonth(startDate.getMonth() - MONTHS_BACK);

//     let recalculated = 0;
//     let skippedPayroll = 0;

//     for (const user of users) {
//       for (
//         let d = new Date(startDate);
//         d <= today;
//         d.setDate(d.getDate() + 1)
//       ) {
//         const day = normalizeDay(d);

//         const payrollLocked = await isPayrollApproved(user._id, day);
//         if (payrollLocked) {
//           skippedPayroll++;
//           continue;
//         }

//         if (DRY_RUN) {
//           console.log(`🧪 DRY RUN → ${user._id} ${day.toISOString().slice(0,10)}`);
//           continue;
//         }

//         try {
//           await recalculateDayForUser(user._id, day);
//           recalculated++;
//         } catch (err) {
//           console.log(
//             `⏭️ Skipped ${user._id} ${day.toISOString().slice(0,10)} → ${err.message}`
//           );
//         }
//       }
//     }

//     console.log('\n🎉 MIGRATION DONE');
//     console.log('━━━━━━━━━━━━━━━━━━━━');
//     console.log(`✅ Recalculated days : ${recalculated}`);
//     console.log(`🔒 Skipped payroll  : ${skippedPayroll}`);

//     process.exit(0);
//   } catch (err) {
//     console.error('🔥 Fatal migration error:', err);
//     process.exit(1);
//   }
// })();




//22
// scripts/audit-daily-summaries.js
require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const PayrollRun = require('../models/PayrollRun');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');
const normalizeDay = require('../helpers/normalizeDay');

const MONTHS_BACK = 1;

async function isPayrollApproved(userId, date) {
  return !!(await PayrollRun.findOne({
    user: userId,
    'period.year': date.getFullYear(),
    'period.month': date.getMonth() + 1,
    status: 'approved'
  }));
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected (AUDIT MODE)');

  const users = await User.find({}, '_id').lean();
  const today = normalizeDay(new Date());
  const startDate = normalizeDay(new Date());
  startDate.setMonth(startDate.getMonth() - MONTHS_BACK);

  let changes = [];

  for (const user of users) {
    for (let d = new Date(startDate); d <= today; d.setDate(d.getDate() + 1)) {
      const day = normalizeDay(d);

      if (await isPayrollApproved(user._id, day)) continue;

      const oldSummary = await DailyAttendanceSummary.findOne({
        user: user._id,
        date: day
      }).lean();

      const preview = await recalculateDayForUser(
        user._id,
        day,
        null,
        { dryRun: false} // 👈 هنضيفها بسيط في الفانكشن
      );

      if (!oldSummary && preview?.decisionType !== 'NO_DATA') {
        changes.push({
          user: user._id,
          date: day,
          from: 'NO_RECORD',
          to: preview.decisionType
        });
        continue;
      }

      if (
        oldSummary &&
        oldSummary.decisionType !== preview?.decisionType
      ) {
        changes.push({
          user: user._id,
          date: day,
          from: oldSummary.decisionType,
          to: preview.decisionType
        });
      }
    }
  }

  console.table(changes.slice(0, 50));
  console.log(`🔍 Total changes detected: ${changes.length}`);
  process.exit(0);
})();

//#################################
// require('dotenv').config();
// const mongoose = require('mongoose');

// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const PayrollRun = require('../models/PayrollRun');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const normalizeDay = require('../helpers/normalizeDay');

// /* =========================
//    ⚙️ CONFIG
// ========================= */

// // 👈 عدليها حسب احتياجك
// const MONTHS_BACK = 6;

// // لو true → يعمل log بس
// const DRY_RUN = false;

// /* =========================
//    🧠 Helpers
// ========================= */
// function startOfDay(d) {
//   const x = new Date(d);
//   x.setHours(0, 0, 0, 0);
//   return x;
// }

// async function isPayrollApproved(userId, date) {
//   const year = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();

//   return !!run;
// }

// /* =========================
//    🚀 Main
// ========================= */
// (async () => {
//   try {
//     console.log('🔌 Connecting to MongoDB...');
//     await mongoose.connect(process.env.MONGO_URI);
//     console.log('✅ DB connected');

//     const users = await User.find({}, '_id').lean();
//     console.log(`👥 Users found: ${users.length}`);

//     const today = startOfDay(new Date());
//     const startDate = startOfDay(new Date());
//     startDate.setMonth(startDate.getMonth() - MONTHS_BACK);

//     let recalculated = 0;
//     let skippedPayroll = 0;
//     let skippedFuture = 0;
//     let failed = 0;

//     for (const user of users) {
//       console.log(`\n👤 Processing user: ${user._id}`);

//       for (
//         let d = new Date(startDate);
//         d <= today;
//         d.setDate(d.getDate() + 1)
//       ) {
//         const day = normalizeDay(d);

//         try {
//           const payrollLocked = await isPayrollApproved(user._id, day);
//           if (payrollLocked) {
//             skippedPayroll++;
//             continue;
//           }

//           if (day > today) {
//             skippedFuture++;
//             continue;
//           }

//           if (DRY_RUN) {
//             console.log(`🧪 DRY RUN → ${user._id} ${day.toISOString().slice(0,10)}`);
//             continue;
//           }

//           await recalculateDayForUser(user._id, day);
//           recalculated++;

//         } catch (err) {
//           failed++;
//           console.error(
//             `❌ Failed ${user._id} ${day.toISOString().slice(0,10)} → ${err.message}`
//           );
//         }
//       }
//     }

//     console.log('\n🎉 Migration Completed');
//     console.log('━━━━━━━━━━━━━━━━━━━━━━');
//     console.log(`✅ Recalculated days : ${recalculated}`);
//     console.log(`🔒 Skipped payroll   : ${skippedPayroll}`);
//     console.log(`⏭️ Skipped future    : ${skippedFuture}`);
//     console.log(`❌ Failed            : ${failed}`);

//     process.exit(0);

//   } catch (err) {
//     console.error('🔥 Fatal migration error:', err);
//     process.exit(1);
//   }
// })();
