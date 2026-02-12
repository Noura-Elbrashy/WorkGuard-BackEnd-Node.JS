// // jobs/closeOpenAttendances.js
// // هذا الـ Job يعمل يوميًا لإبطال أي سجلات حضور مفتوحة من اليوم السابق تلقائيًا.
// // يمنع حساب رواتب زائدة لأيام غير مكتملة ويضمن دقة الخصومات.


const Attendance = require('../models/Attendance');
const Log = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');
const recalculateDayForUser = require('../helpers/recalculateDayForUser'); 
const User = require('../models/User');


 
module.exports = async function closeOpenAttendances(job){
  try {
    // ------------------------------
    // 1) حساب "اليوم الحالي" و "اليوم السابق"
    // ------------------------------
    const today = new Date();
    today.setHours(0, 0, 0, 0); // بداية اليوم الحالي 00:00

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1); // بداية اليوم السابق 00:00

    // ------------------------------
    // 2) البحث عن سجلات اليوم السابق المفتوحة بدون انصراف
    //    - checkInTime بين yesterday و today
    //    - checkOutTime = null أو غير موجود
    //    - invalidated != true
    // ------------------------------
    const openRecords = await Attendance.find({
      checkInTime: { $gte: yesterday, $lt: today },
      $or: [
        { checkOutTime: null },
        { checkOutTime: { $exists: false } },
      ],
      $or: [
        { invalidated: { $exists: false } },
        { invalidated: false },
      ],
    }).populate('user branch');

    console.log(
      `[Agenda] Found ${openRecords.length} open attendance records from ${yesterday.toISOString().split('T')[0]}`
    );

    if (!openRecords.length) {
      return;
    }

    const now = new Date();

    // مصفوفة نحتفظ فيها بالـ userIds اللي اتأثرت علشان نعيد حساب اليوم لكل واحد مرة واحدة
    const affectedUsersMap = new Map(); // key: userId (string) → any meta (نقدر نخزن فيه تواريخ مثلاً لو حبيتي مستقبلاً)

    // ------------------------------
    // 3) إبطال كل السجلات المفتوحة لليوم السابق
    // ------------------------------
    for (const record of openRecords) {
      // أمان: لو مفيش user مربوط لأي سبب، منعدّلوش
      if (!record.user) continue;

      record.invalidated = true;
      record.invalidatedAt = now;
      record.invalidatedBy = 'system_job_closeOpenAttendances';
      record.invalidationReason = 'auto_invalidated_no_checkout';
      // فلاج عشان يبان في الواجهة إنه اتبطل تلقائيًا
record.autoInvalidated = true;
      // يوم غير صالح في الحسابات
      // record.dayStatus = record.dayStatus === 'working'
      //   ? 'invalidated'
      //   : (record.dayStatus || 'invalidated');

      record.reviewRequired = true;
      record.notes = (record.notes || '') +
        `\n[System] تم إبطال السجل تلقائيًا في ${now.toISOString()} لعدم تسجيل الانصراف حتى نهاية اليوم.`;

      // ما نلعبش في durationMinutes هنا، نسيبها زي ما هي أو 0 لو undefined
      record.durationMinutes = record.durationMinutes || 0;

      await record.save();

      // نعلّم إن اليوم ده لازم يتعاد حسابه لليوزر ده
      const userIdStr = String(record.user._id || record.user);
      if (!affectedUsersMap.has(userIdStr)) {
        affectedUsersMap.set(userIdStr, new Set());
      }
      // نخزن تاريخ اليوم (date only) عشان ننده لـ recalculateDayForUser عليه
      const dayKey = new Date(record.checkInTime);
      dayKey.setHours(0, 0, 0, 0);
      affectedUsersMap.get(userIdStr).add(dayKey.getTime());
    }

    // ------------------------------
    // 4) إعادة حساب الأيام لكل موظف تأثر
    // ------------------------------
    for (const [userIdStr, dayKeysSet] of affectedUsersMap.entries()) {
      for (const dayMs of dayKeysSet) {
        const dayDate = new Date(dayMs);
        try {
          const summary = await recalculateDayForUser(userIdStr, dayDate);
          console.log(
            `[Agenda] Recalculated day for user=${userIdStr}, date=${dayDate.toISOString().split('T')[0]}`,
            summary
          );

          // لوج لليوم بعد إعادة الحساب (اختياري بس مفيد)
          await Log.create({
            userId: userIdStr,
            action: 'auto_recalculate_day_after_invalidate',
            status: 'success',
            reason: 'Day recalculated after auto invalidation (no checkout)',
            metadata: {
                jobId: job?.attrs?._id,

              date: dayDate.toISOString().split('T')[0],
              summary,
            },
          });
        } catch (recalcErr) {
          console.error(
            '[Agenda Error] recalculateDayForUser failed:',
            recalcErr && recalcErr.message
          );
          await Log.create({
            userId: userIdStr,
            action: 'auto_recalculate_day_after_invalidate',
            status: 'error',
            reason: recalcErr.message,
            metadata: {
              date: dayDate.toISOString().split('T')[0],
            },
          });
        }
      }
    }

    // ------------------------------
    // 5) لوج عام لعملية الإبطال
    // ------------------------------
    await Log.create({
      action: 'auto_invalidate_open_attendances',
      status: 'success',
      reason: `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لليوم السابق.`,
      metadata: {
        count: openRecords.length,
        date: yesterday.toISOString().split('T')[0],
        recordIds: openRecords.map((r) => r._id.toString()),
      },
    });


// ------------------------------
// 6) Send email report to relevant admins (ENGLISH)
// ------------------------------
try {
  // 🔹 branches affected
  const affectedBranchIds = [
    ...new Set(
      openRecords
        .map(r => r.branch && String(r.branch._id))
        .filter(Boolean)
    )
  ];

  // 🔹 get super admins
  const superAdmins = await User.find({
    role: 'admin',
    'adminScope.type': 'GLOBAL',
    isActive: true,
  }).select('email').lean();

  // 🔹 get branch admins related to affected branches
  const branchAdmins = await User.find({
    role: 'admin',
    'adminScope.type': 'BRANCH',
    'adminScope.branches': { $in: affectedBranchIds },
    isActive: true,
  }).select('email adminScope').lean();

  // 🔹 collect unique emails
  const adminEmails = [
    ...new Set(
      [...superAdmins, ...branchAdmins]
        .map(a => a.email)
        .filter(Boolean)
    ),
  ];

  if (adminEmails.length > 0) {
    const subject = 'Automatic Attendance Invalidation Report';

    const body = `
Hello,

This is an automated system notification.

${openRecords.length} attendance record(s) were automatically invalidated because employees did not check out before the end of the working day.

Date affected: ${yesterday.toISOString().split('T')[0]}

Please review the affected attendance records in the admin dashboard.

Regards,
WorkGuard System
`;

    await sendAlert(
      adminEmails,
      subject,
      body
    );
  }
} catch (mailErr) {
  console.warn(
    '[Agenda Warning] Failed to send admin notification email:',
    mailErr?.message
  );
}

  //   // ------------------------------
  //   // 6) إرسال إيميل تقرير للأدمن (اختياري)
  //   // ------------------------------
  //   const affectedEmails = [
  //     ...new Set(openRecords.map((r) => r.user && r.user.email).filter(Boolean)),
  //   ];

  //   if (affectedEmails.length > 0) {
  //     await sendAlert(
  //       process.env.ADMIN_EMAIL,
  //       'تقرير إبطال سجلات حضور تلقائي',
  //       `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لعدم تسجيل الانصراف حتى نهاية اليوم السابق.\nيرجى مراجعة السجلات في لوحة التحكم.`
  //     ).catch((e) => {
  //       console.warn('Failed to send auto_invalidate report email:', e && e.message);
  //     });
  //   }
  
  } catch (error) {
    console.error('[Agenda Error] Failed to close open attendances:', error.message);

    // تسجيل الخطأ في اللوج
    await Log.create({
      action: 'auto_invalidate_open_attendances',
      status: 'error',
      reason: error.message,
      metadata: { stack: error.stack },
    });

    // نخليه يرمي الخطأ عشان Agenda لو فيها retry تشتغل
    throw error;
  }
};
