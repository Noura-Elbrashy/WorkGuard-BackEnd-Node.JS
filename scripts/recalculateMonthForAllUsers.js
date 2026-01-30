// require('dotenv').config();
// const mongoose = require('mongoose');
// const User = require('../models/User');
// const recalculateDayForUser = require('../services/recalculateDayForUser');

// async function recalcMonthForAllUsers(year, month) {
//   await mongoose.connect(process.env.MONGO_URI);

//   console.log(`🔄 Recalculating ${year}-${month} for ALL users...`);

//   const users = await User.find({}, '_id').lean();

//   for (const user of users) {
//     const daysInMonth = new Date(year, month, 0).getDate();

//     for (let d = 1; d <= daysInMonth; d++) {
//       const date = new Date(year, month - 1, d);

//       try {
//         const res = await recalculateDayForUser(user._id, date);

//         if (res?.skipped) {
//           // optional debug
//           // console.log('⏭️ skipped', user._id, date.toISOString(), res.reason);
//         }
//       } catch (err) {
//         console.error(
//           '❌ Error',
//           user._id.toString(),
//           date.toISOString(),
//           err.message
//         );
//       }
//     }
//   }

//   console.log('✅ Done');
//   process.exit(0);
// }

// const [year, month] = process.argv.slice(2).map(Number);
// recalcMonthForAllUsers(year, month);

/**
 * ======================================================
 * 🧠 Attendance Migration + Recalculation Script
 * ======================================================
 * - Fills missing decisionType from legacy dayStatus
 * - Recalculates DailyAttendanceSummary correctly
 * - Safe for production (respects payroll lock)
 *
 * Usage:
 *   node scripts/migrateAndRecalculateAttendance.js
 * ======================================================
 */

require('dotenv').config();
const mongoose = require('mongoose');

const User = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');

const MONTHS_BACK = 6; // 🔧 عدّليها لو محتاجة أكتر

/* ======================================================
   🔁 Helpers
====================================================== */

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/* ======================================================
   🚀 Main
====================================================== */
(async () => {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected');

    /* ======================================================
       1️⃣ MIGRATION: decisionType from dayStatus
    ====================================================== */
    console.log('🧩 Migrating decisionType for legacy summaries...');

    const migrationResult =
      await DailyAttendanceSummary.updateMany(
        { decisionType: { $exists: false } },
        [
          {
            $set: {
              decisionType: {
                $switch: {
                  branches: [
                    { case: { $eq: ['$dayStatus', 'working'] }, then: 'WORKING_DAY' },
                    { case: { $eq: ['$dayStatus', 'absent'] }, then: 'ABSENT_NO_PERMISSION' },
                    { case: { $eq: ['$dayStatus', 'leave_paid'] }, then: 'LEAVE_PAID' },
                    { case: { $eq: ['$dayStatus', 'leave_unpaid'] }, then: 'LEAVE_UNPAID' },
                    { case: { $eq: ['$dayStatus', 'holiday'] }, then: 'NON_WORKING_DAY' }
                  ],
                  default: 'NO_DATA'
                }
              }
            }
          }
        ]
      );

    console.log(
      `🧾 Migration done → matched: ${migrationResult.matchedCount}, modified: ${migrationResult.modifiedCount}`
    );
/* ======================================================
   🧹 CLEAN OLD ABSENCE SNAPSHOTS
====================================================== */
console.log('🧹 Removing legacy absenceSnapshot...');

const cleanResult = await DailyAttendanceSummary.updateMany(
  {
    decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
  },
  {
    $unset: { absenceSnapshot: 1 }
  }
);

console.log(
  `🧽 Cleaned absenceSnapshot → matched: ${cleanResult.matchedCount}, modified: ${cleanResult.modifiedCount}`
);

    /* ======================================================
       2️⃣ RECALCULATE
    ====================================================== */
    console.log('🔄 Starting full recalculation...');

    const users = await User.find({}, '_id').lean();

    const today = startOfDay(new Date());
    const startDate = startOfDay(new Date());
    startDate.setMonth(startDate.getMonth() - MONTHS_BACK);

    for (const user of users) {
      console.log(`👤 User ${user._id}`);

      for (
        let d = new Date(startDate);
        d <= today;
        d.setDate(d.getDate() + 1)
      ) {
        const day = startOfDay(d);

        try {
          await recalculateDayForUser(user._id, day);
        } catch (err) {
          // طبيعي جدًا: payroll مقفول / خارج فترة التوظيف
          console.log(
            `  ⏭️ Skipped ${day.toISOString().slice(0, 10)} → ${err.message}`
          );
        }
      }
    }

    console.log('🎉 Recalculation completed successfully');
    process.exit(0);

  } catch (err) {
    console.error('❌ Fatal error:', err);
    process.exit(1);
  }
})();
