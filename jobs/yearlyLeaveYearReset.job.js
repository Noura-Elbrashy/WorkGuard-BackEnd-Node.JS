
// /*
// //  * 🧾 Yearly Leave Year Reset (ANNUAL + SICK)
// //  *
// //  * - Creates UserLeaveYear for new year
// //  * - Applies annual carryover
// //  * - Resets sick leave
// //  * - Respects payroll lock
// //  * - Safe to re-run
// //  * - Multi-tenant SaaS — tenantId in every query

// multi-branch users
// → ignore branch policies

// /////////////////////////////
// "leaveYearResetNote1": "Annual and sick leave balances are automatically reset at the beginning of each year based on the employee's timezone, leave policy, and carryover rules.",

// "leaveYearResetNote2": "Approved payroll periods are locked and excluded from automatic yearly leave recalculations.",

// "leaveYearResetNote3": "Existing yearly leave records are skipped automatically to prevent duplicate leave balance generation.",

// "leaveYearResetNote4": "Carryover limits, leave balances, and policy snapshots are preserved for historical and audit purposes."
// "leaveYearResetNote1": "يتم إعادة تعيين أرصدة الإجازات السنوية والمرضية تلقائيًا في بداية كل عام بناءً على المنطقة الزمنية الخاصة بالموظف وسياسة الإجازات وقواعد ترحيل الرصيد.",

// "leaveYearResetNote2": "يتم قفل الفترات المعتمدة من الرواتب واستبعادها من إعادة احتساب أرصدة الإجازات السنوية تلقائيًا.",

// "leaveYearResetNote3": "يتم تجاهل سجلات سنوات الإجازات الموجودة مسبقًا تلقائيًا لمنع إنشاء أرصدة مكررة.",

// "leaveYearResetNote4": "يتم الاحتفاظ بحدود ترحيل الرصيد وأرصدة الإجازات ونسخ السياسات لأغراض السجلات التاريخية والتدقيق."

// */



// //YearlyLeaveYearReset.js
// const mongoose = require('mongoose');
// const User = require('../models/User');
// const UserLeaveYear = require('../models/UserLeaveYear');
// const PayrollRun = require('../models/PayrollRun');
// const Log = require('../models/Log');

// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');
// const { resolveTimezone } = require('../helpers/normalizeDay');
// const { workforceFilter } = require('../helpers/workforce');

// const calculateYearlyLeaveReset = require('../helpers/calculateYearlyAnnualReset');
// const calculateYearlySickReset  = require('../helpers/calculateYearlySickReset');

// const BATCH_SIZE = 20;

// module.exports = async function yearlyLeaveYearResetJob(job) {
//   const now = new Date();

//   console.log(`[LeaveYearReset] Job started`);

//   try {
//     // ✅ بدون session (عشان performance)
//     const users = await User.find({ isActive: true, ...workforceFilter() })
//   .select('_id tenantId branches role')
//   .lean();

//     if (!users.length) {
//       console.log('[LeaveYearReset] No users found');
//       return;
//     }

    
//     const branchTimezoneCache = new Map();

    
//     const results = { success: 0, skipped: 0, errors: 0 };

//     for (let i = 0; i < users.length; i += BATCH_SIZE) {
//       const batch = users.slice(i, i + BATCH_SIZE);

//       await Promise.allSettled(
//         batch.map(async (user) => {
//           const { _id: userId, tenantId } = user;

//           let session;

//           try {
//           //  const branchId = user.branches?.[0]?.toString() || 'global';
// const userBranches = user.branches || [];

// const branchId =
//   userBranches.length === 1
//     ? userBranches[0].toString()
//     : null; 

//     const cacheKey =
//   `${tenantId}:${branchId || 'global'}`;
  
// let tz;

// // if (!branchTimezoneCache.has(branchId || 'global')) 
//   if (!branchTimezoneCache.has(cacheKey)){
//   const [tenant, branch] = await Promise.all([
//     tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
//     branchId
//     // branchId !== 'global'
//       ? Branch.findById(branchId).select('timezone').lean()
//       : null,
//   ]);

//   tz = resolveTimezone(branch, tenant);
//   branchTimezoneCache.set(cacheKey, tz);
// } else {
//   tz = branchTimezoneCache.get(cacheKey);
// }

//             // ✅ cache timezone per tenant
//             // if (!tenantTimezoneCache.has(tenantId)) {
//             //   const [tenant, branch] = await Promise.all([
//             //     tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
//             //     user.branches?.[0]
//             //       ? Branch.findById(user.branches[0]).select('timezone').lean()
//             //       : null,
//             //   ]);

//             //   tz = resolveTimezone(branch, tenant);
//             //   tenantTimezoneCache.set(tenantId, tz);
//             // } else {
//             //   tz = tenantTimezoneCache.get(tenantId);
//             // }

//             // ✅ حساب السنة حسب timezone
//             const parts = new Intl.DateTimeFormat('en-CA', {
//               timeZone: tz,
//               year: 'numeric'
//             }).formatToParts(now);

//             const targetYear = Number(parts.find(p => p.type === 'year').value);

//             // ✅ check payroll locked
//             const payrollLocked = await PayrollRun.exists({
//               tenantId,
//               user: userId,
//               'period.year': targetYear,
//               status: 'approved',
//             });

//             if (payrollLocked) {
//               results.skipped++;
//               return;
//             }

//             // ✅ check existing
//             const exists = await UserLeaveYear.exists({
//               tenantId,
//               user: userId,
//               year: targetYear,
//             });

//             if (exists) {
//               results.skipped++;
//               return;
//             }

//             // ✅ transaction per user
//             session = await mongoose.startSession();
//             session.startTransaction();

//             try {
//               const annualCalc = await calculateYearlyLeaveReset({
//                 user,
//                 targetYear,
//                 session,
//                 tenantId,
//                 timezone: tz,
//                 branchId
//               });

//               const sickCalc = await calculateYearlySickReset({
//                 user,
//                 targetYear,
//                 tenantId,
//                 timezone: tz,
//                 branchId
//               });

//               const yearDoc = new UserLeaveYear({
//                 tenantId,
//                 user: userId,
//                 year: targetYear,

//                 annual: {
//                   total: annualCalc.annual?.total ?? 0,
//                   usedPaid: 0
//                 },

//                 sick: {
//                   total: sickCalc.sick?.total ?? 0,
//                   usedPaid: 0
//                 },

//                 unpaid: {
//                   absentDays: 0,
//                   unpaidLeaveDays: 0
//                 },


                
// policySnapshot: {
//   scope:
//     annualCalc.meta?.policySnapshot?._scope || null,

//   scopeId:
//     annualCalc.meta?.policySnapshot?._scopeId || null,

//   annualDays:
//     annualCalc.meta?.policySnapshot?.annualDays || 0,

//   sickDays:
//     sickCalc.meta?.policySnapshot?.sickDays || 0,

//   carryoverLimit:
//     annualCalc.meta?.policySnapshot?.carryoverLimit || 0,

//   effectiveDate:
//     new Date(
//       Date.UTC(targetYear, 0, 1)
//     ),

//   timezoneSnapshot:
//     annualCalc.meta?.policySnapshot?.timezoneSnapshot || null,

//   source:
//     'YearlyReset'
// },




//                 effectiveFrom: new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0)),
//                 effectiveTo:   new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999)),

//                 generatedFrom: 'system',
//                 lastCalculatedAt: now,
//               });

//               await yearDoc.save({ session });

//               await session.commitTransaction();
//               results.success++;

//             } catch (err) {
//               await session.abortTransaction();
//               throw err;
//             } finally {
//               session.endSession();
//             }

//           } catch (err) {
//             results.errors++;

//             console.error(`[LeaveYearReset] Failed for user ${userId}:`, err.message);

//             Log.create({
//               tenantId,
//               userId,
//               action: 'yearlyLeaveYearReset',
//               status: 'error',
//               reason: err.message,
//               metadata: { userId: String(userId) },
//             }).catch(() => {});
//           }
//         })
//       );
//     }

//     await Log.create({
//       tenantId: null,
//       action: 'yearlyLeaveYearReset',
//       status: 'success',
//       reason: 'Yearly leave reset completed',
//       metadata: results,
//     }).catch(() => {});

//     console.log(
//       `[LeaveYearReset] Done — success=${results.success} skipped=${results.skipped} errors=${results.errors}`
//     );

//   } catch (err) {
//     console.error('[LeaveYearReset] Job failed:', err);
//     throw err;
//   }
// };




// jobs/yearlyLeaveYearReset.job.js

const mongoose = require('mongoose');

const User = require('../models/User');
const UserLeaveYear = require('../models/UserLeaveYear');
const PayrollRun = require('../models/PayrollRun');
const Log = require('../models/Log');

const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');

const {
  resolveTimezone,
} = require('../helpers/normalizeDay');

const {
  workforceFilter,
} = require('../helpers/workforce');

const {
  isJobDueNow,
  isCustomized,
} = require('../helpers/tenantJobScheduling');

const JobNotificationService =
  require('../services/notifications/jobs/jobNotification.service');

const calculateYearlyLeaveReset =
  require('../helpers/calculateYearlyAnnualReset');

const calculateYearlySickReset =
  require('../helpers/calculateYearlySickReset');


/* ============================================================
   Configuration
============================================================ */

const BATCH_SIZE = 20;


/* ============================================================
   Date Helpers
============================================================ */

/**
 * Returns the current calendar year in the supplied timezone.
 *
 * This is intentionally timezone-aware.
 *
 * We must NOT use:
 *   new Date().getUTCFullYear()
 *
 * because a Tenant can already be in the next calendar year
 * while UTC is still in the previous year.
 */
function getYearInTimezone(
  timezone,
  now
) {
  const parts =
    new Intl.DateTimeFormat(
      'en-US',
      {
        timeZone: timezone,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }
    ).formatToParts(now);

  const yearPart =
    parts.find(
      (part) =>
        part.type === 'year'
    );

  return Number(
    yearPart?.value
  );
}


/**
 * Determines whether the Tenant is currently on
 * January 1 according to its timezone.
 */
function isFirstDayOfYear(
  timezone,
  now
) {
  const parts =
    new Intl.DateTimeFormat(
      'en-US',
      {
        timeZone: timezone,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
      }
    ).formatToParts(now);

  const month =
    Number(
      parts.find(
        (part) =>
          part.type === 'month'
      )?.value
    );

  const day =
    Number(
      parts.find(
        (part) =>
          part.type === 'day'
      )?.value
    );

  return (
    month === 1 &&
    day === 1
  );
}


/* ============================================================
   Main Job
============================================================ */

module.exports =
  async function yearlyLeaveYearResetJob(job) {

    /**
     * One immutable timestamp for the whole execution.
     *
     * This avoids tiny differences between users/batches.
     */
    const now = new Date();

    console.log(
      `[LeaveYearReset] Job started at ${now.toISOString()}`
    );


    try {

      /* ======================================================
         Load Active Users
      ====================================================== */

      const users =
        await User.find({
          // isActive: true,
          ...workforceFilter(),
        })
          .select(
            '_id tenantId branches role'
          )
          .lean();


      if (!users.length) {
        console.log(
          '[LeaveYearReset] No users found'
        );

        return;
      }


      /* ======================================================
         Preload Tenants
         
         PERFORMANCE:
         Never query Tenant once per user.

         Instead:
           unique tenant IDs
             ↓
           one query
             ↓
           Map
      ====================================================== */

      const tenantIds = [
        ...new Set(
          users
            .map((user) =>
              user.tenantId
                ? String(user.tenantId)
                : null
            )
            .filter(Boolean)
        ),
      ];


      const tenants =
        tenantIds.length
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


      const tenantMap =
        new Map(
          tenants.map(
            (tenant) => [
              String(
                tenant._id
              ),
              tenant,
            ]
          )
        );


      /* ======================================================
         Caches
      ====================================================== */

      /**
       * Branch timezone cache.
       *
       * Key:
       *   tenantId:branchId
       *
       * Value:
       *   resolved timezone
       */
      const branchTimezoneCache =
        new Map();


      /**
       * Tenant scheduling cache.
       *
       * The scheduling decision is identical for every user
       * belonging to the same Tenant during this execution.
       */
      const tenantScheduleCache =
        new Map();


      /* ======================================================
         Results
      ====================================================== */

    const results = {
  success: 0,
  skipped: 0,
  errors: 0,
};

const successPerTenant = new Map();


      /* ======================================================
         Process Users In Batches
      ====================================================== */

      for (
        let i = 0;
        i < users.length;
        i += BATCH_SIZE
      ) {

        const batch =
          users.slice(
            i,
            i + BATCH_SIZE
          );


        await Promise.allSettled(
          batch.map(
            async (user) => {

              const {
                _id: userId,
                tenantId,
              } = user;


              let session = null;


              try {

                /* ==========================================
                   Tenant Context
                ========================================== */

                const tenantKey =
                  String(
                    tenantId ||
                    'global'
                  );


                const tenant =
                  tenantMap.get(
                    tenantKey
                  ) || null;


                /**
                 * Tenant timezone is the fallback timezone.
                 *
                 * Branch timezone is still used for the actual
                 * Leave calculation when the branch context
                 * exists.
                 */
                const tenantTimezone =
                  tenant?.timezone ||
                  'UTC';


                /* ==========================================
                   Scheduling Decision
                   
                   CUSTOM:
                     configured hour in Tenant timezone

                   LEGACY:
                     original Production schedule:
                     00:00 UTC
                ========================================== */

                if (
                  !tenantScheduleCache.has(
                    tenantKey
                  )
                ) {

                  const due =
                    isJobDueNow({
                      tenant,
                      jobKey:
                        'yearlyLeaveReset',
                      timezone:
                        tenantTimezone,
                      now,
                    });


                  tenantScheduleCache.set(
                    tenantKey,
                    due
                  );
                }


                /**
                 * If the configured/legacy execution hour
                 * has not arrived, do nothing for this Tenant.
                 */
                if (
                  !tenantScheduleCache.get(
                    tenantKey
                  )
                ) {

                  results.skipped++;

                  return;
                }


                /* ==========================================
                   Determine Local Calendar Day
                ========================================== */

                /**
                 * Customized Tenants:
                 *
                 * They can execute on their local January 1.
                 *
                 * Legacy Tenants:
                 *
                 * Their schedule is still UTC January 1,
                 * so we intentionally use UTC for the
                 * calendar-day gate.
                 */
             const customized = isCustomized(
  tenant,
  'yearlyLeaveReset'
);

const scheduleTimezone = customized
  ? tenantTimezone
  : 'UTC';


                if (
                  !isFirstDayOfYear(
                    scheduleTimezone,
                    now
                  )
                ) {

                  results.skipped++;

                  return;
                }


                /* ==========================================
                   Determine Target Year
                ========================================== */

                const targetYear =
                  getYearInTimezone(
                    scheduleTimezone,
                    now
                  );


                /* ==========================================
                   Branch Context
                ========================================== */

                // const userBranches =
                //   Array.isArray(
                //     user.branches
                //   )
                //     ? user.branches
                //     : [];


                // /**
                //  * Existing business rule:
                //  *
                //  * Exactly one branch
                //  * → use that branch.
                //  *
                //  * Multiple branches
                //  * → no single branch-specific timezone.
                //  */
                // const branchId =
                //   userBranches.length === 1
                //     ? String(
                //         userBranches[0]
                //       )
                //     : null;


                // const branchCacheKey =
                //   `${tenantKey}:${
                //     branchId ||
                //     'global'
                //   }`;


                // let tz;


                // /* ==========================================
                //    Resolve Business Timezone
                // ========================================== */

                // if (
                //   !branchTimezoneCache.has(
                //     branchCacheKey
                //   )
                // ) {

                //   const branchPromise =
                //     branchId
                //       ? Branch.findById(
                //           branchId
                //         )
                //           .select(
                //             'timezone'
                //           )
                //           .lean()
                //       : null;


                //   const [
                //     branch,
                //   ] =
                //     await Promise.all([
                //       branchPromise,
                //     ]);


                //   tz =
                //     resolveTimezone(
                //       branch,
                //       tenant
                //     );


                //   branchTimezoneCache.set(
                //     branchCacheKey,
                //     tz
                //   );

                // } else {

                //   tz =
                //     branchTimezoneCache.get(
                //       branchCacheKey
                //     );
                // }

/* ==========================================
   Processing Timezone
   ==========================================

   Yearly leave reset is a Tenant-level job.

   The Tenant timezone is the single source of truth
   for:
   - when the new leave year starts
   - which calendar year is being generated
   - timezone passed to leave-policy calculations

   Branch timezone must NOT affect the reset timing.
*/
const tz = tenantTimezone;
                /* ==========================================
                   Payroll Lock Check
                ========================================== */

                const payrollLocked =
                  await PayrollRun.exists({
                    tenantId,
                    user: userId,
                    'period.year':
                      targetYear,
                    status: 'approved',
                  });


                if (
                  payrollLocked
                ) {

                  results.skipped++;

                  return;
                }


                /* ==========================================
                   Existing Leave-Year Check
                ========================================== */

                const exists =
                  await UserLeaveYear.exists({
                    tenantId,
                    user: userId,
                    year: targetYear,
                  });


                if (exists) {

                  results.skipped++;

                  return;
                }


                /* ==========================================
                   Transaction
                ========================================== */

                session =
                  await mongoose.startSession();

                session.startTransaction();


                try {

                  /* ========================================
                     Annual Leave Calculation
                  ======================================== */
const userBranches = Array.isArray(user.branches) ? user.branches : [];
const branchId = userBranches.length === 1 ? String(userBranches[0]) : null;



                  const annualCalc =
                    await calculateYearlyLeaveReset({
                      user,
                      targetYear,
                      session,
                      tenantId,
                      timezone: tz,
                      branchId,
                    });


                  /* ========================================
                     Sick Leave Calculation
                  ======================================== */

                  const sickCalc =
                    await calculateYearlySickReset({
                      user,
                      targetYear,
                      tenantId,
                      timezone: tz,
                      branchId,
                    });


                  /* ========================================
                     Create Leave Year
                  ======================================== */

                  const yearDoc =
                    new UserLeaveYear({

                      tenantId,

                      user:
                        userId,

                      year:
                        targetYear,


                      annual: {
                        total:
                          annualCalc
                            .annual
                            ?.total ??
                          0,

                        usedPaid:
                          0,
                      },


                      sick: {
                        total:
                          sickCalc
                            .sick
                            ?.total ??
                          0,

                        usedPaid:
                          0,
                      },


                      unpaid: {
                        absentDays:
                          0,

                        unpaidLeaveDays:
                          0,
                      },


                      /* ==================================
                         Policy Snapshot
                      ================================== */

                      policySnapshot: {

                        scope:
                          annualCalc
                            .meta
                            ?.policySnapshot
                            ?._scope ||
                          null,

                        scopeId:
                          annualCalc
                            .meta
                            ?.policySnapshot
                            ?._scopeId ||
                          null,

                        annualDays:
                          annualCalc
                            .meta
                            ?.policySnapshot
                            ?.annualDays ||
                          0,

                        sickDays:
                          sickCalc
                            .meta
                            ?.policySnapshot
                            ?.sickDays ||
                          0,

                        carryoverLimit:
                          annualCalc
                            .meta
                            ?.policySnapshot
                            ?.carryoverLimit ||
                          0,

                        /**
                         * Calendar dates remain represented
                         * consistently as UTC dates in storage.
                         */
                        effectiveDate:
                          new Date(
                            Date.UTC(
                              targetYear,
                              0,
                              1
                            )
                          ),

                        timezoneSnapshot:
                          annualCalc
                            .meta
                            ?.policySnapshot
                            ?.timezoneSnapshot ||
                          null,

                        source:
                          'YearlyReset',
                      },


                      effectiveFrom:
                        new Date(
                          Date.UTC(
                            targetYear,
                            0,
                            1,
                            0,
                            0,
                            0,
                            0
                          )
                        ),


                      effectiveTo:
                        new Date(
                          Date.UTC(
                            targetYear,
                            11,
                            31,
                            23,
                            59,
                            59,
                            999
                          )
                        ),


                      generatedFrom:
                        'system',


                      lastCalculatedAt:
                        now,
                    });


                  await yearDoc.save({
                    session,
                  });


                  await session.commitTransaction();

results.success++;

const tenantKey = String(tenantId);

successPerTenant.set(
  tenantKey,
  (successPerTenant.get(tenantKey) || 0) + 1
);


                } catch (err) {

                  if (
                    session.inTransaction()
                  ) {
                    await session.abortTransaction();
                  }

                  throw err;

                } finally {

                  await session.endSession();

                  session = null;
                }


              } catch (err) {

                results.errors++;


                console.error(
                  `[LeaveYearReset] Failed for user ${userId}:`,
                  err?.message ||
                    err
                );


    

                await Log.create({
                  tenantId,

                  userId,

                  action:
                    'yearlyLeaveYearReset',

                  status:
                    'error',

                  reason:
                    err?.message ||
                    'Unknown error',

                  metadata: {
                    userId:
                      String(
                        userId
                      ),

                    executedAt:
                      now,
                  },
                }).catch(
                  () => {}
                );
              }
            }
          )
        );
      }


      /* ======================================================
         Global Completion Log
      ====================================================== */

      await Log.create({

        tenantId:
          null,

        action:
          'yearlyLeaveYearReset',

        status:
          'success',

        reason:
          'Yearly leave reset job completed',

        metadata: {
          ...results,

          totalUsers:
            users.length,

          processedTenants:
            tenantIds.length,

          executedAt:
            now,
        },

      }).catch(
        () => {}
      );

            // ============================================================
// Completion Notifications
// ============================================================

// await Promise.allSettled(
//   tenantIds.map(async (tenantId) => {
//     const tenant = tenantMap.get(String(tenantId));

//     const timezone =
//       tenant?.timezone || 'UTC';

//     const targetYear =
//       getYearInTimezone(timezone, now);

//     await JobNotificationService
//       .sendYearlyLeaveResetCompleted({
//         tenantId,
//         year: targetYear,
//         processedUsers: results.success,
//         timezone,
//       });
//   })
// );

await Promise.allSettled(
  tenantIds.map(async (tenantId) => {
    const tenantKey = String(tenantId);

    const tenant = tenantMap.get(tenantKey);

    const timezone =
      tenant?.timezone || 'UTC';

    const year =
      getYearInTimezone(timezone, now);

    const processedUsers =
      successPerTenant.get(tenantKey) || 0;

    await JobNotificationService
      .sendYearlyLeaveResetCompleted({
        tenantId,
        year,
        processedUsers,
        timezone,
      });
  })
);
      console.log(
        `[LeaveYearReset] Done — ` +
        `success=${results.success} ` +
        `skipped=${results.skipped} ` +
        `errors=${results.errors} ` +
        `tenants=${tenantIds.length}`
      );


    } catch (err) {

      console.error(
        '[LeaveYearReset] Job failed:',
        err?.message ||
          err
      );

      throw err;
    }
  };