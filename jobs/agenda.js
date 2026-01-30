const Agenda = require('agenda');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Log = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');
// const yearlyLeaveResetJob = require('./yearlyLeaveReset.job');
const closeOpenAttendancesJob = require('./closeOpenAttendances');
const ensureDailyAttendanceSummaryJob =
  require('./ensureDailyAttendanceSummary.job');
// const yearlySickResetJob = require('./yearlySickReset.job');

const yearlyLeaveYearReset = require('./yearlyLeaveYearReset.job')
const MONGO_URL = process.env.MONGO_URL || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mydb';
const CHECKOUT_REMINDER_AFTER_MINUTES = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);

// Agenda instance
const agenda = new Agenda({
  db: { address: MONGO_URL, collection: 'agendaJobs' },
  processEvery: '30 seconds' // frequency to poll jobs
});

// helper minutesSince
const minutesSince = (d) => {
  if (!d) return null;
  return Math.floor((Date.now() - new Date(d).getTime()) / 60000);
};

// define the job
agenda.define('sendCheckoutReminder', { concurrency: 3, lockLifetime: 1000 * 60 * 10 }, async (job) => {
  const { attendanceId } = job.attrs.data || {};
  if (!attendanceId) {
    await Log.create({ action: 'checkoutReminder', status: 'warning', reason: 'job missing attendanceId', metadata: job.attrs.data }).catch(()=>{});
    return;
  }

  const att = await Attendance.findById(attendanceId).populate('user branch');
  if (!att) {
    await Log.create({ action: 'checkoutReminder', status: 'info', reason: 'attendance not found', metadata: { attendanceId } }).catch(()=>{});
    return;
  }

  // if already checked out, nothing to do
  if (att.checkOutTime) return;

  try {
    const user = att.user;
    const email = user && user.email;

    const sinceCheckInMin = minutesSince(att.checkInTime);
    let sinceExpectedEndMin = null;
    if (user && user.workEndTime && att.checkInTime) {
      try {
        const start = new Date(att.checkInTime);
        const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
        let expectedEnd = new Date(start);
        expectedEnd.setHours(eh, em, 0, 0);
        const [sh] = (user.workStartTime || '00:00').split(':').map(Number);
        if (user.isNightShift && eh <= sh) expectedEnd.setDate(expectedEnd.getDate() + 1);
        sinceExpectedEndMin = Math.max(0, Math.floor((Date.now() - expectedEnd.getTime()) / 60000));
      } catch (e) {
        sinceExpectedEndMin = null;
      }
    }

    // send email reminder (best-effort)
    if (email) {
      await sendAlert(
        email,
        'تذكير: لم تُسجِّل الانصراف بعد',
        `مرّ وقت ورديتك وما زلت لم تسجل الانصراف.\nالرجاء تسجيل الانصراف أو التواصل مع الأدمن.\nملف الحضور: ${att._id}`
      ).catch(e => { throw e; });
    }

    // mark for review and append note
    att.reviewRequired = true;
    att.notes = (att.notes || '') + `\n[system] checkout reminder sent at ${new Date().toISOString()}`;
    await att.save();

    await Log.create({
      userId: att.user ? att.user._id : null,
      action: 'checkoutReminderSent',
      status: 'warning',
      reason: 'checkout reminder sent by agenda job',
      metadata: { attendanceId: att._id, sinceCheckInMin, sinceExpectedEndMin }
    }).catch(()=>{});

  } catch (err) {
    console.error('agenda reminder job failed for', attendanceId, err);
    await Log.create({ action: 'checkoutReminder', status: 'error', reason: err.message, metadata: { attendanceId } }).catch(()=>{});
    throw err; // let Agenda handle retries if configured
  }
});
// agenda.define(
//   'yearlyLeaveReset',
//   { concurrency: 1, lockLifetime: 1000 * 60 * 60 }, // ساعة lock
//   async (job) => {
//     await yearlyLeaveResetJob(job);
//   }
// );

agenda.define(
  'closeOpenAttendances',
  { concurrency: 1, lockLifetime: 1000 * 60 * 30 },
  async (job) => {
    await closeOpenAttendancesJob(job);
  }
);
// agenda.define(
//   'yearlySickReset',
//   { concurrency: 1, lockLifetime: 1000 * 60 * 60 },
//   yearlySickResetJob
// );

agenda.define(
  'yearly-leave-year-reset',
  { concurrency: 1, lockLifetime: 1000 * 60 * 60 * 2 }, // 2 hours
  require('./yearlyLeaveYearReset.job')
);


agenda.define(
  'ensureDailyAttendanceSummary',
  { concurrency: 1, lockLifetime: 1000 * 60 * 30 },
  ensureDailyAttendanceSummaryJob
);

agenda.define(
  'archive-expired-holidays',
  { concurrency: 1, lockLifetime: 1000 * 60 * 10 },
  require('./archiveExpiredHolidays.job')
);

// helper: schedule convenience

async function scheduleCheckoutReminder(attendanceId, user) {
  if (!attendanceId || !user) {
    throw new Error('attendanceId and user are required');
  }

  // جلب وقت نهاية الدوام من بيانات الموظف
  const [endHour, endMinute] = (user.workEndTime || '18:00').split(':').map(Number);
  const checkInDate = new Date(); // تاريخ اليوم (من وقت تسجيل الحضور فعليًا)

  // تحديد تاريخ ووقت نهاية الوردية الرسمية لهذا اليوم
  let expectedCheckout = new Date(checkInDate);
  expectedCheckout.setHours(endHour, endMinute, 0, 0);

  // إذا كان الموظف وردية ليلية (مثلاً من 10 مساءً إلى 6 صباحًا)
  if (user.isNightShift && endHour <= 8) {
    expectedCheckout.setDate(expectedCheckout.getDate() + 1);
  }

  // فترة السماح بعد نهاية الدوام (من الـ env أو 30 دقيقة افتراضي)
  const graceMinutes = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
  const reminderTime = new Date(expectedCheckout.getTime() + graceMinutes * 60 * 1000);

  // لو الوقت الحالي خلاص فات موعد التذكير (مثلاً بسبب تأخير في السيرفر)
  if (reminderTime < new Date()) {
    console.log(`[Reminder] Reminder time already passed for attendance ${attendanceId}. Sending immediately.`);
    await agenda.now('sendCheckoutReminder', { attendanceId });
    return;
  }

  // جدولة التذكير في الوقت الصحيح
  await agenda.schedule(reminderTime, 'sendCheckoutReminder', { attendanceId });

  console.log(`[Reminder] Scheduled for ${user.name} at ${reminderTime.toLocaleString('ar-EG')}`);
}

// // ⏰ Run once daily at 12:00 PM to close open attendances
// agenda.every('0 12 * * *', 'closeOpenAttendances');

// // ⏰ Run once every year – Jan 1st at 00:00
// agenda.every('0 0 1 1 *', 'yearlyLeaveReset');


// agenda.every('0 0 1 1 *', 'yearlySickReset');


// start agenda (call from app start)
// async function startAgenda() {
//   await agenda.start();
//   console.log('Agenda started (jobs/agenda.js) — polling every', agenda._processEvery);
// }
async function startAgenda() {
  await agenda.start();

  // ⏰ Daily: close open attendances
  await agenda.every('0 12 * * *', 'closeOpenAttendances');
await agenda.every('30 12 * * *', 'ensureDailyAttendanceSummary');
  // ⏰ Yearly: annual leave reset
  // await agenda.every('0 0 1 1 *', 'yearlyLeaveReset');

  // // ⏰ Yearly: sick leave reset
  // await agenda.every('0 0 1 1 *', 'yearlySickReset');
// once per year – Jan 1st
await agenda.every(
  '0 0 1 1 *',
  'yearly-leave-year-reset'
);
await agenda.every('5 0 * * *', 'archive-expired-holidays');
// كل يوم 12:05 صباحًا

  console.log(
    'Agenda started & jobs scheduled — polling every',
    agenda._processEvery
  );
}


// graceful stop
async function stopAgenda() {
  try {
    await agenda.stop();
    console.log('Agenda stopped gracefully');
  } catch (e) {
    console.warn('Agenda stop failed', e && e.message);
  }
}

module.exports = { agenda, startAgenda, stopAgenda, scheduleCheckoutReminder };
