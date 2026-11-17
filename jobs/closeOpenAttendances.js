
/**

// jobs/closeOpenAttendances.js
"attendanceAutomationNote2": "يتم فحص سجلات الحضور المفتوحة بدون تسجيل انصراف تلقائيًا كل ساعة، وقد يتم إبطالها بعد انتهاء فترة السماح المحددة وفقًا لجدول العمل والمنطقة الزمنية الخاصة بالموظف.",

"attendanceAutomationNote3": "قد يتلقى الموظفون تحذيرات تلقائية قبل إبطال سجل الحضور في حال عدم تسجيل الانصراف قبل انتهاء فترة السماح."

"attendanceAutomationNote2": "Open attendance records without check-out are automatically reviewed every hour and may be invalidated after the configured grace period based on the employee's schedule and timezone.",

"attendanceAutomationNote3": "Employees may receive automatic warnings before attendance invalidation if check-out is still missing before the grace period expires."
 */

const { notifyDashboardChanged } = require('../services/notifications/dashboardRealtime.service');

const Attendance            = require('../models/Attendance');
const Log                   = require('../models/Log');
const { sendAlert }         = require('../config/nodemailer');
const AttendanceNotificationService =
  require('../services/notifications/attendanceNotification.service');

const recalculateDayForUser = require('../helpers/recalculateDayForUser');
const User                  = require('../models/User');
const { normalizeDay, resolveTimezone, getDayBoundaries,getTimezoneOffsetMinutes } = require('../helpers/normalizeDay');
const Tenant                = require('../models/Tenant');
const Branch                = require('../models/Branch');

// ── Grace period بعد نهاية الشفت قبل الـ invalidation (default: 60 دقيقة) ──
// const GRACE_PERIOD_MINUTES = Number(process.env.CLOSE_ATTENDANCE_GRACE_MINUTES || 60);


const DEFAULT_GRACE_PERIOD_MINUTES = Number(
  process.env.CLOSE_ATTENDANCE_GRACE_MINUTES || 300
);

const DEFAULT_WARN_BEFORE_MINUTES = Number(
  process.env.CLOSE_ATTENDANCE_WARN_MINUTES || 60
);

/* ============================================================
   closeOpenAttendances Job

   المنطق:
   1. جيب كل الـ attendance records المفتوحة في آخر 30 يوم
   2. لكل record، احسب timezone الفرع أولاً ثم الشركة
   3. احسب expectedCheckout من workEndTime + isNightShift
      باستخدام getDayBoundaries → queryStart + دقائق نهاية الشفت
   4. فلتر واحد بس: expectedCheckout + grace < now → invalidate
      (بيشمل كل الحالات: أمس، من أسبوع، نايت شيفت خلص، إلخ)
   5. بعد الـ invalidation → recalculate اليوم
   6. ابعت إيميل للأدمن

   ليه كل ساعة؟
   - Cairo UTC+3 شفت 5pm = 2pm UTC
   - Dubai UTC+4 شفت 5pm = 1pm UTC
   - كل timezone بيخلص في وقت UTC مختلف
   - الـ job بيشتغل كل ساعة ويتحقق من كل record على حدة
============================================================ */
module.exports = async function closeOpenAttendances(job) {
  try {
    const now = new Date();

    // ── 1. جيب الـ candidates من آخر 30 يوم ─────────────────
    // 30 يوم عشان يشمل أي records قديمة فاتها الـ job
    const searchFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const candidates = await Attendance.find({
      checkInTime:  { $gte: searchFrom },
      checkOutTime: { $exists: false },
      invalidated:  { $ne: true },
    }).populate({
 path:'user',
 select:`
  name
  email
  workStartTime
  workEndTime
  workTimezone
  workingHoursPerDay
  isNightShift
 `
})
.populate({
 path:'branch',
 select:'name timezone'
});

    if (!candidates.length) {
      console.log('[CloseAttendances] No open candidates found');
      return;
    }

    console.log(`[CloseAttendances] Processing ${candidates.length} candidates`);

    // ── 2. فلتر حسب timezone كل record ───────────────────────
    const openRecords = [];
const tenantCache = new Map();
    for (const record of candidates) {
      const tenantKey = String(record.tenantId || 'global');

if (!tenantCache.has(tenantKey)) {
  const tenant = record.tenantId
    ? await Tenant.findById(record.tenantId)
        .select('timezone jobSchedulePreferences')
        .lean()
    : null;

  tenantCache.set(tenantKey, tenant);
}

const tenant = tenantCache.get(tenantKey);

      try {
        if (!record.user) continue;

        /// ✅ timezone priority:
// User Work Timezone → Branch → Tenant → UTC


//         const [tenant, branchDoc] = await Promise.all([
//           record.tenantId ? Tenant.findById(record.tenantId).select('timezone').lean() : null,
//           record.branch?._id ? Branch.findById(record.branch._id).select('timezone').lean() : null,
//         ]);
       

// const tenantTZ = resolveTimezone(branchDoc, tenant);
//      const shiftTZ =
//   record.user?.workTimezone ||
//   tenantTZ;



const branchDoc = record.branch || null;

const tenantTZ = resolveTimezone(branchDoc, tenant);

const shiftTZ =
  record.user?.workTimezone ||
  tenantTZ;



// ------------------------------------------------------
// Close attendance settings
// Tenant-specific settings override server defaults.
// If the tenant has not configured a value,
// fall back to the corresponding .env value.
// ------------------------------------------------------

const closeAttendanceSettings =
  tenant?.jobSchedulePreferences?.closeOpenAttendances;

  const rawGracePeriodMinutes =
  closeAttendanceSettings?.gracePeriodMinutes;

const rawWarnBeforeMinutes =
  closeAttendanceSettings?.warningMinutes;

const gracePeriodMinutes =
  rawGracePeriodMinutes != null &&
  Number.isFinite(Number(rawGracePeriodMinutes)) &&
  Number(rawGracePeriodMinutes) >= 0
    ? Number(rawGracePeriodMinutes)
    : DEFAULT_GRACE_PERIOD_MINUTES;

const warnBeforeMinutes =
  rawWarnBeforeMinutes != null &&
  Number.isFinite(Number(rawWarnBeforeMinutes)) &&
  Number(rawWarnBeforeMinutes) >= 0 &&
  Number(rawWarnBeforeMinutes) <= gracePeriodMinutes
    ? Number(rawWarnBeforeMinutes)
    : Math.min(
        DEFAULT_WARN_BEFORE_MINUTES,
        gracePeriodMinutes
      );
  
        const user          = record.user;
        const workEndTime   = user?.workEndTime   || '18:00';
        const workStartTime = user?.workStartTime || '09:00';
        const isNightShift  = user?.isNightShift  || false;

        const [endHour, endMinute] = workEndTime.split(':').map(Number);
        const [startHour]          = workStartTime.split(':').map(Number);

        // ✅ احسب بداية يوم الـ checkIn حسب timezone الفرع/الشركة
        // مثال Cairo UTC+3: checkIn = 2026-04-05T06:00:00Z (= 9am Cairo)
        //   queryStart = 2026-04-04T21:00:00Z (= midnight Cairo)
        //   endHour=17 → expectedCheckout = queryStart + 17h = 2026-04-05T14:00:00Z (= 5pm Cairo ✅)
        // const checkIn = new Date(record.checkInTime);


        // const { queryStart } = getDayBoundaries(checkIn, shiftTZ);

       

const { summaryDate: dayStart } =
  getDayBoundaries(record.checkInTime, shiftTZ);

const offsetMin =
  getTimezoneOffsetMinutes(dayStart, shiftTZ);

const expectedCheckout = new Date(
  dayStart.getTime()
  + (endHour * 60 + endMinute) * 60000
  - offsetMin * 60000
);

        // let expectedCheckout = new Date(
        //   queryStart.getTime() + (endHour * 60 + endMinute) * 60 * 1000
        // );

        // ✅ Night shift: وقت الخروج في اليوم التالي
        // مثال: startHour=23, endHour=2 → endHour <= startHour → +24h
        if (isNightShift && endHour <= startHour)
          expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

        // ✅ فلتر واحد بس:
        // expectedCheckout + grace < now → invalidate
        // بيشمل: أمس، من أسبوع، نايت شيفت خلص
        // بيحمي: overtime (لو خرج checkOutTime موجود)، شفت لسه شغّالة
        // const expectedWithGrace = new Date(
        //   expectedCheckout.getTime() + GRACE_PERIOD_MINUTES * 60 * 1000
        // );

const expectedWithGrace = new Date(
  expectedCheckout.getTime() +
  gracePeriodMinutes * 60 * 1000
);


const warnFrom = new Date(
  expectedCheckout.getTime() +
  (gracePeriodMinutes - warnBeforeMinutes) * 60 * 1000
);

const warnUntil = expectedWithGrace;




        // ── Checkout Reminder window (بديل الـ setTimeout غير الموثوق) ──
        const reminderAfterMinutes = Number(
          process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30
        );

        const reminderAt = new Date(
          expectedCheckout.getTime() + reminderAfterMinutes * 60000
        );

        // نافذة الساعة اللي الـ job هيشتغل فيها بعد كده (نفس الـ hourly cron)
        const reminderWindowEnd = new Date(reminderAt.getTime() + 60 * 60000);

        if (now >= reminderAt && now < reminderWindowEnd && now < warnFrom) {
          const alreadyReminded = await Log.exists({
            tenantId: record.tenantId,
            action:   'attendance_checkout_reminder',
            'metadata.attendanceId': record._id.toString(),
          });

          if (!alreadyReminded) {
            console.log(`[CloseAttendances] REMINDER for ${record._id}`);

            const sinceCheckInMin = record.checkInTime
              ? Math.floor((now - new Date(record.checkInTime)) / 60000)
              : null;

            await AttendanceNotificationService
              .sendCheckoutReminderToEmployee({
                employee: record.user,
                tenantId: record.tenantId,
                branch: record.branch,
                attendanceId: record._id,

                attendanceDate: record.checkInTime
                  ? normalizeDay(record.checkInTime, shiftTZ).toISOString().slice(0, 10)
                  : null,

                checkInTime: record.checkInTime
                  ? new Date(record.checkInTime).toLocaleTimeString('en-GB', {
                      hour: '2-digit', minute: '2-digit', timeZone: shiftTZ,
                    })
                  : null,

                sinceCheckInMin,
                timezone: shiftTZ,
              })
              .catch((err) => {
                console.warn(
                  `[CloseAttendances] Reminder notification failed for ${record._id}:`,
                  err?.message
                );
              });

            await Log.create({
              tenantId: record.tenantId,
              userId:   String(record.user._id),
              action:   'attendance_checkout_reminder',
              status:   'info',
              reason:   'Checkout reminder sent — employee still open',
              metadata: {
                attendanceId: record._id.toString(),
                expectedCheckout: expectedCheckout.toISOString(),
              },
            }).catch(() => {});
          } else {
            console.log(`[CloseAttendances] REMINDER already sent for ${record._id} — skipping`);
          }

          continue;   // متكملش لباقي الفحوصات في نفس الدورة
        }



        // ── Warning window: لو بين grace/2 و grace → ابعت warning ──
// const WARN_BEFORE_MINUTES = Number(process.env.CLOSE_ATTENDANCE_WARN_MINUTES || 60);
// const warnFrom = new Date(expectedCheckout.getTime() + (GRACE_PERIOD_MINUTES - WARN_BEFORE_MINUTES) * 60 * 1000);
// const warnUntil = expectedWithGrace;



// لو في الـ warning window → ابعت تحذير بس ما تـ invalidateش
// لو في الـ warning window → تحقق إن Warning مش اتبعت قبل كده
if (now >= warnFrom && now < warnUntil) {

  // ✅ تحقق إن Warning مش اتبعت قبل كده في نفس الـ window
  const alreadyWarned = await Log.exists({
    tenantId: record.tenantId,
    action:   'attendance_checkout_warning',
    'metadata.attendanceId': record._id.toString(),
  });

  if (!alreadyWarned) {
    console.log(`[CloseAttendances] WARNING for ${record._id} — sending first warning`);

    const userEmail = record.user?.email;
    if (userEmail) {
      await sendAlert(
        userEmail,
        '⚠️ Attendance Warning — Please check out now',
        buildWarningHtml({ record, expectedCheckout, invalidationTime: warnUntil }),
        true,
        record.tenantId,
      ).catch(() => {});
    }



    await AttendanceNotificationService
  .sendCheckoutWarningToEmployee({
    employee: record.user,
    tenantId: record.tenantId,
    branch: record.branch,
    attendanceId: record._id,

    attendanceDate: record.checkInTime
      ? normalizeDay(
          record.checkInTime,
          record._resolvedTz ||
            record.user?.workTimezone ||
            'UTC'
        ).toISOString().slice(0, 10)
      : null,

    checkInTime: record.checkInTime
      ? new Date(record.checkInTime).toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone:
            record._resolvedTz ||
            record.user?.workTimezone ||
            'UTC',
        })
      : null,

    expectedCheckout: expectedCheckout
      ? new Date(expectedCheckout).toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone:
            record._resolvedTz ||
            record.user?.workTimezone ||
            'UTC',
        })
      : null,
 warningDeadline: warnUntil.toISOString(),   
  timezone: record._resolvedTz,
    // invalidationTime: warnUntil.toISOString(),
  })
  .catch((err) => {
    console.warn(
      `[CloseAttendances] Employee warning notification failed for ${record._id}:`,
      err?.message
    );
  });

    await Log.create({
      tenantId: record.tenantId,
      userId:   String(record.user._id),
      action:   'attendance_checkout_warning',
      status:   'warning',
      reason:   'Employee has not checked out — invalidation pending',
      metadata: {
        attendanceId:     record._id.toString(),
        expectedCheckout: expectedCheckout.toISOString(),
        invalidationAt:   warnUntil.toISOString(),
      },
    }).catch(() => {});

  } else {
    console.log(`[CloseAttendances] WARNING already sent for ${record._id} — skipping`);
  }

  continue;
}


        if (expectedWithGrace < now) {
          // ✅ الشفت خلص وفات الـ grace → invalidate
          record._resolvedTz       = shiftTZ;
          record._expectedCheckout = expectedCheckout;
          openRecords.push(record);
        } else {
          // ❌ الشفت لسه شغّال أو في الـ grace period → skip
          console.log(
            `[CloseAttendances] Skip ${record._id} — shift not ended yet` +
            ` (expected: ${expectedCheckout.toISOString()}, grace until: ${expectedWithGrace.toISOString()}, tz: ${shiftTZ})`
          );
        }

      } catch (err) {
        console.warn(`[CloseAttendances] Could not process record ${record._id}:`, err.message);
      }
    }

    const validRecords = openRecords.filter(r => !r.invalidated && r.user);

    console.log(`[CloseAttendances] Found ${validRecords.length} records to invalidate (from ${candidates.length} candidates)`);

    if (!validRecords.length) {
      console.log('[CloseAttendances] Nothing to invalidate');
      return;
    }

    // ── 3. Invalidate + تجميع الأيام للـ recalculation ──────────
    const affectedUsersMap = new Map();

    for (const record of validRecords) {
      record.invalidated        = true;
      record.invalidatedAt      = now;
      record.invalidatedBy      = 'system_job_closeOpenAttendances';
      record.invalidatedReason  = 'auto_invalidated_no_checkout';
      record.autoInvalidated    = true;
      record.reviewRequired     = true;
      record.notes              = (record.notes || '') +
        `\n[System] Auto-invalidated at ${now.toISOString()} — no check-out recorded before end of day.`;
      record.durationMinutes    = record.durationMinutes || 0;
      // await record.save();




    // notification
// await AttendanceNotificationService
//   .sendAutoInvalidatedToEmployee({
//     employee: record.user,
//     tenantId: record.tenantId,
//     branch: record.branch,
//     attendanceId: record._id,

//     attendanceDate: record.checkInTime
//       ? normalizeDay(
//           record.checkInTime,
//           record._resolvedTz ||
//             record.user?.workTimezone ||
//             'UTC'
//         ).toISOString().slice(0, 10)
//       : null,

//     checkInTime: record.checkInTime
//       ? new Date(record.checkInTime).toLocaleTimeString('en-GB', {
//           hour: '2-digit',
//           minute: '2-digit',
//           timeZone:
//             record._resolvedTz ||
//             record.user?.workTimezone ||
//             'UTC',
//         })
//       : null,

//     expectedCheckout: record._expectedCheckout
//       ? new Date(record._expectedCheckout).toLocaleTimeString('en-GB', {
//           hour: '2-digit',
//           minute: '2-digit',
//           timeZone:
//             record._resolvedTz ||
//             record.user?.workTimezone ||
//             'UTC',
//         })
//       : null,

//     invalidationTime: now.toISOString(),

//     reason: 'AUTO_INVALIDATED_NO_CHECKOUT',
//   })
//   .catch((err) => {
//     console.warn(
//       `[CloseAttendances] Employee notification failed for ${record._id}:`,
//       err?.message
//     );
//   });


   
      const userIdStr = String(record.user._id || record.user);
      const tenantId  = record.tenantId;
      const mapKey    = `${userIdStr}:${String(tenantId || '')}`;
      const branchId  = record.branch?._id ? String(record.branch._id) : null;
      const tz        = record._resolvedTz || 'UTC';

      if (!affectedUsersMap.has(mapKey)) {
        affectedUsersMap.set(mapKey, {
          userIdStr,
          tenantId,
          userName:  record.user?.name  || 'Unknown',
          userEmail: record.user?.email || null,
          days:      new Set(),
          branches:  new Set(),
        });
      }

      const entry  = affectedUsersMap.get(mapKey);
      // ✅ استخدم timezone الفرع/الشركة لتحديد اليوم الصح

      const shiftTZ = record._resolvedTz || 'UTC';

      const dayKey = normalizeDay(record.checkInTime, shiftTZ);
      entry.days.add(dayKey.getTime());
      if (branchId) entry.branches.add(branchId);
    }




    
// bulk write واحد بدل N
await Attendance.bulkWrite(
  validRecords.map(r => ({
    updateOne: {
      filter: { _id: r._id },
      update: {
        $set: {
          invalidated: r.invalidated,
          invalidatedAt: r.invalidatedAt,
          invalidatedBy: r.invalidatedBy,
          invalidatedReason: r.invalidatedReason, 
          autoInvalidated: r.autoInvalidated,
          reviewRequired: r.reviewRequired,
          notes: r.notes,
          durationMinutes: r.durationMinutes,
        },
      },
    },
  }))
);

// تجميع الفروع لكل tenant
const dashboardMap = new Map();
for (const r of validRecords) {
  const key = String(r.tenantId);
  if (!dashboardMap.has(key)) dashboardMap.set(key, { tenantId: r.tenantId, branches: new Set() });
  if (r.branch?._id) dashboardMap.get(key).branches.add(String(r.branch._id));
}
for (const { tenantId, branches } of dashboardMap.values()) {
  notifyDashboardChanged(tenantId, [...branches]);
}

// إشعار الموظفين — نداء واحد بدل N
await AttendanceNotificationService
  .sendAutoInvalidatedToEmployeesBatch(validRecords)
  .catch(err => console.warn('[CloseAttendances] Employee batch notify failed:', err.message));

  
    // ── 4. Recalculate days ──────────────────────────────────────
    for (const { userIdStr, tenantId, days } of affectedUsersMap.values()) {
      for (const dayMs of days) {
        const dayDate = new Date(dayMs);
        try {
          // const summary = await recalculateDayForUser(userIdStr, tenantId, dayDate,tz);
          const summary = await recalculateDayForUser(userIdStr, tenantId, dayDate);

          console.log(`[CloseAttendances] Recalculated user=${userIdStr}, date=${dayDate.toISOString().split('T')[0]}`);

          await Log.create({
            tenantId,
            userId:   userIdStr,
            action:   'auto_recalculate_day_after_invalidate',
            status:   'success',
            reason:   'Day recalculated after auto invalidation (no checkout)',
            metadata: {
              date:    dayDate.toISOString().split('T')[0],
              summary,
            },
          }).catch(() => {});

        } catch (recalcErr) {
          console.error('[CloseAttendances] recalculateDayForUser failed:', recalcErr?.message);
          await Log.create({
            tenantId,
            userId:   userIdStr,
            action:   'auto_recalculate_day_after_invalidate',
            status:   'error',
            reason:   recalcErr.message,
            metadata: { date: dayDate.toISOString().split('T')[0] },
          }).catch(() => {});
        }
      }
    }

    // ── 5. Global system log ─────────────────────────────────────
    await Log.create({
      tenantId: null,
      action:   'auto_invalidate_open_attendances',
      status:   'success',
      reason:   `Auto-invalidated ${validRecords.length} open attendance record(s)`,
      metadata: {
        count:     validRecords.length,
        recordIds: validRecords.map(r => r._id.toString()),
      },
    }).catch(() => {});

    // // ── 6. Notify admins per tenant ──────────────────────────────
    

 // ── 6. Notify admins about auto-invalidated attendances ───────

try {
  const tenantRecordsMap = new Map();

  for (const record of validRecords) {
    const tenantKey = String(record.tenantId || '');

    if (!tenantRecordsMap.has(tenantKey)) {
      tenantRecordsMap.set(tenantKey, {
        tenantId: record.tenantId,
        records: [],
      });
    }

    tenantRecordsMap.get(tenantKey).records.push(record);
  }

  await Promise.allSettled(
    [...tenantRecordsMap.values()].map(
      ({ tenantId, records }) =>
        AttendanceNotificationService
          .sendAutoInvalidatedToAdminsBatch({
            tenantId,
            records,
          })
    )
  );
} catch (notificationErr) {
  console.warn(
    '[CloseAttendances] Admin notification failed:',
    notificationErr?.message
  );
}

  } catch (error) {
    console.error('[CloseAttendances] Job failed:', error.message);
    await Log.create({
      tenantId: null,
      action:   'auto_invalidate_open_attendances',
      status:   'error',
      reason:   error.message,
      metadata: { stack: error.stack },
    }).catch(() => {});
    throw error;
  }
};

/* ============================================================
   buildEmailHtml
   ✅ كل record بيعرض تاريخه الصح حسب timezone الفرع/الشركة
============================================================ */
function buildEmailHtml({ count, records }) {
  const rows = records.map(r => {
    const recordDate = r.checkInTime
      ? normalizeDay(r.checkInTime, r._resolvedTz || 'UTC').toISOString().slice(0, 10)
      : '—';
const checkInTime = r.checkInTime
 ? new Date(r.checkInTime).toLocaleTimeString(
   'en-GB',
   {
    hour:'2-digit',
    minute:'2-digit',
    timeZone: r._resolvedTz || 'UTC'
   }
 )
 : '—';

    // const checkInTime = r.checkInTime
    //   ? new Date(r.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    //   : '—';

    // const expectedCheckout = r._expectedCheckout
    //   ? new Date(r._expectedCheckout).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    //   : '—';
const expectedCheckout = r._expectedCheckout
 ? new Date(r._expectedCheckout).toLocaleTimeString(
   'en-GB',
   {
    hour:'2-digit',
    minute:'2-digit',
    timeZone: r._resolvedTz || 'UTC'
   }
 )
 : '—';
    return `
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#1e293b;font-size:0.83rem;">${r.user?.name || '—'}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:0.83rem;">${r.branch?.name || '—'}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:0.83rem;">${recordDate}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:0.83rem;">${checkInTime}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:0.83rem;">${expectedCheckout}</td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;text-align:center;">
        <span style="background:#fee2e2;color:#b91c1c;font-size:0.75rem;font-weight:600;padding:2px 8px;border-radius:10px;">No Check-out</span>
      </td>
    </tr>`;
  }).join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
  <div style="max-width:660px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

    <div style="background:linear-gradient(135deg,#ef4444,#b91c1c);padding:32px 28px;text-align:center;">
      <div style="font-size:40px;margin-bottom:8px;">⚠️</div>
      <h1 style="margin:0;color:#fff;font-size:1.3rem;font-weight:700;">Attendance Invalidation Report</h1>
      <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:0.88rem;">Automated System Notification</p>
    </div>

    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:0.95rem;margin:0 0 12px;">Hello Admin,</p>
      <p style="color:#475569;font-size:0.9rem;line-height:1.7;margin:0 0 20px;">
        The following <strong>${count}</strong> attendance record(s) were automatically invalidated
        because employees did not check out before the end of their working day.
      </p>

      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:16px 20px;margin-bottom:24px;">
        <table style="width:100%;font-size:0.88rem;color:#1e293b;border-collapse:collapse;">
          <tr>
            <td style="padding:5px 0;color:#64748b;">Records Invalidated</td>
            <td style="padding:5px 0;font-weight:700;text-align:right;color:#ef4444;">${count}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#64748b;">Reason</td>
            <td style="padding:5px 0;font-weight:600;text-align:right;">No check-out recorded</td>
          </tr>
        </table>
      </div>

      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;font-size:0.83rem;">Employee</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;font-size:0.83rem;">Branch</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;font-size:0.83rem;">Date</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;font-size:0.83rem;">Check-in</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;font-size:0.83rem;">Expected Out</th>
            <th style="padding:10px 12px;text-align:center;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;font-size:0.83rem;">Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <p style="color:#94a3b8;font-size:0.8rem;line-height:1.6;margin:20px 0 0;">
        Please review and take appropriate action in the admin dashboard.
      </p>
    </div>

    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;text-align:center;">
      <p style="margin:0;font-size:0.78rem;color:#94a3b8;">
        Automated message from <strong>WorkGuard</strong>. Please do not reply.
      </p>
    </div>
  </div>
</body>
</html>`;
}

function buildWarningHtml({ record, expectedCheckout, invalidationTime }) {
  const user     = record.user;
  const branch   = record.branch;
  const checkIn  = record.checkInTime
    ? new Date(record.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' ,timeZone: record._resolvedTz || record.user.workTimezone || 'UTC'})
    : '—';
  const expected = new Date(expectedCheckout).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' ,timeZone: record._resolvedTz || record.user.workTimezone || 'UTC'});
  const deadline = new Date(invalidationTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' ,timeZone: record._resolvedTz || record.user.workTimezone || 'UTC'});

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
  <div style="max-width:520px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#f59e0b,#d97706);padding:32px 28px;text-align:center;">
      <div style="font-size:40px;margin-bottom:8px;">⚠️</div>
      <h1 style="margin:0;color:#fff;font-size:1.4rem;font-weight:700;">Urgent: Check-out Required</h1>
      <p style="margin:6px 0 0;color:rgba(255,255,255,0.9);font-size:0.88rem;">Your attendance record will be invalidated soon</p>
    </div>
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:0.95rem;margin:0 0 16px;">Hello <strong>${user?.name || 'Employee'}</strong>,</p>
      <p style="color:#475569;font-size:0.9rem;line-height:1.7;margin:0 0 20px;">
        You have not checked out yet. If you do not check out before <strong style="color:#ef4444;">${deadline}</strong>,
        your attendance record will be automatically invalidated and marked for review.
      </p>
      <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
        <table style="width:100%;font-size:0.88rem;color:#1e293b;border-collapse:collapse;">
          <tr>
            <td style="padding:4px 0;color:#64748b;">Check-in Time</td>
            <td style="padding:4px 0;font-weight:600;text-align:right;">${checkIn}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#64748b;">Expected Check-out</td>
            <td style="padding:4px 0;font-weight:600;text-align:right;">${expected}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#64748b;">Branch</td>
            <td style="padding:4px 0;font-weight:600;text-align:right;">${branch?.name || '—'}</td>
          </tr>
          <tr>
            <td style="padding:4px 0;color:#64748b;">Invalidation deadline</td>
            <td style="padding:4px 0;font-weight:700;text-align:right;color:#ef4444;">${deadline}</td>
          </tr>
        </table>
      </div>
      <p style="color:#94a3b8;font-size:0.8rem;">Record ID: <code style="color:#6366f1;">${record._id}</code></p>
    </div>
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;text-align:center;">
      <p style="margin:0;font-size:0.78rem;color:#94a3b8;">Automated message from <strong>WorkGuard</strong>.</p>
    </div>
  </div>
</body>
</html>`;
}