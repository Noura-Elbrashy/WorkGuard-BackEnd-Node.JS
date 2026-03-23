
//no need
const Queue = require('bull');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Log = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const reminderQueue = new Queue('checkout-reminders', REDIS_URL);

// helper: compute minutes since some date
const minutesSince = (d) => {
  if (!d) return null;
  return Math.floor((Date.now() - new Date(d).getTime()) / 60000);
};

reminderQueue.process(async (job) => {
  const { attendanceId } = job.data;
  if (!attendanceId) return;

  const att = await Attendance.findById(attendanceId).populate('user branch');
  if (!att) {
    // attendance removed or not found
    await Log.create({ action: 'checkoutReminder', status: 'info', reason: 'attendance not found', metadata: { attendanceId } }).catch(()=>{});
    return;
  }

  // if already checked out, nothing to do
  if (att.checkOutTime) return;

  try {
    const user = att.user;
    const email = user && user.email;

    // compute minutes since checkIn or since expected work end if available
    const sinceCheckInMin = minutesSince(att.checkInTime);
    let sinceExpectedEndMin = null;
    if (user && user.workEndTime && att.checkInTime) {
      // try compute expected end time for that shift
      try {
        const start = new Date(att.checkInTime);
        const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
        let expectedEnd = new Date(start);
        expectedEnd.setHours(eh, em, 0, 0);
        // adjust for night shift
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
      reason: 'checkout reminder sent by job',
      metadata: { attendanceId: att._id, sinceCheckInMin, sinceExpectedEndMin }
    }).catch(()=>{});

  } catch (err) {
    console.error('reminder job failed for', attendanceId, err);
    // rethrow to let bull handle retries per job options
    throw err;
  }
});

// optional: graceful shutdown helper
reminderQueue.gracefulClose = async function(timeout = 5000) {
  try {
    await reminderQueue.close();
  } catch (e) {
    console.warn('Failed closing reminderQueue gracefully', e.message);
  }
};

module.exports = reminderQueue;
