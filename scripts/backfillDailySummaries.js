require('dotenv').config();
const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');

(async () => {
  await mongoose.connect(process.env.MONGO_URI, {
    dbName: 'clinicApp'
  });

  console.log('DB:', mongoose.connection.name);

  const records = await Attendance.find({
    checkInTime: { $exists: true }
  }).select('user checkInTime');

  console.log('Attendance records:', records.length);

  const map = new Map();

  for (const r of records) {
    const d = new Date(r.checkInTime);
    d.setHours(0, 0, 0, 0);
    const key = `${r.user}-${d.toISOString()}`;

    if (!map.has(key)) {
      map.set(key, { user: r.user, date: d });
    }
  }

  console.log('User-days:', map.size);

  let count = 0;
  for (const { user, date } of map.values()) {
    await recalculateDayForUser(user, date);
    count++;
  }

  console.log(`✅ Backfill done. Generated ${count} summaries`);
  process.exit();
})();
// require('dotenv').config();
// const mongoose = require('mongoose');

// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');

// (async () => {
//   try {
//     // ============================
//     // 1️⃣ Connect to DB
//     // ============================
//     await mongoose.connect(process.env.MONGO_URI, {
//       dbName: 'clinicApp'
//     });

//     console.log('✅ Connected to DB:', mongoose.connection.name);

//     // ============================
//     // 2️⃣ Load attendance records
//     // ============================
//     const attendances = await Attendance.find({
//       checkInTime: { $exists: true }
//     })
//       .select('user checkInTime')
//       .populate('user', 'createdAt employmentStartDate employmentHistory employmentEndedAt');

//     console.log('📦 Attendance records:', attendances.length);

//     // ============================
//     // 3️⃣ Build unique user-day map
//     // ============================
//     const userDayMap = new Map();

//     for (const att of attendances) {
//       // ❌ Skip orphan attendance
//       if (!att.user) continue;

//       const day = new Date(att.checkInTime);
//       day.setHours(0, 0, 0, 0);

//       // ============================
//       // Employment guard (same logic as recalc)
//       // ============================
//       const employmentPeriods =
//         Array.isArray(att.user.employmentHistory) &&
//         att.user.employmentHistory.length
//           ? att.user.employmentHistory.map(p => ({
//               start: new Date(p.startDate),
//               end: p.endDate ? new Date(p.endDate) : null
//             }))
//           : [{
//               start: new Date(
//                 att.user.employmentStartDate || att.user.createdAt
//               ),
//               end: att.user.employmentEndedAt
//                 ? new Date(att.user.employmentEndedAt)
//                 : null
//             }];

//       const isInsideEmployment = employmentPeriods.some(p =>
//         day >= p.start && (!p.end || day <= p.end)
//       );

//       if (!isInsideEmployment) continue;

//       const key = `${att.user._id.toString()}-${day.toISOString()}`;

//       if (!userDayMap.has(key)) {
//         userDayMap.set(key, {
//           userId: att.user._id,
//           date: day
//         });
//       }
//     }

//     console.log('📆 Valid user-days:', userDayMap.size);

//     // ============================
//     // 4️⃣ Recalculate summaries
//     // ============================
//     let success = 0;
//     let skipped = 0;

//     for (const { userId, date } of userDayMap.values()) {
//       const result = await recalculateDayForUser(userId, date);
//       if (result) success++;
//       else skipped++;
//     }

//     // ============================
//     // 5️⃣ Final report
//     // ============================
//     console.log('✅ Backfill finished');
//     console.log('🧮 Summaries created:', success);
//     console.log('⏭️ Skipped (out of scope):', skipped);

//   } catch (err) {
//     console.error('❌ Backfill failed:', err);
//   } finally {
//     await mongoose.disconnect();
//     console.log('🔌 Disconnected from DB');
//     process.exit();
//   }
// })();
