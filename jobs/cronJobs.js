


// jobs/cronJobs.js

const cron = require('node-cron');
const overtimePendingDigestJob = require('./overtimePendingDigest.job');
const subscriptionLifecycleJob = require('./subscriptionLifecycle.job');
const closeOpenAttendancesJob = require('./closeOpenAttendances');
const ensureDailyAttendanceSummaryJob = require('./ensureDailyAttendanceSummary.job');
const yearlyLeaveYearReset = require('./yearlyLeaveYearReset.job');
const autoGeneratePayrollJob = require('./autoGeneratePayroll.job');
const archiveExpiredHolidaysJob = require('./archiveExpiredHolidays.job');
const processActivationEmailQueue = require('./processActivationEmailQueue.job');
const retryBulkImportBilling = require('./retryBulkImportBilling.job');

const L = require('../helpers/storage/attachmentLifecycle');
const safe = (name, fn) => async () => { try { const n = await fn(); if (n) console.log(`[attachments:${name}]`, n); } catch (e) { console.error(`[attachments:${name}]`, e.message); } };

cron.schedule('*/30 * * * *', safe('cleanupPending', L.cleanupPending));
cron.schedule('15 3 * * *',  safe('markExpired',     L.markExpired));
cron.schedule('45 3 * * *',  safe('purgeDue',        L.purgeDue));
cron.schedule('30 4 * * 0',  safe('reconcile',       L.reconcileUsage));

/* ============================================================
   Cron State
============================================================ */

const tasks = [];

let cronStarted = false;


/* ============================================================
   Generic Job Runner
============================================================ */

/**
 * Centralized cron execution wrapper.
 *
 * Responsibilities:
 * - consistent logging
 * - centralized error handling
 * - prevents one failed job from affecting other cron jobs
 */
async function runJob(name, fn) {
  console.log(`[Cron] Starting: ${name}`);

  try {
    await fn({});

    console.log(`[Cron] Done: ${name}`);
  } catch (err) {
    console.error(
      `[Cron Error] ${name} failed:`,
      err?.message || err
    );
  }
}


/* ============================================================
   startCron
============================================================ */

async function startCron() {
  /**
   * Prevent accidental duplicate cron registration.
   *
   * This is important if startCron() is accidentally called
   * more than once during application startup/reload.
   */
  if (cronStarted) {
    console.warn('[Cron] Cron jobs already started — skipping duplicate registration.');
    return;
  }

  cronStarted = true;


  /* ==========================================================
     1. CLOSE OPEN ATTENDANCES
     
     GLOBAL / HOURLY
     
     No Tenant-specific scheduling is required.

     The job itself evaluates each attendance record using
     its relevant timezone/business rules.
  ========================================================== */

  tasks.push(
    cron.schedule(
     '0 * * * *', //Every hour
      () => {
        runJob(
          'closeOpenAttendances',
          closeOpenAttendancesJob
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );


  /* ==========================================================
     2. DAILY ATTENDANCE SUMMARY
     
     TENANT-AWARE
     
     Dispatcher runs every hour.

     The job itself decides:

     Customized Tenant:
       configured hour in Tenant timezone

     Legacy Tenant:
       original Production schedule = 03:00 UTC
  ========================================================== */

  tasks.push(
    cron.schedule(
      '0 * * * *',
      () => {
        runJob(
          'ensureDailyAttendanceSummary',
          ensureDailyAttendanceSummaryJob
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );

  /* ==========================================================
     3. YEARLY LEAVE YEAR RESET
     
     TENANT-AWARE
     
     We intentionally run the dispatcher on:
     
       December 31
       January 1
       January 2
     
     every hour.

     WHY?

     January 1 in a Tenant timezone does not necessarily
     correspond exactly to January 1 in UTC.

     Example:
       Pacific/Auckland can enter January 1 while UTC is
       still December 31.

     Example:
       America/Los_Angeles can still be January 1 while
       UTC has already become January 2.

     The actual Job MUST perform the final:
       - January 1 local-date check
       - configured-hour check
       - legacy UTC check

     Therefore this cron is only a safe dispatcher window.
  ========================================================== */

  tasks.push(
    cron.schedule(
      '0 * 31 12 *',
      () => {
        runJob(
          'yearlyLeaveYearReset',
          yearlyLeaveYearReset
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );

  tasks.push(
    cron.schedule(
      '0 * 1 1 *',
      () => {
        runJob(
          'yearlyLeaveYearReset',
          yearlyLeaveYearReset
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );

  tasks.push(
    cron.schedule(
      '0 * 2 1 *',
      () => {
        runJob(
          'yearlyLeaveYearReset',
          yearlyLeaveYearReset
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );


  /* ==========================================================
     4. ARCHIVE EXPIRED HOLIDAYS
     
     GLOBAL / UTC
     
     Existing Production behavior remains unchanged.
  ========================================================== */

  tasks.push(
    cron.schedule(
      '5 0 * * *',
      () => {
        runJob(
          'archiveExpiredHolidays',
          archiveExpiredHolidaysJob
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );


  /* ==========================================================
     5. AUTO GENERATE PAYROLL
     
     TENANT-AWARE
     
     Dispatcher runs every hour.

     The Job itself decides:

     Customized Tenant:
       configured autoPayroll hour in Tenant timezone
       +
       first local calendar day of month

     Legacy Tenant:
       original Production behavior
       = 06:00 UTC
       +
       existing first-day logic
  ========================================================== */

  tasks.push(
    cron.schedule(
      '0 * * * *',
      () => {
        runJob(
          'autoGeneratePayroll',
          autoGeneratePayrollJob
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );


  /* ==========================================================
     6. ACTIVATION EMAIL QUEUE
     
     GLOBAL
     
     Existing behavior:
       every 2 minutes
     
     No Tenant scheduling.
  ========================================================== */

  tasks.push(
    cron.schedule(
      '*/2 * * * *',
      () => {
        runJob(
          'processActivationEmailQueue',
          processActivationEmailQueue
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );


  /* ==========================================================
     7. BULK IMPORT BILLING RETRY
     
     GLOBAL
     
     Existing behavior:
       every 15 minutes
     
     No Tenant scheduling.
  ========================================================== */

  tasks.push(
    cron.schedule(
      '*/15 * * * *',
      () => {
        runJob(
          'retryBulkImportBilling',
          retryBulkImportBilling
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );


  /* ==========================================================
     8. SUBSCRIPTION LIFECYCLE
     
     PLATFORM-LEVEL / GLOBAL
     
     Existing behavior:
       daily at 00:05 UTC
     
     No Tenant-specific scheduling.
  ========================================================== */

  tasks.push(
    cron.schedule(
      '5 0 * * *',
      () => {
        runJob(
          'subscriptionLifecycle',
          subscriptionLifecycleJob
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );

  /* ==========================================================
     9. OVERTIME PENDING DIGEST

     TENANT-AWARE

     Dispatcher runs every hour (minute 20 عشان مايتزاحمش مع
     باقي الـ jobs اللي بتشتغل على الدقيقة 0).

     The Job itself decides:
       configured overtimeDigest hour in Tenant timezone
       (default 20:00)
  ========================================================== */

  tasks.push(
    cron.schedule(
      '20 * * * *',
      () => {
        runJob(
          'overtimePendingDigest',
          overtimePendingDigestJob
        );
      },
      {
        timezone: 'UTC',
      }
    )
  );
  
  console.log(
    `[Cron] Cron jobs scheduled successfully — ${tasks.length} tasks registered`
  );
}


/* ============================================================
   stopCron
============================================================ */

function stopCron() {
  if (!cronStarted) {
    return;
  }

  tasks.forEach((task) => {
    try {
      task.stop();
    } catch (err) {
      console.error(
        '[Cron] Failed to stop task:',
        err?.message || err
      );
    }
  });

  tasks.length = 0;

  cronStarted = false;

  console.log('[Cron] Cron jobs stopped');
}




/* ============================================================
   Exports
============================================================ */

module.exports = {
  startCron,
  stopCron,
  
};