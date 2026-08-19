// jobs/cronJobs.js
const cron = require('node-cron');
const subscriptionLifecycleJob = require('./subscriptionLifecycle.job');

const closeOpenAttendancesJob         = require('./closeOpenAttendances');
const ensureDailyAttendanceSummaryJob = require('./ensureDailyAttendanceSummary.job');
const yearlyLeaveYearReset            = require('./yearlyLeaveYearReset.job');
const autoGeneratePayrollJob          = require('./autoGeneratePayroll.job');
const archiveExpiredHolidaysJob       = require('./archiveExpiredHolidays.job');
const processActivationEmailQueue = require('./processActivationEmailQueue.job');
const retryBulkImportBilling = require('./retryBulkImportBilling.job');

const User       = require('../models/User');
const Attendance = require('../models/Attendance');
const Tenant     = require('../models/Tenant');
const Branch     = require('../models/Branch');
const Log        = require('../models/Log');
const { resolveTimezone,getDayBoundaries } = require('../helpers/normalizeDay');
const { sendAlert } = require('../config/nodemailer');

// ── helper: تشغيل job مع error handling ──
async function runJob(name, fn) {
  console.log(`[Cron] Starting: ${name}`);
  try {
    await fn({});
    console.log(`[Cron] Done: ${name}`);
  } catch (err) {
    console.error(`[Cron Error] ${name} failed:`, err?.message);
  }
}

const tasks = [];

/* ============================================================
   startCron
============================================================ */
async function startCron() {

  // ✅ closeOpenAttendances: كل ساعة
  // ليه كل ساعة؟ لأن الموظفين في timezones مختلفة:
  //   - Cairo UTC+3:  شفت 9am-5pm Cairo = 6am-2pm UTC
  //   - Dubai UTC+4:  شفت 9am-5pm Dubai = 5am-1pm UTC
  // لو شغّلناه مرة واحدة بس هنفوّت بعض الـ timezones
  // الـ closeOpenAttendances نفسه بيتحقق من كل record
  // حسب timezone الفرع/الشركة بتاعته
  tasks.push(
    cron.schedule('0 * * * *', () => {
      runJob('closeOpenAttendances', closeOpenAttendancesJob);
    }, { timezone: 'UTC' })
  );

  // ✅ ensureDailyAttendanceSummary: الساعة 3 صبح UTC
  // بعد ما كل الـ timezones خلصت يومها
  tasks.push(
    cron.schedule('0 3 * * *', () => {
      runJob('ensureDailyAttendanceSummary', ensureDailyAttendanceSummaryJob);
    }, { timezone: 'UTC' })
  );

  // ✅ yearlyLeaveYearReset: يناير 1 الساعة 12 منتصف الليل UTC
  tasks.push(
    cron.schedule('0 0 1 1 *', () => {
      runJob('yearlyLeaveYearReset', yearlyLeaveYearReset);
    }, { timezone: 'UTC' })
  );

  // ✅ archiveExpiredHolidays: كل يوم 12:05 صبح UTC
  tasks.push(
    cron.schedule('5 0 * * *', () => {
      runJob('archiveExpiredHolidays', archiveExpiredHolidaysJob);
    }, { timezone: 'UTC' })
  );

  // ✅ autoGeneratePayroll: كل يوم 12:05 صبح UTC


  //6 am UTC 
  tasks.push(
    cron.schedule('0 6 * * *', () => {
      runJob('autoGeneratePayroll', autoGeneratePayrollJob);
    }, { timezone: 'UTC' })
  );


   // ✅ processActivationEmailQueue: كل دقيقتين — يبعت الإيميلات المؤجلة من Bulk Import
  tasks.push(
    cron.schedule('*/2 * * * *', () => {
      runJob('processActivationEmailQueue', processActivationEmailQueue);
    }, { timezone: 'UTC' })
  );
 

  // ✅ retryBulkImportBilling: كل 15 دقيقة — يحاول يحصّل overage charges
  // فشلت وقت الـ bulk import نفسه (لحد 5 محاولات، بعدها failed دايمة للمراجعة اليدوية)
  tasks.push(
    cron.schedule('*/15 * * * *', () => {
      runJob('retryBulkImportBilling', retryBulkImportBilling);
    }, { timezone: 'UTC' })
  );

  // ✅ subscriptionLifecycle: كل يوم 12:05 صبح UTC

   // بيعمل 3 حاجات بالتتابع: تذكيرات 7/3/1 يوم، تحويل الاشتراكات المنتهية
  // لـ expired + بدء Grace Period، وتعليق الشركات اللي خلصت فترة السماح بدون تجديد.

  
  tasks.push(
    cron.schedule('5 0 * * *', () => {
      runJob('subscriptionLifecycle', subscriptionLifecycleJob);
    }, { timezone: 'UTC' })
  );

  console.log('✅ Cron jobs scheduled');
}

/* ============================================================
   stopCron
============================================================ */
function stopCron() {
  tasks.forEach(task => task.stop());
  console.log('Cron jobs stopped');
}

/* ============================================================
   scheduleCheckoutReminder
   ✅ بيحسب وقت الـ reminder حسب timezone الفرع/الشركة
============================================================ */
async function scheduleCheckoutReminder(attendanceId, userId) {
  if (!attendanceId || !userId) throw new Error('attendanceId and userId are required');

  const user = await User.findById(userId)
    .select('name workEndTime workStartTime isNightShift tenantId branches').lean();

  if (!user) {
    console.warn(`[Reminder] User ${userId} not found — sending now`);
    await sendCheckoutReminderById(attendanceId);
    return;
  }

  // ✅ جيب timezone من الفرع أو الشركة
  const branchId = user.branches?.[0];
  const [tenant, branch] = await Promise.all([
    user.tenantId ? Tenant.findById(user.tenantId).select('timezone').lean() : null,
    branchId ? Branch.findOne({ _id: branchId }).select('timezone').lean() : null,
  ]);
  const tz = resolveTimezone(branch, tenant);

  const attendance = await Attendance.findById(attendanceId).select('checkInTime');
  if (!attendance) return;

  // ✅ حساب وقت نهاية الشفت من الـ checkInTime الفعلي
  const [endHour, endMinute] = (user.workEndTime || '18:00').split(':').map(Number);
  const [startHour]          = (user.workStartTime || '00:00').split(':').map(Number);

  const start = new Date(attendance.checkInTime);
  //let expectedCheckout = new Date(start);


  //expectedCheckout.setUTCHours(endHour, endMinute, 0, 0);

//   const parts = new Intl.DateTimeFormat('en-CA', {
//   timeZone: tz,
//   year: 'numeric',
//   month: '2-digit',
//   day: '2-digit'
// }).formatToParts(start);

// const map = {};
// for (const p of parts) {
//   if (p.type !== 'literal') map[p.type] = p.value;
// }

const { queryStart } = getDayBoundaries(start, tz);

const expectedCheckout = new Date(queryStart.getTime() + (endHour * 60 + endMinute) * 60 * 1000);


  // ✅ Night shift
  if (user.isNightShift && endHour <= startHour)
    expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

  const graceMinutes = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
  const reminderTime = new Date(expectedCheckout.getTime() + graceMinutes * 60 * 1000);
  const delay        = reminderTime.getTime() - Date.now();

  if (delay <= 0) {
    console.log(`[Reminder] Already passed for ${attendanceId} tz=${tz} — running now`);
    await sendCheckoutReminderById(attendanceId);
    return;
  }

  setTimeout(async () => {
    await sendCheckoutReminderById(attendanceId);
  }, delay);

  console.log(`[Reminder] Scheduled for ${user.name} at ${reminderTime.toISOString()} tz=${tz} (in ${Math.round(delay / 60000)} min)`);
}

/* ============================================================
   sendCheckoutReminderById
============================================================ */
async function sendCheckoutReminderById(attendanceId) {
  const att = await Attendance.findById(attendanceId).populate('user branch');
  if (!att || att.checkOutTime) return;

  const tenantId        = att.tenantId;
  const user            = att.user;
  const email           = user?.email;
  const sinceCheckInMin = att.checkInTime
    ? Math.floor((Date.now() - new Date(att.checkInTime).getTime()) / 60000)
    : null;

  if (email) {
    await sendAlert(
      email,
      'Reminder: You have not checked out yet',
      buildReminderHtml({ att, user, sinceCheckInMin }),
      true,
      tenantId,
    ).catch(e => console.warn('[Reminder] Email failed:', e.message));
  }

  att.reviewRequired = true;
  att.notes = (att.notes || '') + `\n[system] checkout reminder sent at ${new Date().toISOString()}`;
  await att.save();

  await Log.create({
    tenantId,
    userId:  user?._id || null,
    action:  'checkoutReminderSent',
    status:  'warning',
    reason:  'checkout reminder sent by cron job',
    metadata: { attendanceId: att._id, sinceCheckInMin },
  }).catch(() => {});
}

/* ============================================================
   buildReminderHtml
============================================================ */
function buildReminderHtml({ att, user, sinceCheckInMin }) {
  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#f59e0b,#ef4444);padding:32px 28px;text-align:center;">
      <div style="font-size:40px;margin-bottom:8px;">⏰</div>
      <h1 style="margin:0;color:#fff;font-size:1.4rem;font-weight:700;">Check-out Reminder</h1>
      <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:0.88rem;">Your shift has ended — don't forget to check out</p>
    </div>
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:0.95rem;margin:0 0 16px;">Hello <strong>${user?.name || 'Employee'}</strong>,</p>
      <p style="color:#475569;font-size:0.9rem;line-height:1.7;margin:0 0 20px;">
        Your shift time has passed and we noticed you have not recorded your check-out yet.
      </p>
      <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
        <table style="width:100%;font-size:0.88rem;color:#1e293b;border-collapse:collapse;">
          <tr>
            <td style="padding:4px 0;color:#64748b;">Check-in Time</td>
            <td style="padding:4px 0;font-weight:600;text-align:right;">
              ${att.checkInTime ? new Date(att.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}
            </td>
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
      <p style="color:#94a3b8;font-size:0.8rem;">Record ID: <code style="color:#6366f1;">${att._id}</code></p>
    </div>
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;text-align:center;">
      <p style="margin:0;font-size:0.78rem;color:#94a3b8;">Automated message from <strong>WorkGuard</strong>.</p>
    </div>
  </div>
</body>
</html>`;
}

module.exports = { startCron, stopCron, scheduleCheckoutReminder };