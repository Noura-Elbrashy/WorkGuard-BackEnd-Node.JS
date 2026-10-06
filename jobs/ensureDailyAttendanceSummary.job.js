




// /*
// آخر كل يوم:

// تتأكد إن attendance summary اتحسب
// حتى لو مفيش checkout
// أو jobs فاتت
// أو attendance اتعدلت

// "attendanceAutomationNote1": "يتم إعادة احتساب ملخصات الحضور تلقائيًا يوميًا الساعة 12:05 صباحًا بتوقيت UTC بناءً على المنطقة الزمنية الخاصة بكل موظف وجدول العمل والعطلات وسجلات الحضور.",



// //en

// "attendanceAutomationNote1": "Attendance summaries are automatically recalculated daily at 12:05 AM UTC based on each employee's timezone, work schedule, holidays, and attendance activity.",

// */

// // jobs/ensureDailyAttendanceSummary.job.js
// const User   = require('../models/User');
// const Log    = require('../models/Log');
// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');

// const getHolidaysMap        = require('../helpers/getHolidaysMap');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const { normalizeDay, resolveTimezone } = require('../helpers/normalizeDay');
// const { workforceFilter } = require('../helpers/workforce');
// module.exports = async function ensureDailyAttendanceSummary(job) {
//   let users = [];

//   try {
//     console.log('[EnsureSummary] Job started');

//    users = await User.find({ isActive: true, ...workforceFilter() })
//   .select('_id branches workingDaysNames tenantId')
//   .lean();

//     if (!users.length) {
//       console.log('[EnsureSummary] No active users found');
//       return;
//     }

//     const holidaysCache = new Map();
//     const recalculatedPerTenant = new Map();

//     for (const user of users) {
//       const tenantId = user.tenantId;

//       try {
//         // ✅ timezone
//         const [tenant, branch] = await Promise.all([
//           tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
//           user.branches?.[0]
//             ? Branch.findById(user.branches[0]).select('timezone').lean()
//             : null,
//         ]);

//         const tz = resolveTimezone(branch, tenant);

//         // ✅ اليوم
//         const targetDate = normalizeDay(new Date(), tz);
//         targetDate.setUTCDate(targetDate.getUTCDate() - 1);

//         const isoDate = targetDate.toISOString().slice(0, 10);

//         const weekday = targetDate.toLocaleDateString('en-US', {
//           weekday: 'long',
//           timeZone: tz
//         });

//         const branchId = user.branches?.[0] || 'global';
//         const cacheKey = `${branchId}:${tenantId}`;

//         // ✅ holidays cache
//         if (!holidaysCache.has(cacheKey)) {
//           const holidays = await getHolidaysMap({
//             startDate: targetDate,
//             endDate: targetDate,
//             branchId,
//             tenantId,
//           });
//           holidaysCache.set(cacheKey, holidays);
//         }

//         const holidays = holidaysCache.get(cacheKey);

//         // ❌ skip: مش يوم شغل
//         if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday)) {
//           continue;
//         }

//         // ❌ skip: holiday
//         if (holidays?.has(isoDate)) {
//           continue;
//         }

//         // ✅ recalc
//        // await recalculateDayForUser(user._id, tenantId, targetDate, tz);
//        await recalculateDayForUser(user._id, tenantId, targetDate);
       
//         const tid = String(tenantId || '');
//         recalculatedPerTenant.set(tid, (recalculatedPerTenant.get(tid) || 0) + 1);

//       } catch (userErr) {
//         console.error(`[EnsureSummary] Failed for user ${user._id}:`, userErr.message);

//         // ✅ error log per user
//         await Log.create({
//           tenantId,
//           userId: user._id,
//           action: 'ensure_daily_attendance_summary',
//           status: 'error',
//           reason: userErr.message,
//         }).catch(() => {});
//       }
//     }

//     const total = [...recalculatedPerTenant.values()].reduce((a, b) => a + b, 0);

//     console.log(`[EnsureSummary] Done, users=${total}`);

//     // ✅ success logs per tenant (مش spam)
//     await Promise.allSettled(
//       [...recalculatedPerTenant.entries()].map(([tenantId, count]) =>
//         Log.create({
//           tenantId,
//           action: 'ensure_daily_attendance_summary',
//           status: 'success',
//           metadata: {
//             recalculatedUsers: count,
//           }
//         })
//       )
//     );

//   } catch (err) {
//     console.error('[EnsureSummary] Job failed:', err.message);

//     // ✅ global error log
//     await Log.create({
//       action: 'ensure_daily_attendance_summary',
//       status: 'error',
//       reason: err.message,
//     }).catch(() => {});

//     throw err;
//   }
// };


































// jobs/ensureDailyAttendanceSummary.job.js

const User = require('../models/User');
const Log = require('../models/Log');
const Tenant = require('../models/Tenant');

const recalculateDayForUser =
  require('../helpers/recalculateDayForUser');

const JobNotificationService =
  require('../services/notifications/jobs/jobNotification.service');

const {
  normalizeDay,
} = require('../helpers/normalizeDay');

const {
  isJobDueNow,
} = require('../helpers/tenantJobScheduling');

const {
  workforceFilter,
} = require('../helpers/workforce');


/* ============================================================
   Configuration
============================================================ */

/**
 * Prevent the daily summary job from creating an excessive
 * number of simultaneous DB operations.
 *
 * Can be overridden with:
 *
 * SUMMARY_RECALC_CONCURRENCY=10
 */
const RECONCILE_CONCURRENCY = Math.max(
  1,
  Number(
    process.env.SUMMARY_RECALC_CONCURRENCY || 10
  )
);


/* ============================================================
   Concurrency Helper
============================================================ */

/**
 * Run async tasks with bounded concurrency.
 *
 * Why?
 * - Avoid Promise.all() over hundreds/thousands of employees.
 * - Protect MongoDB connection pool.
 * - Keep CPU / memory usage predictable.
 * - Still process employees in parallel.
 */
async function runWithConcurrency(
  items,
  concurrency,
  worker
) {
  if (!items.length) {
    return [];
  }

  const results = new Array(items.length);

  let cursor = 0;

  async function runner() {
    while (true) {
      const index = cursor++;

      if (index >= items.length) {
        return;
      }

      try {
        results[index] = await worker(
          items[index],
          index
        );
      } catch (err) {
        results[index] = {
          success: false,
          error: err,
        };
      }
    }
  }

  const workerCount = Math.min(
    concurrency,
    items.length
  );

  await Promise.all(
    Array.from(
      { length: workerCount },
      () => runner()
    )
  );

  return results;
}


/* ============================================================
   Main Job
============================================================ */

module.exports = async function ensureDailyAttendanceSummary() {
  try {
    const now = new Date();

    console.log(
      `[EnsureSummary] Job started at ${now.toISOString()}`
    );


    /* ========================================================
       1. Load eligible users once
       
       IMPORTANT:
       The job only decides WHO belongs to the workforce.

       It does NOT decide:
       - employment status for target date
       - working day
       - holiday
       - leave
       - absence
       - attendance status

       Those decisions belong to recalculateDayForUser().
    ======================================================== */

    const users = await User.find({
      // isActive: true,
      ...workforceFilter(),
    })
      .select(
        '_id tenantId'
      )
      .lean();


    if (!users.length) {
      console.log(
        '[EnsureSummary] No active users found'
      );

      return;
    }


    /* ========================================================
       2. Load all tenant scheduling data once
       
       Avoid querying Tenant once per employee.
    ======================================================== */

    const tenantIds = [
      ...new Set(
        users
          .map(user =>
            user.tenantId
              ? String(user.tenantId)
              : null
          )
          .filter(Boolean)
      ),
    ];


    const tenantDocs = tenantIds.length
      ? await Tenant.find({
          _id: {
            $in: tenantIds,
          },
        })
          .select(
            '_id timezone jobSchedulePreferences'
          )
          .lean()
      : [];


    const tenantCache = new Map(
      tenantDocs.map(tenant => [
        String(tenant._id),
        tenant,
      ])
    );


    /* ========================================================
       3. Group users by Tenant
       
       This gives us:
       
       Tenant A → employees
       Tenant B → employees
       Tenant C → employees
       
       Scheduling is evaluated ONCE per tenant,
       not once per employee.
    ======================================================== */

    const usersByTenant = new Map();

    for (const user of users) {
      const tenantKey =
        String(user.tenantId || 'global');

      if (!usersByTenant.has(tenantKey)) {
        usersByTenant.set(
          tenantKey,
          []
        );
      }

      usersByTenant
        .get(tenantKey)
        .push(user);
    }


    /* ========================================================
       4. Resolve which Tenants are due
       
       Scheduling belongs to Tenant.
       
       Therefore:
       
       Tenant due?
          ↓
       YES
          ↓
       process all eligible workforce users
       
       Tenant not due?
          ↓
       skip entire Tenant
    ======================================================== */

    const dueTenants = [];


    for (const [
      tenantKey,
      tenantUsers,
    ] of usersByTenant) {

      const tenant =
        tenantCache.get(tenantKey) || null;

      const timezone =
        tenant?.timezone || 'UTC';


      const due =
        isJobDueNow({
          tenant,
          jobKey:
            'dailyAttendanceSummary',
          timezone,
          now,
        });


      console.log(
        `[EnsureSummary][TENANT] ` +
        `tenant=${tenantKey} ` +
        `due=${due} ` +
        `timezone=${timezone} ` +
        `users=${tenantUsers.length}`
      );


      if (!due) {
        continue;
      }


      /* ======================================================
         Calculate target date ONCE per Tenant
         
         Tenant timezone controls the calendar day.
      ====================================================== */

      const targetDate =
        normalizeDay(
          now,
          timezone
        );

      targetDate.setUTCDate(
        targetDate.getUTCDate() - 1
      );


      const processingDate =
        targetDate
          .toISOString()
          .slice(0, 10);


      dueTenants.push({
        tenantKey,
        tenantId:
          tenant?._id || null,
        timezone,
        processingDate,
        targetDate,
        users:
          tenantUsers,
      });
    }


    /* ========================================================
       5. Nothing due
    ======================================================== */

    if (!dueTenants.length) {
      console.log(
        '[EnsureSummary] No tenants are due'
      );

      return;
    }


    /* ========================================================
       6. Flatten due employees
       
       Each employee is an independent recalculation.
       
       IMPORTANT:
       NO employment filter
       NO working-day filter
       NO holiday filter
       
       recalculateDayForUser() owns all of that logic.
    ======================================================== */

    const workItems = [];

    for (const tenantContext of dueTenants) {

      for (
        const user of tenantContext.users
      ) {

        workItems.push({
          user,
          tenantId:
            tenantContext.tenantId,
          tenantKey:
            tenantContext.tenantKey,
          processingDate:
            tenantContext.processingDate,
          targetDate:
            tenantContext.targetDate,
          timezone:
            tenantContext.timezone,
        });
      }
    }


    console.log(
      `[EnsureSummary] ` +
      `Due tenants=${dueTenants.length} ` +
      `Employees queued=${workItems.length} ` +
      `concurrency=${RECONCILE_CONCURRENCY}`
    );


    /* ========================================================
       7. Recalculate employees
       
       Bounded concurrency:
       High performance without flooding MongoDB.
    ======================================================== */

    const recalculatedPerTenant =
      new Map();

    const failedPerTenant =
      new Map();

    const results =
      await runWithConcurrency(
        workItems,
        RECONCILE_CONCURRENCY,
        async item => {

          const {
            user,
            tenantId,
            tenantKey,
            targetDate,
          } = item;


          console.log(
            `[EnsureSummary][PROCESS] ` +
            `tenant=${tenantKey} ` +
            `user=${user._id} ` +
            `date=${item.processingDate}`
          );


          try {

            const result =
              await recalculateDayForUser(
                user._id,
                tenantId,
                targetDate
              );


            /*
             * VIEW_CONTROL users are intentionally ignored
             * by recalculateDayForUser().
             */
            if (
              result?.skipped === true
            ) {

              console.log(
                `[EnsureSummary][SKIP] ` +
                `tenant=${tenantKey} ` +
                `user=${user._id} ` +
                `reason=${result.reason}`
              );


              return {
                success: true,
                counted: false,
                skipped: true,
                reason:
                  result.reason,
              };
            }


            recalculatedPerTenant.set(
              tenantKey,
              (
                recalculatedPerTenant
                  .get(tenantKey) || 0
              ) + 1
            );


            return {
              success: true,
              counted: true,
            };

          } catch (userErr) {

            failedPerTenant.set(
              tenantKey,
              (
                failedPerTenant
                  .get(tenantKey) || 0
              ) + 1
            );


            console.error(
              `[EnsureSummary] ` +
              `Failed for user ${user._id}:`,
              userErr?.message ||
              userErr
            );


            await Log.create({
              tenantId,
              userId:
                user._id,
              action:
                'ensure_daily_attendance_summary',
              status: 'error',
              reason:
                userErr?.message ||
                String(userErr),
              metadata: {
                processingDate:
                  item.processingDate,
              },
            }).catch(() => {});


            return {
              success: false,
              counted: false,
              error: userErr,
            };
          }
        }
      );


    /* ========================================================
       8. Summary statistics
    ======================================================== */

    const totalProcessed =
      [...recalculatedPerTenant.values()]
        .reduce(
          (sum, count) =>
            sum + count,
          0
        );


    const totalFailed =
      [...failedPerTenant.values()]
        .reduce(
          (sum, count) =>
            sum + count,
          0
        );


    const totalSkipped =
      results.filter(
        result =>
          result?.skipped === true
      ).length;


    console.log(
      `[EnsureSummary] Done ` +
      `processed=${totalProcessed} ` +
      `skipped=${totalSkipped} ` +
      `failed=${totalFailed}`
    );


    /* ========================================================
       9. Tenant completion logs + notifications
       
       One notification per due Tenant.
    ======================================================== */

    await Promise.allSettled(
      dueTenants.map(
        async ({
          tenantId,
          tenantKey,
          processingDate,
          timezone,
        }) => {

          const processedUsers =
            recalculatedPerTenant
              .get(tenantKey) || 0;

          const failedUsers =
            failedPerTenant
              .get(tenantKey) || 0;


          await Log.create({
            tenantId,
            action:
              'ensure_daily_attendance_summary',
            status:
              failedUsers > 0
                ? 'warning'
                : 'success',

            metadata: {
              recalculatedUsers:
                processedUsers,

              failedUsers,

              processingDate,

              timezone,
            },
          }).catch(() => {});


          await JobNotificationService
            .sendDailyAttendanceSummaryCompleted({
              tenantId,
              processingDate,
              processedUsers,
              timezone,
            })
            .catch(err => {

              console.warn(
                `[EnsureSummary] ` +
                `Completion notification failed ` +
                `for tenant=${tenantKey}:`,
                err?.message ||
                err
              );
            });
        }
      )
    );


  } catch (err) {

    console.error(
      '[EnsureSummary] Job failed:',
      err?.message ||
      err
    );


    await Log.create({
      action:
        'ensure_daily_attendance_summary',
      status: 'error',
      reason:
        err?.message ||
        String(err),
    }).catch(() => {});


    throw err;
  }
};





// // // jobs/ensureDailyAttendanceSummary.job.js
// const User = require('../models/User');
// const Log = require('../models/Log');
// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');

// const getHolidaysMap = require('../helpers/getHolidaysMap');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const JobNotificationService =
//   require('../services/notifications/jobs/jobNotification.service');


// const {
//   normalizeDay,
//   resolveTimezone,
// } = require('../helpers/normalizeDay');

// const {
//   isJobDueNow,
// } = require('../helpers/tenantJobScheduling');

// const {
//   workforceFilter,
// } = require('../helpers/workforce');
// const {
//   getEmploymentPeriods,
//   isInsideEmployment,
// } = require('../helpers/employmentPeriods');

// module.exports = async function ensureDailyAttendanceSummary(job) {
//   try {
//     const now = new Date();

//     console.log(
//       `[EnsureSummary] Job started at ${now.toISOString()}`
//     );

//     const users = await User.find({
//       isActive: true,
//       ...workforceFilter(),
//     })
//       .select(
//   '_id branches workingDaysNames tenantId ' +
//   'employmentHistory employmentStartDate employmentEndedAt ' +
//   'workTimezone'
// )
//       .lean();

//     if (!users.length) {
//       console.log('[EnsureSummary] No active users found');
//       return;
//     }

//     const tenantCache = new Map();
//     const branchCache = new Map();
//     const scheduleCache = new Map();
//     const holidaysCache = new Map();

//     const recalculatedPerTenant = new Map();
//     const dueTenants = new Map();

//     for (const user of users) {
//       const tenantId = user.tenantId;

//       try {
//         const tenantKey = String(tenantId || 'global');

//         /*
//          * ------------------------------------------------------
//          * Tenant cache
//          * ------------------------------------------------------
//          */
//         if (!tenantCache.has(tenantKey)) {
//           const tenant = tenantId
//             ? await Tenant.findById(tenantId)
//                 .select(
//                   'timezone jobSchedulePreferences'
//                 )
//                 .lean()
//             : null;

//           tenantCache.set(tenantKey, tenant);
//         }

//         const tenant = tenantCache.get(tenantKey);

//         /*
//          * ------------------------------------------------------
//          * Scheduling
//          *
//          * Schedule preference belongs to Tenant.
//          * Therefore the configured hour is interpreted using
//          * Tenant timezone.
//          *
//          * If no customization exists:
//          *   original 03:00 UTC behavior is preserved.
//          * ------------------------------------------------------
//          */

//         if (!scheduleCache.has(tenantKey)) {
//           const timezone =
//             tenant?.timezone || 'UTC';

//           const due = isJobDueNow({
//             tenant,
//             jobKey: 'dailyAttendanceSummary',
//             timezone,
//             now,
//           });

//           scheduleCache.set(
//             tenantKey,
//             {
//               due,
//               timezone,
//             }
//           );
//         }

//        const { due } = scheduleCache.get(tenantKey);

//        console.log(
//   `[EnsureSummary][DEBUG] tenant=${tenantKey} due=${due} ` +
//   `timezone=${scheduleCache.get(tenantKey).timezone} ` +
//   `now=${now.toISOString()}`
// );


//        if (!due) {
// console.log(
//     `[EnsureSummary][SKIP] user=${user._id} reason=JOB_NOT_DUE`
//   );
//           continue;
//         }


   

//         /* 
//  * ------------------------------------------------------
//  * Attendance Processing Context
//  *
//  * The job is scheduled and processed at Tenant level.
//  * Tenant timezone determines:
//  *   - execution schedule
//  *   - processing calendar date
//  *   - weekday
//  *   - employment-date evaluation
//  *   - holiday-date normalization
//  *
//  * Branch is used only as a Holiday scope/context.
//  * It must NOT affect the Job execution time or
//  * processing date.
//  * ------------------------------------------------------
//  */

//         const branchId =
//           user.branches?.[0]
//             ? String(user.branches[0])
//             : null;

//         const branchKey = `${tenantKey}:${branchId || 'global'}`;

//         // if (
//         //   branchId &&
//         //   !branchCache.has(branchKey)
//         // ) {
//         //   const branch = await Branch.findById(branchId)
//         //     .select('timezone')
//         //     .lean();

//         //   branchCache.set(branchKey, branch);
//         // }

//         // const branch =
//         //   branchId
//         //     ? branchCache.get(branchKey)
//         //     : null;

//         // const businessTimezone =
//         //   resolveTimezone(
//         //     branch,
//         //     tenant
//         //   );


//         const processingTimezone =
//   tenant?.timezone || 'UTC';

//         /*
//          * ------------------------------------------------------
//          * Previous business day
//          * ------------------------------------------------------
//          */

//         const targetDate = normalizeDay(
//           now,
//           processingTimezone
//           // businessTimezone
//         );

//         targetDate.setUTCDate(
//           targetDate.getUTCDate() - 1
//         );

//         const isoDate =
//           targetDate.toISOString().slice(0, 10);

//          dueTenants.set(tenantKey, {
//   tenantId,
//   processingDate: isoDate,
//   timezone: processingTimezone,
// });

// const weekday =
//   targetDate.toLocaleDateString(
//     'en-US',
//     {
//       weekday: 'long',
//       timeZone: processingTimezone,
//     }
//   );

//         // const weekday =
//         //   targetDate.toLocaleDateString(
//         //     'en-US',
//         //     {
//         //       weekday: 'long',
//         //       timeZone: businessTimezone,
//         //     }
//         //   );



//           /* 
//  * ------------------------------------------------------
//  * Employment period
//  *
//  * لا نعالج الموظف إذا كان خارج فترة التوظيف
//  * في اليوم المطلوب.
//  *
//  * مهم:
//  * - isActive لا علاقة له هنا.
//  * - workforceParticipation لا يكفي هنا.
//  * - currentEmploymentStatus لا نستخدمه وحده.
//  * - employmentHistory هو مصدر الحقيقة التاريخي.
//  * ------------------------------------------------------
//  */

// const employmentPeriods = getEmploymentPeriods(user);
// const employedOnTargetDate =
//   isInsideEmployment(
//     employmentPeriods,
//     targetDate,
//     normalizeDay,
//     processingTimezone
//   );
// // const employedOnTargetDate = isInsideEmployment(
// //   employmentPeriods,
// //   targetDate,
// //   normalizeDay,
// //   businessTimezone
// // );

// if (!employedOnTargetDate) {
//   continue;
// }

//         /*
//          * ------------------------------------------------------
//          * Holidays cache
//          * ------------------------------------------------------
//          */

//         const holidayCacheKey =
//   `${branchKey}:${isoDate}`;

//         if (
//           !holidaysCache.has(
//             holidayCacheKey
//           )
//         ) {
//     const holidays = await getHolidaysMap({
//   startDate: targetDate,
//   endDate: targetDate,
//   branchId: branchId || null,
//   tenantId,
//   timezone: processingTimezone,
// });

//           holidaysCache.set(
//             holidayCacheKey,
//             holidays
//           );
//         }

//         const holidays =
//           holidaysCache.get(
//             holidayCacheKey
//           );

//         /*
//          * ------------------------------------------------------
//          * Working day
//          * ------------------------------------------------------
//          */

//         if (
//           Array.isArray(
//             user.workingDaysNames
//           ) &&
//           !user.workingDaysNames.includes(
//             weekday
//           )
//         ) {
//           continue;
//         }

//         /*
//          * ------------------------------------------------------
//          * Holiday
//          * ------------------------------------------------------
//          */

//         if (
//           holidays?.has(isoDate)
//         ) {
//           continue;
//         }

//         /*
//          * ------------------------------------------------------
//          * Recalculate
//          * ------------------------------------------------------
//          */

//         await recalculateDayForUser(
//           user._id,
//           tenantId,
//           targetDate
//         );

//         const tid =
//           String(tenantId || '');

//         recalculatedPerTenant.set(
//           tid,
//           (
//             recalculatedPerTenant.get(tid) || 0
//           ) + 1
//         );

//       } catch (userErr) {
//         console.error(
//           `[EnsureSummary] Failed for user ${user._id}:`,
//           userErr.message
//         );

//         await Log.create({
//           tenantId,
//           userId: user._id,
//           action:
//             'ensure_daily_attendance_summary',
//           status: 'error',
//           reason: userErr.message,
//         }).catch(() => {});
//       }
//     }

//     const total =
//       [
//         ...recalculatedPerTenant.values(),
//       ].reduce(
//         (a, b) => a + b,
//         0
//       );

//     console.log(
//       `[EnsureSummary] Done, users=${total}`
//     );




//   await Promise.allSettled(
//   [...dueTenants.values()].map(
//     async ({
//       tenantId,
//       processingDate,
//       timezone,
//     }) => {
//       const tid = String(tenantId || '');

//       const count =
//         recalculatedPerTenant.get(tid) || 0;

//       await Log.create({
//         tenantId,
//         action:
//           'ensure_daily_attendance_summary',
//         status: 'success',
//         metadata: {
//           recalculatedUsers: count,
//           processingDate,
//           timezone,
//         },
//       });

//       await JobNotificationService
//         .sendDailyAttendanceSummaryCompleted({
//           tenantId,
//           processingDate,
//           processedUsers: count,
//           timezone,
//         });
//     }
//   )
// );

//   } catch (err) {
//     console.error(
//       '[EnsureSummary] Job failed:',
//       err.message
//     );

//     await Log.create({
//       action:
//         'ensure_daily_attendance_summary',
//       status: 'error',
//       reason: err.message,
//     }).catch(() => {});

//     throw err;
//   }
// };