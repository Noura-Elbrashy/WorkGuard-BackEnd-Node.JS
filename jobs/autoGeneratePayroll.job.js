 // jobs/autoGeneratePayroll.job.js
 // ✅ بيشتغل كل يوم — لو النهارده آخر يوم في الشهر يـ generate payroll لكل الشركات
// ✅ skip الموظفين اللي عندهم draft أو approved موجود
// ✅ tenantId من كل user




/*
لو الـ Payroll اتعمل Manual لموظف قبل الـ Job

الجوب هتعمل Skip ومش هتحسبه تاني.
*/
const mongoose = require('mongoose');

const User = require('../models/User');
const Tenant = require('../models/Tenant');
const PayrollRun = require('../models/PayrollRun');
const Log = require('../models/Log');

const { workforceFilter } = require('../helpers/workforce');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const {
  isInsideEmploymentMonth,
} = require('../helpers/employmentPeriods');

const {
  normalizeDay,
} = require('../helpers/normalizeDay');

const { buildPayrollRunDoc }   = require('../helpers/payroll/buildPayrollRunDoc');
const { loadAllowanceContext } = require('../helpers/allowances/allowanceContext');

const {
  isJobDueNow,
} = require('../helpers/tenantJobScheduling');



const JobNotificationService =
  require('../services/notifications/jobs/jobNotification.service');
  
const BATCH_SIZE = 20;
const MAX_RETRIES = 2;


/* ============================================================
   Date / Timezone Helpers
============================================================ */

/**
 * Returns the current calendar date components in a timezone.
 *
 * Example:
 * Tokyo may already be on August 1 while New York is still July 31.
 */
function getYearMonthInTimezone(timezone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);

  const get = (type) =>
    Number(
      parts.find((part) => part.type === type)?.value
    );

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
  };
}


/**
 * Returns the previous calendar month according to
 * the supplied timezone.
 *
 * Example:
 * Tenant timezone = America/New_York
 * Local date = 2026-08-01
 * Result = 2026/07
 */
function getPreviousMonthInTimezone(
  timezone,
  now = new Date()
) {
  const {
    year,
    month,
  } = getYearMonthInTimezone(
    timezone,
    now
  );

  if (month === 1) {
    return {
      year: year - 1,
      month: 12,
    };
  }

  return {
    year,
    month: month - 1,
  };
}


/**
 * Determines whether the current local calendar day
 * is the first day of the month.
 */
function isFirstDayOfMonth(
  timezone,
  now = new Date()
) {
  return (
    getYearMonthInTimezone(
      timezone,
      now
    ).day === 1
  );
}


/* ============================================================
   Payroll Calculation Retry
============================================================ */

/**
 * Retries payroll calculation when the calculation layer
 * temporarily fails.
 *
 * Important:
 * The retry is only around the calculation itself.
 * Database transaction handling remains outside this function.
 */
async function generateWithRetry(
  userId,
  tenantId,
  year,
  month,
  allowanceCtx,
  retries = MAX_RETRIES
) {
  for (
    let attempt = 1;
    attempt <= retries;
    attempt++
  ) {
    try {
      return await calcPayrollForUser(
        userId,
        tenantId,
        year,
        month,
         null,
       { allowanceCtx }
      );
    } catch (err) {
      if (attempt === retries) {
        throw err;
      }

      await new Promise((resolve) =>
        setTimeout(
          resolve,
          500 * attempt
        )
      );
    }
  }
}


/* ============================================================
   Main Job
============================================================ */

module.exports = async function autoGeneratePayrollJob(job) {
  /**
   * IMPORTANT:
   * Capture one timestamp for the entire job execution.
   *
   * This prevents different users/batches from being evaluated
   * against slightly different moments.
   */
  const now = new Date();

  const allowanceCtxCache = new Map();
const getAllowanceCtx = (tenantId, year, month) => {
  const k = `${tenantId}|${year}|${month}`;
  if (!allowanceCtxCache.has(k)) {
    allowanceCtxCache.set(k,
      loadAllowanceContext({ tenantId, year, month })
        .catch((e) => { allowanceCtxCache.delete(k); throw e; }));
  }
  return allowanceCtxCache.get(k);
};

  console.log(
    `[AutoPayroll] Job started at ${now.toISOString()}`
  );


  /* ==========================================================
     Load Active Users
  ========================================================== */

  
  const users = await User.find({
    // isActive: true,
    // currentEmploymentStatus: 'active',
    ...workforceFilter(),
  })
    .select(
      [
        '_id',
        'tenantId',
        'name',
        'email',
        'phone',
        'role',
        'salary',
        'currency',
        'workTimezone',
        'allowedTransitMinutes',
        'workStartTime',
        'workEndTime',
        'workingDaysNames',
        'workingHoursPerDay',
        'requiredWorkingDays',
        'isNightShift',
        'employmentStartDate',
        'employmentHistory',
        'branches',
        'departments',
        'adminScope',
      ].join(' ')
    )
    .populate('branches', 'name')
    .populate('departments', 'name')
    .lean();


  if (!users.length) {
    console.log(
      '[AutoPayroll] No eligible users found'
    );

    return;
  }


  console.log(
    `[AutoPayroll] Processing ${users.length} users`
  );


  /* ==========================================================
     Result Counters
  ========================================================== */

  const results = {
    generated: 0,
    skipped: 0,
    errors: 0,
  };
const tenantResults = new Map();

  /* ==========================================================
     Preload Tenants
     
     PERFORMANCE:
     Do NOT query Tenant once per user.

     Instead:
       users
          ↓
       unique tenant IDs
          ↓
       one Mongo query
          ↓
       Map<tenantId, tenant>
  ========================================================== */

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


  const tenants = tenantIds.length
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


  const tenantMap = new Map(
    tenants.map((tenant) => [
      String(tenant._id),
      tenant,
    ])
  );


  /* ==========================================================
     Cache Tenant Scheduling Decisions
     
     The decision is the same for every employee belonging
     to the same Tenant during this job execution.
  ========================================================== */

  const tenantScheduleCache = new Map();

const dueTenants = new Map();
  /* ==========================================================
     Process Users In Batches
  ========================================================== */

  for (
    let i = 0;
    i < users.length;
    i += BATCH_SIZE
  ) {
    const batch = users.slice(
      i,
      i + BATCH_SIZE
    );


    await Promise.allSettled(
      batch.map(async (user) => {
        const {
          _id: userId,
          tenantId,
        } = user;


         const tenantKey = String(
            tenantId || 'global'
          );

        let year;
        let month;


        try {
          /* ==================================================
             Tenant Context
          ================================================== */

         

          const tenant = tenantMap.get(
            tenantKey
          ) || null;


          /**
           * Tenant timezone is used for:
           *
           * 1. Custom job scheduling
           * 2. First-day-of-month calculation
           * 3. Payroll period calculation
           *
           * Legacy tenants still use UTC scheduling,
           * but their Tenant timezone remains relevant for
           * the first-day and payroll-period business rules.
           */
          const timezone =
            tenant?.timezone || 'UTC';


          /* ==================================================
             Determine Whether This Tenant Is Due
             
             CUSTOM TENANT:
               configured hour → Tenant local time

             LEGACY TENANT:
               original Production schedule → UTC
          ================================================== */

         if (!tenantScheduleCache.has(tenantKey)) {
  const due = isJobDueNow({
    tenant,
    jobKey: 'autoPayroll',
    timezone,
    now,
  });

  tenantScheduleCache.set(
    tenantKey,
    due
  );
}

if (!tenantScheduleCache.get(tenantKey)) {
  results.skipped++;
  return;
}



          /* ==================================================
             First Day Of Month
             
             Payroll is generated only on the first calendar
             day according to the Tenant timezone.
          ================================================== */

          if (
            !isFirstDayOfMonth(
              timezone,
              now
            )
          ) {
            results.skipped++;
            return;
          }

if (!tenantResults.has(tenantKey)) {
  tenantResults.set(tenantKey, {
    generated: 0,
    skipped: 0,
    errors: 0,
    advancesInDrafts: 0,   // عدد الـ drafts اللي فيها قسط سلف
  advancesTotal: 0,  
  });
}

          const {
  year: payrollYear,
  month: payrollMonth,
} = getPreviousMonthInTimezone(
  timezone,
  now
);

const processingPeriod = `${payrollYear}-${String(
  payrollMonth
).padStart(2, '0')}`;

dueTenants.set(tenantKey, {
  tenantId,
  timezone,
  processingPeriod,
});

          /* ==================================================
             Determine Payroll Period
             
             IMPORTANT:
             Never use server UTC month/year here.

             The payroll period must correspond to the
             previous calendar month in the Tenant timezone.
          ================================================== */

          // ({
          //   year,
          //   month,
          // } = getPreviousMonthInTimezone(
          //   timezone,
          //   now
          // ));

year = payrollYear;
month = payrollMonth;


/* ==================================================
   Employment Period Eligibility

   Payroll is calculated if the employee was employed
   during any part of the payroll month.

   Do NOT use:
   - currentEmploymentStatus
   - isActive

   employmentHistory is the historical source of truth.
================================================== */

const employedDuringPayrollMonth =
  isInsideEmploymentMonth(
    user,
    year,
    month,
    normalizeDay,
    timezone
  );

if (!employedDuringPayrollMonth) {
  results.skipped++;
  tenantResults.get(tenantKey).skipped++;
  return;
}

          /* ==================================================
             Prevent Duplicate Payroll
             
             This is an early optimization.

             The database unique index remains the final
             protection against concurrent duplicate creation.
          ================================================== */

          const existing =
            await PayrollRun.exists({
              tenantId,
              user: userId,
              'period.year': year,
              'period.month': month,
            });


          if (existing) {
            results.skipped++;
            tenantResults.get(tenantKey).skipped++;

            return;
          }


          /* ==================================================
             Transaction
          ================================================== */

          const session =
            await mongoose.startSession();


          try {
            session.startTransaction();


            /* =================================================
               Calculate Payroll
            ================================================= */

            // const payroll =
            //   await generateWithRetry(
            //     userId,
            //     tenantId,
            //     year,
            //     month
            //   );


            /* =================================================
               Employee Snapshot
               
               Snapshot the employee information used by
               this payroll run for auditability.
            ================================================= */

            // const employeeSnapshot = {
            //   name: user.name,
            //   email: user.email,
            //   phone: user.phone,
            //   role: user.role,

            //   salary:
            //     payroll.baseSalary,
            //  workTimezone: user.workTimezone || null,
            // allowedTransitMinutes: user.allowedTransitMinutes ?? null,
            //   workStartTime:
            //     user.workStartTime,

            //   workEndTime:
            //     user.workEndTime,

            //   workingDaysNames:
            //     user.workingDaysNames,

            //   workingHoursPerDay:
            //     user.workingHoursPerDay,

            //   requiredWorkingDays:
            //     user.requiredWorkingDays,

            //   isNightShift:
            //     user.isNightShift,

            //   employmentStartDate:
            //     user.employmentStartDate,

            //   employmentHistory:
            //     user.employmentHistory,

            //   branches:
            //     (user.branches || []).map(
            //       (branch) => ({
            //         _id:
            //           branch._id ||
            //           branch,

            //         name:
            //           branch.name ||
            //           null,
            //       })
            //     ),

            //   departments:
            //     (user.departments || []).map(
            //       (department) => ({
            //         _id:
            //           department._id,

            //         name:
            //           department.name,
            //       })
            //     ),

            //   adminScope:
            //     user.adminScope,
            // };

const allowanceCtx = await getAllowanceCtx(tenantId, year, month);
const payroll = await generateWithRetry(userId, tenantId, year, month, allowanceCtx);


            /* =================================================
               Create Payroll Run
               
               The unique compound index on:
               tenantId + user + period.year + period.month

               remains the final duplicate-safety mechanism.
            ================================================= */

//             await PayrollRun.create(
//               [
//                 {
//                   tenantId,
//                   user: userId,

//                   period: {
//                     year,
//                     month,
//                   },

//                   baseSalary:
//                     payroll.baseSalary,

//                   dailySalary:
//                     payroll.dailySalary,

//                   hourlySalary:
//                     payroll.hourlySalary,

//                   expectedWorkingDays:
//                     payroll.expectedWorkingDays,

//                   actualWorkingDays:
//                     payroll.actualWorkingDays,

//                   deductions:
//                     payroll.deductions,

//                   overtime:
//                     payroll.overtime,

//                   bonus:
//                     payroll.bonus,
//                  advances:
//                     payroll.advances, 
//                   netSalary:
//                     payroll.netSalary,


//                   /* =========================================
//                      Audit-safe salary baseline
//                   ========================================= */

//                   netSalaryBeforeAdjustment:
//                     payroll.netSalary,

//                   manualAdjustment: {
//                     amount: 0,
//                     reason: null,
//                     appliedBy: null,
//                     appliedAt: null,
//                   },


//                   details:
//                     payroll.details,

//                   policyTimeline:
//                     payroll.audit?.policies ||
//                     [],

//                   audit: {
//   source:
//     payroll.audit?.source || null,

//   daily:
//     payroll.audit?.daily || [],

//   policies:
//     payroll.audit?.policies || [],
// },


//                   employeeSnapshot,


//                   generatedAt: now,
//                   timezone,
//                   generatedFrom:
//                     'system',
//                 },
//               ],
//               {
//                 session,
//               }
//             );

await PayrollRun.create([buildPayrollRunDoc({
  tenantId, userId, year, month, payroll, user,
  policies: payroll.audit?.policies || [],
  timezone, generatedAt: now,
})], { session });

            await session.commitTransaction();

            results.generated++;

const tr = tenantResults.get(tenantKey);
tr.generated++;

// أي run فيه بند سلف (حتى لو اتخصم صفر لأن الراتب ما كفاش) محتاج مراجعة
if (payroll.advances?.breakdown?.length) {
  tr.advancesInDrafts++;
  tr.advancesTotal += Number(payroll.advances.total) || 0;
}
            // tenantResults.get(tenantKey).generated++;

          } catch (err) {
            /**
             * Abort only if the transaction is still active.
             */
            if (
              session.inTransaction()
            ) {
              await session.abortTransaction();
            }

            throw err;
          } finally {
            await session.endSession();
          }


        } catch (err) {
         results.errors++;

if (tenantResults.has(tenantKey)) {
  tenantResults.get(tenantKey).errors++;
}


          console.error(
            `[AutoPayroll] Failed for user ${userId}:`,
            err.message
          );


          /* ==================================================
             Per-user Error Log
          ================================================== */

          await Log.create({
            tenantId,

            action:
              'auto_generate_payroll',

            status:
              'error',

            reason:
              err.message,

            metadata: {
              userId:
                String(userId),

              year,
              month,
            },
          }).catch(() => {});
        }
      })
    );
  }



  //notification
await Promise.allSettled(
  [...dueTenants.values()].map(
    async ({
      tenantId,
      timezone,
      processingPeriod,
    }) => {
      const tenantKey = String(tenantId);

      const tenantResult =
        tenantResults.get(tenantKey) || {
          generated: 0,
          skipped: 0,
          errors: 0,
        };

        await JobNotificationService.sendAutoPayrollCompleted({
  tenantId,
  processingPeriod,
  processedUsers: tenantResult.generated + tenantResult.skipped,
  generated: tenantResult.generated,
  skipped: tenantResult.skipped,
  advancesInDrafts: tenantResult.advancesInDrafts ?? 0,
  advancesTotal: Number((tenantResult.advancesTotal ?? 0).toFixed(2)),
  timezone,
});

//      await JobNotificationService.sendAutoPayrollCompleted({
//   tenantId,
//   processingPeriod,
//   processedUsers:
//     tenantResult.generated +
//     tenantResult.skipped,
//   generated: tenantResult.generated,
//   skipped: tenantResult.skipped,
//   timezone,
// });
    }
  )
);
  /* ==========================================================
     Global Job Completion Log
     
     Do NOT reference year/month here because different
     Tenants can legitimately be processing different
     previous calendar months during the same UTC execution.
  ========================================================== */

  await Log.create({
    tenantId: null,

    action:
      'auto_generate_payroll',

    status:
      'success',

    reason:
      'Auto payroll job completed',

    metadata: {
      ...results,

      totalUsers:
        users.length,

      processedTenants:
        tenantIds.length,

      executedAt:
        now,
    },
  }).catch(() => {});


  console.log(
    `[AutoPayroll] Done — ` +
    `generated=${results.generated} ` +
    `skipped=${results.skipped} ` +
    `errors=${results.errors} ` +
    `tenants=${tenantIds.length}`
  );
};