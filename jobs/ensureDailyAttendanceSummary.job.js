const User = require('../models/User');
const Log = require('../models/Log');
const getHolidaysMap = require('../helpers/getHolidaysMap');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');

module.exports = async function ensureDailyAttendanceSummary(job) {
  try {
    // 1️⃣ احسب يوم أمس
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - 1);
    targetDate.setHours(0, 0, 0, 0);

    const isoDate = targetDate.toISOString().split('T')[0];
    console.log(`[EnsureSummary] Running for ${isoDate}`);

    // 2️⃣ هات كل الموظفين الفعالين
    const users = await User.find({ isActive: true })
      .select('_id branch workingDaysNames')
      .lean();

    if (!users.length) return;

    // 3️⃣ حضّر الهوليداي لكل فرع
    const holidaysByBranch = new Map();

    for (const user of users) {
      const branchId = user.branch || 'global';

      if (!holidaysByBranch.has(branchId)) {
        const holidays = await getHolidaysMap({
          startDate: targetDate,
          endDate: targetDate,
          branchId: user.branch
        });
        holidaysByBranch.set(branchId, holidays);
      }
    }

    let recalculated = 0;

    // 4️⃣ لف على الموظفين
    for (const user of users) {
      const weekday = targetDate.toLocaleString('en-US', { weekday: 'long' });

      // مش يوم شغل
      if (
        Array.isArray(user.workingDaysNames) &&
        !user.workingDaysNames.includes(weekday)
      ) {
        continue;
      }

      const holidays = holidaysByBranch.get(user.branch || 'global');
      if (holidays && holidays.has(isoDate)) {
        continue;
      }

      // 5️⃣ احسب اليوم (Absent لو مفيش حاجة)
      await recalculateDayForUser(user._id, targetDate);
      recalculated++;
    }

    // 6️⃣ لوج
    await Log.create({
      action: 'ensure_daily_attendance_summary',
      status: 'success',
      reason: 'Ensured daily summary for previous day',
      metadata: {
        date: isoDate,
        recalculatedUsers: recalculated
      }
    });

    console.log(`[EnsureSummary] Done for ${isoDate}, users=${recalculated}`);
  } catch (err) {
    console.error('[EnsureSummary] Failed:', err.message);
    await Log.create({
      action: 'ensure_daily_attendance_summary',
      status: 'error',
      reason: err.message,
      metadata: { stack: err.stack }
    });
    throw err;
  }
};
