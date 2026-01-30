// const { v4: uuidv4 } = require('uuid');
// const User = require('../models/User');

// async function migrateDevices() {
//   const users = await User.find({ 'registeredDevices.deviceId': { $exists: false } });

//   for (const user of users) {
//     user.registeredDevices.forEach(device => {
//       if (!device.deviceId) {
//         device.deviceId = uuidv4();
//       }
//     });
//     await user.save();
//   }

//   console.log('Migration done');
// }


// // Run the migrationسياسات الحضور المطبقة
// const mongoose = require('mongoose');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');

// require('dotenv').config();

// (async () => {
//   await mongoose.connect(process.env.MONGO_URI);
//   console.log('✅ DB connected');

//   const summaries = await DailyAttendanceSummary.find({
//     $or: [
//       { 'attendancePolicySnapshot.absence.deductSalary': { $exists: false } },
//       { 'attendancePolicySnapshot.absence.percentage': { $exists: false } },
//       { 'attendancePolicySnapshot.absence.deductionType': { $exists: false } }
//     ]
//   });

//   console.log(`🔄 Found ${summaries.length} records to recalculate`);

//   for (const s of summaries) {
//     try {
//       await recalculateDayForUser(s.user, s.date);
//       console.log(
//         `✔ Recalculated ${s.user} - ${s.date.toISOString().slice(0, 10)}`
//       );
//     } catch (err) {
//       console.error(
//         `❌ Failed ${s.user} - ${s.date.toISOString().slice(0, 10)}`,
//         err.message
//       );
//     }
//   }

//   console.log('🎉 Recalculation completed');
//   process.exit();
// })();
// migrate-daily-summaries.js


// //2
// require('dotenv').config();
// const mongoose = require('mongoose');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// (async () => {
//   await mongoose.connect(process.env.MONGO_URI);
//   console.log('✅ DB connected');

//   const cursor = DailyAttendanceSummary.find({}).lean().cursor();
//   let updated = 0;

//   for await (const doc of cursor) {
//     const set = {};
//     const unset = {};

//     /* =========================
//        🧹 FIX INVALID adminOverride
//     ========================= */
//     if (doc.adminOverride && !doc.adminOverride.decisionType) {
//       unset.adminOverride = '';
//     }

//     /* =========================
//        🧹 FIX INVALID attendancePolicySnapshot
//        (لو policyId ناقص → نشيل كله)
//     ========================= */
//     if (
//       doc.attendancePolicySnapshot &&
//       !doc.attendancePolicySnapshot.policyId
//     ) {
//       unset.attendancePolicySnapshot = '';
//     } else {
//       /* =========================
//          🔄 ABSENCE MIGRATION
//          (بس لو snapshot سليم)
//       ========================= */
//       const absence = doc.attendancePolicySnapshot?.absence;

//       if (absence) {
//         // percentage → dayRate
//         if (
//           absence.deductionType === 'percentage' &&
//           typeof absence.percentage === 'number'
//         ) {
//           set['attendancePolicySnapshot.absence.dayRate'] =
//             absence.percentage / 100;
//         }

//         // paid absence
//         if (absence.paid === true) {
//           set['attendancePolicySnapshot.absence.dayRate'] = 0;
//           set['attendancePolicySnapshot.absence.deductSalary'] = false;
//         }

//         // fallback safety
//         if (absence.deductSalary && absence.dayRate == null) {
//           set['attendancePolicySnapshot.absence.dayRate'] = 1;
//         }

//         // cleanup old fields
//         unset['attendancePolicySnapshot.absence.deductionType'] = '';
//         unset['attendancePolicySnapshot.absence.percentage'] = '';
//       }
//     }

//     if (Object.keys(set).length || Object.keys(unset).length) {
//       await DailyAttendanceSummary.updateOne(
//         { _id: doc._id },
//         {
//           ...(Object.keys(set).length ? { $set: set } : {}),
//           ...(Object.keys(unset).length ? { $unset: unset } : {})
//         },
//         { runValidators: false }
//       );

//       updated++;
//     }
//   }

//   console.log(`🎉 Migration done. Updated ${updated} summaries`);
//   process.exit();
// })();


const mongoose = require('mongoose');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');

require('dotenv').config();

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ DB connected');

  const summaries = await DailyAttendanceSummary.find({
    $or: [
      { 'attendancePolicySnapshot.absence.deductionType': { $exists: true } },
      { 'attendancePolicySnapshot.absence.percentage': { $exists: true } }
    ]
  });

  console.log(`🔄 Found ${summaries.length} summaries to recalc`);

  for (const s of summaries) {
    try {
      await recalculateDayForUser(s.user, s.date);
      console.log(
        `✔ Recalculated ${s.user} - ${s.date.toISOString().slice(0,10)}`
      );
    } catch (err) {
      console.error(
        `❌ Failed ${s.user} - ${s.date.toISOString().slice(0,10)}`,
        err.message
      );
    }
  }

  console.log('🎉 Daily summaries migration done');
  process.exit();
})();
