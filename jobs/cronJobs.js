// // jobs/cronJobs.js
// const cron = require('node-cron');
// const subscriptionLifecycleJob = require('./subscriptionLifecycle.job');

// const closeOpenAttendancesJob         = require('./closeOpenAttendances');
// const ensureDailyAttendanceSummaryJob = require('./ensureDailyAttendanceSummary.job');
// const yearlyLeaveYearReset            = require('./yearlyLeaveYearReset.job');
// const autoGeneratePayrollJob          = require('./autoGeneratePayroll.job');
// const archiveExpiredHolidaysJob       = require('./archiveExpiredHolidays.job');
// const processActivationEmailQueue = require('./processActivationEmailQueue.job');
// const retryBulkImportBilling = require('./retryBulkImportBilling.job');

// const User       = require('../models/User');
// const Attendance = require('../models/Attendance');
// const Tenant     = require('../models/Tenant');
// const Branch     = require('../models/Branch');
// const Log        = require('../models/Log');
// const { resolveTimezone,getDayBoundaries } = require('../helpers/normalizeDay');
// const { sendAlert } = require('../config/nodemailer');

// // ── helper: تشغيل job مع error handling ──
// async function runJob(name, fn) {
//   console.log(`[Cron] Starting: ${name}`);
//   try {
//     await fn({});
//     console.log(`[Cron] Done: ${name}`);
//   } catch (err) {
//     console.error(`[Cron Error] ${name} failed:`, err?.message);
//   }
// }

// const tasks = [];

// /* ============================================================
//    startCron
// ============================================================ */
// async function startCron() {

//   // ✅ closeOpenAttendances: كل ساعة
//   // ليه كل ساعة؟ لأن الموظفين في timezones مختلفة:
//   //   - Cairo UTC+3:  شفت 9am-5pm Cairo = 6am-2pm UTC
//   //   - Dubai UTC+4:  شفت 9am-5pm Dubai = 5am-1pm UTC
//   // لو شغّلناه مرة واحدة بس هنفوّت بعض الـ timezones
//   // الـ closeOpenAttendances نفسه بيتحقق من كل record
//   // حسب timezone الفرع/الشركة بتاعته
//   tasks.push(
//     cron.schedule('0 * * * *', () => {
//       runJob('closeOpenAttendances', closeOpenAttendancesJob);
//     }, { timezone: 'UTC' })
//   );

//   // ✅ ensureDailyAttendanceSummary: الساعة 3 صبح UTC
//   // بعد ما كل الـ timezones خلصت يومها
//   tasks.push(
//     cron.schedule('0 3 * * *', () => {
//       runJob('ensureDailyAttendanceSummary', ensureDailyAttendanceSummaryJob);
//     }, { timezone: 'UTC' })
//   );

//   // ✅ yearlyLeaveYearReset: يناير 1 الساعة 12 منتصف الليل UTC
//   tasks.push(
//     cron.schedule('0 0 1 1 *', () => {
//       runJob('yearlyLeaveYearReset', yearlyLeaveYearReset);
//     }, { timezone: 'UTC' })
//   );

//   // ✅ archiveExpiredHolidays: كل يوم 12:05 صبح UTC
//   tasks.push(
//     cron.schedule('5 0 * * *', () => {
//       runJob('archiveExpiredHolidays', archiveExpiredHolidaysJob);
//     }, { timezone: 'UTC' })
//   );

//   // ✅ autoGeneratePayroll: كل يوم 12:05 صبح UTC


//   //6 am UTC 
//   tasks.push(
//     cron.schedule('0 6 * * *', () => {
//       runJob('autoGeneratePayroll', autoGeneratePayrollJob);
//     }, { timezone: 'UTC' })
//   );


//    // ✅ processActivationEmailQueue: كل دقيقتين — يبعت الإيميلات المؤجلة من Bulk Import
//   tasks.push(
//     cron.schedule('*/2 * * * *', () => {
//       runJob('processActivationEmailQueue', processActivationEmailQueue);
//     }, { timezone: 'UTC' })
//   );
 

//   // ✅ retryBulkImportBilling: كل 15 دقيقة — يحاول يحصّل overage charges
//   // فشلت وقت الـ bulk import نفسه (لحد 5 محاولات، بعدها failed دايمة للمراجعة اليدوية)
//   tasks.push(
//     cron.schedule('*/15 * * * *', () => {
//       runJob('retryBulkImportBilling', retryBulkImportBilling);
//     }, { timezone: 'UTC' })
//   );

//   // ✅ subscriptionLifecycle: كل يوم 12:05 صبح UTC

//    // بيعمل 3 حاجات بالتتابع: تذكيرات 7/3/1 يوم، تحويل الاشتراكات المنتهية
//   // لـ expired + بدء Grace Period، وتعليق الشركات اللي خلصت فترة السماح بدون تجديد.

  
//   tasks.push(
//     cron.schedule('5 0 * * *', () => {
//       runJob('subscriptionLifecycle', subscriptionLifecycleJob);
//     }, { timezone: 'UTC' })
//   );

//   console.log('✅ Cron jobs scheduled');
// }

// /* ============================================================
//    stopCron
// ============================================================ */
// function stopCron() {
//   tasks.forEach(task => task.stop());
//   console.log('Cron jobs stopped');
// }

// /* ============================================================
//    scheduleCheckoutReminder
//    ✅ بيحسب وقت الـ reminder حسب timezone الفرع/الشركة
// ============================================================ */
// async function scheduleCheckoutReminder(attendanceId, userId) {
//   if (!attendanceId || !userId) throw new Error('attendanceId and userId are required');

//   const user = await User.findById(userId)
//     .select('name workEndTime workStartTime isNightShift tenantId branches').lean();

//   if (!user) {
//     console.warn(`[Reminder] User ${userId} not found — sending now`);
//     await sendCheckoutReminderById(attendanceId);
//     return;
//   }

//   // ✅ جيب timezone من الفرع أو الشركة
//   const branchId = user.branches?.[0];
//   const [tenant, branch] = await Promise.all([
//     user.tenantId ? Tenant.findById(user.tenantId).select('timezone').lean() : null,
//     branchId ? Branch.findOne({ _id: branchId }).select('timezone').lean() : null,
//   ]);
//   const tz = resolveTimezone(branch, tenant);

//   const attendance = await Attendance.findById(attendanceId).select('checkInTime');
//   if (!attendance) return;

//   // ✅ حساب وقت نهاية الشفت من الـ checkInTime الفعلي
//   const [endHour, endMinute] = (user.workEndTime || '18:00').split(':').map(Number);
//   const [startHour]          = (user.workStartTime || '00:00').split(':').map(Number);

//   const start = new Date(attendance.checkInTime);
//   //let expectedCheckout = new Date(start);


//   //expectedCheckout.setUTCHours(endHour, endMinute, 0, 0);

// //   const parts = new Intl.DateTimeFormat('en-CA', {
// //   timeZone: tz,
// //   year: 'numeric',
// //   month: '2-digit',
// //   day: '2-digit'
// // }).formatToParts(start);

// // const map = {};
// // for (const p of parts) {
// //   if (p.type !== 'literal') map[p.type] = p.value;
// // }

// const { queryStart } = getDayBoundaries(start, tz);

// const expectedCheckout = new Date(queryStart.getTime() + (endHour * 60 + endMinute) * 60 * 1000);


//   // ✅ Night shift
//   if (user.isNightShift && endHour <= startHour)
//     expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

//   const graceMinutes = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
//   const reminderTime = new Date(expectedCheckout.getTime() + graceMinutes * 60 * 1000);
//   const delay        = reminderTime.getTime() - Date.now();

//   if (delay <= 0) {
//     console.log(`[Reminder] Already passed for ${attendanceId} tz=${tz} — running now`);
//     await sendCheckoutReminderById(attendanceId);
//     return;
//   }

//   setTimeout(async () => {
//     await sendCheckoutReminderById(attendanceId);
//   }, delay);

//   console.log(`[Reminder] Scheduled for ${user.name} at ${reminderTime.toISOString()} tz=${tz} (in ${Math.round(delay / 60000)} min)`);
// }

// /* ============================================================
//    sendCheckoutReminderById
// ============================================================ */
// async function sendCheckoutReminderById(attendanceId) {
//   const att = await Attendance.findById(attendanceId).populate('user branch');
//   if (!att || att.checkOutTime) return;

//   const tenantId        = att.tenantId;
//   const user            = att.user;
//   const email           = user?.email;
//   const sinceCheckInMin = att.checkInTime
//     ? Math.floor((Date.now() - new Date(att.checkInTime).getTime()) / 60000)
//     : null;

//   if (email) {
//     await sendAlert(
//       email,
//       'Reminder: You have not checked out yet',
//       buildReminderHtml({ att, user, sinceCheckInMin }),
//       true,
//       tenantId,
//     ).catch(e => console.warn('[Reminder] Email failed:', e.message));
//   }

//   att.reviewRequired = true;
//   att.notes = (att.notes || '') + `\n[system] checkout reminder sent at ${new Date().toISOString()}`;
//   await att.save();

//   await Log.create({
//     tenantId,
//     userId:  user?._id || null,
//     action:  'checkoutReminderSent',
//     status:  'warning',
//     reason:  'checkout reminder sent by cron job',
//     metadata: { attendanceId: att._id, sinceCheckInMin },
//   }).catch(() => {});
// }

// /* ============================================================
//    buildReminderHtml
// ============================================================ */
// function buildReminderHtml({ att, user, sinceCheckInMin }) {
//   return `
// <!DOCTYPE html>
// <html lang="en">
// <head><meta charset="UTF-8"></head>
// <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
//   <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
//     <div style="background:linear-gradient(135deg,#f59e0b,#ef4444);padding:32px 28px;text-align:center;">
//       <div style="font-size:40px;margin-bottom:8px;">⏰</div>
//       <h1 style="margin:0;color:#fff;font-size:1.4rem;font-weight:700;">Check-out Reminder</h1>
//       <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:0.88rem;">Your shift has ended — don't forget to check out</p>
//     </div>
//     <div style="padding:28px;">
//       <p style="color:#1e293b;font-size:0.95rem;margin:0 0 16px;">Hello <strong>${user?.name || 'Employee'}</strong>,</p>
//       <p style="color:#475569;font-size:0.9rem;line-height:1.7;margin:0 0 20px;">
//         Your shift time has passed and we noticed you have not recorded your check-out yet.
//       </p>
//       <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
//         <table style="width:100%;font-size:0.88rem;color:#1e293b;border-collapse:collapse;">
//           <tr>
//             <td style="padding:4px 0;color:#64748b;">Check-in Time</td>
//             <td style="padding:4px 0;font-weight:600;text-align:right;">
//               ${att.checkInTime ? new Date(att.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}
//             </td>
//           </tr>
//           <tr>
//             <td style="padding:4px 0;color:#64748b;">Branch</td>
//             <td style="padding:4px 0;font-weight:600;text-align:right;">${att.branch?.name || '—'}</td>
//           </tr>
//           <tr>
//             <td style="padding:4px 0;color:#64748b;">Time since check-in</td>
//             <td style="padding:4px 0;font-weight:600;text-align:right;color:#ef4444;">${sinceCheckInMin ? sinceCheckInMin + ' min' : '—'}</td>
//           </tr>
//         </table>
//       </div>
//       <p style="color:#94a3b8;font-size:0.8rem;">Record ID: <code style="color:#6366f1;">${att._id}</code></p>
//     </div>
//     <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;text-align:center;">
//       <p style="margin:0;font-size:0.78rem;color:#94a3b8;">Automated message from <strong>WorkGuard</strong>.</p>
//     </div>
//   </div>
// </body>
// </html>`;
// }

// module.exports = { startCron, stopCron, scheduleCheckoutReminder };



// jobs/cronJobs.js

const cron = require('node-cron');

const subscriptionLifecycleJob = require('./subscriptionLifecycle.job');
const closeOpenAttendancesJob = require('./closeOpenAttendances');
const ensureDailyAttendanceSummaryJob = require('./ensureDailyAttendanceSummary.job');
const yearlyLeaveYearReset = require('./yearlyLeaveYearReset.job');
const autoGeneratePayrollJob = require('./autoGeneratePayroll.job');
const archiveExpiredHolidaysJob = require('./archiveExpiredHolidays.job');
const processActivationEmailQueue = require('./processActivationEmailQueue.job');
const retryBulkImportBilling = require('./retryBulkImportBilling.job');

// const User = require('../models/User');
// const Attendance = require('../models/Attendance');
// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');
// const Log = require('../models/Log');

// const {
//   resolveTimezone,
//   getDayBoundaries,
// } = require('../helpers/normalizeDay');

// const { sendAlert } = require('../config/nodemailer');
// const AttendanceNotificationService =
//   require('../services/notifications/attendanceNotification.service');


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
   Checkout Reminder
     
   This is NOT part of Tenant Job Scheduling.

   It calculates the reminder according to the employee's
   branch/company timezone and schedules the reminder relative
   to the actual shift end.
============================================================ */

// async function scheduleCheckoutReminder(
//   attendanceId,
//   userId
// ) {
//   if (!attendanceId || !userId) {
//     throw new Error(
//       'attendanceId and userId are required'
//     );
//   }


//   /* ==========================================================
//      Load User
//   ========================================================== */

//   const user = await User.findById(userId)
//     .select(
//   'name workEndTime workStartTime isNightShift tenantId branches workTimezone'
// )
//     .lean();


//   if (!user) {
//     console.warn(
//       `[Reminder] User ${userId} not found — sending now`
//     );

//     await sendCheckoutReminderById(
//       attendanceId,
//       tz
//     );

//     return;
//   }


//   /* ==========================================================
//      Resolve Timezone
     
//      Existing business behavior:
//        Branch timezone
//        ↓
//        Tenant timezone
//        ↓
//        UTC fallback
//   ========================================================== */

//   const branchId =
//     user.branches?.[0];


//   const [
//     tenant,
//     branch,
//   ] = await Promise.all([
//     user.tenantId
//       ? Tenant.findById(user.tenantId)
//           .select('timezone')
//           .lean()
//       : null,

//     branchId
//       ? Branch.findOne({
//           _id: branchId,
//         })
//           .select('timezone')
//           .lean()
//       : null,
//   ]);

// const tz =
//   user.workTimezone ||
//   branch?.timezone ||
//   tenant?.timezone ||
//   'UTC';

//   // const tz =
//   //   resolveTimezone(
//   //     branch,
//   //     tenant
//   //   );


//   /* ==========================================================
//      Load Attendance
//   ========================================================== */

//   const attendance =
//     await Attendance.findById(
//       attendanceId
//     ).select('checkInTime');


//   if (!attendance) {
//     return;
//   }


//   /* ==========================================================
//      Shift Times
//   ========================================================== */

//   const [
//     endHour,
//     endMinute,
//   ] = (
//     user.workEndTime ||
//     '18:00'
//   )
//     .split(':')
//     .map(Number);


//   const [
//     startHour,
//   ] = (
//     user.workStartTime ||
//     '00:00'
//   )
//     .split(':')
//     .map(Number);


//   /* ==========================================================
//      Calculate Expected Checkout
     
//      getDayBoundaries() handles the actual UTC boundary
//      corresponding to the employee's local day.
//   ========================================================== */

//   const start =
//     new Date(
//       attendance.checkInTime
//     );


//   const {
//     queryStart,
//   } = getDayBoundaries(
//     start,
//     tz
//   );


//   const expectedCheckout =
//     new Date(
//       queryStart.getTime() +
//       (
//         endHour * 60 +
//         endMinute
//       ) *
//         60 *
//         1000
//     );


//   /* ==========================================================
//      Night Shift
//   ========================================================== */

//   if (
//     user.isNightShift &&
//     endHour <= startHour
//   ) {
//     expectedCheckout.setUTCDate(
//       expectedCheckout.getUTCDate() + 1
//     );
//   }


//   /* ==========================================================
//      Reminder Delay
//   ========================================================== */

//   const graceMinutes =
//     Number(
//       process.env
//         .CHECKOUT_REMINDER_AFTER_MINUTES ||
//       30
//     );


//   const reminderTime =
//     new Date(
//       expectedCheckout.getTime() +
//       graceMinutes *
//         60 *
//         1000
//     );


//   const delay =
//     reminderTime.getTime() -
//     Date.now();


//   /* ==========================================================
//      If Reminder Time Already Passed
//   ========================================================== */

//   if (delay <= 0) {
//     console.log(
//       `[Reminder] Already passed for ${attendanceId} tz=${tz} — running now`
//     );

//     await sendCheckoutReminderById(
//       attendanceId,
//       tz
//     );

//     return;
//   }


//   /* ==========================================================
//      Schedule In-Process Reminder
//   ========================================================== */

//   setTimeout(
//     async () => {
//       try {
//         await sendCheckoutReminderById(
//           attendanceId,
//           tz
//         );
//       } catch (err) {
//         console.error(
//           `[Reminder] Failed for ${attendanceId}:`,
//           err?.message || err
//         );
//       }
//     },
//     delay
//   );


//   console.log(
//     `[Reminder] Scheduled for ${user.name} ` +
//     `at ${reminderTime.toISOString()} ` +
//     `tz=${tz} ` +
//     `(in ${Math.round(delay / 60000)} min)`
//   );
// }


/* ============================================================
   sendCheckoutReminderById
============================================================ */

// async function sendCheckoutReminderById(
//   attendanceId,
//   timezone = 'UTC'
// ) {
//   const att =
//     await Attendance.findById(
//       attendanceId
//     ).populate(
//       'user branch'
//     );


//   if (
//     !att ||
//     att.checkOutTime
//   ) {
//     return;
//   }


//   const tenantId =
//     att.tenantId;


//   const user =
//     att.user;


//   const email =
//     user?.email;


//   const sinceCheckInMin =
//     att.checkInTime
//       ? Math.floor(
//           (
//             Date.now() -
//             new Date(
//               att.checkInTime
//             ).getTime()
//           ) / 60000
//         )
//       : null;


//   /* ==========================================================
//      Send Email
//   ========================================================== */

//   if (email) {
//     await sendAlert(
//       email,
//       'Reminder: You have not checked out yet',
//       buildReminderHtml({
//         att,
//         user,
//         sinceCheckInMin,
//       }),
//       true,
//       tenantId
//     ).catch(
//       (err) =>
//         console.warn(
//           '[Reminder] Email failed:',
//           err.message
//         )
//     );
//   }

// // ==========================================================
// // In-App Notification
// // ==========================================================

// await AttendanceNotificationService.sendCheckoutReminderToEmployee({
//     employee: user,
//     tenantId,
//     branch: att.branch,
//     attendanceId: att._id,

//     attendanceDate: att.checkInTime
//   ? new Date(att.checkInTime)
//       .toLocaleDateString('en-CA', {
//         timeZone: timezone,
//       })
//   : null,

// checkInTime: att.checkInTime
//   ? new Date(att.checkInTime)
//       .toLocaleTimeString('en-GB', {
//         hour: '2-digit',
//         minute: '2-digit',
//         timeZone: timezone,
//       })
//   : null,

//     sinceCheckInMin,
//   })
//   .catch((err) => {
//     console.warn(
//       `[Reminder] In-app notification failed for ${attendanceId}:`,
//       err?.message
//     );
//   });
//   /* ==========================================================
//      Mark Review Required
//   ========================================================== */

//   att.reviewRequired = true;

//   att.notes =
//     (att.notes || '') +
//     `\n[system] checkout reminder sent at ${new Date().toISOString()}`;


//   await att.save();


//   /* ==========================================================
//      Audit Log
//   ========================================================== */

//   await Log.create({
//     tenantId,

//     userId:
//       user?._id ||
//       null,

//     action:
//       'checkoutReminderSent',

//     status:
//       'warning',

//     reason:
//       'checkout reminder sent by cron job',

//     metadata: {
//       attendanceId:
//         att._id,

//       sinceCheckInMin,
//     },
//   }).catch(() => {});
// }


/* ============================================================
   buildReminderHtml
============================================================ */

// function buildReminderHtml({
//   att,
//   user,
//   sinceCheckInMin,
// }) {
//   return `
// <!DOCTYPE html>
// <html lang="en">
// <head>
//   <meta charset="UTF-8">
// </head>

// <body
//   style="
//     margin:0;
//     padding:0;
//     background:#f1f5f9;
//     font-family:Arial,sans-serif;
//   "
// >
//   <div
//     style="
//       max-width:520px;
//       margin:40px auto;
//       background:#fff;
//       border-radius:16px;
//       overflow:hidden;
//       box-shadow:0 4px 24px rgba(0,0,0,0.08);
//     "
//   >

//     <div
//       style="
//         background:linear-gradient(135deg,#f59e0b,#ef4444);
//         padding:32px 28px;
//         text-align:center;
//       "
//     >
//       <div
//         style="
//           font-size:40px;
//           margin-bottom:8px;
//         "
//       >
//         ⏰
//       </div>

//       <h1
//         style="
//           margin:0;
//           color:#fff;
//           font-size:1.4rem;
//           font-weight:700;
//         "
//       >
//         Check-out Reminder
//       </h1>

//       <p
//         style="
//           margin:6px 0 0;
//           color:rgba(255,255,255,0.85);
//           font-size:0.88rem;
//         "
//       >
//         Your shift has ended — don't forget to check out
//       </p>
//     </div>


//     <div style="padding:28px;">

//       <p
//         style="
//           color:#1e293b;
//           font-size:0.95rem;
//           margin:0 0 16px;
//         "
//       >
//         Hello
//         <strong>
//           ${user?.name || 'Employee'}
//         </strong>,
//       </p>


//       <p
//         style="
//           color:#475569;
//           font-size:0.9rem;
//           line-height:1.7;
//           margin:0 0 20px;
//         "
//       >
//         Your shift time has passed and we noticed you have not recorded your check-out yet.
//       </p>


//       <div
//         style="
//           background:#fefce8;
//           border:1px solid #fde68a;
//           border-radius:10px;
//           padding:16px 20px;
//           margin-bottom:20px;
//         "
//       >

//         <table
//           style="
//             width:100%;
//             font-size:0.88rem;
//             color:#1e293b;
//             border-collapse:collapse;
//           "
//         >

//           <tr>
//             <td
//               style="
//                 padding:4px 0;
//                 color:#64748b;
//               "
//             >
//               Check-in Time
//             </td>

//             <td
//               style="
//                 padding:4px 0;
//                 font-weight:600;
//                 text-align:right;
//               "
//             >
//               ${
//                 att.checkInTime
//                   ? new Date(
//                       att.checkInTime
//                     ).toLocaleTimeString(
//                       'en-GB',
//                       {
//                         hour: '2-digit',
//                         minute: '2-digit',
//                       }
//                     )
//                   : '—'
//               }
//             </td>
//           </tr>


//           <tr>
//             <td
//               style="
//                 padding:4px 0;
//                 color:#64748b;
//               "
//             >
//               Branch
//             </td>

//             <td
//               style="
//                 padding:4px 0;
//                 font-weight:600;
//                 text-align:right;
//               "
//             >
//               ${att.branch?.name || '—'}
//             </td>
//           </tr>


//           <tr>
//             <td
//               style="
//                 padding:4px 0;
//                 color:#64748b;
//               "
//             >
//               Time since check-in
//             </td>

//             <td
//               style="
//                 padding:4px 0;
//                 font-weight:600;
//                 text-align:right;
//                 color:#ef4444;
//               "
//             >
//               ${
//                 sinceCheckInMin
//                   ? `${sinceCheckInMin} min`
//                   : '—'
//               }
//             </td>
//           </tr>

//         </table>
//       </div>


//       <p
//         style="
//           color:#94a3b8;
//           font-size:0.8rem;
//         "
//       >
//         Record ID:
//         <code
//           style="color:#6366f1;"
//         >
//           ${att._id}
//         </code>
//       </p>

//     </div>


//     <div
//       style="
//         background:#f8fafc;
//         border-top:1px solid #e2e8f0;
//         padding:16px 28px;
//         text-align:center;
//       "
//     >
//       <p
//         style="
//           margin:0;
//           font-size:0.78rem;
//           color:#94a3b8;
//         "
//       >
//         Automated message from
//         <strong>WorkGuard</strong>.
//       </p>
//     </div>

//   </div>
// </body>
// </html>
// `;
// }


/* ============================================================
   Exports
============================================================ */

module.exports = {
  startCron,
  stopCron,
  // scheduleCheckoutReminder,
};