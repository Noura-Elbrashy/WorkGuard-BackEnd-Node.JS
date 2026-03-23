// // // jobs/closeOpenAttendances.js
// // // هذا الـ Job يعمل يوميًا لإبطال أي سجلات حضور مفتوحة من اليوم السابق تلقائيًا.
// // // يمنع حساب رواتب زائدة لأيام غير مكتملة ويضمن دقة الخصومات.


// const Attendance = require('../models/Attendance');
// const Log = require('../models/Log');
// const { sendAlert } = require('../config/nodemailer');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser'); 
// const User = require('../models/User');


 
// module.exports = async function closeOpenAttendances(job){
//   try {
//     // ------------------------------
//     // 1) حساب "اليوم الحالي" و "اليوم السابق"
//     // ------------------------------
//     const today = new Date();
//     today.setHours(0, 0, 0, 0); // بداية اليوم الحالي 00:00

//     const yesterday = new Date(today);
//     yesterday.setDate(yesterday.getDate() - 1); // بداية اليوم السابق 00:00

//     // ------------------------------
//     // 2) البحث عن سجلات اليوم السابق المفتوحة بدون انصراف
//     //    - checkInTime بين yesterday و today
//     //    - checkOutTime = null أو غير موجود
//     //    - invalidated != true
//     // ------------------------------
//     const openRecords = await Attendance.find({
//       checkInTime: { $gte: yesterday, $lt: today },
//       $or: [
//         { checkOutTime: null },
//         { checkOutTime: { $exists: false } },
//       ],
//       $or: [
//         { invalidated: { $exists: false } },
//         { invalidated: false },
//       ],
//     }).populate('user branch');

//     console.log(
//       `[Agenda] Found ${openRecords.length} open attendance records from ${yesterday.toISOString().split('T')[0]}`
//     );

//     if (!openRecords.length) {
//       return;
//     }

//     const now = new Date();

//     // مصفوفة نحتفظ فيها بالـ userIds اللي اتأثرت علشان نعيد حساب اليوم لكل واحد مرة واحدة
//     const affectedUsersMap = new Map(); // key: userId (string) → any meta (نقدر نخزن فيه تواريخ مثلاً لو حبيتي مستقبلاً)

//     // ------------------------------
//     // 3) إبطال كل السجلات المفتوحة لليوم السابق
//     // ------------------------------
//     for (const record of openRecords) {
//       // أمان: لو مفيش user مربوط لأي سبب، منعدّلوش
//       if (!record.user) continue;

//       record.invalidated = true;
//       record.invalidatedAt = now;
//       record.invalidatedBy = 'system_job_closeOpenAttendances';
//       record.invalidationReason = 'auto_invalidated_no_checkout';
//       // فلاج عشان يبان في الواجهة إنه اتبطل تلقائيًا
// record.autoInvalidated = true;
//       // يوم غير صالح في الحسابات
//       // record.dayStatus = record.dayStatus === 'working'
//       //   ? 'invalidated'
//       //   : (record.dayStatus || 'invalidated');

//       record.reviewRequired = true;
//       record.notes = (record.notes || '') +
//         `\n[System] تم إبطال السجل تلقائيًا في ${now.toISOString()} لعدم تسجيل الانصراف حتى نهاية اليوم.`;

//       // ما نلعبش في durationMinutes هنا، نسيبها زي ما هي أو 0 لو undefined
//       record.durationMinutes = record.durationMinutes || 0;

//       await record.save();

//       // نعلّم إن اليوم ده لازم يتعاد حسابه لليوزر ده
//       const userIdStr = String(record.user._id || record.user);
//       if (!affectedUsersMap.has(userIdStr)) {
//         affectedUsersMap.set(userIdStr, new Set());
//       }
//       // نخزن تاريخ اليوم (date only) عشان ننده لـ recalculateDayForUser عليه
//       const dayKey = new Date(record.checkInTime);
//       dayKey.setHours(0, 0, 0, 0);
//       affectedUsersMap.get(userIdStr).add(dayKey.getTime());
//     }

//     // ------------------------------
//     // 4) إعادة حساب الأيام لكل موظف تأثر
//     // ------------------------------
//     for (const [userIdStr, dayKeysSet] of affectedUsersMap.entries()) {
//       for (const dayMs of dayKeysSet) {
//         const dayDate = new Date(dayMs);
//         try {
//           const summary = await recalculateDayForUser(userIdStr, dayDate);
//           console.log(
//             `[Agenda] Recalculated day for user=${userIdStr}, date=${dayDate.toISOString().split('T')[0]}`,
//             summary
//           );

//           // لوج لليوم بعد إعادة الحساب (اختياري بس مفيد)
//           await Log.create({
//             userId: userIdStr,
//             action: 'auto_recalculate_day_after_invalidate',
//             status: 'success',
//             reason: 'Day recalculated after auto invalidation (no checkout)',
//             metadata: {
//                 jobId: job?.attrs?._id,

//               date: dayDate.toISOString().split('T')[0],
//               summary,
//             },
//           });
//         } catch (recalcErr) {
//           console.error(
//             '[Agenda Error] recalculateDayForUser failed:',
//             recalcErr && recalcErr.message
//           );
//           await Log.create({
//             userId: userIdStr,
//             action: 'auto_recalculate_day_after_invalidate',
//             status: 'error',
//             reason: recalcErr.message,
//             metadata: {
//               date: dayDate.toISOString().split('T')[0],
//             },
//           });
//         }
//       }
//     }

//     // ------------------------------
//     // 5) لوج عام لعملية الإبطال
//     // ------------------------------
//     await Log.create({
//       action: 'auto_invalidate_open_attendances',
//       status: 'success',
//       reason: `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لليوم السابق.`,
//       metadata: {
//         count: openRecords.length,
//         date: yesterday.toISOString().split('T')[0],
//         recordIds: openRecords.map((r) => r._id.toString()),
//       },
//     });


// // ------------------------------
// // 6) Send email report to relevant admins (ENGLISH)
// // ------------------------------
// try {
//   // 🔹 branches affected
//   const affectedBranchIds = [
//     ...new Set(
//       openRecords
//         .map(r => r.branch && String(r.branch._id))
//         .filter(Boolean)
//     )
//   ];

//   // 🔹 get super admins
//   const superAdmins = await User.find({
//     role: 'admin',
//     'adminScope.type': 'GLOBAL',
//     isActive: true,
//   }).select('email').lean();

//   // 🔹 get branch admins related to affected branches
//   const branchAdmins = await User.find({
//     role: 'admin',
//     'adminScope.type': 'BRANCH',
//     'adminScope.branches': { $in: affectedBranchIds },
//     isActive: true,
//   }).select('email adminScope').lean();

//   // 🔹 collect unique emails
//   const adminEmails = [
//     ...new Set(
//       [...superAdmins, ...branchAdmins]
//         .map(a => a.email)
//         .filter(Boolean)
//     ),
//   ];

//   if (adminEmails.length > 0) {
//     const subject = 'Automatic Attendance Invalidation Report';

//     const body = `
// Hello,

// This is an automated system notification.

// ${openRecords.length} attendance record(s) were automatically invalidated because employees did not check out before the end of the working day.

// Date affected: ${yesterday.toISOString().split('T')[0]}

// Please review the affected attendance records in the admin dashboard.

// Regards,
// WorkGuard System
// `;

//     await sendAlert(
//       adminEmails,
//       subject,
//       body
//     );
//   }
// } catch (mailErr) {
//   console.warn(
//     '[Agenda Warning] Failed to send admin notification email:',
//     mailErr?.message
//   );
// }

//   //   // ------------------------------
//   //   // 6) إرسال إيميل تقرير للأدمن (اختياري)
//   //   // ------------------------------
//   //   const affectedEmails = [
//   //     ...new Set(openRecords.map((r) => r.user && r.user.email).filter(Boolean)),
//   //   ];

//   //   if (affectedEmails.length > 0) {
//   //     await sendAlert(
//   //       process.env.ADMIN_EMAIL,
//   //       'تقرير إبطال سجلات حضور تلقائي',
//   //       `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لعدم تسجيل الانصراف حتى نهاية اليوم السابق.\nيرجى مراجعة السجلات في لوحة التحكم.`
//   //     ).catch((e) => {
//   //       console.warn('Failed to send auto_invalidate report email:', e && e.message);
//   //     });
//   //   }
  
//   } catch (error) {
//     console.error('[Agenda Error] Failed to close open attendances:', error.message);

//     // تسجيل الخطأ في اللوج
//     await Log.create({
//       action: 'auto_invalidate_open_attendances',
//       status: 'error',
//       reason: error.message,
//       metadata: { stack: error.stack },
//     });

//     // نخليه يرمي الخطأ عشان Agenda لو فيها retry تشتغل
//     throw error;
//   }
// };


//-----------------------------------------------------------------------









// jobs/closeOpenAttendances.js
// ✅ tenantId بنجيبه من كل record — الـ job بيشتغل على كل الشركات
// jobs/closeOpenAttendances.js
// ✅ tenantId بنجيبه من كل record — الـ job بيشتغل على كل الشركات
// ✅ الإيميل بيتبعت للأدمن اللي بيخص الموظف في فرعه فقط + Global Admin

const Attendance            = require('../models/Attendance');
const Log                   = require('../models/Log');
const { sendAlert }         = require('../config/nodemailer');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');
const User                  = require('../models/User');

module.exports = async function closeOpenAttendances(job) {
  try {
    const today     = new Date(); today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);

    // ✅ مش بنجيب records متبطلة + checkOutTime مش موجود
    const openRecords = await Attendance.find({
      checkInTime:  { $gte: yesterday, $lt: today },
      checkOutTime: { $exists: false },
      invalidated:  { $ne: true },
    }).populate('user branch');

    const validRecords = openRecords.filter(r => !r.invalidated && r.user);

    console.log(`[Agenda] Found ${validRecords.length} open attendance records from ${yesterday.toISOString().split('T')[0]}`);
    if (!validRecords.length) return;

    const now = new Date();

    // key: `${userId}:${tenantId}` → { userIdStr, tenantId, days, branches }
    const affectedUsersMap = new Map();

    for (const record of validRecords) {
      record.invalidated        = true;
      record.invalidatedAt      = now;
      record.invalidatedBy      = 'system_job_closeOpenAttendances';
      record.invalidationReason = 'auto_invalidated_no_checkout';
      record.autoInvalidated    = true;
      record.reviewRequired     = true;
      record.notes              = (record.notes || '') +
        `\n[System] Auto-invalidated at ${now.toISOString()} — no check-out recorded before end of day.`;
      record.durationMinutes    = record.durationMinutes || 0;
      await record.save();

      const userIdStr = String(record.user._id || record.user);
      const tenantId  = record.tenantId;
      const mapKey    = `${userIdStr}:${String(tenantId || '')}`;
      const branchId  = record.branch?._id ? String(record.branch._id) : null;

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
      const dayKey = new Date(record.checkInTime); dayKey.setHours(0, 0, 0, 0);
      entry.days.add(dayKey.getTime());
      if (branchId) entry.branches.add(branchId);
    }

    // ── recalculate days ──────────────────────────────────────
    for (const { userIdStr, tenantId, days } of affectedUsersMap.values()) {
      for (const dayMs of days) {
        const dayDate = new Date(dayMs);
        try {
          const summary = await recalculateDayForUser(userIdStr, tenantId, dayDate);
          console.log(`[Agenda] Recalculated day for user=${userIdStr}, date=${dayDate.toISOString().split('T')[0]}`);

          await Log.create({
            tenantId,
            userId:   userIdStr,
            action:   'auto_recalculate_day_after_invalidate',
            status:   'success',
            reason:   'Day recalculated after auto invalidation (no checkout)',
            metadata: {
              jobId:   job?.attrs?._id,
              date:    dayDate.toISOString().split('T')[0],
              summary,
            },
          });
        } catch (recalcErr) {
          console.error('[Agenda Error] recalculateDayForUser failed:', recalcErr?.message);
          await Log.create({
            tenantId,
            userId:   userIdStr,
            action:   'auto_recalculate_day_after_invalidate',
            status:   'error',
            reason:   recalcErr.message,
            metadata: { date: dayDate.toISOString().split('T')[0] },
          });
        }
      }
    }

    // ── global system log ─────────────────────────────────────
    await Log.create({
      action:   'auto_invalidate_open_attendances',
      status:   'success',
      reason:   `Auto-invalidated ${validRecords.length} open attendance record(s) for ${yesterday.toISOString().split('T')[0]}`,
      metadata: {
        count:     validRecords.length,
        date:      yesterday.toISOString().split('T')[0],
        recordIds: validRecords.map(r => r._id.toString()),
      },
    });

    // ── notify admins per tenant ──────────────────────────────
    try {
      // نجمع الـ affected records per tenant
      // tenantId → { branches: Set, records: [] }
      const tenantMap = new Map();

      for (const record of validRecords) {
        const tenantId = String(record.tenantId || '');
        const branchId = record.branch?._id ? String(record.branch._id) : null;

        if (!tenantMap.has(tenantId)) {
          tenantMap.set(tenantId, { tenantId: record.tenantId, branches: new Set(), records: [] });
        }

        const entry = tenantMap.get(tenantId);
        if (branchId) entry.branches.add(branchId);
        entry.records.push(record);
      }

      // لكل tenant — نجيب الأدمن المناسب ونبعتله
      for (const { tenantId, branches, records } of tenantMap.values()) {
        const branchIds = [...branches];

        // ✅ Global Admin للشركة دي بس
        // ✅ Branch Admin اللي عنده الفروع المتأثرة بس
        const [globalAdmins, branchAdmins] = await Promise.all([
          User.find({
            tenantId,
            role:               'admin',
            'adminScope.type':  'GLOBAL',
            isActive:           true,
          }).select('email name tenantId').lean(),

          User.find({
            tenantId,
            role:               'admin',
            'adminScope.type':  'BRANCH',
            'adminScope.branches': { $in: branchIds },
            isActive:           true,
          }).select('email name tenantId adminScope').lean(),
        ]);

        // ✅ Branch Admin يتبعتله بس السجلات اللي في فروعه
        const emailJobs = [];

        // Global admins — بيشوفوا كل حاجة
        for (const admin of globalAdmins) {
          if (!admin.email) continue;
          emailJobs.push({
            email:    admin.email,
            tenantId: admin.tenantId,
            count:    records.length,
            records,
          });
        }

        // Branch admins — بيشوفوا فروعهم بس
        for (const admin of branchAdmins) {
          if (!admin.email) continue;
          const adminBranches = new Set((admin.adminScope?.branches || []).map(String));
          const relevantRecords = records.filter(r =>
            r.branch?._id && adminBranches.has(String(r.branch._id))
          );
          if (!relevantRecords.length) continue;
          emailJobs.push({
            email:    admin.email,
            tenantId: admin.tenantId,
            count:    relevantRecords.length,
            records:  relevantRecords,
          });
        }

        // ✅ بعت الإيميلات
        await Promise.allSettled(
          emailJobs.map(({ email, tenantId: tid, count, records: recs }) =>
            sendAlert(
              email,
              'Attendance Invalidation Report — Action Required',
              buildEmailHtml({ count, records: recs, date: yesterday }),
              true,   // isHtml
              tid,    // ✅ إيميل الشركة
            )
          )
        );
      }

    } catch (mailErr) {
      console.warn('[Agenda Warning] Failed to send admin notification emails:', mailErr?.message);
    }

  } catch (error) {
    console.error('[Agenda Error] Failed to close open attendances:', error.message);
    await Log.create({
      action:   'auto_invalidate_open_attendances',
      status:   'error',
      reason:   error.message,
      metadata: { stack: error.stack },
    });
    throw error;
  }
};

/* ============================================================
   Email HTML Builder
============================================================ */
function buildEmailHtml({ count, records, date }) {
  const dateStr = date.toISOString().split('T')[0];

  const rows = records.map(r => `
    <tr>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#1e293b;font-size:0.83rem;">
        ${r.user?.name || '—'}
      </td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:0.83rem;">
        ${r.branch?.name || '—'}
      </td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;color:#64748b;font-size:0.83rem;">
        ${r.checkInTime ? new Date(r.checkInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}
      </td>
      <td style="padding:8px 12px;border-bottom:1px solid #f1f5f9;text-align:center;">
        <span style="background:#fee2e2;color:#b91c1c;font-size:0.75rem;font-weight:600;padding:2px 8px;border-radius:10px;">
          No Check-out
        </span>
      </td>
    </tr>
  `).join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
  <div style="max-width:620px;margin:40px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,#ef4444,#b91c1c);padding:32px 28px;text-align:center;">
      <div style="font-size:40px;margin-bottom:8px;">⚠️</div>
      <h1 style="margin:0;color:#fff;font-size:1.3rem;font-weight:700;">Attendance Invalidation Report</h1>
      <p style="margin:6px 0 0;color:rgba(255,255,255,0.85);font-size:0.88rem;">Automated System Notification — ${dateStr}</p>
    </div>

    <!-- Body -->
    <div style="padding:28px;">
      <p style="color:#1e293b;font-size:0.95rem;margin:0 0 12px;">Hello Admin,</p>
      <p style="color:#475569;font-size:0.9rem;line-height:1.7;margin:0 0 20px;">
        The following <strong>${count}</strong> attendance record(s) were automatically invalidated
        because employees did not check out before the end of the working day on <strong>${dateStr}</strong>.
      </p>

      <!-- Summary box -->
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:16px 20px;margin-bottom:24px;">
        <table style="width:100%;font-size:0.88rem;color:#1e293b;border-collapse:collapse;">
          <tr>
            <td style="padding:5px 0;color:#64748b;">Date Affected</td>
            <td style="padding:5px 0;font-weight:600;text-align:right;">${dateStr}</td>
          </tr>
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

      <!-- Records table -->
      <table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;font-size:0.83rem;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;">Employee</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;">Branch</th>
            <th style="padding:10px 12px;text-align:left;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;">Check-in</th>
            <th style="padding:10px 12px;text-align:center;color:#475569;font-weight:600;border-bottom:1px solid #e2e8f0;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <p style="color:#94a3b8;font-size:0.8rem;line-height:1.6;margin:20px 0 0;">
        Please review and take appropriate action in the admin dashboard.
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
</html>`;
}