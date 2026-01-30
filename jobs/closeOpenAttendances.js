// // jobs/closeOpenAttendances.js
// // هذا الـ Job يعمل يوميًا لإبطال أي سجلات حضور مفتوحة من اليوم السابق تلقائيًا.
// // يمنع حساب رواتب زائدة لأيام غير مكتملة ويضمن دقة الخصومات.

// const Agenda = require('agenda');
// const Attendance = require('../models/Attendance');
// const Log = require('../models/Log');
// const { sendAlert } = require('../config/nodemailer'); // إذا أردت إرسال إشعارات إيميل إضافية

// const agenda = new Agenda({
//   db: { address: process.env.MONGO_URI, collection: 'agendaJobs' },
//   processEvery: '1 minute', // للاختبار فقط؛ غيرها إلى '30 seconds' في الإنتاج
//   maxConcurrency: 5, // للتعامل مع كميات كبيرة من السجلات
// });

// // تعريف الوظيفة الرئيسية
// agenda.define('closeOpenAttendances', async (job) => {
//   try {
//     // حساب تاريخ اليوم السابق
//     const today = new Date();
//     today.setHours(0, 0, 0, 0);
//     const yesterday = new Date(today);
//     yesterday.setDate(yesterday.getDate() - 1);

//     // البحث عن سجلات اليوم السابق المفتوحة (بدون انصراف وغير مبطلة)
//     const openRecords = await Attendance.find({
//       checkInTime: { $gte: yesterday, $lt: today },
//       checkOutTime: null,
//       invalidated: { $ne: true }, // تجاهل المبطلة سابقًا
//     }).populate('user branch');

//     console.log(`[Agenda] Found ${openRecords.length} open attendance records from ${yesterday.toISOString().split('T')[0]}`);

//     if (openRecords.length === 0) {
//       return; // لا شيء للقيام به
//     }

//     // إعداد عمليات التحديث الجماعي (Bulk Write للكفاءة)
//     const bulkOps = openRecords.map((record) => ({
//       updateOne: {
//         filter: { _id: record._id },
//         update: {
//           $set: {
//             invalidated: true,
//             invalidationReason: 'auto_invalidated_no_checkout',
//             notes: (record.notes || '') + `\n[System] تم إبطال السجل تلقائيًا في ${new Date().toISOString()} لعدم تسجيل الانصراف حتى نهاية اليوم.`,
//             reviewRequired: true, // يتطلب مراجعة الأدمن
//           },
//         },
//       },
//     }));

//     // تنفيذ التحديثات الجماعية
//     const bulkResult = await Attendance.bulkWrite(bulkOps);
//     console.log(`[Agenda] Invalidated ${bulkResult.modifiedCount} records successfully.`);

//     // تسجيل الحدث في اللوغات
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

//     // اختياري: إرسال إيميل إشعار للأدمن أو الموظفين المعنيين
//     // يمكن تخصيصه بناءً على احتياجاتك
//     const affectedUsers = [...new Set(openRecords.map((r) => r.user.email))]; // تجنب التكرار
//     if (affectedUsers.length > 0) {
//       await sendAlert(
//         process.env.ADMIN_EMAIL, // أو قائمة أدمن
//         'تقرير إبطال سجلات حضور تلقائي',
//         `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لعدم تسجيل الانصراف. يرجى مراجعة السجلات في اللوحة الإدارية.`
//       );
//     }

//   } catch (error) {
//     console.error('[Agenda Error] Failed to close open attendances:', error.message);

//     // تسجيل الخطأ في اللوغات
//     await Log.create({
//       action: 'auto_invalidate_open_attendances',
//       status: 'error',
//       reason: error.message,
//       metadata: { stack: error.stack },
//     });

//     // إعادة رمي الخطأ ليتم التعامل معه بواسطة Agenda (إعادة المحاولة إذا مفعلة)
//     throw error;
//   }
// });

// // بدء الجدولة عند جاهزية Agenda
// agenda.on('ready', async () => {
//   // جدولة يومية في الساعة 2:00 صباحًا (توقيت UTC؛ اضبط حسب المنطقة الزمنية)
//   await agenda.every('0 3 * * *', 'closeOpenAttendances');
//   console.log('[Agenda] closeOpenAttendances job scheduled daily at 3:00 AM.');
// });

// // تصدير الـ Agenda للاستخدام في server.js
// module.exports = agenda;

// jobs/closeOpenAttendances.js
// ---------------------------------------------
// Job يومي:
//  - يدور على أي سجلات حضور من "اليوم السابق" لسه مفتوحة بدون انصراف
//  - يبطلها تلقائيًا (invalidated)
//  - يحدد أنها تحتاج مراجعة من الأدمن (reviewRequired)
//  - يعيد حساب اليوم كله للموظف (late / early / transit / غياب) باستدعاء recalculateDayForUser
// ---------------------------------------------
// NOTE:
// Attendance invalidation here is LOG-level only.
// Final day decision is resolved exclusively by recalculateDayForUser

// const Agenda = require('agenda');
const Attendance = require('../models/Attendance');
const Log = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');
const recalculateDayForUser = require('../helpers/recalculateDayForUser'); 


 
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
    // 6) إرسال إيميل تقرير للأدمن (اختياري)
    // ------------------------------
    const affectedEmails = [
      ...new Set(openRecords.map((r) => r.user && r.user.email).filter(Boolean)),
    ];

    if (affectedEmails.length > 0) {
      await sendAlert(
        process.env.ADMIN_EMAIL,
        'تقرير إبطال سجلات حضور تلقائي',
        `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لعدم تسجيل الانصراف حتى نهاية اليوم السابق.\nيرجى مراجعة السجلات في لوحة التحكم.`
      ).catch((e) => {
        console.warn('Failed to send auto_invalidate report email:', e && e.message);
      });
    }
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

// const agenda = new Agenda({
//   db: { address: process.env.MONGO_URI, collection: 'agendaJobs' },
//   processEvery: '1 minute', // كويسة للاختبار؛ في الإنتاج ممكن تخليها '5 minutes' أو '30 seconds'
//   maxConcurrency: 5,
// });

// تعريف الـ Job
// agenda.define('closeOpenAttendances', async (job) => {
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
//       record.dayStatus = record.dayStatus === 'working'
//         ? 'invalidated'
//         : (record.dayStatus || 'invalidated');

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

//     // ------------------------------
//     // 6) إرسال إيميل تقرير للأدمن (اختياري)
//     // ------------------------------
//     const affectedEmails = [
//       ...new Set(openRecords.map((r) => r.user && r.user.email).filter(Boolean)),
//     ];

//     if (affectedEmails.length > 0) {
//       await sendAlert(
//         process.env.ADMIN_EMAIL,
//         'تقرير إبطال سجلات حضور تلقائي',
//         `تم إبطال ${openRecords.length} سجل حضور مفتوح تلقائيًا لعدم تسجيل الانصراف حتى نهاية اليوم السابق.\nيرجى مراجعة السجلات في لوحة التحكم.`
//       ).catch((e) => {
//         console.warn('Failed to send auto_invalidate report email:', e && e.message);
//       });
//     }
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
// });

// ---------------------------------------------
// تشغيل الـ Job يوميًا الساعة 12:00 ظهرًا (وقت السيرفر)
// كرون: "0 12 * * *"
// ---------------------------------------------
// agenda.on('ready', async () => {
//   await agenda.every('0 12 * * *', 'closeOpenAttendances');
//   console.log('[Agenda] closeOpenAttendances job scheduled daily at 12:00.');
// });

// تصدير الـ agenda للاستخدام في server.js
// module.exports = agenda;
