const { scheduleCheckoutReminder } = require('../jobs/agenda');
const Attendance = require("../models/Attendance");
const User = require("../models/User");
const Branch = require("../models/Branch");
const { isWithinRadius } = require("../helpers/location");
const Log = require("../models/Log");
const { sendAlert } = require("../config/nodemailer");
const mongoose = require('mongoose');
const Leave = require('../models/leave.model');
// const reminderQueue = require('../queues/reminderQueue');
const CHECKOUT_REMINDER_AFTER_MINUTES = Number(process.env.CHECKOUT_REMINDER_AFTER_MINUTES || 30);
const TRANSIT_PAID_THRESHOLD_MINUTES = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// التحقق من الجهاز وتسجيله إذا لم يكن مسجلاً
// const verifyAndRegisterDevice =async (user, deviceInfo, req) => {
//   const { deviceId, browserFingerprint, userAgent } = deviceInfo;
  
//   console.log('التحقق من الجهاز:', {
//     deviceId,
//     userAgent,
//     registeredDevicesCount: user.registeredDevices.length,
//     userId: user._id,
//     userName: user.name
//   });
  
//   // البحث عن الجهاز المسجل باستخدام deviceId
//   let registeredDevice = user.registeredDevices.find(d => d.deviceId === deviceId);
  
//   if (!registeredDevice) {
//     // جهاز جديد - تسجيله
//     const approved = user.registeredDevices.length === 0; // أول جهاز يُوافق عليه تلقائيًا
//     console.log('حالة الموافقة على الجهاز:', approved);
    
//     const newDevice = {
//       deviceId,
//       deviceFingerprint: browserFingerprint,
//       userAgent,
//       approved,
//       registeredAt: new Date(),
//       lastUsed: new Date()
//     };
    
//     user.registeredDevices.push(newDevice);
//     await user.save();
    
//     // إرسال تنبيه لجميع الأدمن إذا لم يكن الجهاز الأول
//     if (!approved) {
//       console.log('محاولة إرسال تنبيه لجميع الأدمن...');
//       try {
//         // جلب جميع المستخدمين بصلاحية الأدمن والحسابات النشطة
//         const admins = await User.find({ role: 'admin', isActive: true }).select('email');
        
//         if (admins.length === 0) {
//           console.warn('لم يتم العثور على أي مستخدمين بصلاحية الأدمن');
//           await Log.create({
//             userId: user._id,
//             action: 'newDeviceRegistrationEmailFailed',
//             ip: req.ip,
//             deviceId,
//             deviceFingerprint: browserFingerprint,
//             userAgent,
//             status: 'error',
//             reason: 'لم يتم العثور على أي مستخدمين بصلاحية الأدمن لإرسال الإيميل'
//           });
//         } else {
//           // إرسال الإيميل إلى كل أدمن
//           const emailPromises = admins.map(admin =>
//             sendAlert(
//               admin.email,
//               'طلب موافقة على جهاز جديد',
//               `المستخدم ${user.name || 'غير معروف'} يطلب موافقة على جهاز جديد.\nمعلومات الجهاز: ${userAgent || 'غير متوفر'}`
//             ).then(info => ({ email: admin.email, status: 'success', messageId: info.messageId }))
//               .catch(err => ({ email: admin.email, status: 'error', error: err.message }))
//           );
          
//           const results = await Promise.all(emailPromises);
//           console.log('نتائج إرسال الإيميلات:', results);
          
//           // تسجيل نتائج الإرسال
//           const successfulEmails = results.filter(r => r.status === 'success').map(r => r.email);
//           const failedEmails = results.filter(r => r.status === 'error').map(r => ({ email: r.email, error: r.error }));
          
//           await Log.create({
//             userId: user._id,
//             action: 'newDeviceRegistration',
//             ip: req.ip,
//             deviceId,
//             deviceFingerprint: browserFingerprint,
//             userAgent,
//             status: successfulEmails.length > 0 ? 'pending' : 'error',
//             reason: successfulEmails.length > 0
//               ? `جهاز جديد بانتظار الموافقة، تم إرسال الإيميل إلى: ${successfulEmails.join(', ')}`
//               : 'فشل إرسال الإيميل إلى جميع الأدمن',
//             metadata: {
//               sentTo: successfulEmails,
//               failedTo: failedEmails
//             }
//           });
          
//           // تسجيل الأخطاء الفردية إذا وجدت
//           if (failedEmails.length > 0) {
//             console.error('فشل إرسال الإيميل إلى بعض الأدمن:', failedEmails);
//             await Log.create({
//               userId: user._id,
//               action: 'newDeviceRegistrationEmailFailed',
//               ip: req.ip,
//               deviceId,
//               deviceFingerprint: browserFingerprint,
//               userAgent,
//               status: 'error',
//               reason: `فشل إرسال الإيميل إلى: ${failedEmails.map(f => f.email).join(', ')}`,
//               metadata: { errors: failedEmails }
//             });
//           }
//         }
//       } catch (error) {
//         console.error('خطأ عام أثناء إرسال تنبيهات الأدمن:', error);
//         await Log.create({
//           userId: user._id,
//           action: 'newDeviceRegistrationEmailFailed',
//           ip: req.ip,
//           deviceId,
//           deviceFingerprint: browserFingerprint,
//           userAgent,
//           status: 'error',
//           reason: `خطأ عام أثناء إرسال الإيميل: ${error.message}`
//         });
//       }
//     } else {
//       console.log('الجهاز الأول، تمت الموافقة التلقائية، لا حاجة لإرسال إيميل');
//     }
    
//     return { approved, isNewDevice: true };
//   } else {
//     console.log('الجهاز مسجل مسبقًا، تحديث البيانات:', { deviceId });
//     registeredDevice.lastUsed = new Date();
//     registeredDevice.deviceFingerprint = browserFingerprint;
//     await user.save();
    
//     return { approved: registeredDevice.approved, isNewDevice: false };
//   }
// };

const verifyAndRegisterDevice = async (user, deviceInfo, req) => {
  const { deviceId, browserFingerprint, userAgent } = deviceInfo || {};

  try {
    if (!user.registeredDevices) user.registeredDevices = [];

    console.log('التحقق من الجهاز:', {
      deviceId,
      userAgent,
      registeredDevicesCount: user.registeredDevices.length,
      userId: user._id,
      userName: user.name
    });

    // البحث عن الجهاز المسجل باستخدام deviceId
    let registeredDevice = user.registeredDevices.find(d => d.deviceId === deviceId);

    if (!registeredDevice) {
      // جهاز جديد - تسجيله
      const approved = user.registeredDevices.length === 0; // أول جهاز يُوافق عليه تلقائيًا
      console.log('حالة الموافقة على الجهاز:', approved);

      const newDevice = {
        deviceId,
        deviceFingerprint: browserFingerprint,
        userAgent,
        approved,
        registeredAt: new Date(),
        lastUsed: new Date()
      };

      user.registeredDevices.push(newDevice);

      // حفظ المستخدم بسرعة (ننتظر الحفظ لأننا نريد التأكد من تسجيل الجهاز في DB)
      try {
        await user.save();
      } catch (e) {
        console.error('فشل حفظ المستخدم بعد تسجيل الجهاز الجديد:', e.message);
        // لا نكسر السلوك: نُرجع فشل الموافقة لو حصل خطأ في الحفظ
        return { approved: false, isNewDevice: true, error: e.message };
      }

      // إذا الجهاز ليس الأول - نحتاج إخطار الأدمن لكن بدون حجز التنفيذ
      if (!approved) {
        // سجل حدث في اللوق بأن جهاز جديد بانتظار موافقة (ننتظر كتابة اللوج لأنها صغيرة)
        try {
          await Log.create({
            userId: user._id,
            action: 'newDeviceRegistration',
            ip: req && req.ip,
            deviceId,
            deviceFingerprint: browserFingerprint,
            userAgent,
            status: 'pending',
            reason: 'New device registered, awaiting admin approval',
            timestamp: new Date()
          });
        } catch (e) {
          console.warn('Failed to create log for new device registration:', e.message);
        }

        // إرسال الإيميلات في الخلفية (fire-and-forget) — لا ننتظر النتائج هنا
        (async () => {
          try {
            const admins = await User.find({ role: 'admin', isActive: true }).select('email');
            if (!admins || admins.length === 0) {
              // سجل مشكلة عدم وجود أدمن
              await Log.create({
                userId: user._id,
                action: 'newDeviceRegistrationEmailFailed',
                ip: req && req.ip,
                deviceId,
                deviceFingerprint: browserFingerprint,
                userAgent,
                status: 'error',
                reason: 'No admin users found to notify'
              }).catch(()=>{});
              console.warn('No admin emails found to notify for new device');
              return;
            }

            const emailPromises = admins.map(admin =>
              sendAlert(
                admin.email,
                'طلب موافقة على جهاز جديد',
                `المستخدم ${user.name || 'غير معروف'} يطلب موافقة على جهاز جديد.\nمعلومات الجهاز: ${userAgent || 'غير متوفر'}\nDeviceId: ${deviceId}`
              ).then(info => ({ email: admin.email, status: 'success', messageId: info && info.messageId }))
                .catch(err => ({ email: admin.email, status: 'error', error: err && err.message }))
            );

            // allSettled حتى نتعامل مع كل نتيجة بدون رمي استثناء واحد يوقف الباقي
            const results = await Promise.allSettled(emailPromises);

            // سجّل نتائج الإرسال (خلفي)
            const successful = results.filter(r => r.status === 'fulfilled' && r.value && r.value.status === 'success').map(r => r.value.email);
            const failed = results.filter(r => r.status === 'fulfilled' && r.value && r.value.status === 'error').map(r => ({ email: r.value.email, error: r.value.error }))
              .concat(results.filter(r => r.status === 'rejected').map(r => ({ error: r.reason && r.reason.message })));

            await Log.create({
              userId: user._id,
              action: successful.length ? 'newDeviceRegistration' : 'newDeviceRegistrationEmailFailed',
              ip: req && req.ip,
              deviceId,
              deviceFingerprint: browserFingerprint,
              userAgent,
              status: successful.length ? 'pending' : 'error',
              reason: successful.length ? `Emails sent to: ${successful.join(',')}` : `Email send failures`,
              metadata: { successful, failed }
            }).catch(()=>{});

            if (failed && failed.length) {
              console.error('Failed sending new-device emails to some admins:', failed);
            }
          } catch (bgErr) {
            console.error('Background admin notification failed:', bgErr && bgErr.message);
            await Log.create({
              userId: user._id,
              action: 'newDeviceRegistrationEmailFailed',
              ip: req && req.ip,
              deviceId,
              deviceFingerprint: browserFingerprint,
              userAgent,
              status: 'error',
              reason: `Background notification error: ${bgErr && bgErr.message}`
            }).catch(()=>{});
          }
        })(); // don't await

      } else {
        console.log('الجهاز الأول، تمت الموافقة التلقائية، لا حاجة لإرسال إيميل');
      }

      return { approved, isNewDevice: true };
    } else {
      // الجهاز مسجل مسبقًا - حدّث lastUsed وفingerprint
      console.log('الجهاز مسجل مسبقًا، تحديث البيانات:', { deviceId });
      registeredDevice.lastUsed = new Date();
      registeredDevice.deviceFingerprint = browserFingerprint;
      registeredDevice.userAgent = registeredDevice.userAgent || userAgent;
      try {
        await user.save();
      } catch (e) {
        console.warn('Failed to update registeredDevice lastUsed:', e.message);
      }

      return { approved: registeredDevice.approved, isNewDevice: false };
    }
  } catch (err) {
    console.error('verifyAndRegisterDevice error:', err && err.message);
    // في حال خطأ غير متوقع، لا نمنع عملية الحضور — نرجع false أو نقرر السماح أم لا بناءً على سياساتك
    return { approved: false, isNewDevice: false, error: err && err.message };
  }
};
exports.checkIn = async (req, res) => {
  const session = await mongoose.startSession();
  const ip = req.ip;
  const now = new Date();

  // الحصول على userId بطريقة آمنة
  const userId = req.user &&req.user._id;
  //  (req.user.userId || req.user.id);

  // placeholders (مجهّزين لاستخدام بعد الكوميت)
  const notifications = [];
  let reminderJobPayload = null;
  let createdAttendance = null;

  let notifyAdmins_missingCheckout = false;
  let notifyAdmins_transitExceeded = false;
  let notifyUser_missingCheckout = false;
  let notifyUser_transitExceeded = false;

  try {
    // validations before transaction
    const { lat, lng, branchId, deviceInfo } = req.body;
    if (!userId) return res.status(401).json({ message: 'المستخدم غير مسجل' });
    if (!deviceInfo || !deviceInfo.deviceId) return res.status(400).json({ message: 'معلومات الجهاز مطلوبة' });

    const user = await User.findById(userId).populate('branches');
    if (!user) return res.status(400).json({ message: "المستخدم غير موجود أو بدون فروع" });

    // validate branchId early (قبل أي استعلامات تعتمد عليه)
    if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) {
      return res.status(400).json({ message: 'branchId غير صالح' });
    }

    const branch = await Branch.findById(branchId);
    if (!branch || !user.branches.some(b => String(b._id) === String(branchId))) {
      return res.status(400).json({ message: "فرع غير صالح أو المستخدم غير معين لهذا الفرع" });
    }

    // device verification
    const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
    if (!deviceCheck.approved) {
      return res.status(403).json({ message: "الجهاز غير موافق عليه. طلب موافقة أُرسل.", isNewDevice: deviceCheck.isNewDevice });
    }

    // compute today start/end as Date objects (not timestamps)
    const todayStart = new Date(); todayStart.setHours(0,0,0,0);
    const todayEnd = new Date(); todayEnd.setHours(23,59,59,999);

    // remote permission check (compare days by getTime)
    const hasRemotePermission = (user.remotePermissions || []).some(p => {
      try {
        const pDate = new Date(p.date); pDate.setHours(0,0,0,0);
        const branchMatches = !p.branchId || String(p.branchId) === String(branchId);
        return branchMatches && pDate.getTime() === todayStart.getTime();
      } catch (e) {
        return false;
      }
    });

    // location check
    let isWithin = false;
    if (typeof lat === 'number' && typeof lng === 'number') {
      isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius);
    } else {
      if (hasRemotePermission || branch.allowRemoteCheckin) isWithin = true;
    }
    if (!isWithin && !hasRemotePermission) {
      await Log.create({
        userId, action: 'checkIn', ip, lat, lng,
        deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
        status: 'failed', reason: 'خارج نطاق الفرع'
      }).catch(()=>{});
      return res.status(400).json({ message: "أنت خارج نطاق الفرع!" });
    }

    // transaction: DB ops only
    await session.withTransaction(async () => {
      // find open attendance for today (no checkout) and not invalidated
      const openAttendance = await Attendance.findOne({
        user: userId,
        checkInTime: { $gte: todayStart, $lte: todayEnd },
        checkOutTime: { $exists: false },
        invalidated: { $ne: true }
      }).sort({ checkInTime: -1 }).session(session).lean();

      // prepare safe ids
      const targetBranchId = branchId ? String(branchId) : null;
      let openBranchId = null;
      if (openAttendance && openAttendance.branch) {
        if (typeof openAttendance.branch === 'object' && openAttendance.branch._id) {
          openBranchId = String(openAttendance.branch._id);
        } else {
          openBranchId = String(openAttendance.branch);
        }
      }

      // if there's an open attendance for the same branch -> reject (409 Conflict)
      if (openAttendance && openBranchId && targetBranchId && openBranchId === targetBranchId) {
        // throw to cause transaction abort and be caught outside
        const err = new Error('لديك تسجيل حضور مفتوح لهذا الفرع بالفعل');
        err.isDuplicateOpen = true;
        throw err;
      }

      // handle previous open attendance on different branch (transit) if exists
      if (openAttendance && openBranchId && targetBranchId && openBranchId !== targetBranchId) {
        // we'll modify the previous record (load it as doc to save)
        const prev = await Attendance.findById(openAttendance._id).session(session);
        if (prev) {
          const prevCheckIn = prev.checkInTime instanceof Date ? prev.checkInTime : new Date(prev.checkInTime);
          const prevCheckout = prev.checkOutTime instanceof Date ? prev.checkOutTime : (prev.checkOutTime ? new Date(prev.checkOutTime) : null);
          const prevHadCheckout = !!prevCheckout;

          // try get prev branch thresholds
          let prevBranchDoc = null;
          try { prevBranchDoc = await Branch.findById(prev.branch).session(session); } catch(e) { prevBranchDoc = null; }

          const baseTime = prevCheckout || prevCheckIn;
          const transitGapMinutes = Math.max(0, Math.floor((now - baseTime) / 60000));

          const transitThreshold = (prevBranchDoc && typeof prevBranchDoc.transitThresholdMinutes === 'number' && prevBranchDoc.transitThresholdMinutes != null)
            ? Number(prevBranchDoc.transitThresholdMinutes)
            : ((typeof branch.transitThresholdMinutes === 'number' && branch.transitThresholdMinutes != null)
                ? Number(branch.transitThresholdMinutes)
                : TRANSIT_PAID_THRESHOLD_MINUTES);

          prev.transitFromBranch = prev.branch;
          prev.transitGapMinutes = transitGapMinutes;
          prev.transitPaid = transitGapMinutes <= Number(transitThreshold);
          prev.transitDeductionMinutes = transitGapMinutes > transitThreshold ? (transitGapMinutes - transitThreshold) : 0;

          // if prev had no checkout -> invalidate it
          if (!prevCheckout) {
            prev.invalidated = true;
            prev.invalidatedAt = now;
            prev.invalidatedBy = 'system';
            prev.invalidatedReason = `Auto-invalidated: missing checkout before checking into ${branchId}`;
            prev.notes = (prev.notes || '') + ` | auto-invalidated at ${now.toISOString()}`;
            prev.dayStatus = 'invalidated';
            // when invalidated we do NOT apply transit deduction
            prev.transitPaid = false;
            prev.transitDeductionMinutes = 0;
            prev.durationMinutes = prev.durationMinutes || 0;

            notifyUser_missingCheckout = !!user.email;
            notifyAdmins_missingCheckout = true;
          }

          // if transit exceeded and prev had checkout -> notify later
          if (!prev.transitPaid && prevCheckout) {
            notifyUser_transitExceeded = !!user.email;
            notifyAdmins_transitExceeded = true;
          }

          // compute duration if possible
          try {
            if (prev.checkInTime && prev.checkOutTime && (!prev.durationMinutes || prev.durationMinutes === 0)) {
              prev.durationMinutes = Math.floor((prev.checkOutTime - prevCheckIn) / 60000);
            }
          } catch (e) { /* ignore */ }

          // save prev
          await prev.save({ session });

          // log transit
          await Log.create([{
            userId,
            action: 'transitRecorded',
            status: 'success',
            reason: `Transit recorded for attendance ${prev._id}`,
            metadata: { prevAttendanceId: prev._id, transitGapMinutes, transitThreshold, transitPaid: prev.transitPaid }
          }], { session });

          // prepare reminder job payload for prev (after commit)
          reminderJobPayload = { attendanceId: prev._id.toString(), userId };
        }
      }

      // calculate lateMinutes according to policy
      let lateMinutes = 0;
      if (user.workStartTime) {
        const [startHour, startMin] = (user.workStartTime || '00:00').split(':').map(Number);
        const [endHour] = (user.workEndTime || '00:00').split(':').map(Number);
        let workStart = new Date(now);
        workStart.setHours(startHour, startMin, 0, 0);
        // handle night shift where end < start
        if (endHour < startHour || user.isNightShift) {
          if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
        }

        // if there was an openAttendance but it was invalidated (prev without checkout) -> count lateness here
        const considerPrevInvalidated = Boolean(openAttendance && (!openBranchId || (openBranchId !== targetBranchId)));
        if (!openAttendance) {
          lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
        } else {
          // if prev existed and got invalidated we count lateness for this one
          // (previous logic used prevHadCheckout; we handled invalidation above)
          const prevWasInvalidated = openAttendance && openAttendance.invalidated;
          if (prevWasInvalidated) {
            lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
          } else {
            // if prev had checkout we assume lateness already recorded there
            lateMinutes = 0;
          }
        }
      }

      // create current attendance record inside txn
      const attendance = new Attendance({
        user: userId,
        branch: branchId,
        checkInTime: now,
        locationIn: (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
        dayStatus: 'working',
        lateMinutes,
        deviceFingerprint: deviceInfo.browserFingerprint,
        deviceId: deviceInfo.deviceId,
        deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform, browserFingerprint: deviceInfo.browserFingerprint },
        ipAddress: ip,
        isRemoteCheckin: Boolean(hasRemotePermission || branch.allowRemoteCheckin || !(typeof lat === 'number' && typeof lng === 'number'))
      });

      await attendance.save({ session });
      createdAttendance = attendance;

      // update user stats inside txn (initialize safely and use Number())
      const userDoc = await User.findById(userId).session(session);
      if (userDoc) {
        userDoc.stats = userDoc.stats || {};
        userDoc.stats.totalCheckIns = (Number(userDoc.stats.totalCheckIns) || 0) + 1;
        userDoc.stats.lastCheckIn = now;
        userDoc.stats.totalLateMinutes = (Number(userDoc.stats.totalLateMinutes) || 0) + (lateMinutes || 0);
        await userDoc.save({ session });
      }

      // log checkIn inside txn
      await Log.create([{
        userId,
        action: 'checkIn',
        ip, lat, lng,
        deviceId: deviceInfo.deviceId,
        deviceFingerprint: deviceInfo.browserFingerprint,
        branchId,
        status: 'success',
        metadata: { isWithin, hasRemotePermission, createdAttendanceId: attendance._id }
      }], { session });

    }, {
      readPreference: 'primary',
      readConcern: { level: 'local' },
      writeConcern: { w: 'majority' }
    });

    // AFTER COMMIT: schedule reminder and send notifications (best-effort, non-blocking)
    if (reminderJobPayload &&  typeof scheduleCheckoutReminder === 'function') {
      try {
  const delayMs = CHECKOUT_REMINDER_AFTER_MINUTES * 60 * 1000;
  await scheduleCheckoutReminder(reminderJobPayload.attendanceId, delayMs);
} catch (e) {
        console.warn('failed to enqueue reminder (after commit):', e.message);
        await Log.create({
          userId,
          action: 'checkoutReminder',
          status: 'warning',
          reason: `Failed to schedule agenda reminder after commit: ${e.message}`,
          metadata: reminderJobPayload
        }).catch(()=>{});
      }
    }

    // prepare & send notifications according to flags (admin/user)
    if (notifyUser_missingCheckout) {
      notifications.push({
        to: user.email,
        subject: 'تنبيه: سجل حضور يحتاج مراجعة (انقطاع الانصراف)',
        body: `تم اكتشاف أنك قمت بتسجيل دخول إلى فرع آخر بتاريخ ${now.toLocaleString()} بينما لم تقم بتسجيل انصراف من التسجيل السابق. السجل السابق وضع كـ "غير صالح" تلقائياً. الرجاء التواصل مع الإدارة للمراجعة.`
      });
    }
    if (notifyUser_transitExceeded) {
      notifications.push({
        to: user.email,
        subject: 'تنبيه: زمن التنقل تخطى الحد المسموح',
        body: `زمن التنقل بتاريخ ${now.toLocaleString()} تخطى الحد المسموح. قد يتم تطبيق خصم حسب سياسة الشركة.`
      });
    }
    if (notifyAdmins_missingCheckout) {
      try {
        const admins = await User.find({ role: 'admin', isActive: true }).select('email');
        if (admins && admins.length) {
          notifications.push(...admins.map(a => ({
            to: a.email,
            subject: 'تنبيه: سجل حضور تلقائيًا تم جعله غير صالح (missing checkout)',
            body: `الموظف ${user.name || user._id} لديه سجل سابق لم يتم تسجيل انصرافه وتم وضعه كغير صالح بتاريخ ${now.toLocaleString()}. الرجاء المراجعة.`
          })));
        }
      } catch (e) { console.warn('failed to fetch admins (missingCheckout):', e.message); }
    }
    if (notifyAdmins_transitExceeded) {
      try {
        const admins = await User.find({ role: 'admin', isActive: true }).select('email');
        if (admins && admins.length) {
          notifications.push(...admins.map(a => ({
            to: a.email,
            subject: 'تنبيه: زمن التنقّل تخطى الحد المسموح',
            body: `الموظف ${user.name || user._id} تجاوز زمن التنقّل بتاريخ ${now.toLocaleString()}.`
          })));
        }
      } catch (e) { console.warn('failed to fetch admins (transitExceeded):', e.message); }
    }

    // send notifications asynchronously (fire-and-forget)
    (async () => {
      for (const n of notifications) {
        try {
          if (n.to) await sendAlert(n.to, n.subject, n.body);
        } catch (e) {
          console.warn('notify failed:', e.message);
          await Log.create({
            userId,
            action: 'notifyUserOnCheckIn',
            status: 'warning',
            reason: `Failed notify ${n.to}: ${e.message}`,
            metadata: { notification: n }
          }).catch(()=>{});
        }
      }
    })();

    // response
    return res.json({ message: "تم تسجيل الحضور بنجاح", attendance: createdAttendance, lateMinutes: createdAttendance ? createdAttendance.lateMinutes : null });

  } catch (err) {
    console.error("خطأ في تسجيل الحضور:", err);

    // ensure transaction aborted if something went wrong
    try { await session.abortTransaction(); } catch (e) { /* ignore */ }

    // duplicate open attendance -> return 409 Conflict with friendly message
    if (err && err.isDuplicateOpen) {
      return res.status(409).json({ message: err.message });
    }

    // other known errors
    if (err.message && err.message.includes('branch') && err.message.includes('غير صالح')) {
      return res.status(400).json({ message: err.message });
    }

    await Log.create({
      userId: req.user ?
      //  (req.user.userId || req.user.id) 
       req.user._id: null,
      action: 'checkIn',
      ip: req.ip,
      status: 'error',
      reason: err.message
    }).catch(()=>{});

    return res.status(500).json({ message: "فشل تسجيل الحضور", error: err.message });
  } finally {
    try { await session.endSession(); } catch (e) { /* ignore */ }
  }
};

exports.checkOut = async (req, res) => {
  const { lat, lng, branchId, deviceInfo } = req.body;
  const userId = req.user._id;
  // req.user.userId || req.user.id;
  const ip = req.ip;

  try {
    // التحقق من وجود المستخدم والفروع
    const user = await User.findById(userId).populate('branches');
    if (!user || !user.branches || user.branches.length === 0) {
      return res.status(400).json({ message: "المستخدم أو الفروع غير موجودة" });
    }

    // التحقق من صحة الفرع
    const branch = await Branch.findById(branchId);
    if (!branch || !user.branches.some(b => b._id.toString() === branchId)) {
      return res.status(400).json({ message: "فرع غير صالح أو المستخدم غير معين لهذا الفرع" });
    }

    // التحقق من معلومات الجهاز
    if (!deviceInfo || !deviceInfo.deviceId) {
      return res.status(400).json({ message: "معلومات الجهاز مطلوبة" });
    }

    // التحقق من الجهاز
    const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
    if (!deviceCheck.approved) {
      return res.status(403).json({
        message: "الجهاز غير موافق عليه. تم إرسال طلب للإدارة للموافقة.",
        isNewDevice: deviceCheck.isNewDevice
      });
    }

    // البحث عن سجل الحضور لنفس اليوم - استخدم todayStart/todayEnd (Dates)
    const todayStart = new Date(); todayStart.setHours(0,0,0,0);
    const todayEnd = new Date(); todayEnd.setHours(23,59,59,999);

    const attendance = await Attendance.findOne({
      user: userId,
      branch: branchId,
      checkInTime: { $gte: todayStart, $lte: todayEnd },
      checkOutTime: { $exists: false },
    });

    if (!attendance) {
      return res.status(400).json({ message: "لا يوجد تسجيل حضور اليوم لهذا الفرع" });
    }

    // التحقق من الإذن الخاص للتسجيل عن بُعد
    const hasRemotePermission = (user.remotePermissions || []).some(p => {
      try {
        const pDate = new Date(p.date); pDate.setHours(0,0,0,0);
        return p.branchId && p.branchId.toString() === branchId && pDate.getTime() === todayStart.getTime();
      } catch (e) { return false; }
    });

    // التحقق من الموقع (إلزامي دائمًا ما لم يكن هناك إذن خاص)
    const isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius);
    if (!isWithin && !hasRemotePermission) {
      await Log.create({
        userId,
        action: 'checkOut',
        ip,
        lat,
        lng,
        deviceId: deviceInfo.deviceId,
        deviceFingerprint: deviceInfo.browserFingerprint,
        branchId,
        status: 'failed',
        reason: 'خارج نطاق الفرع وغير مسموح بالتسجيل عن بُعد'
      });
      return res.status(400).json({
        message: "أنت خارج نطاق الفرع ولا يُسمح بالتسجيل عن بُعد!"
      });
    }

    // التحقق من واي فاي الفرع (إذا لم يكن في وضع الطوارئ أو لديه إذن خاص)
    if (!branch.allowRemoteCheckin && !hasRemotePermission) {
      if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
        await Log.create({
          userId,
          action: 'checkOut',
          ip,
          lat,
          lng,
          deviceId: deviceInfo.deviceId,
          deviceFingerprint: deviceInfo.browserFingerprint,
          branchId,
          status: 'failed',
          reason: 'IP غير مسموح (واي فاي غير مسجل)'
        });
        return res.status(403).json({
          message: "يجب الاتصال بواي فاي الفرع المسجل أو الحصول على إذن خاص."
        });
      }
    }

    const now = new Date();
    const durationMs = now - new Date(attendance.checkInTime);
    const durationMinutes = Math.floor(durationMs / 60000);

    let earlyLeaveMinutes = 0;
    if (user.workEndTime) {
      const endParts = (user.workEndTime || '00:00').split(':').map(Number);
      const startParts = (user.workStartTime || '00:00').split(':').map(Number);
      const [endHour, endMin] = endParts;
      const [startHour] = startParts;
      let workEnd = new Date(attendance.checkInTime);
      workEnd.setHours(endHour, endMin, 0, 0);

      if (endHour < startHour || user.isNightShift) {
        workEnd.setDate(workEnd.getDate() + 1);
      }

      earlyLeaveMinutes = now < workEnd ? Math.floor((workEnd - now) / 60000) : 0;
    }

    // تحديث سجل الحضور
    attendance.checkOutTime = now;
    attendance.durationMinutes = durationMinutes;
    attendance.locationOut = { lat, lng };
    attendance.outOfLocation = !isWithin;
    attendance.earlyLeaveMinutes = earlyLeaveMinutes;
    attendance.isRemoteCheckout = !isWithin || branch.allowRemoteCheckin || hasRemotePermission;
    await attendance.save();

    // تسجيل العملية في اللوجات
    await Log.create({
      userId,
      action: 'checkOut',
      ip,
      lat,
      lng,
      deviceId: deviceInfo.deviceId,
      deviceFingerprint: deviceInfo.browserFingerprint,
      branchId,
      status: 'success'
    });

    // تحديث إحصائيات المستخدم - init آمن + استخدام Number()
    user.stats = user.stats || {};
    user.stats.lastCheckOut = now;
    user.stats.totalEarlyLeaves = (Number(user.stats.totalEarlyLeaves) || 0) + (earlyLeaveMinutes || 0);
    await user.save();

    res.json({
      message: "تم تسجيل الانصراف بنجاح",
      attendance,
      durationMinutes,
      outOfLocation: !isWithin,
      earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null
    });

  } catch (err) {
    console.error("خطأ في تسجيل الانصراف:", err);
    await Log.create({
      userId,
      action: 'checkOut',
      ip: req.ip,
      status: 'error',
      reason: err.message
    });
    res.status(500).json({ message: "فشل تسجيل الانصراف", error: err.message });
  }
};

// exports.checkOut = async (req, res) => {
//   const { lat, lng, branchId, deviceInfo } = req.body;
//   const userId = req.user.userId;
//   const ip = req.ip;

//   try {
//     // التحقق من وجود المستخدم والفروع
//     const user = await User.findById(userId).populate('branches');
//     if (!user || !user.branches || user.branches.length === 0) {
//       return res.status(400).json({ message: "المستخدم أو الفروع غير موجودة" });
//     }

//     // التحقق من صحة الفرع
//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => b._id.toString() === branchId)) {
//       return res.status(400).json({ message: "فرع غير صالح أو المستخدم غير معين لهذا الفرع" });
//     }

//     // التحقق من معلومات الجهاز
//     if (!deviceInfo || !deviceInfo.deviceId) {
//       return res.status(400).json({ message: "معلومات الجهاز مطلوبة" });
//     }

//     // التحقق من الجهاز
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved) {
//       return res.status(403).json({ 
//         message: "الجهاز غير موافق عليه. تم إرسال طلب للإدارة للموافقة.",
//         isNewDevice: deviceCheck.isNewDevice
//       });
//     }

//     // البحث عن سجل الحضور لنفس اليوم
//     const today = new Date().setHours(0, 0, 0, 0);
//     const attendance = await Attendance.findOne({
//       user: userId,
//       branch: branchId,
//       checkInTime: { $gte: today },
//       checkOutTime: { $exists: false },
//     });

//     if (!attendance) {
//       return res.status(400).json({ message: "لا يوجد تسجيل حضور اليوم لهذا الفرع" });
//     }

//     // التحقق من الإذن الخاص للتسجيل عن بُعد
//     const hasRemotePermission = user.remotePermissions && user.remotePermissions.some(p => {
//       const today = new Date().setHours(0, 0, 0, 0);
//       return p.branchId.toString() === branchId && new Date(p.date).setHours(0, 0, 0, 0) === today;
//     });

//     // التحقق من الموقع (إلزامي دائمًا ما لم يكن هناك إذن خاص)
//     const isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius);
//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({
//         userId,
//         action: 'checkOut',
//         ip,
//         lat,
//         lng,
//         deviceId: deviceInfo.deviceId,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId,
//         status: 'failed',
//         reason: 'خارج نطاق الفرع وغير مسموح بالتسجيل عن بُعد'
//       });
//       return res.status(400).json({ 
//         message: "أنت خارج نطاق الفرع ولا يُسمح بالتسجيل عن بُعد!" 
//       });
//     }

//     // التحقق من واي فاي الفرع (إذا لم يكن في وضع الطوارئ أو لديه إذن خاص)
//     if (!branch.allowRemoteCheckin && !hasRemotePermission) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({
//           userId,
//           action: 'checkOut',
//           ip,
//           lat,
//           lng,
//           deviceId: deviceInfo.deviceId,
//           deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId,
//           status: 'failed',
//           reason: 'IP غير مسموح (واي فاي غير مسجل)'
//         });
//         return res.status(403).json({ 
//           message: "يجب الاتصال بواي فاي الفرع المسجل أو الحصول على إذن خاص." 
//         });
//       }
//     }

//     const now = new Date();
//     const durationMs = now - attendance.checkInTime;
//     const durationMinutes = Math.floor(durationMs / 60000);

//     let earlyLeaveMinutes = 0;
//     if (user.workEndTime) {
//       const [endHour, endMin] = user.workEndTime.split(':').map(Number);
//       const [startHour] = user.workStartTime.split(':').map(Number);
//       let workEnd = new Date(attendance.checkInTime);
//       workEnd.setHours(endHour, endMin, 0, 0);

//       if (endHour < startHour || user.isNightShift) {
//         workEnd.setDate(workEnd.getDate() + 1);
//       }

//       earlyLeaveMinutes = now < workEnd ? Math.floor((workEnd - now) / 60000) : 0;
//     }

//     // تحديث سجل الحضور
//     attendance.checkOutTime = now;
//     attendance.durationMinutes = durationMinutes;
//     attendance.locationOut = { lat, lng };
//     attendance.outOfLocation = !isWithin;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout = !isWithin || branch.allowRemoteCheckin || hasRemotePermission;
//     await attendance.save();

//     // تسجيل العملية في اللوجات
//     await Log.create({
//       userId,
//       action: 'checkOut',
//       ip,
//       lat,
//       lng,
//       deviceId: deviceInfo.deviceId,
//       deviceFingerprint: deviceInfo.browserFingerprint,
//       branchId,
//       status: 'success'
//     });

//     // تحديث إحصائيات المستخدم
//     user.stats.lastCheckOut = now;
//     if (earlyLeaveMinutes > 0) {
//       user.stats.totalEarlyLeaves += earlyLeaveMinutes;
//     }
//     await user.save();

//     res.json({
//       message: "تم تسجيل الانصراف بنجاح",
//       attendance,
//       durationMinutes,
//       outOfLocation: !isWithin,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null
//     });

//   } catch (err) {
//     console.error("خطأ في تسجيل الانصراف:", err);
//     await Log.create({
//       userId,
//       action: 'checkOut',
//       ip: req.ip,
//       status: 'error',
//       reason: err.message
//     });
//     res.status(500).json({ message: "فشل تسجيل الانصراف", error: err.message });
//   }
// };

exports.recordAbsence = async (req, res) => {
  const { lat, lng, branchId, deviceInfo } = req.body;
  const requestedDays = Number(req.body.days) || 1;
  const userId =req.user._id;
  //  req.user.userId || req.user.id;
  const ip = req.ip;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      if (!user) throw new Error('User not found');

      if (!user.allowRemoteAbsence) throw Object.assign(new Error('غير مصرح لك بتسجيل الغياب عن بُعد'), { status: 403 });

      const branch = await Branch.findById(branchId).session(session);
      if (!branch || !user.branches.some(b => b._id.toString() === branchId)) {
        throw Object.assign(new Error('فرع غير صالح'), { status: 400 });
      }

      if (!deviceInfo || !deviceInfo.deviceId) throw Object.assign(new Error('معلومات الجهاز مطلوبة'), { status: 400 });

      const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
      if (!deviceCheck.approved) throw Object.assign(new Error('الجهاز غير موافق عليه'), { status: 403, meta: { isNewDevice: deviceCheck.isNewDevice } });

      // check existing record for same day
      const todayStart = new Date(); todayStart.setHours(0,0,0,0);
      const todayEnd = new Date(); todayEnd.setHours(23,59,59,999);
      const existingRecord = await Attendance.findOne({
        user: userId,
        branch: branchId,
        checkInTime: { $gte: todayStart, $lte: todayEnd }
      }).session(session);

      if (existingRecord) throw Object.assign(new Error('لقد تم تسجيل حضور أو غياب بالفعل اليوم'), { status: 400 });

      // ensure leaveBalance
      user.leaveBalance = user.leaveBalance || { annualDays:0, sickDays:0, specialDays:0, lastBalanceUpdatedAt: null };
      const available = Number(user.leaveBalance.annualDays || 0);
      const daysReq = Number(requestedDays);

      // determine start/end for leave
      const startDate = new Date(todayStart);
      const endDate = new Date(todayStart);
      if (daysReq > 1) endDate.setDate(endDate.getDate() + Math.floor(daysReq) - 1);

      let newLeave = null;
      let attendance = null;

      if (available >= daysReq) {
        // fully paid
        const paidDays = daysReq;
        user.leaveBalance.annualDays = available - paidDays;
        user.leaveBalance.lastBalanceUpdatedAt = new Date();

        newLeave = await Leave.create([{
          user: userId,
          leaveType: 'annual',
          startDate,
          endDate,
          totalDays: paidDays,
          reason: 'Auto-applied absence (deducted from annual balance)',
          status: 'approved',
          approvedBy: req.user._id,
          // req.user.userId || req.user.id,
          approvedAt: new Date(),
          isPaid: true,
          metadata: { paidDays, unpaidDays: 0, autoApplied: true }
        }], { session });

        // Attendance: mark as leave_paid / onLeave
        attendance = await Attendance.create([{
          user: userId,
          branch: branchId,
          checkInTime: new Date(),
          locationIn: { lat, lng },
          dayStatus: 'leave_paid',
          deviceFingerprint: deviceInfo.browserFingerprint,
          deviceId: deviceInfo.deviceId,
          deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform, browserFingerprint: deviceInfo.browserFingerprint },
          ipAddress: ip,
          isRemoteCheckin: true,
          notes: 'Auto-created attendance for approved paid annual leave (auto-applied)'
        }], { session });

      } else if (available > 0 && available < daysReq) {
        // mixed
        const paidDays = available;
        const unpaidDays = Number((daysReq - available).toFixed(2));
        user.leaveBalance.annualDays = 0;
        user.leaveBalance.lastBalanceUpdatedAt = new Date();

        newLeave = await Leave.create([{
          user: userId,
          leaveType: 'annual',
          startDate,
          endDate,
          totalDays: daysReq,
          reason: 'Auto-applied mixed absence (part paid from annual balance, rest unpaid)',
          status: 'approved',
          approvedBy:req.user._id,
          //  req.user.userId || req.user.id,
          approvedAt: new Date(),
          isPaid: false,
          metadata: { paidDays, unpaidDays, autoApplied: true }
        }], { session });

        attendance = await Attendance.create([{
          user: userId,
          branch: branchId,
          checkInTime: new Date(),
          locationIn: { lat, lng },
          dayStatus: 'partial_leave',
          deviceFingerprint: deviceInfo.browserFingerprint,
          deviceId: deviceInfo.deviceId,
          deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform, browserFingerprint: deviceInfo.browserFingerprint },
          ipAddress: ip,
          isRemoteCheckin: true,
          notes: `Auto-created attendance for mixed leave (paid ${paidDays}, unpaid ${unpaidDays})`
        }], { session });

      } else {
        // no balance -> unpaid absence
        attendance = await Attendance.create([{
          user: userId,
          branch: branchId,
          checkInTime: new Date(),
          locationIn: { lat, lng },
          dayStatus: 'absent',
          deviceFingerprint: deviceInfo.browserFingerprint,
          deviceId: deviceInfo.deviceId,
          deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform, browserFingerprint: deviceInfo.browserFingerprint },
          ipAddress: ip,
          isRemoteCheckin: true
        }], { session });
      }

      // save user changes within session
      await user.save({ session });

      // create log
      await Log.create([{
        userId,
        action: available >= daysReq ? 'recordAbsenceAutoLeave_paid' : (available > 0 ? 'recordAbsenceAutoLeave_mixed' : 'recordAbsence_noBalance'),
        ip,
        lat,
        lng,
        deviceId: deviceInfo.deviceId,
        deviceFingerprint: deviceInfo.browserFingerprint,
        branchId,
        status: 'success',
        reason: available >= daysReq ? `Auto-applied ${daysReq} paid annual day(s)` : (available > 0 ? `Auto-applied mixed: paid ${available}, unpaid ${daysReq - available}` : 'Recorded absence without annual balance'),
        metadata: { attendanceId: attendance[0]._id, leaveId: newLeave ? newLeave[0]._id : null }
      }], { session });

      // notify admins (don't fail transaction if send fails)
      (async () => {
        try {
          const admins = await User.find({ role: 'admin', isActive: true }).select('email');
          const emails = admins.map(a => a.email).filter(Boolean);
          if (emails.length) {
            await Promise.all(emails.map(email => sendAlert(
              email,
              'تنبيه: غياب تم تسجيله تلقائياً',
              `الموظف ${user.name} سجل غياب بتاريخ ${todayStart.toDateString()}.`
            )));
          }
        } catch (e) {
          console.warn('notify admins failed:', e.message);
        }
      })();

      // respond (we're inside transaction but response should be sent after commit)
      res.__recordAbsence_result = { message: "تم تسجيل الغياب وتم تطبيق السياسة تلقائياً", attendance: attendance[0], leave: newLeave ? newLeave[0] : null };
    }); // end withTransaction

    // after successful commit:
    return res.json(res.__recordAbsence_result);

  } catch (err) {
    console.error('Error recordAbsence transaction:', err);
    if (err.status) return res.status(err.status).json({ message: err.message });
    await Log.create({ userId: req.user ? 
      // (req.user.userId || req.user.id) 
      req.user._id: null, action: 'recordAbsenceError', ip: req.ip, status: 'error', reason: err.message }).catch(()=>{});
    return res.status(500).json({ message: "فشل تسجيل الغياب", error: err.message });
  } finally {
    session.endSession();
  }
};


exports.grantRemotePermission = async (req, res) => {
  const { userId, branchId, date, reason } = req.body;

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'المستخدم غير موجود' });
    }

    if (!user.remotePermissions) user.remotePermissions = [];
    
    user.remotePermissions.push({ 
      branchId, 
      date: new Date(date),
      grantedBy: req.user._id,
      // req.user.userId,
      reason: reason || 'إذن خاص من الإدارة'
    });
    await user.save();

    await Log.create({
      userId,
      action: 'remotePermissionGranted',
      branchId,
      status: 'success',
      reason: `تم منح إذن التسجيل عن بُعد لتاريخ ${date}`
    });

    res.json({ message: 'تم منح الإذن للتسجيل عن بُعد لليوم المحدد' });
  } catch (err) {
    res.status(500).json({ message: 'فشل منح الإذن', error: err.message });
  }
};

exports.toggleEmergency = async (req, res) => {
  const { branchId, allowRemote } = req.body;

  try {
    if (branchId) {
      // تفعيل/إلغاء لفرع محدد
      const branch = await Branch.findById(branchId);
      if (!branch) {
        return res.status(404).json({ message: 'الفرع غير موجود' });
      }
      branch.allowRemoteCheckin = allowRemote;
      await branch.save();
      
      await Log.create({
        userId:req.user._id,
        //  req.user.userId,
        action: 'emergencyModeToggle',
        branchId,
        status: 'success',
        reason: `وضع الطوارئ ${allowRemote ? 'مفعل' : 'معطل'} للفرع ${branch.name}`
      });
      
      res.json({ message: `وضع الطوارئ ${allowRemote ? 'مفعل' : 'معطل'} للفرع ${branch.name}` });
    } else {
      // تفعيل/إلغاء لجميع الفروع
      await Branch.updateMany({}, { allowRemoteCheckin: allowRemote });
      
      await Log.create({
        userId:req.user._id,
        //  req.user.userId,
        action: 'emergencyModeToggle',
        status: 'success',
        reason: `وضع الطوارئ ${allowRemote ? 'مفعل' : 'معطل'} لجميع الفروع`
      });
      
      res.json({ message: `وضع الطوارئ ${allowRemote ? 'مفعل' : 'معطل'} لجميع الفروع` });
    }
  } catch (err) {
    console.error('خطأ في تبديل وضع الطوارئ:', err);
    res.status(500).json({ message: 'فشل تبديل وضع الطوارئ', error: err.message });
  }
};

exports.getUserAttendance = async (req, res) => {
  try {
    const records = await Attendance.find({ user: req.params.id })
      .populate('branch', 'name')
      .sort({ checkInTime: -1 });

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// إدارة موافقة الأجهزة
exports.approveDevice = async (req, res) => {
  const { userId, deviceId, approve } = req.body;

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'المستخدم غير موجود' });
    }

    const device = user.registeredDevices.find(d => d.deviceId === deviceId);
    if (!device) {
      return res.status(404).json({ message: 'الجهاز غير موجود' });
    }

    device.approved = approve;
    device.approvedAt = approve ? new Date() : null;
    device.approvedBy = req.user._id;
    // req.user.userId;
    await user.save();

    await Log.create({
      userId,
      action: approve ? 'deviceApproval' : 'deviceRejection',
      deviceId,
      status: 'success',
      reason: approve ? 'تم الموافقة على الجهاز' : 'تم رفض الجهاز'
    });

    res.json({ 
      message: approve ? 'تم الموافقة على الجهاز بنجاح' : 'تم رفض الجهاز',
      device 
    });
  } catch (err) {
    console.error('خطأ في موافقة الجهاز:', err);
    res.status(500).json({ message: 'فشل في معالجة طلب الموافقة', error: err.message });
  }
};

// عرض الأجهزة المنتظرة للموافقة
exports.getPendingDevices = async (req, res) => {
  try {
    const users = await User.find({
      'registeredDevices.approved': false
    }).select('name email registeredDevices');

    const pendingDevices = [];
    users.forEach(user => {
      user.registeredDevices.forEach(device => {
        if (!device.approved) {
          pendingDevices.push({
            userId: user._id,
            userName: user.name,
            userEmail: user.email,
            deviceId: device.deviceId,
            deviceFingerprint: device.deviceFingerprint,
            userAgent: device.userAgent,
            registeredAt: device.registeredAt,
            lastUsed: device.lastUsed
          });
        }
      });
    });

    res.json(pendingDevices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// تقارير الحضور
exports.getAttendanceReports = async (req, res) => {
  try {
    const { branchId } = req.params;
    const { startDate, endDate, userId } = req.query;

    let query = {};
    
    if (branchId !== 'all') {
      query.branch = branchId;
    }
    
    if (userId) {
      query.user = userId;
    }
    
    if (startDate && endDate) {
      query.checkInTime = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const records = await Attendance.find(query)
      .populate('user', 'name email')
      .populate('branch', 'name')
      .sort({ checkInTime: -1 })
      .limit(1000); // محدود بـ 1000 سجل

    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// سجلات الأمان
exports.getSecurityLogs = async (req, res) => {
  try {
    const { page = 1, limit = 100, securityLevel, status } = req.query;

    let query = {};
    
    if (securityLevel) {
      query.securityLevel = securityLevel;
    }
    
    if (status) {
      query.status = status;
    }

    const logs = await Log.find(query)
      .populate('userId', 'name email')
      .populate('branchId', 'name')
      .sort({ timestamp: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Log.countDocuments(query);

    res.json({
      logs,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalLogs: total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
// adminUpdateAttendance
// exports.adminUpdateAttendance = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const updates = req.body; // مقبول: checkInTime, checkOutTime, dayStatus, notes, branch, deviceInfo
//     const attendance = await Attendance.findById(id).populate('user');
//     if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });

//     // حفظ القيم القديمة للّوغ
//     const before = {
//       checkInTime: attendance.checkInTime,
//       checkOutTime: attendance.checkOutTime,
//       dayStatus: attendance.dayStatus,
//       lateMinutes: attendance.lateMinutes,
//       earlyLeaveMinutes: attendance.earlyLeaveMinutes,
//     };

//     // تطبيق التحديثات المسموح بها
//     if (updates.checkInTime) attendance.checkInTime = new Date(updates.checkInTime);
//     if (updates.checkOutTime) attendance.checkOutTime = new Date(updates.checkOutTime);
//     if (updates.dayStatus) attendance.dayStatus = updates.dayStatus;
//     if (updates.locationIn) attendance.locationIn = updates.locationIn;
//     if (updates.locationOut) attendance.locationOut = updates.locationOut;
//     if (updates.notes !== undefined) attendance.notes = updates.notes;

//     // إعادة حساب مدة العمل ومواعيد التأخير/انصراف مبكر
//     if (attendance.checkInTime && attendance.checkOutTime) {
//       const durationMs = attendance.checkOutTime - attendance.checkInTime;
//       attendance.durationMinutes = Math.floor(durationMs / 60000);
//     } else {
//       attendance.durationMinutes = undefined;
//     }

//     // إعادة حساب lateMinutes / earlyLeaveMinutes اعتمادًا على جدول المستخدم
//     const user = attendance.user;
//     if (user && user.workStartTime) {
//       const date = new Date(attendance.checkInTime || attendance.createdAt || new Date());
//       const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//       const workStart = new Date(date); workStart.setHours(sh, sm, 0, 0);
//       attendance.lateMinutes = attendance.checkInTime && attendance.checkInTime > workStart
//         ? Math.floor((attendance.checkInTime - workStart) / 60000)
//         : 0;
//     }
//     if (user && user.workEndTime && attendance.checkOutTime) {
//       const date = new Date(attendance.checkInTime || attendance.createdAt || new Date());
//       const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
//       const workEnd = new Date(attendance.checkInTime || attendance.createdAt || new Date());
//       workEnd.setHours(eh, em, 0, 0);
//       // تعديل للوردية الليلية
//       const [sh] = (user.workStartTime || '00:00').split(':').map(Number);
//       if (user.isNightShift && eh <= sh) workEnd.setDate(workEnd.getDate() + 1);
//       attendance.earlyLeaveMinutes = attendance.checkOutTime && attendance.checkOutTime < workEnd
//         ? Math.floor((workEnd - attendance.checkOutTime) / 60000)
//         : 0;
//     }

//     attendance.reviewedBy = req.user.userId || req.user.id;
//     attendance.reviewedAt = new Date();
//     attendance.reviewRequired = true; // علامة إن الأدمن عبّرر

//     await attendance.save();

//     // حدث إحصائيات المستخدم (مثلاً lastCheckIn/lastCheckOut/totals) - اختياري
//     try {
//       const u = await User.findById(user._id);
//       if (attendance.checkInTime) u.stats.lastCheckIn = attendance.checkInTime;
//       if (attendance.checkOutTime) u.stats.lastCheckOut = attendance.checkOutTime;
//       // تحديث مجموع دقائق التأخير والانصراف الحذري (اضيفي أو اخصري الفرق القديم -> الجديد)
//       // هنا نقول: نعيد حساب كامل أو نعمل تعديل بسيط - البساطة: نضيف الفروق
//       await u.save();
//     } catch (e) {
//       console.warn('Failed to update user stats after admin edit', e.message);
//     }

//     // سجل لوج للتتبع
//     await Log.create({
//       userId: req.user.userId || req.user.id,
//       action: 'adminEditAttendance',
//       timestamp: new Date(),
//       status: 'success',
//       reason: `Edited attendance ${id}`,
//       metadata: { before, after: attendance }
//     });

//     res.json({ message: 'Attendance updated', attendance });
//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     res.status(500).json({ message: 'Failed to update attendance', error: err.message });
//   }
// };
// exports.adminUpdateAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
//   try {
//     const { id } = req.params;
//     const rawUpdates = req.body || {}; // incoming updates
//     // only allow a whitelist of updatable fields
//     const allowed = ['checkInTime', 'checkOutTime', 'dayStatus', 'notes', 'branch', 'locationIn', 'locationOut', 'deviceInfo'];
//     const updates = {};
//     for (const k of allowed) {
//       if (Object.prototype.hasOwnProperty.call(rawUpdates, k)) updates[k] = rawUpdates[k];
//     }

//     await session.withTransaction(async () => {
//       const attendance = await Attendance.findById(id).populate('user').session(session);
//       if (!attendance) throw Object.assign(new Error('Attendance record not found'), { status: 404 });

//       // snapshot before
//       const before = {
//         checkInTime: attendance.checkInTime ? new Date(attendance.checkInTime) : null,
//         checkOutTime: attendance.checkOutTime ? new Date(attendance.checkOutTime) : null,
//         dayStatus: attendance.dayStatus,
//         lateMinutes: Number(attendance.lateMinutes) || 0,
//         earlyLeaveMinutes: Number(attendance.earlyLeaveMinutes) || 0,
//       };

//       // apply safe updates
//       if (updates.checkInTime) {
//         const d = new Date(updates.checkInTime);
//         if (isNaN(d.getTime())) throw new Error('Invalid checkInTime');
//         attendance.checkInTime = d;
//       }
//       if (updates.checkOutTime) {
//         const d = new Date(updates.checkOutTime);
//         if (isNaN(d.getTime())) throw new Error('Invalid checkOutTime');
//         attendance.checkOutTime = d;
//       }
//       if (updates.dayStatus) attendance.dayStatus = updates.dayStatus;
//       if (updates.locationIn) attendance.locationIn = updates.locationIn;
//       if (updates.locationOut) attendance.locationOut = updates.locationOut;
//       if (updates.branch) attendance.branch = updates.branch;
//       if (updates.deviceInfo) attendance.deviceInfo = updates.deviceInfo;
//       if (updates.notes !== undefined) attendance.notes = updates.notes;

//       // recalc duration
//       if (attendance.checkInTime && attendance.checkOutTime) {
//         const durationMs = new Date(attendance.checkOutTime) - new Date(attendance.checkInTime);
//         attendance.durationMinutes = isFinite(durationMs) ? Math.max(0, Math.floor(durationMs / 60000)) : undefined;
//       } else {
//         attendance.durationMinutes = undefined;
//       }

//       // recalc lateness / early leave based on user's schedule (if populated)
//       const user = attendance.user;
//       // compute a date base for comparisons
//       const baseDate = attendance.checkInTime || attendance.createdAt || new Date();

//       // recalc lateMinutes
//       let newLate = 0;
//       if (user && user.workStartTime && attendance.checkInTime) {
//         const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//         const [eh] = (user.workEndTime || '00:00').split(':').map(Number);
//         const workStart = new Date(baseDate);
//         workStart.setHours(sh, sm, 0, 0);
//         // handle night shift
//         if ((eh < sh || user.isNightShift) && (attendance.checkInTime.getHours() < sh)) {
//           workStart.setDate(workStart.getDate() - 1);
//         }
//         newLate = attendance.checkInTime > workStart ? Math.floor((attendance.checkInTime - workStart) / 60000) : 0;
//       }

//       // recalc earlyLeaveMinutes
//       let newEarly = 0;
//       if (user && user.workEndTime && attendance.checkOutTime) {
//         const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
//         const [sh] = (user.workStartTime || '00:00').split(':').map(Number);
//         const workEnd = new Date(attendance.checkInTime || attendance.createdAt || new Date());
//         workEnd.setHours(eh || 0, em || 0, 0, 0);
//         if (user.isNightShift && eh <= sh) workEnd.setDate(workEnd.getDate() + 1);
//         newEarly = attendance.checkOutTime < workEnd ? Math.floor((workEnd - attendance.checkOutTime) / 60000) : 0;
//       }

//       // assign recalculated values
//       attendance.lateMinutes = Number(newLate) || 0;
//       attendance.earlyLeaveMinutes = Number(newEarly) || 0;

//       // mark review info
//       attendance.reviewedBy = req.user.userId || req.user.id;
//       attendance.reviewedAt = new Date();
//       attendance.reviewRequired = true;

//       await attendance.save({ session });

//       // update user stats: adjust by diffs (more robust than blindly adding)
//       try {
//         if (user && user._id) {
//           const u = await User.findById(user._id).session(session);
//           if (u) {
//             if (!u.stats) u.stats = {};
//             // ensure numeric defaults
//             u.stats.totalLateMinutes = Number(u.stats.totalLateMinutes) || 0;
//             u.stats.totalEarlyLeaves = Number(u.stats.totalEarlyLeaves) || 0;

//             const deltaLate = (Number(attendance.lateMinutes) || 0) - (Number(before.lateMinutes) || 0);
//             const deltaEarly = (Number(attendance.earlyLeaveMinutes) || 0) - (Number(before.earlyLeaveMinutes) || 0);

//             u.stats.totalLateMinutes = Math.max(0, u.stats.totalLateMinutes + deltaLate);
//             u.stats.totalEarlyLeaves = Math.max(0, u.stats.totalEarlyLeaves + deltaEarly);

//             // update last check times if applicable
//             if (attendance.checkInTime) u.stats.lastCheckIn = attendance.checkInTime;
//             if (attendance.checkOutTime) u.stats.lastCheckOut = attendance.checkOutTime;

//             await u.save({ session });
//           }
//         }
//       } catch (e) {
//         // don't fail the whole transaction for stats update, but log
//         console.warn('Failed to update user stats after admin edit', e && e.message);
//       }

//       // create audit log (inside transaction for consistency)
//       await Log.create([{
//         userId: req.user.userId || req.user.id,
//         action: 'adminEditAttendance',
//         timestamp: new Date(),
//         status: 'success',
//         reason: `Edited attendance ${id}`,
//         metadata: { before, after: attendance }
//       }], { session });

//       // end transaction block
//       // return the updated attendance via closure (we'll fetch/send after commit)
//     }); // end withTransaction

//     // re-fetch the attendance to return a clean object (outside session)
//     const updated = await Attendance.findById(id).populate('user');
//     return res.json({ message: 'Attendance updated', attendance: updated });
//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     if (err.status === 404) return res.status(404).json({ message: err.message });
//     return res.status(500).json({ message: 'Failed to update attendance', error: err.message });
//   } finally {
//     try { await session.endSession(); } catch(e){/**/}
//   }
// };
exports.adminUpdateAttendance = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const rawUpdates = req.body || {}; // incoming updates

    // فقط الحقول المسموح تعديلها
    const allowed = [
      'checkInTime',
      'checkOutTime',
      'dayStatus',
      'notes',
      'branch',
      'locationIn',
      'locationOut',
      'deviceInfo',
      'invalidated',
      'invalidationReason',
      'transitDeductionMinutes',   // علشان لو الأدمن حابب يشيل/يعدّل خصم المواصلات
    ];

    const updates = {};
    for (const k of allowed) {
      if (Object.prototype.hasOwnProperty.call(rawUpdates, k)) updates[k] = rawUpdates[k];
    }

    await session.withTransaction(async () => {
      const attendance = await Attendance.findById(id)
        .populate('user')
        .session(session);

      if (!attendance) {
        throw Object.assign(new Error('Attendance record not found'), { status: 404 });
      }

      const user = attendance.user;

      // snapshot قبل التعديل (لـ log)
      const before = {
        checkInTime: attendance.checkInTime ? new Date(attendance.checkInTime) : null,
        checkOutTime: attendance.checkOutTime ? new Date(attendance.checkOutTime) : null,
        dayStatus: attendance.dayStatus,
        lateMinutes: Number(attendance.lateMinutes) || 0,
        earlyLeaveMinutes: Number(attendance.earlyLeaveMinutes) || 0,
        invalidated: !!attendance.invalidated,
        invalidationReason: attendance.invalidationReason,
        transitDeductionMinutes: Number(attendance.transitDeductionMinutes) || 0,
      };

      // === تطبيق التعديلات الآمنة ===

      // أوقات الحضور/الانصراف
      if (Object.prototype.hasOwnProperty.call(updates, 'checkInTime')) {
        if (updates.checkInTime) {
          const d = new Date(updates.checkInTime);
          if (isNaN(d.getTime())) throw new Error('Invalid checkInTime');
          attendance.checkInTime = d;
        } else {
          attendance.checkInTime = null;
        }
      }

      if (Object.prototype.hasOwnProperty.call(updates, 'checkOutTime')) {
        if (updates.checkOutTime) {
          const d = new Date(updates.checkOutTime);
          if (isNaN(d.getTime())) throw new Error('Invalid checkOutTime');
          attendance.checkOutTime = d;
        } else {
          attendance.checkOutTime = null;
        }
      }

      // حالة اليوم
      if (updates.dayStatus) {
        attendance.dayStatus = updates.dayStatus;
      }

      if (updates.locationIn) attendance.locationIn = updates.locationIn;
      if (updates.locationOut) attendance.locationOut = updates.locationOut;
      if (updates.branch) attendance.branch = updates.branch;
      if (updates.deviceInfo) attendance.deviceInfo = updates.deviceInfo;
      if (updates.notes !== undefined) attendance.notes = updates.notes;
if (Object.prototype.hasOwnProperty.call(updates, 'invalidated')) {
  attendance.invalidated = !!updates.invalidated;
}
if (Object.prototype.hasOwnProperty.call(updates, 'invalidationReason')) {
  attendance.invalidationReason = updates.invalidationReason || undefined;
}

      // خصم المواصلات (اختياري)
      if (Object.prototype.hasOwnProperty.call(updates, 'transitDeductionMinutes')) {
        const v = Number(updates.transitDeductionMinutes);
        attendance.transitDeductionMinutes = isNaN(v) ? 0 : Math.max(0, v);
      }

      // === التعامل مع invalidated / invalidationReason ===
      if (Object.prototype.hasOwnProperty.call(updates, 'invalidated')) {
        const inv = !!updates.invalidated;
        attendance.invalidated = inv;

        if (inv) {
          // السجل هيُعتبر غير صالح
          attendance.invalidationReason =
            updates.invalidationReason ||
            attendance.invalidationReason ||
            'admin_manual';

          // لو مفيش dayStatus مبعوت، نخليه invalidated
          if (!updates.dayStatus) {
            attendance.dayStatus = 'invalidated';
          }
        } else {
          // رجوع السجل كصالح
          attendance.invalidationReason = undefined;

          // لو كانت حالته "invalidated" ومابعتناش dayStatus جديد → رجعه working
          if (!updates.dayStatus && attendance.dayStatus === 'invalidated') {
            attendance.dayStatus = 'working';
          }
        }
      } else if (Object.prototype.hasOwnProperty.call(updates, 'invalidationReason')) {
        // لو عدّل السبب بس
        attendance.invalidationReason = updates.invalidationReason;
      }

      // === إعادة حساب المدة ===
      if (attendance.checkInTime && attendance.checkOutTime) {
        const durationMs =
          new Date(attendance.checkOutTime) - new Date(attendance.checkInTime);
        attendance.durationMinutes = isFinite(durationMs)
          ? Math.max(0, Math.floor(durationMs / 60000))
          : undefined;
      } else {
        attendance.durationMinutes = undefined;
      }

      // === إعادة حساب التأخير والانصراف المبكر بناءً على جدول الموظف ===
      const baseDate = attendance.checkInTime || attendance.createdAt || new Date();

      // lateMinutes
      let newLate = 0;
      if (user && user.workStartTime && attendance.checkInTime) {
        const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
        const [eh] = (user.workEndTime || '00:00').split(':').map(Number);

        const workStart = new Date(baseDate);
        workStart.setHours(sh || 0, sm || 0, 0, 0);

        // وردية ليلية
        if ((eh < sh || user.isNightShift) && attendance.checkInTime.getHours() < sh) {
          workStart.setDate(workStart.getDate() - 1);
        }

        if (attendance.checkInTime > workStart) {
          newLate = Math.floor(
            (attendance.checkInTime.getTime() - workStart.getTime()) / 60000
          );
        }
      }

      // earlyLeaveMinutes
      let newEarly = 0;
      if (user && user.workEndTime && attendance.checkOutTime) {
        const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);
        const [sh] = (user.workStartTime || '00:00').split(':').map(Number);

        const workEnd = new Date(attendance.checkInTime || attendance.createdAt || new Date());
        workEnd.setHours(eh || 0, em || 0, 0, 0);

        if (user.isNightShift && eh <= sh) {
          workEnd.setDate(workEnd.getDate() + 1);
        }

        if (attendance.checkOutTime < workEnd) {
          newEarly = Math.floor(
            (workEnd.getTime() - attendance.checkOutTime.getTime()) / 60000
          );
        }
      }

      attendance.lateMinutes = Number(newLate) || 0;
      attendance.earlyLeaveMinutes = Number(newEarly) || 0;

      // === مراجعة الأدمن ===
      attendance.reviewedBy = req.user._id;
      // req.user.userId || req.user.id;
      attendance.reviewedAt = new Date();
      attendance.reviewRequired = false; // خلاص اتراجِع واتعدل

      await attendance.save({ session });

      // === تعديل إحصائيات الموظف بناءً على الفرق ===
      try {
        if (user && user._id) {
          const u = await User.findById(user._id).session(session);
          if (u) {
            if (!u.stats) u.stats = {};

            u.stats.totalLateMinutes = Number(u.stats.totalLateMinutes) || 0;
            u.stats.totalEarlyLeaves = Number(u.stats.totalEarlyLeaves) || 0;

            const deltaLate =
              (Number(attendance.lateMinutes) || 0) -
              (Number(before.lateMinutes) || 0);
            const deltaEarly =
              (Number(attendance.earlyLeaveMinutes) || 0) -
              (Number(before.earlyLeaveMinutes) || 0);

            u.stats.totalLateMinutes = Math.max(
              0,
              u.stats.totalLateMinutes + deltaLate
            );
            u.stats.totalEarlyLeaves = Math.max(
              0,
              u.stats.totalEarlyLeaves + deltaEarly
            );

            if (attendance.checkInTime) u.stats.lastCheckIn = attendance.checkInTime;
            if (attendance.checkOutTime) u.stats.lastCheckOut = attendance.checkOutTime;

            await u.save({ session });
          }
        }
      } catch (e) {
        console.warn(
          'Failed to update user stats after admin edit',
          e && e.message
        );
      }

      // === Log (لازم تتأكدي إن LOG_ACTIONS فيها adminEditAttendance) ===
      await Log.create(
        [
          {
            userId:req.user._id,
            //  req.user.userId || req.user.id,
            action: 'adminEditAttendance',
            timestamp: new Date(),
            status: 'success',
            reason: `Edited attendance ${id}`,
            metadata: {
              before,
              after: {
                checkInTime: attendance.checkInTime,
                checkOutTime: attendance.checkOutTime,
                dayStatus: attendance.dayStatus,
                lateMinutes: attendance.lateMinutes,
                earlyLeaveMinutes: attendance.earlyLeaveMinutes,
                invalidated: attendance.invalidated,
                invalidationReason: attendance.invalidationReason,
                transitDeductionMinutes: attendance.transitDeductionMinutes
              }
            }
          }
        ],
        { session }
      );
    });

    const updated = await Attendance.findById(id).populate('user branch');
    return res.json({ message: 'Attendance updated', attendance: updated });
  } catch (err) {
    console.error('adminUpdateAttendance error:', err);
    if (err.status === 404) {
      return res.status(404).json({ message: err.message });
    }
    return res
      .status(500)
      .json({ message: 'Failed to update attendance', error: err.message });
  } finally {
    try {
      await session.endSession();
    } catch (e) {}
  }
};

exports.bulkGrantRemotePermission = async (req, res) => {
  try {
    const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;
    // date => single day; dateFrom/dateTo => range
    if (!date && !dateFrom) return res.status(400).json({ message: 'Provide date or dateFrom' });

    const targetDates = [];
    if (date) targetDates.push(new Date(date).setHours(0,0,0,0));
    else {
      let from = new Date(dateFrom); from.setHours(0,0,0,0);
      let to = new Date(dateTo || dateFrom); to.setHours(0,0,0,0);
      for (let d = new Date(from); d <= to; d.setDate(d.getDate()+1)) {
        targetDates.push(new Date(d).getTime());
      }
    }

    // determine users to grant: by userIds or branchId
    let users = [];
    if (userIds && Array.isArray(userIds) && userIds.length) {
      users = await User.find({ _id: { $in: userIds } });
    } else if (branchId) {
      users = await User.find({ branches: branchId });
    } else {
      return res.status(400).json({ message: 'Provide userIds or branchId' });
    }

    const ops = [];
    for (const u of users) {
      for (const ts of targetDates) {
        const d = new Date(ts);
        u.remotePermissions = u.remotePermissions || [];
        u.remotePermissions.push({
          branchId: branchId || null,
          date: d,
          grantedBy:req.user._id,
          //  req.user.userId,
          grantedAt: new Date(),
          reason: reason || 'Granted by admin bulk'
        });
      }
      ops.push(u.save());
    }
    await Promise.all(ops);

    // log
    await Log.create({
      userId:req.user._id, 
      // req.user.userId,
      action: 'grantRemotePermissionBulk',
      timestamp: new Date(),
      status: 'success',
      metadata: { users: users.map(x=>x._id), branchId, datesCount: targetDates.length }
    });

    res.json({ message: 'Permissions granted', usersCount: users.length, datesCount: targetDates.length });
  } catch (err) {
    console.error('bulkGrantRemotePermission error:', err);
    res.status(500).json({ message: 'Failed to grant permissions', error: err.message });
  }
};
