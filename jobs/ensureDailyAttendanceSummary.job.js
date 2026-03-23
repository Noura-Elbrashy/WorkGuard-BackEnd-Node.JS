// const User = require('../models/User');
// const Log = require('../models/Log');
// const getHolidaysMap = require('../helpers/getHolidaysMap');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');

// module.exports = async function ensureDailyAttendanceSummary(job) {
//   try {
//     // 1️⃣ احسب يوم أمس
//     const targetDate = new Date();
//     targetDate.setDate(targetDate.getDate() - 1);
//     targetDate.setHours(0, 0, 0, 0);

//     const isoDate = targetDate.toISOString().split('T')[0];
//     console.log(`[EnsureSummary] Running for ${isoDate}`);

//     // 2️⃣ هات كل الموظفين الفعالين
//     const users = await User.find({ isActive: true })
//       .select('_id branch workingDaysNames')
//       .lean();

//     if (!users.length) return;

//     // 3️⃣ حضّر الهوليداي لكل فرع
//     const holidaysByBranch = new Map();

//     for (const user of users) {
//       const branchId = user.branch || 'global';

//       if (!holidaysByBranch.has(branchId)) {
//         const holidays = await getHolidaysMap({
//           startDate: targetDate,
//           endDate: targetDate,
//           branchId: user.branch
//         });
//         holidaysByBranch.set(branchId, holidays);
//       }
//     }

//     let recalculated = 0;

//     // 4️⃣ لف على الموظفين
//     for (const user of users) {
//       const weekday = targetDate.toLocaleString('en-US', { weekday: 'long' });

//       // مش يوم شغل
//       if (
//         Array.isArray(user.workingDaysNames) &&
//         !user.workingDaysNames.includes(weekday)
//       ) {
//         continue;
//       }

//       const holidays = holidaysByBranch.get(user.branch || 'global');
//       if (holidays && holidays.has(isoDate)) {
//         continue;
//       }

//       // 5️⃣ احسب اليوم (Absent لو مفيش حاجة)
//       await recalculateDayForUser(user._id, targetDate);
//       recalculated++;
//     }

//     // 6️⃣ لوج
//     await Log.create({
//       action: 'ensure_daily_attendance_summary',
//       status: 'success',
//       reason: 'Ensured daily summary for previous day',
//       metadata: {
//         date: isoDate,
//         recalculatedUsers: recalculated
//       }
//     });

//     console.log(`[EnsureSummary] Done for ${isoDate}, users=${recalculated}`);
//   } catch (err) {
//     console.error('[EnsureSummary] Failed:', err.message);
//     await Log.create({
//       action: 'ensure_daily_attendance_summary',
//       status: 'error',
//       reason: err.message,
//       metadata: { stack: err.stack }
//     });
//     throw err;
//   }
// };


//-------------------------------------------------------------------------------------------------













// jobs/ensureDailyAttendanceSummary.job.js
// ✅ tenantId بنجيبه من كل user — الـ job بيشتغل على كل الشركات

// const User                  = require('../models/User');
// const Log                   = require('../models/Log');
// const getHolidaysMap        = require('../helpers/getHolidaysMap');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');

// module.exports = async function ensureDailyAttendanceSummary(job) {
//   try {
//     const targetDate = new Date();
//     targetDate.setDate(targetDate.getDate() - 1);
//     targetDate.setHours(0, 0, 0, 0);

//     const isoDate = targetDate.toISOString().split('T')[0];
//     console.log(`[EnsureSummary] Running for ${isoDate}`);

//     // ✅ بنجيب tenantId مع كل user
//     const users = await User.find({ isActive: true })
//       .select('_id branch workingDaysNames tenantId')
//       .lean();

//     if (!users.length) return;

//     // holidays cache per branch+tenant
//     // key: `${branchId}:${tenantId}`
//     const holidaysByBranch = new Map();

//     for (const user of users) {
//       const branchId = user.branch || 'global';
//       const tenantId = user.tenantId;
//       const cacheKey = `${branchId}:${String(tenantId || '')}`;

//       if (!holidaysByBranch.has(cacheKey)) {
//         // ✅ tenantId ممرر لـ getHolidaysMap
//         const holidays = await getHolidaysMap({
//           startDate: targetDate,
//           endDate:   targetDate,
//           branchId:  user.branch,
//           tenantId,
//         });
//         holidaysByBranch.set(cacheKey, holidays);
//       }
//     }

//     let recalculated = 0;

//     for (const user of users) {
//       const weekday  = targetDate.toLocaleString('en-US', { weekday: 'long' });
//       const tenantId = user.tenantId;
//       const cacheKey = `${user.branch || 'global'}:${String(tenantId || '')}`;

//       if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday))
//         continue;

//       const holidays = holidaysByBranch.get(cacheKey);
//       if (holidays?.has(isoDate)) continue;

//       // ✅ tenantId ممرر لـ recalculateDayForUser
//       await recalculateDayForUser(user._id, tenantId, targetDate);
//       recalculated++;
//     }

//     // global system log — بدون tenantId
//     await Log.create({
//       action:   'ensure_daily_attendance_summary',
//       status:   'success',
//       reason:   'Ensured daily summary for previous day',
//       metadata: { date: isoDate, recalculatedUsers: recalculated },
//     });

//     console.log(`[EnsureSummary] Done for ${isoDate}, users=${recalculated}`);

//   } catch (err) {
//     console.error('[EnsureSummary] Failed:', err.message);
//     await Log.create({
//       action:   'ensure_daily_attendance_summary',
//       status:   'error',
//       reason:   err.message,
//       metadata: { stack: err.stack },
//     });
//     throw err;
//   }
// };

// jobs/ensureDailyAttendanceSummary.job.js
// ✅ tenantId بنجيبه من كل user — الـ job بيشتغل على كل الشركات
// ✅ الـ log بيتعمل per-tenant مش global

const User                  = require('../models/User');
const Log                   = require('../models/Log');
const getHolidaysMap        = require('../helpers/getHolidaysMap');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');

module.exports = async function ensureDailyAttendanceSummary(job) {
  // ✅ برا الـ try عشان تكون متاحة في الـ catch
  let users = [];

  try {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - 1);
    targetDate.setHours(0, 0, 0, 0);

    const isoDate = targetDate.toISOString().split('T')[0];
    console.log(`[EnsureSummary] Running for ${isoDate}`);

    // ✅ بنجيب tenantId مع كل user
    users = await User.find({ isActive: true })
      .select('_id branch workingDaysNames tenantId')
      .lean();

    if (!users.length) return;

    // holidays cache per branch+tenant
    // key: `${branchId}:${tenantId}`
    const holidaysByBranch = new Map();

    for (const user of users) {
      const branchId = user.branch || 'global';
      const tenantId = user.tenantId;
      const cacheKey = `${branchId}:${String(tenantId || '')}`;

      if (!holidaysByBranch.has(cacheKey)) {
        // ✅ tenantId ممرر لـ getHolidaysMap
        const holidays = await getHolidaysMap({
          startDate: targetDate,
          endDate:   targetDate,
          branchId:  user.branch,
          tenantId,
        });
        holidaysByBranch.set(cacheKey, holidays);
      }
    }

    // ✅ نتابع عدد الـ recalculated per tenant
    const recalculatedPerTenant = new Map(); // tenantId → count

    for (const user of users) {
      const weekday  = targetDate.toLocaleString('en-US', { weekday: 'long' });
      const tenantId = user.tenantId;
      const cacheKey = `${user.branch || 'global'}:${String(tenantId || '')}`;

      if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday))
        continue;

      const holidays = holidaysByBranch.get(cacheKey);
      if (holidays?.has(isoDate)) continue;

      // ✅ tenantId ممرر لـ recalculateDayForUser
      await recalculateDayForUser(user._id, tenantId, targetDate);

      // ✅ count per tenant
      const tid = String(tenantId || '');
      recalculatedPerTenant.set(tid, (recalculatedPerTenant.get(tid) || 0) + 1);
    }

    const totalRecalculated = [...recalculatedPerTenant.values()].reduce((a, b) => a + b, 0);
    console.log(`[EnsureSummary] Done for ${isoDate}, users=${totalRecalculated}`);

    // ✅ log per tenant بدل global log واحد
    await Promise.allSettled(
      [...recalculatedPerTenant.entries()].map(([tenantId, count]) =>
        Log.create({
          tenantId,
          action:   'ensure_daily_attendance_summary',
          status:   'success',
          reason:   'Ensured daily summary for previous day',
          metadata: { date: isoDate, recalculatedUsers: count },
        })
      )
    );

  } catch (err) {
    console.error('[EnsureSummary] Failed:', err.message);

    // ✅ log الـ error per tenant — لو users اتجابوا قبل الـ error
    const tenantIds = [...new Set(users.map(u => String(u.tenantId)).filter(Boolean))];

    if (tenantIds.length) {
      await Promise.allSettled(
        tenantIds.map(tenantId =>
          Log.create({
            tenantId,
            action:   'ensure_daily_attendance_summary',
            status:   'error',
            reason:   err.message,
            metadata: { stack: err.stack },
          })
        )
      );
    }

    throw err;
  }
};