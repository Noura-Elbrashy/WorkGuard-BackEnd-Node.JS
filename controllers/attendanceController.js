/* ============================================================
   controllers/attendanceController.js
   ✅ tenantId في كل query + cacheKeys + applyAdminOverrideEffects
   ============================================================ */


const RemotePermission =require('../models/RemotePermission')
const recalculateDayForUser           = require('../helpers/recalculateDayForUser');
const DailyAttendanceSummary          = require('../models/DailyAttendanceSummary');
const Attendance                      = require('../models/Attendance');
const User                            = require('../models/User');
const Device                          = require('../models/Device');

const Branch                          = require('../models/Branch');
const { isWithinRadius }              = require('../helpers/location');
const Log                             = require('../models/Log');
const { sendAlert }                   = require('../config/nodemailer');
const mongoose                        = require('mongoose');
const Leave                           = require('../models/leave.model');
const notifyAdminsNewDevice           = require('../helpers/notifyAdminsNewDevice');
const { handleBiometricsOnCheck }     = require('../helpers/biometricsHelper');
const { applyAdminOverrideEffects }   = require('../helpers/adminDayOverrideEffects');
const scopeGuard                      = require('../security/scopeGuard');
const { normalizeDay, resolveTimezone, getDayBoundaries } = require('../helpers/normalizeDay');
const { buildDateRange } = require('../helpers/buildDateRange');
const webAuthnService = require('../services/webAuthn.service');

const DeviceNotificationService = require('../services/notifications/locales/deviceNotification.service');

const AttendanceNotificationService =require('../services/notifications/attendanceNotification.service');

const cache                           = require('../services/cacheService');
const cacheKeys                       = require('../services/cacheKeys');


const { notifyDashboardChanged } = require('../services/notifications/dashboardRealtime.service');

// ─────────────────────────────────────────────────────────────
// Cache invalidation helper
// ─────────────────────────────────────────────────────────────
async function _invalidateUserCache(userId, dateStr = null, tenantId = '') {
  const ops = [
    cache.delByPattern(cacheKeys.attSummaryPattern('*', tenantId)),
    cache.delByPattern(cacheKeys.attByUserPattern(String(userId), tenantId)),
  ];
  if (dateStr) ops.push(cache.del(cacheKeys.attDayDetails(String(userId), dateStr, tenantId)));
  await Promise.all(ops).catch(err => console.warn('[Cache] invalidation error:', err.message));
}

function _localDateStr(value, tz) {
  return normalizeDay(value, tz).toISOString().slice(0, 10);
}

const formatDate = (date, timezone = 'UTC') => {
  const d = normalizeDay(date, timezone);
  return d.toISOString().slice(0, 10);
};




// ─────────────────────────────────────────────────────────────
// verifyAndRegisterDevice (بدون أي تغيير)
// ─────────────────────────────────────────────────────────────
const verifyAndRegisterDevice = async (user, deviceInfo,branch, req) => {
  const { deviceId, browserFingerprint, userAgent, platform } = deviceInfo || {};

  if (!deviceId) {
    return { approved: false, reason: 'missing_device_id', message: 'Device information is missing. Please try again.' };
  }

  let device = await Device.findOne({
    tenantId: user.tenantId,
    user:     user._id,
    $or: [
      { deviceId },
      { deviceFingerprint: browserFingerprint }
    ]
  });

  if (!device) {
    const isFirstDevice = (await Device.countDocuments({
      tenantId: user.tenantId,
      user:     user._id,
    })) === 0;

    const existingActiveDevice = await Device.findOne({
      tenantId: user.tenantId,
      isActive: true,
      $or: [
        { deviceId },
        { deviceFingerprint: browserFingerprint }
      ]
    });

    if (existingActiveDevice && String(existingActiveDevice.user) !== String(user._id)) {
      const e = new Error('This device is already registered to another employee. Please contact your administrator.');
      e.status = 409;
      throw e;
    }

    let existingInactiveDevice = await Device.findOne({
      tenantId: user.tenantId,
      deviceId,
      isActive: false
    });

    if (existingInactiveDevice) {
      existingInactiveDevice.user = user._id;
      existingInactiveDevice.isActive = true;
      existingInactiveDevice.approved = isFirstDevice;
      existingInactiveDevice.lastUsed = new Date();
      existingInactiveDevice.userAgent = userAgent;
      existingInactiveDevice.platform = platform;
      await existingInactiveDevice.save();

      if (!isFirstDevice) {
  notifyDashboardChanged(user.tenantId, (user.branches || []).map(b => b._id || b));
}

      return {
        approved:    isFirstDevice,
        isNewDevice: true,
        message:     isFirstDevice ? 'Device reactivated and approved.' : 'Device re-registered. Awaiting approval.',
      };
    }

    device = await Device.create({
      tenantId:          user.tenantId,
      user:              user._id,
      deviceId,
      userAgent,
      platform,
      deviceFingerprint: browserFingerprint,
      approved:          isFirstDevice,
      isActive:          isFirstDevice,
      registeredAt:      new Date(),
      lastUsed:          new Date(),
      approvedAt:        isFirstDevice ? new Date() : null,
      approvedBy:        isFirstDevice ? req.user?._id : null,
    });

    if (!isFirstDevice) {
      Log.create({
        tenantId: user.tenantId,
        userId:   user._id,
        action:   'newDevicePendingApproval',
        deviceId,
        userAgent,
        status:   'pending',
      }).catch(() => {});


       notifyDashboardChanged(user.tenantId, (user.branches || []).map(b => b._id || b));

      await   DeviceNotificationService.sendPendingApproval({
    tenantId: user.tenantId,
    employee: user,
    branchName: branch?.name,
    //device,
    deviceName: platform,

    deviceId,
 
    registeredAt: device.registeredAt,
  }).catch(err => console.warn('[Device] sendPendingApproval failed:', err.message));

    }

    return {
      approved:    isFirstDevice,
      isNewDevice: true,
      message:     isFirstDevice
        ? 'Device registered and approved automatically as your first device.'
        : 'New device registered successfully. Please wait for administrator approval before you can check in.',
    };
  }

  if (!device.isActive) {
    return {
      approved: false,
      status:   'disabled',
      message:  'This device has been disabled. Please contact your administrator to re-enable it.',
    };
  }

  if (!device.approved) {
    return {
      approved: false,
      status:   'pending',
      message:  'This device is pending administrator approval. You will be notified once it is approved.',
    };
  }

  device.lastUsed          = new Date();
  device.deviceFingerprint = browserFingerprint || device.deviceFingerprint;


// تحديث بيانات الجهاز لو تغير المتصفح أو نظام التشغيل
device.userAgent = userAgent;
device.platform = platform;

  await device.save().catch(() => {});

  return {
    approved:    true,
    isNewDevice: false,
    message:     'Device verified successfully.',
  };
};




async function hasValidRemotePermission({
 userId,
 tenantId,
 branchId,
 now,
 isFullyRemote = false  
}){

   if (isFullyRemote === true)
  return true;

 const permissions =
  await RemotePermission.find({
   tenantId,
   user:userId,
   isActive:true,
   $or:[
    {branch:branchId},
    {branch:null}
   ]
 }).lean();

 if(!permissions.length)
  return false;

 return permissions.some(p=>{
   const permDay=
    normalizeDay(
      p.date,
      p.timezone
    );

   const todayInPermTZ=
    normalizeDay(
      now,
      p.timezone
    );

   return (
    permDay &&
    todayInPermTZ &&
    permDay.getTime()===
    todayInPermTZ.getTime()
   );
 });

}
/* ============================================================
   CHECK-IN
============================================================ */


exports.checkIn = async (req, res) => {
  const session = await mongoose.startSession();
  const ip      = req.ip;
  const now     = new Date();
  const userId  = req.user?._id;

  let createdAttendance          = null;
  let invalidatedPreviousAttendance = null;

  let notifyUser_missingCheckout = false;

  try {
    const { lat, lng, accuracy = 0, branchId, deviceInfo,force = false,} = req.body;
// force=true means the user confirmed invalidating a previous open attendance


    // console.log(`[CheckIn] Attempt - User: ${userId}, Branch: ${branchId}, Time: ${now}`);

    if (!userId)
      return res.status(401).json({ message: 'User not registered' });
    if (!deviceInfo?.deviceId)
      return res.status(400).json({ message: 'Device information is required' });
    if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'branchId is invalid' });

    const [user, branch] = await Promise.all([
      User.findOne({ _id: userId, tenantId: req.tenantId }).populate('branches'),
      Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean(),
    ]);

    if (!user || !user.branches?.length)
      return res.status(400).json({ message: 'User not found or not linked to any branch' });
    if (!user.isActive)
      return res.status(403).json({ message: 'Account is not activated yet' });

    if (user.workforceParticipation === 'VIEW_CONTROL')
  return res.status(403).json({ message: 'This account does not participate in attendance tracking' });

    if (!branch)
      return res.status(404).json({ message: 'Branch not found' });
    if (!user.branches.some(b => String(b._id) === String(branchId)))
      return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });

    const lastEmployment = user.employmentHistory?.at(-1);
    if (lastEmployment?.status !== 'active')
      return res.status(403).json({ message: 'Employee is no longer active' });

    // ─────────────────────────────
    // Device validation
    // ─────────────────────────────
    const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo,branch, req);
    if (!deviceCheck.approved) {
      return res.status(
        deviceCheck.status === 'disabled' ? 403 :
        deviceCheck.status === 'pending'  ? 202 : 403
      ).json({ message: deviceCheck.message, deviceStatus: deviceCheck.status });
    }

    await handleBiometricsOnCheck({ user,  type: 'checkIn', req });

    // ─────────────────────────────
    // Timezone handling
    // tz  → للعرض وعمليات الفرع فقط
    // shiftTZ → لحسابات الشيفت (late / early / boundaries)
    // ─────────────────────────────
    let tz = resolveTimezone(branch, req.tenant);
    if (!tz) tz = branch?.timezone || req.tenant?.timezone || 'UTC';

    // ✅ shiftTZ دايماً بتوقيت الموظف مش الفرع
    const shiftTZ = user.workTimezone || branch.timezone || req.tenant?.timezone || 'UTC';
    const { summaryDate, queryStart } = getDayBoundaries(now, shiftTZ);

    // console.log(`[CheckIn] tz(branch): ${tz} | shiftTZ: ${shiftTZ} | queryStart: ${queryStart.toISOString()} | Now Local: ${now.toLocaleString('en-US', { timeZone: shiftTZ })}`);

    // ─────────────────────────────
    // Location validation
    // ─────────────────────────────
    if (accuracy > 300)
      return res.status(400).json({ message: 'Location accuracy is too low.' });

    const hasRemotePermission =
 await hasValidRemotePermission({
   userId,
   tenantId:req.tenantId,
   branchId,
   now,
   isFullyRemote: user.isFullyRemote === true  
 });

    // const permissions = await RemotePermission.find({
    //   tenantId: req.tenantId,
    //   user:     userId,
    //   isActive: true,
    //   date: {
    //     $gte: summaryDate,
    //     $lt:  new Date(summaryDate.getTime() + 24 * 60 * 60 * 1000)
    //   },
    //   $or: [
    //     { branch: branchId },
    //     { branch: null }
    //   ]
    // }).lean();

    // const hasRemotePermission = permissions.length > 0;

    const isEmergencyMode = !!branch.allowRemoteCheckin;
    let isWithin = false;

    if (hasRemotePermission) {
      isWithin = true;
    } else if (typeof lat === 'number' && typeof lng === 'number') {
      isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
    } else {
      return res.status(400).json({ message: 'Location (GPS) required.' });
    }

    if (!isWithin && !hasRemotePermission)
      return res.status(400).json({ message: 'You are outside the branch radius!' });
    if (!hasRemotePermission && !isEmergencyMode && !branch.allowedIPs?.includes(ip))
      return res.status(403).json({ message: 'Must connect to branch WiFi.' });

    // ─────────────────────────────
    // Shift validation — Late Check-in flag
    // ✅ كله بتوقيت الشيفت (shiftTZ)
    // ─────────────────────────────
    let isLateCheckIn = false;

    if (user.workStartTime && user.workEndTime) {
      const [startHour, startMin] = user.workStartTime.split(':').map(Number);
      const [endHour,   endMin]   = user.workEndTime.split(':').map(Number);

      const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);
      let   workEnd   = new Date(queryStart.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

      const crossesMidnight = user.isNightShift && (
        endHour < startHour || (endHour === startHour && endMin < startMin)
      );
      if (crossesMidnight) workEnd.setUTCDate(workEnd.getUTCDate() + 1);

      if (now > workEnd) isLateCheckIn = true;

      // console.log(`[CheckIn] Shift: ${workStart.toISOString()} → ${workEnd.toISOString()} | Now: ${now.toISOString()} | isLateCheckIn: ${isLateCheckIn}`);

    }

    // ─────────────────────────────
    // Transaction
    // ─────────────────────────────
    await session.withTransaction(async () => {
      const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

      const openAttendance = await Attendance.findOne({
        tenantId:     req.tenantId,
        user:         userId,
        checkInTime:  { $gte: searchFrom },
        checkOutTime: { $exists: false },
        invalidated:  { $ne: true },
      }).populate('branch', 'name').session(session);

      if (openAttendance && !openAttendance.branch) {
  const err = new Error('Referenced branch no longer exists');
  err.status = 500;
  throw err;
}

   if (
  openAttendance &&
  openAttendance.branch._id.equals(branchId)
) {
  const err = new Error('Already checked in');
  err.isDuplicateOpen = true;
  throw err;
}

      if (
  openAttendance &&
  !openAttendance.branch._id.equals(branchId)
) {

if (!force) {
  const err = new Error('OPEN_ATTENDANCE_EXISTS');
  err.status = 409;
  err.requiresConfirmation = true;
  err.previousBranch = {
    id: openAttendance.branch._id,
    name: openAttendance.branch.name,
  };

  throw err;
}

  openAttendance.invalidated = true;
  openAttendance.invalidatedAt = now;
  openAttendance.invalidatedBy = 'system';
  openAttendance.invalidatedReason =
  'OPEN_ATTENDANCE_REPLACED';
  await openAttendance.save({ session });

  invalidatedPreviousAttendance = openAttendance;


  notifyUser_missingCheckout = true;
}

      // if (openAttendance && String(openAttendance.branch) !== String(branchId)) {
      //   openAttendance.invalidated   = true;
      //   openAttendance.invalidatedAt = now;
      //   openAttendance.invalidatedBy = 'system';
      //   await openAttendance.save({ session });
      //   notifyUser_missingCheckout = true;
      // }


      const lastCompletedAttendance = await Attendance.findOne({
  tenantId: req.tenantId,
  user: userId,
  invalidated: { $ne: true },
  checkOutTime: { $exists: true },
  checkInTime: {
    $gte: queryStart,
    $lt: now
  }
})
.sort({ checkOutTime: -1 })
.session(session);

const isFirstCheckIn = !lastCompletedAttendance;


      // ✅ lateMinutes بتوقيت الشيفت
      let lateMinutes = 0;
      if ( isFirstCheckIn && !isLateCheckIn && user.workStartTime && user.workEndTime) {
        const [startHour, startMin] = user.workStartTime.split(':').map(Number);

        const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);

        if (now > workStart) {
          lateMinutes = Math.floor((now - workStart) / 60000);
        }
      }

      const attendance = new Attendance({
        tenantId:        req.tenantId,
        user:            userId,
        branch:          branch._id,
        checkInTime:     now,
        lateMinutes,
        locationIn:      (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
        outOfLocation:   !isWithin && !hasRemotePermission,
        deviceId:        deviceInfo.deviceId,
        ipAddress:       ip,
        isRemoteCheckin: Boolean(hasRemotePermission),
        workMode:        hasRemotePermission ? 'REMOTE' : 'ONSITE',

        invalidated:       isLateCheckIn ? true                            : undefined,
        invalidatedAt:     isLateCheckIn ? now                             : undefined,
        invalidatedBy:     isLateCheckIn ? 'system'                        : undefined,
        invalidatedReason: isLateCheckIn ? 'LATE_CHECK_IN_AFTER_SHIFT_END' : undefined,
      });

      await attendance.save({ session });
      createdAttendance = attendance;
    });

    // ─────────────────────────────
    // Missing checkout notification
    // ─────────────────────────────
    if (notifyUser_missingCheckout) {
      sendAlert(
        user.email,
        'Missing Check-out Detected',
        `You checked in at another branch without checking out from the previous one.`,
        false,
        req.tenantId
      ).catch(() => {});
    }


    // ─────────────────────────────
// Previous attendance invalidation notification
// ─────────────────────────────
if (invalidatedPreviousAttendance) {
   AttendanceNotificationService.sendAttendanceInvalidated({
      tenantId: req.tenantId,
      employee: user,
      branch: invalidatedPreviousAttendance.branch,
      attendanceId: invalidatedPreviousAttendance._id,
      record: invalidatedPreviousAttendance,

      attendanceDate: _localDateStr(
        invalidatedPreviousAttendance.checkInTime,
        shiftTZ
      ),

      checkInTime:
        invalidatedPreviousAttendance.checkInTime,

      invalidationTime: now,

      reason: 'OPEN_ATTENDANCE_REPLACED',

      timezone: shiftTZ,
    })
    .catch(err => {
      console.warn(
        '[CheckIn] Failed to send previous attendance invalidation notification:',
        err.message
      );
    });
}

    // ─────────────────────────────
    // Post-processing
    // ─────────────────────────────
    // if (createdAttendance) {
    //   await recalculateDayForUser(userId, req.tenantId, createdAttendance.checkInTime, null);
    //   await scheduleCheckoutReminder(createdAttendance._id, userId);
    //   await _invalidateUserCache(userId, _localDateStr(createdAttendance.checkInTime, tz), req.tenantId);
    // }

    if (createdAttendance) {
  await recalculateDayForUser(userId, req.tenantId, createdAttendance.checkInTime, null);

  // الفرع الجديد + الفرع القديم (لو الحضور القديم اتبطل)
  notifyDashboardChanged(req.tenantId, [
    branchId,
    invalidatedPreviousAttendance?.branch?._id,
  ].filter(Boolean));

  await _invalidateUserCache(userId, _localDateStr(createdAttendance.checkInTime, tz), req.tenantId);
}

    return res.json({
      message:     isLateCheckIn
                     ? 'Check-in recorded but marked as invalid — shift has already ended.'
                     : 'Check-in recorded successfully',
      attendance:  createdAttendance,
      lateMinutes: createdAttendance?.lateMinutes || 0,

      warning: isLateCheckIn ? {
        code:    'LATE_CHECK_IN_AFTER_SHIFT_END',
        message: 'Your check-in was recorded but will not count — you checked in after your shift ended. Please contact your manager.',
      } : null,
    });

  } catch (err) {
    console.error('Error in check-in:', err);
    if (err?.requiresConfirmation) {
  return res.status(409).json({
    code: 'OPEN_ATTENDANCE_EXISTS',
    requiresConfirmation: true,
    previousBranch: err.previousBranch,
    message: `You are currently checked in at "${err.previousBranch.name}". Continuing will invalidate that attendance. Do you want to continue?`,
  });
}
    if (err?.isDuplicateOpen)
      return res.status(409).json({ message: err.message });
   return res.status(err.status || 500).json({
  message: err.message || 'Check-in failed',
  code: err.code,
});
  } finally {
    await session.endSession();
  }
};



exports.checkOut = async (req, res) => {
  const { lat, lng, accuracy = 0, branchId, deviceInfo} = req.body;
  const userId = req.user._id;
  const ip     = req.ip;

  try {
    if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'branchId is invalid' });
    if (!deviceInfo?.deviceId)
      return res.status(400).json({ message: 'Device information is required' });

    const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean();
    if (!branch) return res.status(404).json({ message: 'Branch not found' });

    // tz للعرض فقط
    let tz = resolveTimezone(branch, req.tenant);
    if (!tz) tz = branch?.timezone || req.tenant?.timezone || 'UTC';

    const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

    const [user, attendance] = await Promise.all([
      User.findOne({ _id: userId, tenantId: req.tenantId }).populate('branches'),
      Attendance.findOne({
        tenantId:     req.tenantId,
        user:         userId,
        branch:       branch._id,
        checkInTime:  { $gte: searchFrom },
        checkOutTime: { $exists: false },
        invalidated:  { $ne: true },
      }),
    ]);

    if (!user || !user.branches?.length)
      return res.status(400).json({ message: 'User or branches not found' });
    if (!attendance)
      return res.status(400).json({ message: 'No open attendance record today for this branch' });



if (!user.isActive)
  return res.status(403).json({ message: 'Account is not activated yet' });

if (!user.isActive)
  return res.status(403).json({ message: 'Account is not activated yet' });

const lastEmployment = user.employmentHistory?.at(-1);
if (lastEmployment?.status !== 'active')
  return res.status(403).json({ message: 'Employee is no longer active' });


    // ✅ shiftTZ بعد ما user اتجيب
    const shiftTZ = user.workTimezone || branch.timezone || req.tenant?.timezone || 'UTC';
    // const { summaryDate } = getDayBoundaries(new Date(), shiftTZ);

    // console.log(`[CheckOut] shiftTZ: ${shiftTZ} | tz(branch): ${tz}`);

    if (accuracy > 300) {
      Log.create({ tenantId: req.tenantId, userId, action: 'checkOut', ip, lat, lng, accuracy, branchId, status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
      return res.status(400).json({ message: 'Location accuracy is too low.' });
    }

    if (!user.branches.some(b => b._id.toString() === branchId))
      return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });

    const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo,branch, req);
    if (!deviceCheck.approved) {
      return res.status(
        deviceCheck.status === 'disabled' ? 403 :
        deviceCheck.status === 'pending'  ? 202 : 403
      ).json({ message: deviceCheck.message, deviceStatus: deviceCheck.status });
    }

    await handleBiometricsOnCheck({ user, type: 'checkOut', req });

    const now  = new Date();

    const hasRemotePermission =
 await hasValidRemotePermission({
   userId,
   tenantId:req.tenantId,
   branchId,
   now,
  isFullyRemote: user.isFullyRemote === true  

 });
    // const permissions = await RemotePermission.find({
    //   tenantId: req.tenantId,
    //   user: userId,
    //   isActive: true,
    //   date: {
    //     $gte: summaryDate,
    //     $lt: new Date(summaryDate.getTime() + 24 * 60 * 60 * 1000)
    //   },
    //   $or: [{ branch: branchId }, { branch: null }]
    // }).lean();

    // const hasRemotePermission = permissions.length > 0;


    const isEmergencyMode = !!branch.allowRemoteCheckin;
    let isWithin = false;

    if (hasRemotePermission) {
      isWithin = true;
    } else if (typeof lat === 'number' && typeof lng === 'number') {
      isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
    } else {
      Log.create({ tenantId: req.tenantId, userId, action: 'checkOut', ip, lat, lng, deviceId: deviceInfo.deviceId, branchId, status: 'failed', reason: 'Cannot verify location' }).catch(() => {});
      return res.status(400).json({ message: 'Location (GPS) activation required.' });
    }

    if (!isWithin && !hasRemotePermission)
      return res.status(400).json({ message: 'You are outside the branch radius!' });
    if (!hasRemotePermission && !isEmergencyMode && !branch.allowedIPs?.includes(ip))
      return res.status(403).json({ message: 'Must connect to registered branch WiFi.' });

    
    const durationMs      = now - new Date(attendance.checkInTime);
    const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

    // ✅ earlyLeave بتوقيت الشيفت
    let earlyLeaveMinutes = 0;

    if (user.workEndTime && user.workStartTime) {
      const { queryStart: qs } = getDayBoundaries(new Date(attendance.checkInTime), shiftTZ);

      const weekdayName  = new Date(attendance.checkInTime).toLocaleString('en-US', {
        weekday: 'long',
        timeZone: shiftTZ, // ✅
      });
      const isWorkingDay = user.workingDaysNames?.includes(weekdayName) ?? true;

      if (isWorkingDay) {
        const [startHour, startMin] = user.workStartTime.split(':').map(Number);
        const [endHour,   endMin]   = user.workEndTime.split(':').map(Number);

        const workStart = new Date(qs.getTime() + (startHour * 60 + startMin) * 60 * 1000);
        let   workEnd   = new Date(qs.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

        const crossesMidnight = user.isNightShift && (
          endHour < startHour || (endHour === startHour && endMin < startMin)
        );
        if (crossesMidnight) workEnd.setUTCDate(workEnd.getUTCDate() + 1);

        // console.log(`[CheckOut] EarlyLeave Shift: ${workStart.toISOString()} → ${workEnd.toISOString()} | Now: ${now.toISOString()}`);

        if (now > workStart && now < workEnd) {
          earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
        }
      }
    }

    attendance.checkOutTime      = now;
    attendance.durationMinutes   = durationMinutes;
    attendance.locationOut       = (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : attendance.locationOut;
    attendance.outOfLocation     = !isWithin && !hasRemotePermission;
    attendance.earlyLeaveMinutes = earlyLeaveMinutes;
    attendance.isRemoteCheckout  = Boolean(hasRemotePermission);

    if (hasRemotePermission) attendance.workMode = 'REMOTE';

    const dateStr = _localDateStr(attendance.checkInTime, tz);

    await Promise.all([
      attendance.save(),
      User.updateOne(
        { _id: userId, tenantId: req.tenantId },
        {
          $set: { 'stats.lastCheckOut': now },
          $inc: { 'stats.totalEarlyLeaves': earlyLeaveMinutes || 0 },
        }
      ),
    ]);

    await recalculateDayForUser(userId, req.tenantId, attendance.checkInTime, null);

    notifyDashboardChanged(req.tenantId, branchId);
    
    await _invalidateUserCache(userId, dateStr, req.tenantId);

    return res.json({
      message:           'Check-out recorded successfully',
      attendance,
      durationMinutes,
      outOfLocation:     attendance.outOfLocation,
      earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null,
    });

  } catch (err) {
    console.error('Error in check-out:', err);
    Log.create({ tenantId: req.tenantId, userId, action: 'checkOut', ip: req.ip, status: 'error', reason: err.message }).catch(() => {});
    return res.status(err.status || 500).json({
  message: err.message || 'Check-out failed',
  code: err.code,
});
  }
};

/* ============================================================
   RECORD UNPAID ABSENCE
============================================================ */
exports.recordUnpaidAbsence = async (req, res) => {
  const { lat, lng, branchId, deviceInfo } = req.body;
  const userId     = req.user._id;
  const ip         = req.ip;
  const session    = await mongoose.startSession();
  // const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  // ✅ بعد — جيب الـ branch timezone بعد ما تجيب الـ branch
    const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean();
const tz = branch ? resolveTimezone(branch, req.tenant) : req.tenantTimezone; // ✅ fallback

//const tz = req.tenantTimezone;

const { summaryDate, queryStart, queryEnd } = getDayBoundaries(new Date(), tz);

  //  const todayStart = normalizeDay(new Date(), tz);
  //   const todayEnd   = new Date(todayStart);
  //      todayEnd.setUTCHours(23, 59, 59, 999);


     try {
    await session.withTransaction(async () => {
      const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).session(session);
      if (!user) throw new Error('User not found');
      if (!user.allowRemoteAbsence) throw Object.assign(new Error('You are not authorized to record absence'), { status: 403 });

      const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).session(session);


      if (!branch || !user.branches.some(b => b._id.toString() === branchId))
        throw Object.assign(new Error('Invalid branch'), { status: 400 });
      if (!deviceInfo?.deviceId) throw Object.assign(new Error('Device information is required'), { status: 400 });

      const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo,branch, req);
      if (!deviceCheck.approved) throw Object.assign(new Error('Device not approved'), { status: 403 });

      await handleBiometricsOnCheck({ user,  type: 'recordUnpaidAbsence', req });

      // const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
      const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

      const existing = await Attendance.findOne({ tenantId: req.tenantId,
         user: userId,
          branch: branchId,
          //  checkInTime: { $gte: todayStart, $lte: todayEnd }
            checkInTime: { $gte: searchFrom },
  invalidated: { $ne: true }

          
          }).session(session);
      if (existing) throw Object.assign(new Error('A status has already been recorded for this day'), { status: 400 });

      const attendance = await Attendance.create([{
        tenantId: req.tenantId, user: userId, branch: branchId,
        // checkInTime: todayStart,
        checkInTime: summaryDate,
        locationIn: { lat, lng }, dayStatus: 'absent',
        deviceFingerprint: deviceInfo.browserFingerprint, deviceId: deviceInfo.deviceId,
        deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform, browserFingerprint: deviceInfo.browserFingerprint },
        ipAddress: ip, isRemoteCheckin: true, notes: 'Self-reported unpaid absence',
        metadata: { selfReported: true, intendedDecision: 'LEAVE_UNPAID' },
      }], { session });

      await Log.create([{ tenantId: req.tenantId, userId, action: 'recordAbsence', branchId, ip, status: 'success', reason: 'User reported unpaid absence', metadata: { attendanceId: attendance[0]._id } }], { session });
      res.__attendance = attendance[0];
    });

    //await recalculateDayForUser(userId, req.tenantId, todayStart,tz);
    
    await recalculateDayForUser(userId, req.tenantId, summaryDate, null);

    await _invalidateUserCache(
    userId,
     //_localDateStr(todayStart, tz),
     _localDateStr(summaryDate, tz),
      req.tenantId
      );

      notifyDashboardChanged(req.tenantId, branchId);


    return res.json({ message: 'Absence recorded for today', attendance: res.__attendance });

   } catch (err) {
    console.error('recordUnpaidAbsence error:', err);
    if (err.status) return res.status(err.status).json({ message: err.message });
    return res.status(500).json({ message: 'Failed to record absence' });
    } finally {
    session.endSession();
  }
};


/* ============================================================
   TOGGLE EMERGENCY
============================================================ */
exports.toggleEmergency = async (req, res) => {
  const { branchId, allowRemote } = req.body;
  try {
    if (!branchId) {
      if (!scopeGuard.isGlobalAdmin(req.user)) return res.status(403).json({ message: 'Only global admin can toggle all branches' });
      await Branch.updateMany({ tenantId: req.tenantId }, { allowRemoteCheckin: allowRemote });
      return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for ALL branches` });
    }
    if (!await scopeGuard.canAccessBranch(req.user, branchId)) return res.status(403).json({ message: 'Branch outside your scope' });
    const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId });
    if (!branch) return res.status(404).json({ message: 'Branch not found' });
    branch.allowRemoteCheckin = allowRemote;
    await branch.save();
    return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to toggle emergency mode' });
  }
};


/* ============================================================
   GET USER ATTENDANCE
============================================================ */
exports.getUserAttendance = async (req, res) => {
      try {
    const userId  = req.params.id;
    const isAdmin = req.user?.role === 'admin';
    const isOwner = String(req.user._id) === String(userId);

    if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Not allowed' });
    if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

    let { page = 1, limit = 20, status, invalidated, branchId, absenceType, from, to, period, date } = req.query;
    page = Number(page) || 1; limit = Number(limit) || 20;

    const query = { tenantId: req.tenantId, user: userId };

    if (invalidated === 'true')       query.invalidated = true;
    else if (invalidated === 'false') query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

    if (status) { const statuses = status.split(',').map(s => s.trim()).filter(Boolean); if (statuses.length) query.dayStatus = { $in: statuses }; }
    if (branchId && branchId !== 'all') query.branch = branchId;
    if (absenceType)                    query.absenceType = absenceType;

    // let startDate = null,
    //  endDate = null;
    // if (from || to) {
    //   if (from) { startDate = new Date(from); 
        
    //     startDate.setHours(0, 0, 0, 0); }
    //   if (to)   { endDate   = new Date(to);   
        
    //     endDate.setHours(23, 59, 59, 999);
      
    //   }
   
    // } else if (period && date) {
    //   const ref = new Date(date); ref.setHours(0, 0, 0, 0);
    //   if (period === 'week') {
    //     const diffToMonday = (ref.getDay() + 6) % 7;
    //     startDate = new Date(ref); startDate.setDate(ref.getDate() - diffToMonday); startDate.setHours(0,0,0,0);
    //     endDate   = new Date(startDate); endDate.setDate(startDate.getDate() + 6); endDate.setHours(23,59,59,999);
    //   } else if (period === 'month') {
    //     startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
    //     endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
    //   }
    // }


    const user = await User.findById(userId).select('branches').lean();

// const branch = user?.branches?.[0]
//   ? await Branch.findById(user.branches[0]).select('timezone').lean()
//   : null;

// const tz = resolveTimezone(branch, req.tenant);

const tz = req.tenantTimezone;

const { startDate, endDate } = buildDateRange(
  { from, to, period, date },
  tz // ✅
);
//     const { startDate, endDate } = buildDateRange(
//   { from, to, period, date },
//   req.tenantTimezone
//  );

if (startDate || endDate) {
  query.checkInTime = {};
  if (startDate) query.checkInTime.$gte = startDate;

  // if (endDate) {
  //   const nextDay = new Date(endDate);
  //   nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  //   query.checkInTime.$lt = nextDay; // ✅
  // }
  if (endDate) {
  query.checkInTime.$lt = new Date(endDate.getTime() + 24 * 60 * 60 * 1000);
}

}


    // if (startDate || endDate) {
    //   query.checkInTime = {};
    //   if (startDate) query.checkInTime.$gte = startDate;
    //   if (endDate)   query.checkInTime.$lte = endDate;
    // }

    const skip = (page - 1) * limit;
    const [records, total] = await Promise.all([
      Attendance.find(query).populate('branch', 'name timezone').sort({ checkInTime: -1 }).skip(skip).limit(limit).lean(),
      Attendance.countDocuments(query),
    ]);

    return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: records });
  } catch (error) {
    console.error('Error in getUserAttendance:', error);
    res.status(500).json({ message: 'Failed to fetch attendance records' });
  }
};


/* ============================================================
   GET CURRENT ATTENDANCE BY BRANCH

   // Current attendance view:
// show only open, non-invalid attendance records
// from the last 48 hours to support overnight shifts
// and avoid stale records.
============================================================ */
exports.getCurrentAttendanceByBranch = async (req, res) => {
  try {
    const { branchId } = req.params;
    if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) return res.status(400).json({ message: 'Invalid branchId' });

    if (req.scopeFilter?.branch) {
      if (!await scopeGuard.canAccessBranch(req.user, branchId)) return res.status(403).json({ message: 'Branch outside your scope' });
    }

    let { page = 1, limit = 10 } = req.query;
    page = Number(page); limit = Number(limit);
    const skip       = (page - 1) * limit;
   
// const branchDoc  = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })
//   .select('timezone').lean();
// const tz  = resolveTimezone(branchDoc, req.tenant);
const searchFrom = new Date(
  Date.now() - 48 * 60 * 60 * 1000 // آخر 48 ساعة
);

const query = {
  tenantId: req.tenantId,
  branch: branchId,

  checkInTime: {
    $gte: searchFrom
  },

  checkOutTime: { $exists: false },

  $or: [
    { invalidated: { $exists: false } },
    { invalidated: false }
  ],
};
// const startOfDay = normalizeDay(new Date(), tz);
// const endOfDay   = new Date(startOfDay);
// endOfDay.setUTCHours(23, 59, 59, 999);
// const nextDayStart = new Date(startOfDay);
// nextDayStart.setUTCDate(nextDayStart.getUTCDate() + 1);

// const { summaryDate, queryStart, queryEnd } = getDayBoundaries(new Date(), tz);

//     const query = {
//       tenantId: req.tenantId, branch: branchId,
//      // checkInTime: { $gte: startOfDay, $lte: endOfDay },
// //      checkInTime: {
// //   $gte: queryStart,
// //   $lt: queryEnd
// // }
// // ,
//   //       checkInTime: {
//   //   $gte: startOfDay,
//   //   $lt: nextDayStart
//   // },

//       checkOutTime: { $exists: false },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
//     };

    const [records, total] = await Promise.all([
      Attendance.find(query).populate({ path: 'user', select: 'name email departments', populate: { path: 'departments', select: 'name' } }).sort({ checkInTime: 1 }).skip(skip).limit(limit).lean(),
      Attendance.countDocuments(query),
    ]);

    // return res.json({ branchId,
    //    date: summaryDate.toISOString().slice(0, 10),
    //    page, limit, total, pages: Math.ceil(total / limit), data: records });
       return res.json({
  branchId,
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
  data: records
});

  } catch (error) {
    console.error('Error in getCurrentAttendanceByBranch:', error);
    return res.status(500).json({ message: 'Failed to fetch current attendance' });
  }
};


/* ============================================================
   GET ATTENDANCE REPORTS
============================================================ */
exports.getAttendanceReports = async (req, res) => {
  try {
    const { branchId } = req.params;
    const {  userId } = req.query;
const { startDate, endDate } = buildDateRange(req.query, req.tenantTimezone);

    if (req.scopeFilter?.branch && branchId !== 'all') {
      if (!await scopeGuard.canAccessBranch(req.user, branchId)) return res.status(403).json({ message: 'Branch outside your scope' });
    }

    const query = { tenantId: req.tenantId };
    if (branchId !== 'all') query.branch = branchId;
    if (userId)             query.user   = userId;


    // if (startDate && endDate) query.checkInTime = { $gte: new Date(startDate), $lte: new Date(endDate) };


if (startDate || endDate) {
  query.checkInTime = {};
  if (startDate) query.checkInTime.$gte = startDate;
  if (endDate) query.checkInTime.$lt = endDate;
}

    if (!req.query.includeInvalid) query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

    const records = await Attendance.find(query).populate('user', 'name email').populate('branch', 'name timezone').sort({ checkInTime: -1 }).limit(1000).lean();
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch attendance reports' });
  }
};


/* ============================================================
   GET SECURITY LOGS
============================================================ */
exports.getSecurityLogs = async (req, res) => {
  try {
    const { page = 1, limit = 100, securityLevel, status } = req.query;

    const query = { tenantId: req.tenantId };
    if (securityLevel) query.securityLevel = securityLevel;
    if (status)        query.status        = status;

    const [logs, total] = await Promise.all([
      Log.find(query).populate('userId', 'name email').populate('branchId', 'name').sort({ timestamp: -1 }).limit(limit * 1).skip((page - 1) * limit).lean(),
      Log.countDocuments(query),
    ]);

    res.json({ logs, currentPage: page, totalPages: Math.ceil(total / limit), totalLogs: total });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch security logs' });
  }
};


/* ============================================================
   ADMIN UPDATE ATTENDANCE
============================================================ */
exports.adminUpdateAttendance = async (req, res) => {
  const session = await mongoose.startSession();
  let targetUserId = null, targetDate = null, attendanceBranchBefore = null;

  try {
    const { id }     = req.params;
    const rawUpdates = req.body || {};
    const ALLOWED_FIELDS = ['checkInTime', 'checkOutTime', 'notes', 'branch', 'locationIn', 'locationOut', 'deviceInfo', 'invalidated', 'invalidatedReason'];
    const updates = {};
    for (const key of ALLOWED_FIELDS)
      if (Object.prototype.hasOwnProperty.call(rawUpdates, key)) updates[key] = rawUpdates[key];

    let recalculatedSummary = null;

    await session.withTransaction(async () => {
      const attendance = await Attendance.findOne({ _id: id, tenantId: req.tenantId }).populate('user').session(session);
      if (!attendance) { const err = new Error('Attendance record not found'); err.status = 404; throw err; }

      attendanceBranchBefore = attendance.branch; 

      const user = attendance.user;
      if (!user) throw new Error('Related user not found');
      if (!await scopeGuard.canAccessScopedResource(req.user, attendance)) { const err = new Error('Not allowed'); err.status = 403; throw err; }

      targetUserId = user._id;
      const before = { checkInTime: attendance.checkInTime, checkOutTime: attendance.checkOutTime, branch: attendance.branch, invalidated: attendance.invalidated, lateMinutes: attendance.lateMinutes || 0, earlyLeaveMinutes: attendance.earlyLeaveMinutes || 0 };

      if (updates.checkInTime)  { const d = new Date(updates.checkInTime);  if (isNaN(d.getTime())) throw new Error('Invalid checkInTime');  attendance.checkInTime  = d; }
      if (updates.checkOutTime) { const d = new Date(updates.checkOutTime); if (isNaN(d.getTime())) throw new Error('Invalid checkOutTime'); attendance.checkOutTime = d; }
      if (updates.branch) {
        if (!user.branches.some(b => String(b._id) === String(updates.branch))) throw new Error('User is not assigned to this branch');
        attendance.branch = updates.branch;
      }
      if (updates.locationIn)  attendance.locationIn  = updates.locationIn;
      if (updates.locationOut) attendance.locationOut = updates.locationOut;
      if (updates.deviceInfo)  attendance.deviceInfo  = updates.deviceInfo;
      if (updates.notes !== undefined) attendance.notes = updates.notes;

      if (typeof updates.invalidated === 'boolean') {
        attendance.invalidated = updates.invalidated;
        if (updates.invalidated) {
          attendance.invalidatedAt     = attendance.invalidatedAt || new Date();
          attendance.invalidatedReason = updates.invalidatedReason || attendance.invalidatedReason;
        } else {
          attendance.invalidatedAt = null; attendance.invalidatedBy = null; attendance.invalidatedReason = null;
        }
      }

      if (attendance.checkInTime && attendance.checkOutTime)
        attendance.durationMinutes = Math.max(0, Math.floor((new Date(attendance.checkOutTime) - new Date(attendance.checkInTime)) / 60000));
      else attendance.durationMinutes = undefined;

      await attendance.save({ session });
      if (!attendance.checkInTime && !attendance.checkOutTime) throw new Error('Cannot determine day for recalculation');

      // const baseDate = normalizeDay(attendance.checkInTime || attendance.checkOutTime);
      // ✅ بعد — جيب timezone الـ branch
const attBranch = await Branch.findOne({ _id: attendance.branch, tenantId: req.tenantId })
  .select('timezone').lean();
const tz  = resolveTimezone(attBranch, req.tenant);


//const tz = req.tenantTimezone;


// const baseDate = normalizeDay(
//   attendance.checkInTime || attendance.checkOutTime,
//   tz
// );

const { summaryDate } = getDayBoundaries(
  attendance.checkInTime || attendance.checkOutTime,
  tz
);

const baseDate = summaryDate;

      // const d = new Date(attendance.checkInTime || attendance.checkOutTime);
      // targetDate = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
targetDate = _localDateStr(
  attendance.checkInTime || attendance.checkOutTime,
  tz
);
      if (!attendance.metadata?.overriddenByLeave)
        recalculatedSummary = await recalculateDayForUser(user._id, req.tenantId, baseDate,null, session);

      await Log.create([{ tenantId: req.tenantId, userId: req.user._id, action: 'adminEditAttendance', status: 'success', metadata: { attendanceId: attendance._id, before, after: attendance, daySummary: recalculatedSummary } }], { session });
    });

    if (targetUserId) {
      const agg = await Attendance.aggregate([
        { $match: { tenantId: req.tenantId, user: targetUserId, $or: [{ invalidated: { $exists: false } }, { invalidated: false }] } },
        { $group: { _id: null, totalLate: { $sum: { $ifNull: ['$lateMinutes', 0] } }, totalEarly: { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } }, totalTransit: { $sum: { $ifNull: ['$transitDeductionMinutes', 0] } } } },
      ]);
      const stats   = agg[0] || {};

      // const userDoc = await User.findOne({ _id: targetUserId, tenantId: req.tenantId });
      // if (userDoc) {
      //   userDoc.stats = userDoc.stats || {};
      //   userDoc.stats.totalLateMinutes             = stats.totalLate    || 0;
      //   userDoc.stats.totalEarlyLeaves             = stats.totalEarly   || 0;
      //   userDoc.stats.totalTransitDeductionMinutes = stats.totalTransit || 0;
      //   await userDoc.save();
      // }

      await User.updateOne(
  {
    _id: targetUserId,
    tenantId: req.tenantId
  },
  {
    $set: {
      'stats.totalLateMinutes': stats.totalLate || 0,
      'stats.totalEarlyLeaves': stats.totalEarly || 0,
      'stats.totalTransitDeductionMinutes': stats.totalTransit || 0
    }
  }
);
    }

    if (targetUserId) await _invalidateUserCache(targetUserId, targetDate, req.tenantId);

    const updated = await Attendance.findOne({ _id: id, tenantId: req.tenantId }).populate('user')
.populate('branch', 'name timezone');


// الفرع القديم ممكن يتغير، فنبعت للاتنين
notifyDashboardChanged(req.tenantId, [
  updated?.branch?._id,
  attendanceBranchBefore,
].filter(Boolean));

    return res.json({ message: 'Attendance updated and day recalculated', attendance: updated });

  } catch (err) {
    console.error('adminUpdateAttendance error:', err);
    return res.status(err.status || 500).json({ message: 'Failed to update attendance' });
  } finally {
    await session.endSession();
  }
};


/* ============================================================
   GET MONTHLY / YEARLY ABSENCE
============================================================ */


exports.getMonthlyAbsence = async (req, res) => {
  try {
    const { userId, year, month } = req.query;

    // if (!await scopeGuard.canAccessUser(req.user, userId))
    const isSelf = String(req.user._id) === String(userId);
const isGlobalAdmin = req.user.role === 'admin' && req.user.adminScope?.type === 'GLOBAL';

if (!isSelf && !isGlobalAdmin && !await scopeGuard.canAccessUserOrSelf(req.user, userId)) {
  return res.status(403).json({ message: 'User outside your scope' });
}

      //return res.status(403).json({ message: 'User outside your scope' });

    if (!userId || !year || !month)
      return res.status(400).json({ message: 'userId, year and month are required' });

    const y = Number(year);
    const m = Number(month) - 1;

   // const tz = req.tenantTimezone;
const user = await User.findById(userId)
  .select('workTimezone branches')
  .lean();

//  const branch = user?.branches?.[0]
//   ? await Branch.findById(user.branches[0]).select('timezone').lean()
//   : null;

// const tz = resolveTimezone(branch, req.tenant);

// const tz = req.tenantTimezone;


const tz =
  user?.workTimezone ||
  req.tenantTimezone ||
  'UTC';

    //const start = normalizeDay(new Date(y, m, 1), tz);

    const { summaryDate: start } = getDayBoundaries(new Date(y, m, 1), tz);

    // const end = new Date(start);
    //  const end = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));

    // end.setUTCMonth(end.getUTCMonth() + 1);
    // end.setUTCHours(23, 59, 59, 999);
const end = new Date(start);
end.setUTCMonth(end.getUTCMonth() + 1);
end.setUTCMilliseconds(-1);

 //end.setUTCHours(23, 59, 59, 999);

    const days = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user: userId,
      date: { $gte: start, $lte: end },
      decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
    }).sort({ date: 1 }).lean();

    const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
    const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

    return res.json({
      userId,
      year: y,
      month: m + 1,
       timezone: tz,
      summary: {
        absentWithoutPermissionDays: absentWithoutPermission.length,
        unpaidLeaveDays: unpaidLeaveDays.length,
        totalDeductedDays: absentWithoutPermission.length + unpaidLeaveDays.length
      },
      days: days.map(d => ({
        date: formatDate(d.date, tz),
        dayStatus: d.dayStatus,
        absenceType: d.decisionType === 'ABSENT_NO_PERMISSION'
          ? 'without_permission'
          : 'approved_unpaid_leave',
        absenceSnapshot: d.absenceSnapshot || null,
        adminOverride: d.adminOverride || null,
        adminNotes: d.adminNotes || []
      }))
    });

  } catch (err) {
    console.error('getMonthlyAbsence error:', err);
    return res.status(500).json({ message: 'Failed to load monthly absence' });
  }
};


exports.getYearlyAbsence = async (req, res) => {
  try {
    const { userId, year } = req.query;

    // if (!await scopeGuard.canAccessUser(req.user, userId))
    const isSelf = String(req.user._id) === String(userId);
const isGlobalAdmin = req.user.role === 'admin' && req.user.adminScope?.type === 'GLOBAL';

if (!isSelf && !isGlobalAdmin && !await scopeGuard.canAccessUserOrSelf(req.user, userId)) {
  return res.status(403).json({ message: 'User outside your scope' });
}

     // return res.status(403).json({ message: 'User outside your scope' });

    if (!userId || !year)
      return res.status(400).json({ message: 'userId and year are required' });

    const y  = Number(year);
    //const tz = req.tenantTimezone;

    const user = await User.findById(userId)
  .select('workTimezone branches')
  .lean();

// const branch = user?.branches?.[0]
//   ? await Branch.findById(user.branches[0]).select('timezone').lean()
//   : null;

// const tz = resolveTimezone(branch, req.tenant);
// const tz = req.tenantTimezone;
const tz =
  user?.workTimezone ||
  req.tenantTimezone ||
  'UTC';

const { summaryDate: start } = getDayBoundaries(new Date(y, 0, 1), tz);
   // const start = normalizeDay(new Date(y, 0, 1), tz);   // أول يناير
const end = new Date(start);
end.setUTCFullYear(end.getUTCFullYear() + 1);
end.setUTCMilliseconds(-1);                   // ✅ نهاية اليوم
    const days = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user: userId,
      date: { $gte: start, $lte: end },
      decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
    }).lean();

    const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
    const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

    return res.json({
      userId,
      year: y,
       timezone: tz,
      summary: {
        absentWithoutPermissionDays: absentWithoutPermission.length,
        unpaidLeaveDays: unpaidLeaveDays.length,
        totalDeductedDays: absentWithoutPermission.length + unpaidLeaveDays.length
      }
    });

  } catch (err) {
    console.error('getYearlyAbsence error:', err);
    return res.status(500).json({ message: 'Failed to load yearly absence' });
  }
};

/* ============================================================
   OVERRIDE DAY DECISION
============================================================ */
exports.overrideDayDecision = async (req, res) => {




  const adminId       = req.user._id;
  const { summaryId } = req.params;
  const { decision, reason } = req.body;

  const summary = await DailyAttendanceSummary.findOne({ _id: summaryId, tenantId: req.tenantId });
  if (!summary) return res.status(404).json({ message: 'Day summary not found' });

      const branch = await Branch.findOne({
  _id: summary.branch,
  tenantId: req.tenantId
}).select('timezone').lean();

const tz = resolveTimezone(branch, req.tenant);


  if (!await scopeGuard.canAccessScopedResource(req.user, { user: summary.user }))
    return res.status(403).json({ message: 'User outside your scope' });

  if (summary.payrollLocked)
    return res.status(400).json({ message: 'Payroll already approved for this period' });

  summary.adminOverride = { applied: true, decision, decidedBy: adminId, decidedAt: new Date(), reason };

  if (decision === 'count_as_working') {
    summary.decisionType            = 'WORKING_DAY';
    summary.dayStatus               = 'working';
    summary.absenceSnapshot         = null;
    summary.attendedWhileNotWorking = false;
    summary.hasConflict             = false;
  }
  if (decision === 'keep_leave') summary.hasConflict = false;

  await summary.save();

  try {
    // ✅ tenantId ممرر لـ applyAdminOverrideEffects
    await applyAdminOverrideEffects(summary, decision, req.tenantId);


    await recalculateDayForUser(summary.user, req.tenantId, summary.date,null);
  } catch (e) {
    return res.status(500).json({ message: 'Decision saved but recalculation failed' });
  }


//const tz = req.tenantTimezone;

const dateStr = _localDateStr(summary.date, tz);
  // ✅ tenantId ممرر للـ cache invalidation
  await _invalidateUserCache(summary.user, dateStr, req.tenantId);

  notifyDashboardChanged(req.tenantId, summary.branch);

  Log.create({ tenantId: req.tenantId, userId: adminId, action: 'adminOverrideDay', metadata: { employee: summary.user, date: summary.date, decision, reason } }).catch(() => {});

  res.json({ message: 'Decision applied', summary });
};

