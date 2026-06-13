// const Agenda = require('agenda');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const Log = require('../models/Log');
// const { sendAlert } = require('../config/nodemailer');
// // const yearlyLeaveResetJob = require('./yearlyLeaveReset.job');
// const closeOpenAttendancesJob = require('./closeOpenAttendances');
// const ensureDailyAttendanceSummaryJob =
//   require('./ensureDailyAttendanceSummary.job');
// // const yearlySickResetJob = require('./yearlySickReset.job');

// const yearlyLeaveYearReset = require('./yearlyLeaveYearReset.job')
// const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mydb';
// const CHECKOUT_REMINDER_AFTER_MINUTES = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);

// // Agenda instance
// const agenda = new Agenda({
//   db: { address: MONGO_URL, collection: 'agendaJobs' },
//   processEvery: '30 seconds' // frequency to poll jobs
// });

// // helper minutesSince
// const minutesSince = (d) => {
//   if (!d) return null;
//   return Math.floor((Date.now() - new Date(d).getTime()) / 60000);
// };

// // define the job
// agenda.define('sendCheckoutReminder', { concurrency: 3, lockLifetime: 1000 * 60 * 10 }, async (job) => {
//   const { attendanceId } = job.attrs.data || {};
//   if (!attendanceId) {
//     await Log.create({ action: 'checkoutReminder', status: 'warning', reason: 'job missing attendanceId', metadata: job.attrs.data }).catch(()=>{});
//     return;
//   }

//   const att = await Attendance.findById(attendanceId).populate('user branch');
//   if (!att) {
//     await Log.create({ action: 'checkoutReminder', status: 'info', reason: 'attendance not found', metadata: { attendanceId } }).catch(()=>{});
//     return;
//   }

//   // if already checked out, nothing to do
//   if (att.checkOutTime) return;

//   try {
//     const user = att.user;
//     const email = user && user.email;

//     const sinceCheckInMin = minutesSince(att.checkInTime);
//     let sinceExpectedEndMin = null;
//     if (user && user.workEndTime && att.checkInTime) {
//       try {
//         const start = new Date(att.checkInTime);
//         const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
//         let expectedEnd = new Date(start);
//         expectedEnd.setHours(eh, em, 0, 0);
//         const [sh] = (user.workStartTime || '00:00').split(':').map(Number);
//         if (user.isNightShift && eh <= sh) expectedEnd.setDate(expectedEnd.getDate() + 1);
//         sinceExpectedEndMin = Math.max(0, Math.floor((Date.now() - expectedEnd.getTime()) / 60000));
//       } catch (e) {
//         sinceExpectedEndMin = null;
//       }
//     }

//     // send email reminder (best-effort)
//     if (email) {
//       await sendAlert(
//         email,
//         'تذكير: لم تُسجِّل الانصراف بعد',
//         `مرّ وقت ورديتك وما زلت لم تسجل الانصراف.\nالرجاء تسجيل الانصراف أو التواصل مع الأدمن.\nملف الحضور: ${att._id}`
//       ).catch(e => { throw e; });
//     }

//     // mark for review and append note
//     att.reviewRequired = true;
//     att.notes = (att.notes || '') + `\n[system] checkout reminder sent at ${new Date().toISOString()}`;
//     await att.save();

//     await Log.create({
//       userId: att.user ? att.user._id : null,
//       action: 'checkoutReminderSent',
//       status: 'warning',
//       reason: 'checkout reminder sent by agenda job',
//       metadata: { attendanceId: att._id, sinceCheckInMin, sinceExpectedEndMin }
//     }).catch(()=>{});

//   } catch (err) {
//     console.error('agenda reminder job failed for', attendanceId, err);
//     await Log.create({ action: 'checkoutReminder', status: 'error', reason: err.message, metadata: { attendanceId } }).catch(()=>{});
//     throw err; // let Agenda handle retries if configured
//   }
// });
// // agenda.define(
// //   'yearlyLeaveReset',
// //   { concurrency: 1, lockLifetime: 1000 * 60 * 60 }, // ساعة lock
// //   async (job) => {
// //     await yearlyLeaveResetJob(job);
// //   }
// // );

// agenda.define(
//   'closeOpenAttendances',
//   { concurrency: 1, lockLifetime: 1000 * 60 * 30 },
//   async (job) => {
//     await closeOpenAttendancesJob(job);
//   }
// );
// // agenda.define(
// //   'yearlySickReset',
// //   { concurrency: 1, lockLifetime: 1000 * 60 * 60 },
// //   yearlySickResetJob
// // );

// agenda.define(
//   'yearly-leave-year-reset',
//   { concurrency: 1, lockLifetime: 1000 * 60 * 60 * 2 }, // 2 hours
//   require('./yearlyLeaveYearReset.job')
// );


// agenda.define(
//   'ensureDailyAttendanceSummary',
//   { concurrency: 1, lockLifetime: 1000 * 60 * 30 },
//   ensureDailyAttendanceSummaryJob
// );

// agenda.define(
//   'archive-expired-holidays',
//   { concurrency: 1, lockLifetime: 1000 * 60 * 10 },
//   require('./archiveExpiredHolidays.job')
// );

// // helper: schedule convenience

// async function scheduleCheckoutReminder(attendanceId, user) {
//   if (!attendanceId || !user) {
//     throw new Error('attendanceId and user are required');
//   }

//   // جلب وقت نهاية الدوام من بيانات الموظف
//   const [endHour, endMinute] = (user.workEndTime || '18:00').split(':').map(Number);
//   const checkInDate = new Date(); // تاريخ اليوم (من وقت تسجيل الحضور فعليًا)

//   // تحديد تاريخ ووقت نهاية الوردية الرسمية لهذا اليوم
//   let expectedCheckout = new Date(checkInDate);
//   expectedCheckout.setHours(endHour, endMinute, 0, 0);

//   // إذا كان الموظف وردية ليلية (مثلاً من 10 مساءً إلى 6 صباحًا)
//   if (user.isNightShift && endHour <= 8) {
//     expectedCheckout.setDate(expectedCheckout.getDate() + 1);
//   }

//   // فترة السماح بعد نهاية الدوام (من الـ env أو 30 دقيقة افتراضي)
//   const graceMinutes = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
//   const reminderTime = new Date(expectedCheckout.getTime() + graceMinutes * 60 * 1000);

//   // لو الوقت الحالي خلاص فات موعد التذكير (مثلاً بسبب تأخير في السيرفر)
//   if (reminderTime < new Date()) {
//     console.log(`[Reminder] Reminder time already passed for attendance ${attendanceId}. Sending immediately.`);
//     await agenda.now('sendCheckoutReminder', { attendanceId });
//     return;
//   }

//   // جدولة التذكير في الوقت الصحيح
//   await agenda.schedule(reminderTime, 'sendCheckoutReminder', { attendanceId });

//   console.log(`[Reminder] Scheduled for ${user.name} at ${reminderTime.toLocaleString('ar-EG')}`);
// }

// // // ⏰ Run once daily at 12:00 PM to close open attendances
// // agenda.every('0 12 * * *', 'closeOpenAttendances');

// // // ⏰ Run once every year – Jan 1st at 00:00
// // agenda.every('0 0 1 1 *', 'yearlyLeaveReset');


// // agenda.every('0 0 1 1 *', 'yearlySickReset');


// // start agenda (call from app start)
// // async function startAgenda() {
// //   await agenda.start();
// //   console.log('Agenda started (jobs/agenda.js) — polling every', agenda._processEvery);
// // }
// async function startAgenda() {
//   await agenda.start();

//   // ⏰ Daily: close open attendances
//   await agenda.every('0 12 * * *', 'closeOpenAttendances');
// await agenda.every('30 12 * * *', 'ensureDailyAttendanceSummary');
//   // ⏰ Yearly: annual leave reset
//   // await agenda.every('0 0 1 1 *', 'yearlyLeaveReset');

//   // // ⏰ Yearly: sick leave reset
//   // await agenda.every('0 0 1 1 *', 'yearlySickReset');
// // once per year – Jan 1st
// await agenda.every(
//   '0 0 1 1 *',
//   'yearly-leave-year-reset'
// );
// await agenda.every('5 0 * * *', 'archive-expired-holidays');
// // كل يوم 12:05 صباحًا

//   console.log(
//     'Agenda started & jobs scheduled — polling every',
//     agenda._processEvery
//   );
// }


// // graceful stop
// async function stopAgenda() {
//   try {
//     await agenda.stop();
//     console.log('Agenda stopped gracefully');
//   } catch (e) {
//     console.warn('Agenda stop failed', e && e.message);
//   }
// }

// module.exports = { agenda, startAgenda, stopAgenda, scheduleCheckoutReminder };




//----------------------------------------------------------------------------




// jobs/agenda.js
// ✅ tenantId في الـ Log.create + sendAlert — بنجيبه من الـ attendance/user object

const Agenda        = require('agenda');
const Attendance    = require('../models/Attendance');
const User          = require('../models/User');
const Log           = require('../models/Log');
// ── imports ──
const { normalizeDay, resolveTimezone ,getDayBoundaries} = require('../helpers/normalizeDay');
const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant');
const { sendAlert } = require('../config/nodemailer');

const closeOpenAttendancesJob        = require('./closeOpenAttendances');
const ensureDailyAttendanceSummaryJob = require('./ensureDailyAttendanceSummary.job');
const yearlyLeaveYearReset           = require('./yearlyLeaveYearReset.job');
const autoGeneratePayrollJob = require('./autoGeneratePayroll.job');


const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mydb';

const agenda = new Agenda({
  db: { address: MONGO_URL, collection: 'agendaJobs' },
  processEvery: '30 seconds',
});

const minutesSince = (d) => {
  if (!d) return null;
  return Math.floor((Date.now() - new Date(d).getTime()) / 60000);
};

/* ============================================================
   sendCheckoutReminder job
   ✅ tenantId بنجيبه من الـ attendance.tenantId
============================================================ */
agenda.define('sendCheckoutReminder', { concurrency: 3, lockLifetime: 1000 * 60 * 10 }, async (job) => {
  const { attendanceId } = job.attrs.data || {};
  if (!attendanceId) {
    await Log.create({ action: 'checkoutReminder', status: 'warning', reason: 'job missing attendanceId', metadata: job.attrs.data }).catch(() => {});
    return;
  }

  const att = await Attendance.findById(attendanceId).populate('user branch');
  if (!att) {
    await Log.create({ action: 'checkoutReminder', status: 'info', reason: 'attendance not found', metadata: { attendanceId } }).catch(() => {});
    return;
  }

  if (att.checkOutTime) return;

  // ✅ tenantId من الـ attendance object
  const tenantId = att.tenantId;

  try {
    const user  = att.user;
    const email = user?.email;


    // ✅ هاتي timezone
const [tenant, branchDoc] = await Promise.all([
  att.tenantId ? Tenant.findById(att.tenantId).select('timezone').lean() : null,
  att.branch ? Branch.findById(att.branch._id).select('timezone').lean() : null,
]);

const tz = resolveTimezone(branchDoc, tenant);

    const sinceCheckInMin = minutesSince(att.checkInTime);
    let sinceExpectedEndMin = null;

    if (user?.workEndTime && att.checkInTime) {
      try {
        const start = new Date(att.checkInTime);
        const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
        // let expectedEnd = new Date(start); expectedEnd.setHours(eh, em, 0, 0);

// const todayInTz = normalizeDay(start, tz);

// let expectedEnd = new Date(todayInTz);
let expectedEnd = new Date(start);

expectedEnd.setUTCHours(eh, em, 0, 0);


        const [sh] = (user.workStartTime || '00:00').split(':').map(Number);

if (user.isNightShift && eh <= sh) 
  expectedEnd.setUTCDate(expectedEnd.getUTCDate() + 1);


        // if (user.isNightShift && eh <= sh) expectedEnd.setDate(expectedEnd.getDate() + 1);
        sinceExpectedEndMin = Math.max(0, Math.floor((Date.now() - expectedEnd.getTime()) / 60000));
      } catch { sinceExpectedEndMin = null; }
    }

   if (email) {
  await sendAlert(
    email,
    'Reminder: You have not checked out yet',
    `
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
    <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
      <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
        
        <!-- Header -->
        <div style="background:linear-gradient(135deg,#f59e0b,#ef4444);padding:32px 28px;text-align:center;">
          <div style="font-size:40px;margin-bottom:8px;">⏰</div>
          <h1 style="margin:0;color:#fff;font-size:1.4rem;font-weight:700;">Check-out Reminder</h1>
          <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:0.88rem;">Your shift has ended — don't forget to check out</p>
        </div>

        <!-- Body -->
        <div style="padding:28px;">
          <p style="color:#1e293b;font-size:0.95rem;margin:0 0 16px;">
            Hello <strong>${user?.name || 'Employee'}</strong>,
          </p>
          <p style="color:#475569;font-size:0.9rem;line-height:1.7;margin:0 0 20px;">
            Your shift time has passed and we noticed you have not recorded your check-out yet.
            Please check out as soon as possible to ensure accurate attendance records.
          </p>

          <!-- Info box -->
          <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
            <p style="margin:0 0 8px;font-size:0.82rem;color:#92400e;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Attendance Details</p>
            <table style="width:100%;font-size:0.88rem;color:#1e293b;border-collapse:collapse;">
              <tr>
                <td style="padding:4px 0;color:#64748b;">Check-in Time</td>
                <td style="padding:4px 0;font-weight:600;text-align:right;">${att.checkInTime ? new Date(att.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
              </tr>
              <tr>
                <td style="padding:4px 0;color:#64748b;">Branch</td>
                <td style="padding:4px 0;font-weight:600;text-align:right;">${att.branch?.name || '—'}</td>
              </tr>
              <tr>
                <td style="padding:4px 0;color:#64748b;">Time since check-in</td>
                <td style="padding:4px 0;font-weight:600;text-align:right;color:#ef4444;">${sinceCheckInMin ? sinceCheckInMin + ' min' : '—'}</td>
              </tr>
            </table>
          </div>

          <p style="color:#94a3b8;font-size:0.8rem;line-height:1.6;margin:0;">
            If you have already checked out or believe this is an error, please contact your administrator.<br/>
            Record ID: <code style="color:#6366f1;">${att._id}</code>
          </p>
        </div>

        <!-- Footer -->
        <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;text-align:center;">
          <p style="margin:0;font-size:0.78rem;color:#94a3b8;">
            This is an automated message from <strong>WorkGuard</strong>. Please do not reply to this email.
          </p>
        </div>
      </div>
    </body>
    </html>
    `,
    true,       // ✅ isHtml
    tenantId,
  ).catch(e => { throw e; });
}

    att.reviewRequired = true;
    att.notes = (att.notes || '') + `\n[system] checkout reminder sent at ${new Date().toISOString()}`;
    await att.save();

    // ✅ tenantId في الـ Log.create
    await Log.create({
      tenantId,
      userId:  user?._id || null,
      action:  'checkoutReminderSent',
      status:  'warning',
      reason:  'checkout reminder sent by agenda job',
      metadata: { attendanceId: att._id, sinceCheckInMin, sinceExpectedEndMin },
    }).catch(() => {});

  } catch (err) {
    console.error('agenda reminder job failed for', attendanceId, err);
    // ✅ tenantId في الـ error log
    await Log.create({ tenantId, action: 'checkoutReminder', status: 'error', reason: err.message, metadata: { attendanceId } }).catch(() => {});
    throw err;
  }
});

agenda.define('closeOpenAttendances',       { concurrency: 1, lockLifetime: 1000 * 60 * 30 },  closeOpenAttendancesJob);
agenda.define('ensureDailyAttendanceSummary',{ concurrency: 1, lockLifetime: 1000 * 60 * 30 },  ensureDailyAttendanceSummaryJob);
agenda.define('yearly-leave-year-reset',    { concurrency: 1, lockLifetime: 1000 * 60 * 60 * 2 }, yearlyLeaveYearReset);
agenda.define('archive-expired-holidays',   { concurrency: 1, lockLifetime: 1000 * 60 * 10 },  require('./archiveExpiredHolidays.job'));

agenda.define('auto-generate-payroll', { concurrency: 1, lockLifetime: 1000 * 60 * 60 }, autoGeneratePayrollJob);

/* ============================================================
   scheduleCheckoutReminder
   ✅ user object كامل بيتبعتله من الـ controller
============================================================ */
// ✅ userId بيتبعتله من الـ controller — بنجيب الـ user من الـ DB هنا
// async function scheduleCheckoutReminder(attendanceId, userId) {
//   if (!attendanceId || !userId) throw new Error('attendanceId and userId are required');

//   const user = await User.findById(userId).select('name workEndTime workStartTime isNightShift').lean();
//   if (!user) {
//     console.warn(`[Reminder] User ${userId} not found — sending reminder immediately`);
//     await agenda.now('sendCheckoutReminder', { attendanceId });
//     return;
//   }

//   const [endHour, endMinute] = (user.workEndTime || '18:00').split(':').map(Number);
//   let expectedCheckout = new Date();
//   expectedCheckout.setHours(endHour, endMinute, 0, 0);

//   if (user.isNightShift && endHour <= 8) expectedCheckout.setDate(expectedCheckout.getDate() + 1);

//   const graceMinutes = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
//   const reminderTime = new Date(expectedCheckout.getTime() + graceMinutes * 60 * 1000);

//   if (reminderTime < new Date()) {
//     console.log(`[Reminder] Reminder time already passed for attendance ${attendanceId}. Sending immediately.`);
//     await agenda.now('sendCheckoutReminder', { attendanceId });
//     return;
//   }

//   await agenda.schedule(reminderTime, 'sendCheckoutReminder', { attendanceId });
//   console.log(`[Reminder] Scheduled for ${user.name} at ${reminderTime.toLocaleString('ar-EG')}`);
// }


// ── scheduleCheckoutReminder ──
// ✅ بعد
async function scheduleCheckoutReminder(attendanceId, userId) {
  if (!attendanceId || !userId) throw new Error('attendanceId and userId are required');

  const user = await User.findById(userId)
    .select('name workEndTime workStartTime isNightShift tenantId branches').lean();

  if (!user) {
    await agenda.now('sendCheckoutReminder', { attendanceId });
    return;
  }

  // ✅ جيب timezone
  const branchId = user.branches?.[0];
  const [tenant, branch] = await Promise.all([
    user.tenantId ? Tenant.findById(user.tenantId).select('timezone').lean() : null,
    branchId ? Branch.findOne({ _id: branchId }).select('timezone').lean() : null,
  ]);
  const tz = resolveTimezone(branch, tenant);

  // ✅ normalize اليوم حسب timezone
  //const todayInTz = normalizeDay(new Date(), tz);

  const [endHour, endMinute] = (user.workEndTime || '18:00').split(':').map(Number);

  // ✅ ابني الوقت على أساس UTC
  // let expectedCheckout = new Date(todayInTz);
  // expectedCheckout.setUTCHours(endHour, endMinute, 0, 0);

  // if (user.isNightShift && endHour <= 8)
  //   expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

// ✅ الصح — نفس pattern الـ recalculateDayForUser

 //const { summaryDate, queryStart } = getDayBoundaries(new Date(), tz);


// let expectedCheckout = new Date(queryStart.getTime() + (endHour * 60 + endMinute) * 60 * 1000);

const attendance = await Attendance.findById(attendanceId).select('checkInTime');

const start = new Date(attendance.checkInTime);

let expectedCheckout = new Date(start);
expectedCheckout.setUTCHours(endHour, endMinute, 0, 0);

const [startHour] = (user.workStartTime || '00:00').split(':').map(Number);

if (user.isNightShift && endHour <= startHour) {
  expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);
}



if (user.isNightShift && endHour <= 8)
  expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);


  const graceMinutes = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
  const reminderTime = new Date(expectedCheckout.getTime() + graceMinutes * 60 * 1000);

  if (reminderTime < new Date()) {
    await agenda.now('sendCheckoutReminder', { attendanceId });
    return;
  }

  await agenda.schedule(reminderTime, 'sendCheckoutReminder', { attendanceId });
  console.log(`[Reminder] Scheduled for ${user.name} at ${reminderTime.toISOString()}`);
}
/* ============================================================
   Start / Stop
============================================================ */
async function startAgenda() {
  await agenda.start();
  // await agenda.every('0 12 * * *',  'closeOpenAttendances');
  await agenda.now('closeOpenAttendances');
  
  // await agenda.every('30 12 * * *', 'ensureDailyAttendanceSummary');

  await agenda.every('0 15 * * *', 'ensureDailyAttendanceSummary');

  await agenda.every('0 0 1 1 *',   'yearly-leave-year-reset');
  await agenda.every('5 0 * * *',   'archive-expired-holidays');
  //12:05am

   // كل يوم الساعة 2 الصبح — بعد ما كل النايت شيفت خلصت
  //  await agenda.every('0 2 * * *', 'auto-generate-payroll');

//  await agenda.every('5 0 * * *', 'auto-generate-payroll');



//كل ساعة بدل مرة يوميًا
await agenda.every('0 * * * *', 'auto-generate-payroll');

  console.log('Agenda started & jobs scheduled — polling every', agenda._processEvery);


}






async function stopAgenda() {
  try { await agenda.stop(); console.log('Agenda stopped gracefully'); }
  catch (e) { console.warn('Agenda stop failed', e?.message); }
}

module.exports = { agenda, startAgenda, stopAgenda, scheduleCheckoutReminder };