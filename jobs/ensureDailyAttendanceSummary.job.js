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

// const user                  = require('../models/User');
// const Log                   = require('../models/Log');
// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');

// const getHolidaysMap        = require('../helpers/getHolidaysMap');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const { normalizeDay,resolveTimezone  } = require('../helpers/normalizeDay');
// module.exports = async function ensureDailyAttendanceSummary(job) {
//   // ✅ برا الـ try عشان تكون متاحة في الـ catch
//   let users = [];

//   try {
//     // const targetDate = new Date();
//     // targetDate.setDate(targetDate.getDate() - 1);
//     // targetDate.setHours(0, 0, 0, 0);

//     // const isoDate = targetDate.toISOString().split('T')[0];

//     // const targetDate = normalizeDay(new Date(), 'UTC');



// //     const tenant = await Tenant.findById(User.tenantId).select('timezone').lean();

// // const tz = tenant?.timezone || 'UTC';

// // const targetDate = normalizeDay(new Date(), tz);
// targetDate.setUTCDate(targetDate.getUTCDate() - 1);


// const isoDate = targetDate.toISOString().slice(0, 10);

//     console.log(`[EnsureSummary] Running for ${isoDate}`);


//     // ✅ بنجيب tenantId مع كل user
//     users = await user.find({ isActive: true })
    
//       .select('_id branch workingDaysNames tenantId')
//       .lean();

//     if (!users.length) return;

//     // holidays cache per branch+tenant
//     // key: `${branchId}:${tenantId}`
//     const holidaysByBranch = new Map();

//     for (const user of users) {

//        const [tenant, branch] = await Promise.all([
//     user.tenantId ? Tenant.findById(user.tenantId).select('timezone').lean() : null,
//     user.branches?.[0] ? Branch.findById(user.branches[0]).select('timezone').lean() : null,
//   ]);

//   const tz = resolveTimezone(branch, tenant);

//   const targetDate = normalizeDay(new Date(), tz);
//   targetDate.setUTCDate(targetDate.getUTCDate() - 1);

//   const isoDate = targetDate.toISOString().slice(0, 10);


//       const branchId = user.branch || user.branches?.[0]|| 'global';
//       const tenantId = user.tenantId;
//       const cacheKey = `${branchId}:${String(tenantId || '')}`;

//       if (!holidaysByBranch.has(cacheKey)) {
//         // ✅ tenantId ممرر لـ getHolidaysMap
//         const holidays = await getHolidaysMap({
//           startDate: targetDate,
//           endDate:   targetDate,
//           branchId:  user.branches,
//           tenantId,
//         });
//         holidaysByBranch.set(cacheKey, holidays);
//       }
//     }

//     // ✅ نتابع عدد الـ recalculated per tenant
//     const recalculatedPerTenant = new Map(); // tenantId → count

//     for (const user of users) {
//       //const weekday  = targetDate.toLocaleString('en-US', { weekday: 'long' });

// // ✅ بعد — UTC consistent
// const weekday = targetDate.toLocaleDateString('en-US', {
//   weekday: 'long',
//   timeZone: tz
// });
//       const tenantId = user.tenantId;
//       const cacheKey = `${user.branches || 'global'}:${String(tenantId || '')}`;

//       if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday))
//         continue;

//       const holidays = holidaysByBranch.get(cacheKey);
//       if (holidays?.has(isoDate)) continue;

//       // ✅ tenantId ممرر لـ recalculateDayForUser
//       await recalculateDayForUser(user._id, tenantId, targetDate,tz);

//       // ✅ count per tenant
//       const tid = String(tenantId || '');
//       recalculatedPerTenant.set(tid, (recalculatedPerTenant.get(tid) || 0) + 1);
//     }

//     const totalRecalculated = [...recalculatedPerTenant.values()].reduce((a, b) => a + b, 0);
//     console.log(`[EnsureSummary] Done for ${isoDate}, users=${totalRecalculated}`);

//     // ✅ log per tenant بدل global log واحد
//     await Promise.allSettled(
//       [...recalculatedPerTenant.entries()].map(([tenantId, count]) =>
//         Log.create({
//           tenantId,
//           action:   'ensure_daily_attendance_summary',
//           status:   'success',
//           reason:   'Ensured daily summary for previous day',
//           metadata: { date: isoDate, recalculatedUsers: count },
//         })
//       )
//     );

//   } catch (err) {
//     console.error('[EnsureSummary] Failed:', err.message);

//     // ✅ log الـ error per tenant — لو users اتجابوا قبل الـ error
//     const tenantIds = [...new Set(users.map(u => String(u.tenantId)).filter(Boolean))];

//     if (tenantIds.length) {
//       await Promise.allSettled(
//         tenantIds.map(tenantId =>
//           Log.create({
//             tenantId,
//             action:   'ensure_daily_attendance_summary',
//             status:   'error',
//             reason:   err.message,
//             metadata: { stack: err.stack },
//           })
//         )
//       );
//     }

//     throw err;
//   }
// };







/*
آخر كل يوم:

تتأكد إن attendance summary اتحسب
حتى لو مفيش checkout
أو jobs فاتت
أو attendance اتعدلت

"attendanceAutomationNote1": "يتم إعادة احتساب ملخصات الحضور تلقائيًا يوميًا الساعة 12:05 صباحًا بتوقيت UTC بناءً على المنطقة الزمنية الخاصة بكل موظف وجدول العمل والعطلات وسجلات الحضور.",



//en

"attendanceAutomationNote1": "Attendance summaries are automatically recalculated daily at 12:05 AM UTC based on each employee's timezone, work schedule, holidays, and attendance activity.",

*/

// jobs/ensureDailyAttendanceSummary.job.js
const User   = require('../models/User');
const Log    = require('../models/Log');
const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');

const getHolidaysMap        = require('../helpers/getHolidaysMap');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');
const { normalizeDay, resolveTimezone } = require('../helpers/normalizeDay');
const { workforceFilter } = require('../helpers/workforce');
module.exports = async function ensureDailyAttendanceSummary(job) {
  let users = [];

  try {
    console.log('[EnsureSummary] Job started');

   users = await User.find({ isActive: true, ...workforceFilter() })
  .select('_id branches workingDaysNames tenantId')
  .lean();

    if (!users.length) {
      console.log('[EnsureSummary] No active users found');
      return;
    }

    const holidaysCache = new Map();
    const recalculatedPerTenant = new Map();

    for (const user of users) {
      const tenantId = user.tenantId;

      try {
        // ✅ timezone
        const [tenant, branch] = await Promise.all([
          tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
          user.branches?.[0]
            ? Branch.findById(user.branches[0]).select('timezone').lean()
            : null,
        ]);

        const tz = resolveTimezone(branch, tenant);

        // ✅ اليوم
        const targetDate = normalizeDay(new Date(), tz);
        targetDate.setUTCDate(targetDate.getUTCDate() - 1);

        const isoDate = targetDate.toISOString().slice(0, 10);

        const weekday = targetDate.toLocaleDateString('en-US', {
          weekday: 'long',
          timeZone: tz
        });

        const branchId = user.branches?.[0] || 'global';
        const cacheKey = `${branchId}:${tenantId}`;

        // ✅ holidays cache
        if (!holidaysCache.has(cacheKey)) {
          const holidays = await getHolidaysMap({
            startDate: targetDate,
            endDate: targetDate,
            branchId,
            tenantId,
          });
          holidaysCache.set(cacheKey, holidays);
        }

        const holidays = holidaysCache.get(cacheKey);

        // ❌ skip: مش يوم شغل
        if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday)) {
          continue;
        }

        // ❌ skip: holiday
        if (holidays?.has(isoDate)) {
          continue;
        }

        // ✅ recalc
       // await recalculateDayForUser(user._id, tenantId, targetDate, tz);
       await recalculateDayForUser(user._id, tenantId, targetDate);
       
        const tid = String(tenantId || '');
        recalculatedPerTenant.set(tid, (recalculatedPerTenant.get(tid) || 0) + 1);

      } catch (userErr) {
        console.error(`[EnsureSummary] Failed for user ${user._id}:`, userErr.message);

        // ✅ error log per user
        await Log.create({
          tenantId,
          userId: user._id,
          action: 'ensure_daily_attendance_summary',
          status: 'error',
          reason: userErr.message,
        }).catch(() => {});
      }
    }

    const total = [...recalculatedPerTenant.values()].reduce((a, b) => a + b, 0);

    console.log(`[EnsureSummary] Done, users=${total}`);

    // ✅ success logs per tenant (مش spam)
    await Promise.allSettled(
      [...recalculatedPerTenant.entries()].map(([tenantId, count]) =>
        Log.create({
          tenantId,
          action: 'ensure_daily_attendance_summary',
          status: 'success',
          metadata: {
            recalculatedUsers: count,
          }
        })
      )
    );

  } catch (err) {
    console.error('[EnsureSummary] Job failed:', err.message);

    // ✅ global error log
    await Log.create({
      action: 'ensure_daily_attendance_summary',
      status: 'error',
      reason: err.message,
    }).catch(() => {});

    throw err;
  }
};