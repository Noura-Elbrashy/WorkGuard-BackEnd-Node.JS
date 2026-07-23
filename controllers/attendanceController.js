// const { scheduleCheckoutReminder } = require('../jobs/agenda');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// const Attendance = require("../models/Attendance");
// const User = require("../models/User");
// const Branch = require("../models/Branch");
// const { isWithinRadius } = require("../helpers/location");
// const Log = require("../models/Log");
// const { sendAlert } = require("../config/nodemailer");
// const mongoose = require('mongoose');
// const Leave = require('../models/leave.model');
// const notifyAdminsNewDevice = require('../helpers/notifyAdminsNewDevice');
// const { handleBiometricsOnCheck } = require('../helpers/biometricsHelper');
// const { applyAdminOverrideEffects } =
//   require('../helpers/adminDayOverrideEffects');
// // const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');
// // const { verifyUserBranchAccess } = 
// // require('../security/attendanceSecurity.guard');
// const scopeGuard =require('../security/scopeGuard');
// const normalizeDay = require('../helpers/normalizeDay');
// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');
//   // التحقق وتسجيل الجهاز المستخدم للحضور


// const verifyAndRegisterDevice = async (user, deviceInfo, req) => {
//   const { deviceId, browserFingerprint, userAgent, platform } = deviceInfo || {};

//   if (!deviceId) {
//     return { approved: false, isNewDevice: false, reason: 'missing_device_id' };
//   }

//   if (!Array.isArray(user.registeredDevices)) {
//     user.registeredDevices = [];
//   }

//   // 🔍 ابحث عن الجهاز
//   const registeredDevice = user.registeredDevices.find(
//     d => d.deviceId === deviceId
//   );

//   /* =========================
//      🆕 جهاز جديد
//   ========================= */
//   if (!registeredDevice) {
//     const isFirstDevice = user.registeredDevices.length === 0;

//     const newDevice = {
//       deviceId,
//       userAgent,
//       platform,
//       deviceFingerprint: browserFingerprint, // معلومة مساعدة فقط
//       approved: isFirstDevice,
//       isActive: true,
//       registeredAt: new Date(),
//       lastUsed: new Date(),
//       approvedAt: isFirstDevice ? new Date() : null,
//       approvedBy: isFirstDevice ?
//       // (req.user?.userId || req.user?.id) 
//       req.user?._id  : null
//     };

//     user.registeredDevices.push(newDevice);

//     await user.save(); // ❗ لو فشل هنا → نوقف (أمان)

//     // 📌 لو مش أول جهاز → notify admin (خلفي)
//     if (!isFirstDevice) {
//       Log.create({
//         userId: user._id,
//         action: 'newDevicePendingApproval',
//         ip: req?.ip,
//         deviceId,
//         userAgent,
//         status: 'pending'
//       }).catch(() => {});

//       // fire-and-forget
//       notifyAdminsNewDevice(user, newDevice).catch(() => {});
//     }

//     return {
//       approved: isFirstDevice,
//       isNewDevice: true
//     };
//   }

//   /* =========================
//      🔁 جهاز موجود
//   ========================= */

//   // ❌ جهاز متعطل
//   if (!registeredDevice.isActive) {
//     return {
//       approved: false,
//       status: 'disabled',
//       // isNewDevice: false,
//       // isDisabled: true
//     };
//   }

//   // ⏳ جهاز pending
//   if (!registeredDevice.approved) {
//     return {
//       approved: false,
//       status: 'pending',
//       // isNewDevice: false,
//       // pendingApproval: true
//     };
//   }

//   // ✅ جهاز سليم
//   registeredDevice.lastUsed = new Date();
//   registeredDevice.deviceFingerprint = browserFingerprint || registeredDevice.deviceFingerprint;

//   await user.save().catch(() => {});

//   return {
//     approved: true,
//     isNewDevice: false
//   };
// };


// exports.checkIn = async (req, res) => {
//   const session = await mongoose.startSession();
//   const ip = req.ip;
//   const now = new Date();

//   const userId = req.user && req.user._id;
//   //  (req.user.userId || req.user.id);

//   const notifications = [];
//   let createdAttendance = null;

//   let notifyUser_missingCheckout = false;

//   try {
//     const { lat, lng,accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//     // 1) Basic verification of identity and device
//     if (!userId) {
//       return res.status(401).json({ message: 'User not registered' });
//     }
    
//     if (!deviceInfo || !deviceInfo.deviceId) {
//       return res.status(400).json({ message: 'Device information is required' });
//     }
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) {
//       return res.status(400).json({ message: 'branchId is invalid' });
//     }

//     // 2) Fetch user with branches
//     const user = await User.findById(userId).populate('branches');


//     if (!user || !user.branches || user.branches.length === 0) {
//       return res.status(400).json({ message: 'User not found or not linked to any branch' });
//     }
// //    if (user.employmentStatus !== 'active') {
// //   return res.status(403).json({
// //     message: 'Employee is no longer active'
// //   });
// // }

// if (!user.isActive) {
//   return res.status(403).json({
//     message: 'Account is not activated yet'
//   });}

// const lastEmployment = user.employmentHistory?.at(-1);

// if (lastEmployment?.status !== 'active') {
//   return res.status(403).json({
//     message: 'Employee is no longer active'
//   });
// }




// // 🔐 Reject very low-accuracy locations (anti-spoofing)
// if (accuracy > 300) {
//   await Log.create({
//     userId,
//     action: 'checkIn',
//     ip,
//     lat,
//     lng,
//     accuracy,
//     branchId,
//     status: 'failed',
//     reason: 'Location accuracy too low'
//   }).catch(() => {});

//   return res.status(400).json({
//     message: 'Location accuracy is too low. Please enable GPS or move outdoors.'
//   });
// }
  
//     // 3) Fetch branch and ensure employee belongs to it


//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => String(b._id) === String(branchId))) {
//       return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });
//     }

//     // 4) Verify device (and register it if first time)
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved) {
//       return res.status(403).json({
//         message: 'Device not approved',
//         deviceStatus: deviceCheck});
//         // return res.status(403).json({
//       //   message: 'Device not approved. An approval request has been sent to management.',
//       //   isNewDevice: deviceCheck.isNewDevice
//       // });
//     }

//     // 5) Verify biometrics (mandatory unless biometricsRequired = false in user)
//    await handleBiometricsOnCheck({
//   user,
//   biometricVerified,
//       type: 'checkIn',
//       req
//     });

//     // 6) Prepare today's boundaries
//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     // 7) Remote work permission for today
//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || String(p.branchId) === String(branchId);
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) {
//         return false;
//       }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

    
//     // 8) Verify location (GPS)
//     //    - If has remote permission → we don't require them to be inside the branch
//     //    - Otherwise → must have lat/lng + within radius
//     let isWithin = false;

//     if (hasRemotePermission) {
//       isWithin = true; // Work from home/outside branch, allowed
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({
//           userId,
//           action: 'checkIn',
//           ip,
//           lat,
//           lng,
//           deviceId: deviceInfo.deviceId,
//           deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId,
//           status: 'failed',
//           reason: 'Cannot verify location and no remote permission exists'
//         }).catch(() => {});
//         return res.status(400).json({
//           message: 'Location (GPS) activation required or obtain remote work permission.'
//         });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({
//         userId,
//         action: 'checkIn',
//         ip,
//         lat,
//         lng,
//         deviceId: deviceInfo.deviceId,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId,
//         status: 'failed',
//         reason: 'Outside branch radius'
//       }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     }

//     // 9) Verify branch WiFi (IP)
//     //    - If Remote Permission → ignore IP
//     //    - If Emergency Mode → ignore IP
//     //    - Otherwise → must have IP from allowedIPs
//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({
//           userId,
//           action: 'checkIn',
//           ip,
//           lat,
//           lng,
//           deviceId: deviceInfo.deviceId,
//           deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId,
//           status: 'failed',
//           reason: 'IP not allowed (WiFi not registered)'
//         }).catch(() => {});
//         return res.status(403).json({
//           message: 'Must connect to registered branch WiFi or obtain special permission.'
//         });
//       }
//     }

//     // 10) Prevent check-in after shift ends (unless your policy is different)
//     if (user.workStartTime && user.workEndTime) {
//       const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//       const [endHour, endMin] = user.workEndTime.split(':').map(Number);

//       let workStart = new Date(now);
//       workStart.setHours(startHour, startMin, 0, 0);

//       let workEnd = new Date(now);
//       workEnd.setHours(endHour, endMin, 0, 0);

//       // Support night shift
//       if (endHour < startHour || user.isNightShift) {
//         if (now.getHours() < startHour) {
//           workStart.setDate(workStart.getDate() - 1);
//         }
//         workEnd = new Date(workStart);
//         workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour) {
//           workEnd.setDate(workEnd.getDate() + 1);
//         }
//       }

//       const GRACE_MINUTES_AFTER_SHIFT = 0; // You can change it if you want
//       const workEndWithGrace = new Date(workEnd.getTime() + GRACE_MINUTES_AFTER_SHIFT * 60000);

//       if (now > workEndWithGrace) {
//         return res.status(400).json({
//           message: 'Cannot check in after official shift time has ended. Please refer to management.'
//         });
//       }
//     }

//     // 11) All sensitive operations within Transaction
//     await session.withTransaction(async () => {

//       // (a) Fetch any open check-in today without check-out
//       const openAttendance = await Attendance.findOne({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true }
//       })
//         .sort({ checkInTime: -1 })
//         .session(session);

//       const targetBranchId = branchId ? String(branchId) : null;
//       let openBranchId = null;
//       if (openAttendance && openAttendance.branch) {
//         if (openAttendance.branch._id) {
//           openBranchId = String(openAttendance.branch._id);
//         } else {
//           openBranchId = String(openAttendance.branch);
//         }
//       }

//       // (b) If there's an open record for the same branch → reject (prevent duplication)
//       if (openAttendance && openBranchId && targetBranchId && openBranchId === targetBranchId) {
//         const err = new Error('You already have an open check-in for this branch');
//         err.isDuplicateOpen = true;
//         throw err;
//       }

//       // (c) If there's an open record for another branch → automatically invalidate it before new check-in
//       if (openAttendance && openBranchId && targetBranchId && openBranchId !== targetBranchId) {
//         const prev = openAttendance;

//         prev.invalidated = true;
//         prev.invalidatedAt = now;
//         prev.invalidatedBy = 'system';
//         prev.invalidatedReason = `auto_invalidate_before_new_checkin_in_branch_${branchId}`;
//         prev.invalidated = true;
//         prev.notes = (prev.notes || '') + ` | auto-invalidated at ${now.toISOString()}`;

//         await prev.save({ session });

//         notifyUser_missingCheckout = !!user.email;

//         await Log.create([{
//           userId,
//           action: 'autoInvalidate_missingCheckout',
//           status: 'success',
//           reason: 'Previous open attendance invalidated before new check-in in another branch',
//           metadata: { prevAttendanceId: prev._id, newBranchId: branchId }
//         }], { session });
//       }

//       // (d) Does the user have valid attendance before today? (to calculate late minutes only once)
//       const hasValidAttendanceToday = await Attendance.exists({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//       }).session(session);

//       // (e) Calculate late minutes for first valid check-in only
//       let lateMinutes = 0;
//       if (user.workStartTime && user.workEndTime) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin] = user.workEndTime.split(':').map(Number);

//         let workStart = new Date(now);
//         workStart.setHours(startHour, startMin, 0, 0);

//         let workEnd = new Date(now);
//         workEnd.setHours(endHour, endMin, 0, 0);

//         if (endHour < startHour || user.isNightShift) {
//           if (now.getHours() < startHour) {
//             workStart.setDate(workStart.getDate() - 1);
//           }
//           workEnd = new Date(workStart);
//           workEnd.setHours(endHour, endMin, 0, 0);
//           if (endHour < startHour) {
//             workEnd.setDate(workEnd.getDate() + 1);
//           }
//         }

//         const isAfterShift = now >= workEnd;

//         // If this is first valid check-in today and still within shift time → calculate lateness
//         if (!hasValidAttendanceToday && !isAfterShift) {
//           lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
//         } else {
//           lateMinutes = 0;
//         }
//       }

//       // (f) Create attendance record
//       const attendance = new Attendance({
//         user: userId,
//         branch: branchId,
//         checkInTime: now,
//         locationIn: (typeof lat === 'number' && typeof lng === 'number')
//           ? { lat, lng }
//           : undefined,
//         dayStatus: 'working',
//         lateMinutes,
//         outOfLocation: !isWithin && !hasRemotePermission,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: {
//           userAgent: deviceInfo.userAgent,
//           platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint
//         },
//         ipAddress: ip,
//         isRemoteCheckin: Boolean(hasRemotePermission),
//           workMode: hasRemotePermission ? 'REMOTE' : 'ONSITE'

//       });

//       await attendance.save({ session });
//       createdAttendance = attendance;

//       // (g) Update user statistics
//       const userDoc = await User.findById(userId).session(session);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalCheckIns = (Number(userDoc.stats.totalCheckIns) || 0) + 1;
//         userDoc.stats.lastCheckIn = now;
//         userDoc.stats.totalLateMinutes =
//           (Number(userDoc.stats.totalLateMinutes) || 0) + (lateMinutes || 0);
//         await userDoc.save({ session });
//       }

//       // (h) Log the check-in
//       await Log.create([{
//         userId,
//         action: 'checkIn',
//         ip,
//         lat,
//         lng,
//         deviceId: deviceInfo.deviceId,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId,
//         status: 'success',
//         metadata: {
//           isWithin,
//           hasRemotePermission,
//           isEmergencyMode,
//           createdAttendanceId: attendance._id
//         }
//       }], { session });

//     }, {
//       readPreference: 'primary',
//       readConcern: { level: 'local' },
//       writeConcern: { w: 'majority' }
//     });
// if (createdAttendance) {
//   await recalculateDayForUser(
//     userId,
//     createdAttendance.checkInTime
//   );
// }


//     // 12) Schedule check-out reminder (if function exists)
//     if (createdAttendance && typeof scheduleCheckoutReminder === 'function') {
//       try {
//         await scheduleCheckoutReminder(createdAttendance._id, userId);
//       } catch (e) {
//         console.warn('failed to enqueue reminder (after commit):', e.message);
//         await Log.create({
//           userId,
//           action: 'checkoutReminder',
//           status: 'warning',
//           reason: `Failed to schedule agenda reminder after commit: ${e.message}`,
//           metadata: { attendanceId: createdAttendance._id.toString() }
//         }).catch(() => {});
//       }
//     }

//     // 13) If previous record was invalidated due to missing check-out → send notification to user via email
//     if (notifyUser_missingCheckout && createdAttendance) {
//       notifications.push({
//         to: user.email,
//         subject: 'Alert: Attendance record needs review (check-out not recorded)',
//         body: `A previous attendance record without check-out was detected before new check-in on ${now.toLocaleString()}. The previous record was automatically invalidated. Please refer to management if needed.`
//       });
//     }

//     // Send emails in background (without blocking response)
//     (async () => {
//       for (const n of notifications) {
//         try {
//           if (n.to) await sendAlert(n.to, n.subject, n.body);
//         } catch (e) {
//           console.warn('notify failed:', e.message);
//           await Log.create({
//             userId,
//             action: 'systemNotification',
//             status: 'warning',
//             reason: `Failed to send notification to ${n.to}: ${e.message}`,
//             metadata: { notification: n }
//           }).catch(() => {});
//         }
//       }
//     })();

//     return res.json({
//       message: 'Check-in recorded successfully',
//       attendance: createdAttendance,
//       lateMinutes: createdAttendance ? createdAttendance.lateMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-in:', err);
//     try { await session.abortTransaction(); } catch (e) {}

//     if (err && err.isDuplicateOpen) {
//       return res.status(409).json({ message: err.message });
//     }

//     if (err.status) {
//       // Intentional errors in 4xx format (e.g. biometrics / permissions)
//       return res.status(err.status).json({ message: err.message });
//     }

//     await Log.create({
//       userId: req.user ? 
//       // (req.user.userId || req.user.id) 
//       req.user._id
//       : null,
//       action: 'checkIn',
//       ip: req.ip,
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});

//     return res.status(500).json({ message: 'Check-in failed'
//       // , error: err.message
//      });
//   } finally {
//     try { await session.endSession(); } catch (e) {}
//   }
// };

// //  Check-Out
// exports.checkOut = async (req, res) => {
//   const { lat, lng,accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//   const userId = req.user._id;
//   // req.user.userId || req.user.id;
//   const ip = req.ip;

//   try {
//     // 1) Fetch user with branches
//     const user = await User.findById(userId).populate('branches');
//     if (!user || !user.branches || user.branches.length === 0) {
//       return res.status(400).json({ message: 'User or branches not found' });
//     }

//     // 🔐 Reject very low-accuracy locations
// if (accuracy > 300) {
//   await Log.create({
//     userId,
//     action: 'checkOut',
//     ip,
//     lat,
//     lng,
//     accuracy,
//     branchId,
//     status: 'failed',
//     reason: 'Location accuracy too low'
//   }).catch(() => {});

//   return res.status(400).json({
//     message: 'Location accuracy is too low. Please enable GPS or move outdoors.'
//   });
// }
//     // 2) Verify branch validity
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) {
//       return res.status(400).json({ message: 'branchId is invalid' });
//     }

//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => b._id.toString() === branchId)) {
//       return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });
//     }

//     // 3) Verify device information
//     if (!deviceInfo || !deviceInfo.deviceId) {
//       return res.status(400).json({ message: 'Device information is required' });
//     }

//     // 4) Verify device
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved) {
//        return res.status(403).json({
//         message: 'Device not approved',
//         deviceStatus: deviceCheck});
//       // return res.status(403).json({
//       //   message: 'Device not approved. A request has been sent to management for approval.',
//       //   isNewDevice: deviceCheck.isNewDevice
//       // });
//     }

//     // 5) Verify biometrics
// await handleBiometricsOnCheck({
//   user,
//   biometricVerified,
//       type: 'checkOut',
//       req
//     });

//     // 6) Today's boundaries
//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     // 7) Fetch open attendance record for today in this branch
//     const attendance = await Attendance.findOne({
//       user: userId,
//       branch: branchId,
//       checkInTime: { $gte: todayStart, $lte: todayEnd },
//       checkOutTime: { $exists: false },
//       invalidated: { $ne: true }
//     });

//     if (!attendance) {
//       return res.status(400).json({ message: 'No open attendance record today for this branch' });
//     }

//     // 8) Remote work permission for today
//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || p.branchId.toString() === branchId;
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     // 9) Verify location (GPS)
//     let isWithin = false;

//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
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
//           reason: 'Cannot verify location and no remote permission exists'
//         }).catch(() => {});
//         return res.status(400).json({
//           message: 'Location (GPS) activation required or obtain remote work permission.'
//         });
//       }
//     }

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
//         reason: 'Outside branch radius and remote check-in not allowed'
//       }).catch(() => {});
//       return res.status(400).json({
//         message: 'You are outside the branch radius and remote check-out is not allowed!'
//       });
//     }

//     // 10) Verify branch WiFi (IP)
//     if (!hasRemotePermission && !isEmergencyMode) {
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
//           reason: 'IP not allowed (WiFi not registered)'
//         }).catch(() => {});
//         return res.status(403).json({
//           message: 'Must connect to registered branch WiFi or obtain special permission.'
//         });
//       }
//     }

//     // 11) Calculate work duration and early leave minutes
//     const now = new Date();
//     const durationMs = now - new Date(attendance.checkInTime);
//     const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

//     let earlyLeaveMinutes = 0;

//     if (user.workEndTime && user.workStartTime) {
//       const checkInDate = new Date(attendance.checkInTime);
//       const weekdayName = checkInDate.toLocaleDateString('en-US', { weekday: 'long' });

//       const isWorkingDay = user.workingDaysNames?.includes(weekdayName);

//       if (isWorkingDay) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin] = user.workEndTime.split(':').map(Number);

//         let workStart = new Date(checkInDate);
//         workStart.setHours(startHour, startMin, 0, 0);

//         let workEnd = new Date(checkInDate);
//         workEnd.setHours(endHour, endMin, 0, 0);

//         // Night shift
//         if (endHour < startHour || user.isNightShift) {
//           workEnd.setDate(workEnd.getDate() + 1);
//         }

//         if (now <= workStart) {
//           earlyLeaveMinutes = 0;
//         } else if (now < workEnd) {
//           earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
//         } else {
//           earlyLeaveMinutes = 0;
//         }
//       }
//     }

//     // 12) Update attendance record
//     attendance.checkOutTime = now;
//     attendance.durationMinutes = durationMinutes;
//     attendance.locationOut = (typeof lat === 'number' && typeof lng === 'number')
//       ? { lat, lng }
//       : attendance.locationOut || undefined;
//     attendance.outOfLocation = !isWithin && !hasRemotePermission;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout = Boolean(hasRemotePermission);
// if (hasRemotePermission) {
//   attendance.workMode = 'REMOTE';
// }
//     // Recalculate security score (if you're using the method)
//     if (typeof attendance.calculateSecurityScore === 'function') {
//       attendance.calculateSecurityScore();
//     }

//     await attendance.save();
// await recalculateDayForUser(
//   userId,
//   attendance.checkInTime
// );

//     // 13) Log the operation
//     await Log.create({
//       userId,
//       action: 'checkOut',
//       ip,
//       lat,
//       lng,
//       deviceId: deviceInfo.deviceId,
//       deviceFingerprint: deviceInfo.browserFingerprint,
//       branchId,
//       status: 'success',
//       metadata: {
//         isWithin,
//         hasRemotePermission,
//         isEmergencyMode,
//         durationMinutes,
//         earlyLeaveMinutes
//       }
//     }).catch(() => {});

//     // 14) Update user statistics
//     user.stats = user.stats || {};
//     user.stats.lastCheckOut = now;
//     user.stats.totalEarlyLeaves =
//       (Number(user.stats.totalEarlyLeaves) || 0) + (earlyLeaveMinutes || 0);
//     await user.save();

//     return res.json({
//       message: 'Check-out recorded successfully',
//       attendance,
//       durationMinutes,
//       outOfLocation: attendance.outOfLocation,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-out:', err);
//     await Log.create({
//       userId,
//       action: 'checkOut',
//       ip: req.ip,
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});
//     if (err.status) {
//       return res.status(err.status).json({ message: err.message });
//     }
//     return res.status(500).json({ message: 'Check-out failed'
//       // , error: err.message
//      });
//   }
// };




// exports.recordUnpaidAbsence = async (req, res) => {
//   const { lat, lng, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId =req.user._id;
//   //  req.user.userId || req.user.id;
//   const ip = req.ip;

//   const session = await mongoose.startSession();

//   // ✅ Define today once
//   const todayStart = new Date();
//   todayStart.setHours(0, 0, 0, 0);

//   try {
//     await session.withTransaction(async () => {

//       const user = await User.findById(userId).session(session);
//       if (!user) throw new Error('User not found');

//       if (!user.allowRemoteAbsence) {
//         throw Object.assign(
//           new Error('You are not authorized to record absence'),
//           { status: 403 }
//         );
//       }

//       const branch = await Branch.findById(branchId).session(session);
//       if (!branch || !user.branches.some(b => b._id.toString() === branchId)) {
//         throw Object.assign(new Error('Invalid branch'), { status: 400 });
//       }

//       if (!deviceInfo || !deviceInfo.deviceId) {
//         throw Object.assign(new Error('Device information is required'), { status: 400 });
//       }

//       const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//       if (!deviceCheck.approved) {
//         throw Object.assign(
//           new Error('Device not approved'),
//           { status: 403 }
//         );
//       }

//      await handleBiometricsOnCheck({
//   user,
//   biometricVerified,
//         type: 'recordUnpaidAbsence',
//         req
//       });

//       const todayEnd = new Date();
//       todayEnd.setHours(23, 59, 59, 999);

//       const existing = await Attendance.findOne({
//         user: userId,
//         branch: branchId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd }
//       }).session(session);

//       if (existing) {
//         throw Object.assign(
//           new Error('A status has already been recorded for this day'),
//           { status: 400 }
//         );
//       }

//       const attendance = await Attendance.create([{
//         user: userId,
//         branch: branchId,
//         checkInTime: todayStart,
//         locationIn: { lat, lng },
//         dayStatus: 'absent',
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: {
//           userAgent: deviceInfo.userAgent,
//           platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint
//         },
//         ipAddress: ip,
//         isRemoteCheckin: true,
//         notes: 'Self-reported unpaid absence',
//         metadata: {
//   selfReported: true,
//   intendedDecision: 'LEAVE_UNPAID'
// }

//       }], { session });

//       await Log.create([{
//         userId,
//         action: 'recordAbsence',
//         branchId,
//         ip,
//         status: 'success',
//         reason: 'User reported unpaid absence',
//         metadata: { attendanceId: attendance[0]._id }
//       }], { session });

//       res.__attendance = attendance[0];
//     });

//     // ✅ After successful transaction
//     await recalculateDayForUser(userId, todayStart);

//     return res.json({
//       message: 'Absence recorded for today',
//       attendance: res.__attendance
//     });

//   } catch (err) {
//     console.error('recordUnpaidAbsence error:', err);
//     if (err.status) {
//       return res.status(err.status).json({ message: err.message });
//     }
//     return res.status(500).json({
//       message: 'Failed to record absence'
//       //,error: err.message
//     });
//   } finally {
//     session.endSession();
//   }
// };



// //  Enable/Disable Emergency Mode (wifi/IP bypass)


// // exports.toggleEmergency = async (req, res) => {
// //   const { branchId, allowRemote } = req.body;

// //   try {
// //     if (branchId) {
// //       // Enable/disable for specific branch
// //       const branch = await Branch.findById(branchId);
// //       if (!branch) {
// //         return res.status(404).json({ message: 'Branch not found' });
// //       }

// //       if (branchId){

// //    if (!scopeGuard.canAccessBranch(
// //          req.user,
// //          branchId
// //    )){
// //       return res.status(403).json({
// //          message:'Branch outside your scope'
// //       });
// //    }

// // }
// // else{

// //    // allow ONLY global admin
// //    if (!scopeGuard.isGlobalAdmin(req.user)){
// //       return res.status(403).json({
// //          message:'Only global admin can toggle all branches'
// //       });
// //    }

// // }

// //       branch.allowRemoteCheckin = allowRemote;
// //       await branch.save();
      
// //       await Log.create({
// //         userId: req.user.userId,
// //         action: 'emergencyModeToggle',
// //         branchId,
// //         status: 'success',
// //         reason: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}`
// //       });
      
// //       res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}` });
// //     } else {
// //       // Enable/disable for all branches
// //       await Branch.updateMany({}, { allowRemoteCheckin: allowRemote });
      
// //       await Log.create({
// //         userId: req.user.userId,
// //         action: 'emergencyModeToggle',
// //         status: 'success',
// //         reason: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for all branches`
// //       });
      
// //       res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for all branches` });
// //     }
// //   } catch (err) {
// //     console.error('Error toggling emergency mode:', err);
// //     res.status(500).json({ message: 'Failed to toggle emergency mode', error: err.message });
// //   }
// // };


// exports.toggleEmergency = async (req, res) => {

//   const { branchId, allowRemote } = req.body;

//   try {

//     /* 🔐 GLOBAL TOGGLE */
//     if (!branchId){

//       if (!scopeGuard.isGlobalAdmin(req.user)){
//         return res.status(403).json({
//           message:'Only global admin can toggle all branches'
//         });
//       }

//       await Branch.updateMany({}, { allowRemoteCheckin: allowRemote });

//       return res.json({
//         message:`Emergency mode ${allowRemote ? 'enabled':'disabled'} for ALL branches`
//       });
//     }

//     /* 🔐 BRANCH TOGGLE */

//     if (!await scopeGuard.canAccessBranch(req.user, branchId)){
//       return res.status(403).json({
//         message:'Branch outside your scope'
//       });
//     }

//     const branch = await Branch.findById(branchId);

//     if (!branch){
//       return res.status(404).json({
//         message:'Branch not found'
//       });
//     }

//     branch.allowRemoteCheckin = allowRemote;
//     await branch.save();

//     return res.json({
//       message:`Emergency mode ${allowRemote ? 'enabled':'disabled'} for branch ${branch.name}`
//     });

//   } catch(err){
//     console.error(err);
//     res.status(500).json({
//       message:'Failed to toggle emergency mode'
//     });
//   }
// };

// exports.getUserAttendance = async (req, res) => {
//   try {
//     const userId = req.params.id;
//     if (!userId) {
//      return res.status(400).json({ message: 'userId is required' });
//     }
//  // ✅ Scope Check
//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isOwner && !isAdmin) {
//       return res.status(403).json({ message: 'Not allowed' });
//     }

//     // ✅ لو admin → تحقق من الـ scope
//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) {
//         return res.status(403).json({ message: 'User outside your scope' });
//       }
//     }


    
//     let {
//       page = 1,
//       limit = 20,
//       status,          // مثال: working,absent,leave,invalidated
//       invalidated,     // true / false
//       branchId,        // فلترة بفرع معيّن
//       absenceType,     // لو عندك أنواع غياب في الحقول
//       from,            // تاريخ بداية (yyyy-mm-dd)
//       to,              // تاريخ نهاية (yyyy-mm-dd)
//       period,          // week | month
//       date             // تاريخ مرجعي للأسبوع/الشهر (yyyy-mm-dd)
//     } = req.query;

//     page = Number(page) || 1;
//     limit = Number(limit) || 20;

//     const query = { user: userId };

//     // فلترة الـ invalidated
//     if (invalidated === 'true') {
//       query.invalidated = true;
//     } else if (invalidated === 'false') {
//       query.$or = [
//         { invalidated: { $exists: false } },
//         { invalidated: false }
//       ];
//     }
//     // لو invalidated مش مبعوت → يجيب الكل (صالح + مبطل)

//     // فلترة حسب حالة اليوم (حضور/غياب/إجازة/...):
//     // مثال قيم dayStatus: 'working', 'absent', 'leave', 'invalidated'
//     if (status) {
//       const statuses = status
//         .split(',')
//         .map(s => s.trim())
//         .filter(Boolean);

//       if (statuses.length) {
//         query.dayStatus = { $in: statuses };
//       }
//     }

//     // فلترة فرع
//     if (branchId && branchId !== 'all') {
//       query.branch = branchId;
//     }

//     // أنواع الغياب (لو عندك في الموديل حقل اسمه absenceType)
//     if (absenceType) {
//       query.absenceType = absenceType;
//     }

//     // فلترة التاريخ
//     let startDate = null;
//     let endDate = null;

//     // 1) من–إلى مباشَرًا
//     if (from || to) {
//       if (from) {
//         startDate = new Date(from);
//         startDate.setHours(0, 0, 0, 0);
//       }
//       if (to) {
//         endDate = new Date(to);
//         endDate.setHours(23, 59, 59, 999);
//       }
//     }
//     // 2) period = week | month + date مرجعي
//     else if (period && date) {
//       const ref = new Date(date);
//       ref.setHours(0, 0, 0, 0);

//       if (period === 'week') {
//         // نعتبر بداية الأسبوع الإثنين (ممكن تغيريها حسب سياستك)
//         const day = ref.getDay(); // 0 الأحد - 6 السبت
//         const diffToMonday = (day + 6) % 7; // يحوّل لأي إثنين
//         startDate = new Date(ref);
//         startDate.setDate(ref.getDate() - diffToMonday);
//         startDate.setHours(0, 0, 0, 0);

//         endDate = new Date(startDate);
//         endDate.setDate(startDate.getDate() + 6);
//         endDate.setHours(23, 59, 59, 999);
//       } else if (period === 'month') {
//         startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//         endDate = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//       }
//     }

//     if (startDate || endDate) {
//       query.checkInTime = {};
//       if (startDate) query.checkInTime.$gte = startDate;
//       if (endDate) query.checkInTime.$lte = endDate;
//     }

//     const skip = (page - 1) * limit;

//     const [records, total] = await Promise.all([
//       Attendance.find(query)
//         .populate('branch', 'name')
//         .sort({ checkInTime: -1 })
//         .skip(skip)
//         .limit(limit),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({
//       page,
//       limit,
//       total,
//       pages: Math.ceil(total / limit),
//       data: records
//     });
//   } catch (error) {
//     console.error('Error in getUserAttendance:', error);
//     res.status(500).json({ message: 'Failed to fetch attendance records'
//       //  error.message
//        });
//   }
// };

// //users attendance now


// exports.getCurrentAttendanceByBranch = async (req, res) => {
//   try {

//     const { branchId } = req.params;
    
//         if (req.scopeFilter?.branch) {
//   // if (!req.scopeFilter.branch.$in.includes(branchId)) {
//   //   return res.status(403).json({
//   //     message: 'Branch outside your scope'
//   //   });
//   // }

//   if (!await scopeGuard.canAccessBranch(req.user, branchId)) {
//   return res.status(403).json({ message: 'Branch outside your scope' });
// }
// }
//     let { page = 1, limit = 10 } = req.query;

//     // Validate branchId
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) {
//       return res.status(400).json({
//         message: 'Invalid branchId'
//       });
//     }

//     page = Number(page);
//     limit = Number(limit);
//     const skip = (page - 1) * limit;

//     // Today boundaries
//     const startOfDay = new Date();
//     startOfDay.setHours(0, 0, 0, 0);

//     const endOfDay = new Date();
//     endOfDay.setHours(23, 59, 59, 999);

//     const query = {
//       branch: branchId,
//       checkInTime: {
//         $gte: startOfDay,
//         $lte: endOfDay
//       },
//       checkOutTime: { $exists: false },
//       $or: [
//         { invalidated: { $exists: false } },
//         { invalidated: false }
//       ]
//     };

//     const [records, total] = await Promise.all([
//       Attendance.find(query)
//         // .populate('user', 'name email jobTitle')
//         .populate({
//   path: 'user',
//   select: 'name email departments',
//   populate: {
//     path: 'departments',
//     select: 'name'
//   }
// })
//         .sort({ checkInTime: 1 })
//         .skip(skip)
//         .limit(limit),

//       Attendance.countDocuments(query)
//     ]);

//     return res.json({
//       branchId,
//       date: startOfDay.toISOString().slice(0, 10),
//       page,
//       limit,
//       total,
//       pages: Math.ceil(total / limit),
//       data: records
//     });

//   } catch (error) {
//     console.error('Error in getCurrentAttendanceByBranch:', error);
//     return res.status(500).json({
//       message: 'Failed to fetch current attendance'
//     });
//   }
// };


// // تقارير الحضور
// exports.getAttendanceReports = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     const { startDate, endDate, userId } = req.query;


//     if (req.scopeFilter?.branch && branchId !== 'all') {
//   // if (!req.scopeFilter.branch.$in.includes(branchId)) {
//   //   return res.status(403).json({
//   //     message: 'Branch outside your scope'
//   //   });
//   // }
//   if (branchId !== 'all' && !await scopeGuard.canAccessBranch(req.user, branchId)) {
//   return res.status(403).json({ message: 'Branch outside your scope' });
// }

// }

//     let query = {};
    
//     if (branchId !== 'all') {
//       query.branch = branchId;
//     }
    
//     if (userId) {
//       query.user = userId;
//     }
    
//     if (startDate && endDate) {
//       query.checkInTime = {
//         $gte: new Date(startDate),
//         $lte: new Date(endDate)
//       };
//     }
// if (!req.query.includeInvalid) {
//   query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];
// }

//     const records = await Attendance.find(query)
//       .populate('user', 'name email')
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 })
//       .limit(1000); // محدود بـ 1000 سجل

//     res.json(records);
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch attendance reports'
//       // , error: error.message
//      });
//   }
// };

// // سجلات الأمان
// exports.getSecurityLogs = async (req, res) => {
//   try {
//     const { page = 1, limit = 100, securityLevel, status } = req.query;

//     let query = {};
    
//     if (securityLevel) {
//       query.securityLevel = securityLevel;
//     }
    
//     if (status) {
//       query.status = status;
//     }

//     const logs = await Log.find(query)
//       .populate('userId', 'name email')
//       .populate('branchId', 'name')
//       .sort({ timestamp: -1 })
//       .limit(limit * 1)
//       .skip((page - 1) * limit);

//     const total = await Log.countDocuments(query);

//     res.json({
//       logs,
//       currentPage: page,
//       totalPages: Math.ceil(total / limit),
//       totalLogs: total
//     });
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch security logs',
//       // error: error.message
//      });
//   }
// };


// exports.adminUpdateAttendance = async (req, res) => {
//   const session = await mongoose.startSession();

//   try {
//     const { id } = req.params;
//     const rawUpdates = req.body || {};

//     // ✅ الحقول المسموح تعديلها فقط
//     const ALLOWED_FIELDS = [
//       'checkInTime',
//       'checkOutTime',
//       'notes',
//       'branch',
//       'locationIn',
//       'locationOut',
//       'deviceInfo',
//       'invalidated',
//       'invalidatedReason'
//     ];

//     const updates = {};
//     for (const key of ALLOWED_FIELDS) {
//       if (Object.prototype.hasOwnProperty.call(rawUpdates, key)) {
//         updates[key] = rawUpdates[key];
//       }
//     }

//     let recalculatedSummary = null;

//     await session.withTransaction(async () => {
//       /* =========================
//          1️⃣ Load attendance + user
//       ========================= */
//       const attendance = await Attendance.findById(id)
//         .populate('user')
//         .session(session);

//       if (!attendance) {
//         const err = new Error('Attendance record not found');
//         err.status = 404;
//         throw err;
//       }

//       const user = attendance.user;
//       if (!user) {
//         throw new Error('Related user not found');
//       }

// //  SECURITY LAYER
// //       if (!await scopeGuard.canAccessScopedResource(
// //         req.user,
// //         attendance
// // )) {
// //    return res.status(403).json({
// //       message:'Not allowed to manage this attendance'
// //    });
// // }
// if (!await scopeGuard.canAccessScopedResource(req.user, attendance)){
//    const err = new Error('Not allowed to manage this attendance');
//    err.status = 403;
//    throw err;
// }

//       /* =========================
//          2️⃣ Snapshot BEFORE
//       ========================= */
//       const before = {
//         checkInTime: attendance.checkInTime,
//         checkOutTime: attendance.checkOutTime,
//         branch: attendance.branch,
//         invalidated: attendance.invalidated,
//         lateMinutes: attendance.lateMinutes || 0,
//         earlyLeaveMinutes: attendance.earlyLeaveMinutes || 0,
//         transitDeductionMinutes: attendance.transitDeductionMinutes || 0
//       };

//       /* =========================
//          3️⃣ Apply updates
//       ========================= */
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

//       if (updates.branch) {
//         if (!user.branches.some(b => String(b._id) === String(updates.branch))) {
//           throw new Error('User is not assigned to this branch');
//         }
//         attendance.branch = updates.branch;
//       }

//       if (updates.locationIn) attendance.locationIn = updates.locationIn;
//       if (updates.locationOut) attendance.locationOut = updates.locationOut;
//       if (updates.deviceInfo) attendance.deviceInfo = updates.deviceInfo;
//       if (updates.notes !== undefined) attendance.notes = updates.notes;

//       if (typeof updates.invalidated === 'boolean') {
//         attendance.invalidated = updates.invalidated;

//         if (updates.invalidated) {
//           attendance.invalidatedAt =
//             attendance.invalidatedAt || new Date();
//           attendance.invalidatedReason =
//             updates.invalidatedReason || attendance.invalidatedReason;
//         } else {
//           attendance.invalidatedAt = null;
//           attendance.invalidatedBy = null;
//           attendance.invalidatedReason = null;
//         }
//       }

//       /* =========================
//          4️⃣ Recalculate duration
//       ========================= */
//       if (attendance.checkInTime && attendance.checkOutTime) {
//         const diff =
//           new Date(attendance.checkOutTime) -
//           new Date(attendance.checkInTime);

//         attendance.durationMinutes = Math.max(
//           0,
//           Math.floor(diff / 60000)
//         );
//       } else {
//         attendance.durationMinutes = undefined;
//       }

//       await attendance.save({ session });

//       /* =========================
//          5️⃣ Recalculate DAY (SOURCE OF TRUTH)
//       ========================= */
//       if (!attendance.checkInTime && !attendance.checkOutTime) {
//         throw new Error('Cannot determine day for recalculation');
//       }

//       const baseDate = normalizeDay(
//         attendance.checkInTime || attendance.checkOutTime
//       );

//       if (!attendance.metadata?.overriddenByLeave) {
//         recalculatedSummary = await recalculateDayForUser(
//           user._id,
//           baseDate,
//           session
//         );
//       }

//       /* =========================
//          6️⃣ Recompute user stats
//       ========================= */
//       const agg = await Attendance.aggregate([
//         {
//           $match: {
//             user: user._id,
//             $or: [
//               { invalidated: { $exists: false } },
//               { invalidated: false }
//             ]
//           }
//         },
//         {
//           $group: {
//             _id: null,
//             totalLate: { $sum: { $ifNull: ['$lateMinutes', 0] } },
//             totalEarly: { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } },
//             totalTransit: {
//               $sum: { $ifNull: ['$transitDeductionMinutes', 0] }
//             }
//           }
//         }
//       ]).session(session);

//       const stats = agg[0] || {};

//       const userDoc = await User.findById(user._id).session(session);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalLateMinutes = stats.totalLate || 0;
//         userDoc.stats.totalEarlyLeaves = stats.totalEarly || 0;
//         userDoc.stats.totalTransitDeductionMinutes =
//           stats.totalTransit || 0;

//         await userDoc.save({ session });
//       }

//       /* =========================
//          7️⃣ Audit log
//       ========================= */
//       await Log.create(
//         [
//           {
//             userId:req.user._id,
//             //  req.user.userId || req.user.id,
//             action: 'adminEditAttendance',
//             status: 'success',
//             metadata: {
//               attendanceId: attendance._id,
//               before,
//               after: attendance,
//               daySummary: recalculatedSummary
//             }
//           }
//         ],
//         { session }
//       );
//     });

//     const updated = await Attendance.findById(id).populate('user branch');

//     return res.json({
//       message: 'Attendance updated and day recalculated',
//       attendance: updated
//     });

//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     return res.status(err.status || 500).json({
//       message:
//       //  err.message || 
//        'Failed to update attendance'
//     });
//   } finally {
//     await session.endSession();
//   }
// };


// // GET /admin/attendance/absence/month
// exports.getMonthlyAbsence = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;


// const allowed = await scopeGuard.canAccessUser(req.user, userId);

// if (!allowed) return res.status(403).json({ message: 'User outside your scope' });

//     if (!userId || !year || !month) {
//       return res.status(400).json({
//         message: 'userId, year and month are required'
//       });
//     }

//     const y = Number(year);
//     const m = Number(month) - 1;

//     const start = new Date(y, m, 1);
//     const end = new Date(y, m + 1, 0, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: start, $lte: end },
//       decisionType: { 
//   $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] 
// }    })
//       .sort({ date: 1 })
//       .lean();

//     // const absentWithoutPermission = days.filter(d =>
//     //    d.decisionType  === 'ABSENT_NO_PERMISSION' &&
//     //   d.effectiveWorkingDay === true
//     // );
// const absentWithoutPermission = days.filter(
//   d => d.decisionType === 'ABSENT_NO_PERMISSION'
// );

//     const unpaidLeaveDays = days.filter(d =>
//       d.decisionType  === 'LEAVE_UNPAID'
//     );

//     return res.json({
//       userId,
//       year: y,
//       month: m + 1,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays: unpaidLeaveDays.length,
//         totalDeductedDays:
//           absentWithoutPermission.length + unpaidLeaveDays.length
//       },
//       days: days.map(d => ({
//         date: d.date,
//         dayStatus: d.dayStatus,
//         effectiveWorkingDay: d.effectiveWorkingDay,
//         absenceType:
//           d.decisionType === 'ABSENT_NO_PERMISSION'
//     ? 'without_permission'
//     : 'approved_unpaid_leave',
//         absenceSnapshot: d.absenceSnapshot || null,
//         adminOverride: d.adminOverride || null,
//         adminNotes: d.adminNotes || []
//       }))
//     });

//   } catch (err) {
//     console.error('getMonthlyAbsence error:', err);
//     return res.status(500).json({
//       message: 'Failed to load monthly absence'
//     });
//   }
// };

// exports.getYearlyAbsence = async (req, res) => {
//   try {
//     const { userId, year } = req.query;

// const allowed = await scopeGuard.canAccessUser(req.user, userId);

// if (!allowed) return res.status(403).json({ message: 'User outside your scope' });


//     if (!userId || !year) {
//       return res.status(400).json({
//         message: 'userId and year are required'
//       });
//     }

//     const y = Number(year);
//     const start = new Date(y, 0, 1);
//     const end = new Date(y, 11, 31, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: start, $lte: end },
//       decisionType: { 
//   $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] 
// }    }).lean();

//     // const absentWithoutPermission = days.filter(
//     //    d => d.decisionType === 'ABSENT_NO_PERMISSION' &&
//     //   d.effectiveWorkingDay === true
//     // );
// const absentWithoutPermission = days.filter(
//   d => d.decisionType === 'ABSENT_NO_PERMISSION'
// );

//     const unpaidLeaveDays = days.filter(
//        d => d.decisionType === 'LEAVE_UNPAID'
//     );

//     return res.json({
//       userId,
//       year: y,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays: unpaidLeaveDays.length,
//         totalDeductedDays:
//           absentWithoutPermission.length + unpaidLeaveDays.length
//       }
//     });

//   } catch (err) {
//     console.error('getYearlyAbsence error:', err);
//     return res.status(500).json({
//       message: 'Failed to load yearly absence'
//     });
//   }
// };

// exports.overrideDayDecision = async (req, res) => {
//   const adminId = req.user._id;
//   // req.user.id;
//   const { summaryId } = req.params;
//   const { decision, reason } = req.body;

//   const summary = await DailyAttendanceSummary.findById(summaryId);
//   if (!summary) {
//     return res.status(404).json({ message: 'Day summary not found' });
//   }
// if (!await scopeGuard.canAccessScopedResource(
//       req.user,
//       // summary.user
//        { user: summary.user }
// )){
//    return res.status(403).json({
//       message:'User outside your scope'
//    });}

//   if (summary.payrollLocked) {
//     return res.status(400).json({
//       message: 'Payroll already approved for this period'
//     });
//   }

//   // ⛔ القرار الإداري
//   summary.adminOverride = {
//     applied: true,
//     decision,
//     decidedBy: adminId,
//     decidedAt: new Date(),
//     reason
//   };

//   if (decision === 'count_as_working') {
//   summary.decisionType = 'WORKING_DAY';
//   summary.dayStatus = 'working';
//   summary.absenceSnapshot = null;
//   summary.attendedWhileNotWorking = false;
//   summary.hasConflict = false;
// }


//   if (decision === 'keep_leave') {
//     // مفيش تعديل، نثبت الوضع الحالي
//     summary.hasConflict = false;
//   }

//  await summary.save();

// try {
//   await applyAdminOverrideEffects(summary, decision);
//   await recalculateDayForUser(summary.user, summary.date);
// } catch (e) {
//   return res.status(500).json({
//     message: 'Decision saved but recalculation failed',
//     // error: e.message
//   });
// }

//   await Log.create({
//     userId: adminId,
//     action: 'adminOverrideDay',
//     metadata: {
//       employee: summary.user,
//       date: summary.date,
//       decision,
//       reason
//     }
//   });

//   res.json({ message: 'Decision applied', summary });
// };






//1 ============================================================== add cache==========================



// controllers/attendanceController.js
// ════════════════════════════════════════════════════════════════
// التغييرات عن الـ original:
//  ✅ إضافة cache + cacheKeys imports
//  ✅ checkIn    — cache invalidation (attendance متغير صح)
//  ✅ checkOut   — cache invalidation (attendance بدل createdAttendance)
//  ✅ recordUnpaidAbsence — cache invalidation
//  ✅ adminUpdateAttendance — cache invalidation + aggregate خارج transaction
//  ✅ overrideDayDecision  — cache invalidation (summary.user بدل userId)
// ════════════════════════════════════════════════════════════════

// const { scheduleCheckoutReminder } = require('../jobs/agenda');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const Attendance = require("../models/Attendance");
// const User = require("../models/User");
// const Branch = require("../models/Branch");
// const { isWithinRadius } = require("../helpers/location");
// const Log = require("../models/Log");
// const { sendAlert } = require("../config/nodemailer");
// const mongoose = require('mongoose');
// const Leave = require('../models/leave.model');
// const notifyAdminsNewDevice = require('../helpers/notifyAdminsNewDevice');
// const { handleBiometricsOnCheck } = require('../helpers/biometricsHelper');
// const { applyAdminOverrideEffects } = require('../helpers/adminDayOverrideEffects');
// const scopeGuard = require('../security/scopeGuard');
// const normalizeDay = require('../helpers/normalizeDay');

// // ✅ إضافة جديدة فقط — باقي الكود زي ما هو
// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');

// // ────────────────────────────────────────────────────────────────
// // Helper مركّز للـ cache invalidation — بنستخدمه في كل write
// // ────────────────────────────────────────────────────────────────
// async function _invalidateUserCache(userId, dateStr = null) {
//   const ops = [
//     cache.delByPattern(cacheKeys.attSummaryPattern('*')),
//     cache.delByPattern(cacheKeys.attByUserPattern(String(userId)))
//   ];
//   if (dateStr) {
//     ops.push(cache.del(cacheKeys.attDayDetails(String(userId), dateStr)));
//   }
//   await Promise.all(ops).catch(err =>
//     console.warn('[Cache] invalidation error:', err.message)
//   );
// }


// // ══════════════════════════════════════════════════════════════
// // verifyAndRegisterDevice — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// const verifyAndRegisterDevice = async (user, deviceInfo, req) => {
//   const { deviceId, browserFingerprint, userAgent, platform } = deviceInfo || {};

//   if (!deviceId) {
//     return { approved: false, isNewDevice: false, reason: 'missing_device_id' };
//   }

//   if (!Array.isArray(user.registeredDevices)) {
//     user.registeredDevices = [];
//   }

//   const registeredDevice = user.registeredDevices.find(
//     d => d.deviceId === deviceId
//   );

//   if (!registeredDevice) {
//     const isFirstDevice = user.registeredDevices.length === 0;
//     const newDevice = {
//       deviceId, userAgent, platform,
//       deviceFingerprint: browserFingerprint,
//       approved: isFirstDevice,
//       isActive: true,
//       registeredAt: new Date(),
//       lastUsed: new Date(),
//       approvedAt: isFirstDevice ? new Date() : null,
//       approvedBy: isFirstDevice ? req.user?._id : null
//     };

//     user.registeredDevices.push(newDevice);
//     await user.save();

//     if (!isFirstDevice) {
//       Log.create({
//         userId: user._id, action: 'newDevicePendingApproval',
//         ip: req?.ip, deviceId, userAgent, status: 'pending'
//       }).catch(() => {});
//       notifyAdminsNewDevice(user, newDevice).catch(() => {});
//     }

//     return { approved: isFirstDevice, isNewDevice: true };
//   }

//   if (!registeredDevice.isActive) return { approved: false, status: 'disabled' };
//   if (!registeredDevice.approved) return { approved: false, status: 'pending' };

//   registeredDevice.lastUsed = new Date();
//   registeredDevice.deviceFingerprint = browserFingerprint || registeredDevice.deviceFingerprint;
//   await user.save().catch(() => {});
//   return { approved: true, isNewDevice: false };
// };


// // ══════════════════════════════════════════════════════════════
// // CHECK-IN
// // ✅ تغيير واحد فقط: إضافة _invalidateUserCache بعد recalculate
// // ══════════════════════════════════════════════════════════════
// exports.checkIn = async (req, res) => {
//   const session = await mongoose.startSession();
//   const ip = req.ip;
//   const now = new Date();
//   const userId = req.user && req.user._id;
//   const notifications = [];
//   let createdAttendance = null;
//   let notifyUser_missingCheckout = false;

//   try {
//     const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//     if (!userId) return res.status(401).json({ message: 'User not registered' });
//     if (!deviceInfo || !deviceInfo.deviceId) return res.status(400).json({ message: 'Device information is required' });
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) return res.status(400).json({ message: 'branchId is invalid' });

//     const user = await User.findById(userId).populate('branches');

//     if (!user || !user.branches || user.branches.length === 0)
//       return res.status(400).json({ message: 'User not found or not linked to any branch' });

//     if (!user.isActive)
//       return res.status(403).json({ message: 'Account is not activated yet' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status !== 'active')
//       return res.status(403).json({ message: 'Employee is no longer active' });

//     if (accuracy > 300) {
//       await Log.create({ userId, action: 'checkIn', ip, lat, lng, accuracy, branchId,
//         status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low. Please enable GPS or move outdoors.' });
//     }

//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => String(b._id) === String(branchId)))
//       return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });

//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved)
//       return res.status(403).json({ message: 'Device not approved', deviceStatus: deviceCheck });

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkIn', req });

//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || String(p.branchId) === String(branchId);
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;
//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'Cannot verify location and no remote permission exists' }).catch(() => {});
//         return res.status(400).json({ message: 'Location (GPS) activation required or obtain remote work permission.' });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'failed', reason: 'Outside branch radius' }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'IP not allowed (WiFi not registered)' }).catch(() => {});
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi or obtain special permission.' });
//       }
//     }

//     if (user.workStartTime && user.workEndTime) {
//       const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//       const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//       let workStart = new Date(now); workStart.setHours(startHour, startMin, 0, 0);
//       let workEnd   = new Date(now); workEnd.setHours(endHour, endMin, 0, 0);
//       if (endHour < startHour || user.isNightShift) {
//         if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
//         workEnd = new Date(workStart); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour) workEnd.setDate(workEnd.getDate() + 1);
//       }
//       const workEndWithGrace = new Date(workEnd.getTime());
//       if (now > workEndWithGrace)
//         return res.status(400).json({ message: 'Cannot check in after official shift time has ended. Please refer to management.' });
//     }

//     await session.withTransaction(async () => {
//       const openAttendance = await Attendance.findOne({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true }
//       }).sort({ checkInTime: -1 }).session(session);

//       const targetBranchId = branchId ? String(branchId) : null;
//       let openBranchId = null;
//       if (openAttendance?.branch) {
//         openBranchId = String(openAttendance.branch._id || openAttendance.branch);
//       }

//       if (openAttendance && openBranchId && targetBranchId && openBranchId === targetBranchId) {
//         const err = new Error('You already have an open check-in for this branch');
//         err.isDuplicateOpen = true;
//         throw err;
//       }

//       if (openAttendance && openBranchId && targetBranchId && openBranchId !== targetBranchId) {
//         const prev = openAttendance;
//         prev.invalidated       = true;
//         prev.invalidatedAt     = now;
//         prev.invalidatedBy     = 'system';
//         prev.invalidatedReason = `auto_invalidate_before_new_checkin_in_branch_${branchId}`;
//         prev.notes = (prev.notes || '') + ` | auto-invalidated at ${now.toISOString()}`;
//         await prev.save({ session });
//         notifyUser_missingCheckout = !!user.email;
//         await Log.create([{
//           userId, action: 'autoInvalidate_missingCheckout', status: 'success',
//           reason: 'Previous open attendance invalidated before new check-in in another branch',
//           metadata: { prevAttendanceId: prev._id, newBranchId: branchId }
//         }], { session });
//       }

//       const hasValidAttendanceToday = await Attendance.exists({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//       }).session(session);

//       let lateMinutes = 0;
//       if (user.workStartTime && user.workEndTime) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//         let workStart = new Date(now); workStart.setHours(startHour, startMin, 0, 0);
//         let workEnd   = new Date(now); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour || user.isNightShift) {
//           if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
//           workEnd = new Date(workStart); workEnd.setHours(endHour, endMin, 0, 0);
//           if (endHour < startHour) workEnd.setDate(workEnd.getDate() + 1);
//         }
//         const isAfterShift = now >= workEnd;
//         if (!hasValidAttendanceToday && !isAfterShift)
//           lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
//         else
//           lateMinutes = 0;
//       }

//       const attendance = new Attendance({
//         user: userId, branch: branchId, checkInTime: now,
//         locationIn: (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
//         dayStatus: 'working', lateMinutes,
//         outOfLocation: !isWithin && !hasRemotePermission,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip,
//         isRemoteCheckin: Boolean(hasRemotePermission),
//         workMode: hasRemotePermission ? 'REMOTE' : 'ONSITE'
//       });

//       await attendance.save({ session });
//       createdAttendance = attendance;

//       const userDoc = await User.findById(userId).session(session);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalCheckIns    = (Number(userDoc.stats.totalCheckIns)    || 0) + 1;
//         userDoc.stats.lastCheckIn      = now;
//         userDoc.stats.totalLateMinutes = (Number(userDoc.stats.totalLateMinutes) || 0) + (lateMinutes || 0);
//         await userDoc.save({ session });
//       }

//       await Log.create([{
//         userId, action: 'checkIn', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'success',
//         metadata: { isWithin, hasRemotePermission, isEmergencyMode,
//           createdAttendanceId: attendance._id }
//       }], { session });

//     }, { readPreference: 'primary', readConcern: { level: 'local' }, writeConcern: { w: 'majority' } });

//     if (createdAttendance) {
//       await recalculateDayForUser(userId, createdAttendance.checkInTime);

//       // ✅ Cache Invalidation
//       const dateStr = createdAttendance.checkInTime.toISOString().slice(0, 10);
//       await _invalidateUserCache(userId, dateStr);
//     }

//     if (createdAttendance && typeof scheduleCheckoutReminder === 'function') {
//       try {
//         await scheduleCheckoutReminder(createdAttendance._id, userId);
//       } catch (e) {
//         console.warn('failed to enqueue reminder (after commit):', e.message);
//         await Log.create({ userId, action: 'checkoutReminder', status: 'warning',
//           reason: `Failed to schedule agenda reminder after commit: ${e.message}`,
//           metadata: { attendanceId: createdAttendance._id.toString() } }).catch(() => {});
//       }
//     }

//     if (notifyUser_missingCheckout && createdAttendance) {
//       notifications.push({
//         to: user.email,
//         subject: 'Alert: Attendance record needs review (check-out not recorded)',
//         body: `A previous attendance record without check-out was detected before new check-in on ${now.toLocaleString()}. The previous record was automatically invalidated. Please refer to management if needed.`
//       });
//     }

//     (async () => {
//       for (const n of notifications) {
//         try {
//           if (n.to) await sendAlert(n.to, n.subject, n.body);
//         } catch (e) {
//           console.warn('notify failed:', e.message);
//           await Log.create({ userId, action: 'systemNotification', status: 'warning',
//             reason: `Failed to send notification to ${n.to}: ${e.message}`,
//             metadata: { notification: n } }).catch(() => {});
//         }
//       }
//     })();

//     return res.json({
//       message: 'Check-in recorded successfully',
//       attendance: createdAttendance,
//       lateMinutes: createdAttendance ? createdAttendance.lateMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-in:', err);
//     try { await session.abortTransaction(); } catch (e) {}
//     if (err && err.isDuplicateOpen) return res.status(409).json({ message: err.message });
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     await Log.create({ userId: req.user ? req.user._id : null, action: 'checkIn',
//       ip: req.ip, status: 'error', reason: err.message }).catch(() => {});
//     return res.status(500).json({ message: 'Check-in failed' });
//   } finally {
//     try { await session.endSession(); } catch (e) {}
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // CHECK-OUT
// // ✅ تغيير واحد فقط: إضافة _invalidateUserCache
// //    والمتغير الصح هو (attendance) مش (createdAttendance)
// // ══════════════════════════════════════════════════════════════
// exports.checkOut = async (req, res) => {
//   const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId = req.user._id;
//   const ip     = req.ip;

//   try {
//     const user = await User.findById(userId).populate('branches');
//     if (!user || !user.branches || user.branches.length === 0)
//       return res.status(400).json({ message: 'User or branches not found' });

//     if (accuracy > 300) {
//       await Log.create({ userId, action: 'checkOut', ip, lat, lng, accuracy, branchId,
//         status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low. Please enable GPS or move outdoors.' });
//     }

//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });

//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//       return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });

//     if (!deviceInfo || !deviceInfo.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });

//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved)
//       return res.status(403).json({ message: 'Device not approved', deviceStatus: deviceCheck });

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkOut', req });

//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     const attendance = await Attendance.findOne({
//       user: userId, branch: branchId,
//       checkInTime: { $gte: todayStart, $lte: todayEnd },
//       checkOutTime: { $exists: false },
//       invalidated: { $ne: true }
//     });

//     if (!attendance)
//       return res.status(400).json({ message: 'No open attendance record today for this branch' });

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || p.branchId.toString() === branchId;
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;
//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'Cannot verify location and no remote permission exists' }).catch(() => {});
//         return res.status(400).json({ message: 'Location (GPS) activation required or obtain remote work permission.' });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'failed', reason: 'Outside branch radius and remote check-in not allowed' }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius and remote check-out is not allowed!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'IP not allowed (WiFi not registered)' }).catch(() => {});
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi or obtain special permission.' });
//       }
//     }

//     const now             = new Date();
//     const durationMs      = now - new Date(attendance.checkInTime);
//     const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

//     let earlyLeaveMinutes = 0;
//     if (user.workEndTime && user.workStartTime) {
//       const checkInDate = new Date(attendance.checkInTime);
//       const weekdayName = checkInDate.toLocaleDateString('en-US', { weekday: 'long' });
//       const isWorkingDay = user.workingDaysNames?.includes(weekdayName);
//       if (isWorkingDay) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//         let workStart = new Date(checkInDate); workStart.setHours(startHour, startMin, 0, 0);
//         let workEnd   = new Date(checkInDate); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour || user.isNightShift) workEnd.setDate(workEnd.getDate() + 1);
//         if (now <= workStart) earlyLeaveMinutes = 0;
//         else if (now < workEnd) earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
//         else earlyLeaveMinutes = 0;
//       }
//     }

//     attendance.checkOutTime      = now;
//     attendance.durationMinutes   = durationMinutes;
//     attendance.locationOut       = (typeof lat === 'number' && typeof lng === 'number')
//       ? { lat, lng } : attendance.locationOut || undefined;
//     attendance.outOfLocation     = !isWithin && !hasRemotePermission;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout  = Boolean(hasRemotePermission);
//     if (hasRemotePermission) attendance.workMode = 'REMOTE';
//     if (typeof attendance.calculateSecurityScore === 'function')
//       attendance.calculateSecurityScore();

//     await attendance.save();
//     await recalculateDayForUser(userId, attendance.checkInTime);

//     // ✅ Cache Invalidation — attendance (مش createdAttendance)
//     const dateStr = new Date(attendance.checkInTime).toISOString().slice(0, 10);
//     await _invalidateUserCache(userId, dateStr);

//     await Log.create({
//       userId, action: 'checkOut', ip, lat, lng,
//       deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//       branchId, status: 'success',
//       metadata: { isWithin, hasRemotePermission, isEmergencyMode, durationMinutes, earlyLeaveMinutes }
//     }).catch(() => {});

//     user.stats = user.stats || {};
//     user.stats.lastCheckOut    = now;
//     user.stats.totalEarlyLeaves = (Number(user.stats.totalEarlyLeaves) || 0) + (earlyLeaveMinutes || 0);
//     await user.save();

//     return res.json({
//       message: 'Check-out recorded successfully',
//       attendance, durationMinutes,
//       outOfLocation: attendance.outOfLocation,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-out:', err);
//     await Log.create({ userId, action: 'checkOut', ip: req.ip, status: 'error',
//       reason: err.message }).catch(() => {});
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Check-out failed' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // RECORD UNPAID ABSENCE
// // ✅ إضافة _invalidateUserCache بعد recalculate
// // ══════════════════════════════════════════════════════════════
// exports.recordUnpaidAbsence = async (req, res) => {
//   const { lat, lng, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId     = req.user._id;
//   const ip         = req.ip;
//   const session    = await mongoose.startSession();
//   const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

//   try {
//     await session.withTransaction(async () => {
//       const user = await User.findById(userId).session(session);
//       if (!user) throw new Error('User not found');
//       if (!user.allowRemoteAbsence)
//         throw Object.assign(new Error('You are not authorized to record absence'), { status: 403 });

//       const branch = await Branch.findById(branchId).session(session);
//       if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//         throw Object.assign(new Error('Invalid branch'), { status: 400 });
//       if (!deviceInfo || !deviceInfo.deviceId)
//         throw Object.assign(new Error('Device information is required'), { status: 400 });

//       const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//       if (!deviceCheck.approved)
//         throw Object.assign(new Error('Device not approved'), { status: 403 });

//       await handleBiometricsOnCheck({ user, biometricVerified, type: 'recordUnpaidAbsence', req });

//       const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
//       const existing = await Attendance.findOne({
//         user: userId, branch: branchId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd }
//       }).session(session);
//       if (existing)
//         throw Object.assign(new Error('A status has already been recorded for this day'), { status: 400 });

//       const attendance = await Attendance.create([{
//         user: userId, branch: branchId, checkInTime: todayStart,
//         locationIn: { lat, lng }, dayStatus: 'absent',
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip, isRemoteCheckin: true,
//         notes: 'Self-reported unpaid absence',
//         metadata: { selfReported: true, intendedDecision: 'LEAVE_UNPAID' }
//       }], { session });

//       await Log.create([{
//         userId, action: 'recordAbsence', branchId, ip, status: 'success',
//         reason: 'User reported unpaid absence',
//         metadata: { attendanceId: attendance[0]._id }
//       }], { session });

//       res.__attendance = attendance[0];
//     });

//     await recalculateDayForUser(userId, todayStart);

//     // ✅ Cache Invalidation
//     const dateStr = todayStart.toISOString().slice(0, 10);
//     await _invalidateUserCache(userId, dateStr);

//     return res.json({ message: 'Absence recorded for today', attendance: res.__attendance });

//   } catch (err) {
//     console.error('recordUnpaidAbsence error:', err);
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Failed to record absence' });
//   } finally {
//     session.endSession();
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // toggleEmergency — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.toggleEmergency = async (req, res) => {
//   const { branchId, allowRemote } = req.body;
//   try {
//     if (!branchId) {
//       if (!scopeGuard.isGlobalAdmin(req.user))
//         return res.status(403).json({ message: 'Only global admin can toggle all branches' });
//       await Branch.updateMany({}, { allowRemoteCheckin: allowRemote });
//       return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for ALL branches` });
//     }
//     if (!await scopeGuard.canAccessBranch(req.user, branchId))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     const branch = await Branch.findById(branchId);
//     if (!branch) return res.status(404).json({ message: 'Branch not found' });
//     branch.allowRemoteCheckin = allowRemote;
//     await branch.save();
//     return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}` });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to toggle emergency mode' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getUserAttendance — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getUserAttendance = async (req, res) => {
//   try {
//     const userId = req.params.id;
//     if (!userId) return res.status(400).json({ message: 'userId is required' });

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);
//     if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Not allowed' });
//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     }

//     let { page = 1, limit = 20, status, invalidated, branchId, absenceType, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const query = { user: userId };

//     if (invalidated === 'true') query.invalidated = true;
//     else if (invalidated === 'false')
//       query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     if (status) {
//       const statuses = status.split(',').map(s => s.trim()).filter(Boolean);
//       if (statuses.length) query.dayStatus = { $in: statuses };
//     }
//     if (branchId && branchId !== 'all') query.branch = branchId;
//     if (absenceType) query.absenceType = absenceType;

//     let startDate = null, endDate = null;
//     if (from || to) {
//       if (from) { startDate = new Date(from); startDate.setHours(0, 0, 0, 0); }
//       if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }
//     } else if (period && date) {
//       const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//       if (period === 'week') {
//         const day = ref.getDay();
//         const diffToMonday = (day + 6) % 7;
//         startDate = new Date(ref); startDate.setDate(ref.getDate() - diffToMonday); startDate.setHours(0,0,0,0);
//         endDate   = new Date(startDate); endDate.setDate(startDate.getDate() + 6); endDate.setHours(23,59,59,999);
//       } else if (period === 'month') {
//         startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//         endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//       }
//     }
//     if (startDate || endDate) {
//       query.checkInTime = {};
//       if (startDate) query.checkInTime.$gte = startDate;
//       if (endDate)   query.checkInTime.$lte = endDate;
//     }

//     const skip = (page - 1) * limit;
//     const [records, total] = await Promise.all([
//       Attendance.find(query).populate('branch', 'name').sort({ checkInTime: -1 }).skip(skip).limit(limit),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getUserAttendance:', error);
//     res.status(500).json({ message: 'Failed to fetch attendance records' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getCurrentAttendanceByBranch — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getCurrentAttendanceByBranch = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     if (req.scopeFilter?.branch) {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let { page = 1, limit = 10 } = req.query;
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'Invalid branchId' });

//     page  = Number(page);
//     limit = Number(limit);
//     const skip     = (page - 1) * limit;
//     const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
//     const endOfDay   = new Date(); endOfDay.setHours(23, 59, 59, 999);

//     const query = {
//       branch: branchId,
//       checkInTime: { $gte: startOfDay, $lte: endOfDay },
//       checkOutTime: { $exists: false },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//     };

//     const [records, total] = await Promise.all([
//       Attendance.find(query)
//         .populate({ path: 'user', select: 'name email departments',
//           populate: { path: 'departments', select: 'name' } })
//         .sort({ checkInTime: 1 }).skip(skip).limit(limit),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({ branchId, date: startOfDay.toISOString().slice(0, 10),
//       page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getCurrentAttendanceByBranch:', error);
//     return res.status(500).json({ message: 'Failed to fetch current attendance' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getAttendanceReports — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getAttendanceReports = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     const { startDate, endDate, userId } = req.query;

//     if (req.scopeFilter?.branch && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let query = {};
//     if (branchId !== 'all') query.branch = branchId;
//     if (userId) query.user = userId;
//     if (startDate && endDate)
//       query.checkInTime = { $gte: new Date(startDate), $lte: new Date(endDate) };
//     if (!req.query.includeInvalid)
//       query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     const records = await Attendance.find(query)
//       .populate('user', 'name email').populate('branch', 'name')
//       .sort({ checkInTime: -1 }).limit(1000);

//     res.json(records);
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch attendance reports' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getSecurityLogs — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getSecurityLogs = async (req, res) => {
//   try {
//     const { page = 1, limit = 100, securityLevel, status } = req.query;
//     let query = {};
//     if (securityLevel) query.securityLevel = securityLevel;
//     if (status)        query.status        = status;

//     const logs = await Log.find(query)
//       .populate('userId', 'name email').populate('branchId', 'name')
//       .sort({ timestamp: -1 }).limit(limit * 1).skip((page - 1) * limit);

//     const total = await Log.countDocuments(query);
//     res.json({ logs, currentPage: page, totalPages: Math.ceil(total / limit), totalLogs: total });
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch security logs' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // ADMIN UPDATE ATTENDANCE
// // ✅ تغييران:
// //    1. aggregate خارج الـ transaction (بعد withTransaction)
// //    2. _invalidateUserCache في الآخر
// // ══════════════════════════════════════════════════════════════
// exports.adminUpdateAttendance = async (req, res) => {
//   const session = await mongoose.startSession();

//   // نحتاجهم بعد الـ transaction عشان aggregate + cache
//   let targetUserId = null;
//   let targetDate   = null;

//   try {
//     const { id } = req.params;
//     const rawUpdates = req.body || {};

//     const ALLOWED_FIELDS = ['checkInTime', 'checkOutTime', 'notes', 'branch',
//       'locationIn', 'locationOut', 'deviceInfo', 'invalidated', 'invalidatedReason'];

//     const updates = {};
//     for (const key of ALLOWED_FIELDS)
//       if (Object.prototype.hasOwnProperty.call(rawUpdates, key))
//         updates[key] = rawUpdates[key];

//     let recalculatedSummary = null;

//     await session.withTransaction(async () => {
//       const attendance = await Attendance.findById(id).populate('user').session(session);
//       if (!attendance) {
//         const err = new Error('Attendance record not found'); err.status = 404; throw err;
//       }
//       const user = attendance.user;
//       if (!user) throw new Error('Related user not found');

//       if (!await scopeGuard.canAccessScopedResource(req.user, attendance)) {
//         const err = new Error('Not allowed to manage this attendance'); err.status = 403; throw err;
//       }

//       // نحفظ للاستخدام بعد الـ transaction
//       targetUserId = user._id;

//       const before = {
//         checkInTime: attendance.checkInTime, checkOutTime: attendance.checkOutTime,
//         branch: attendance.branch, invalidated: attendance.invalidated,
//         lateMinutes: attendance.lateMinutes || 0,
//         earlyLeaveMinutes: attendance.earlyLeaveMinutes || 0,
//         transitDeductionMinutes: attendance.transitDeductionMinutes || 0
//       };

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
//       if (updates.branch) {
//         if (!user.branches.some(b => String(b._id) === String(updates.branch)))
//           throw new Error('User is not assigned to this branch');
//         attendance.branch = updates.branch;
//       }
//       if (updates.locationIn)  attendance.locationIn  = updates.locationIn;
//       if (updates.locationOut) attendance.locationOut = updates.locationOut;
//       if (updates.deviceInfo)  attendance.deviceInfo  = updates.deviceInfo;
//       if (updates.notes !== undefined) attendance.notes = updates.notes;

//       if (typeof updates.invalidated === 'boolean') {
//         attendance.invalidated = updates.invalidated;
//         if (updates.invalidated) {
//           attendance.invalidatedAt     = attendance.invalidatedAt || new Date();
//           attendance.invalidatedReason = updates.invalidatedReason || attendance.invalidatedReason;
//         } else {
//           attendance.invalidatedAt = null; attendance.invalidatedBy = null;
//           attendance.invalidatedReason = null;
//         }
//       }

//       if (attendance.checkInTime && attendance.checkOutTime) {
//         const diff = new Date(attendance.checkOutTime) - new Date(attendance.checkInTime);
//         attendance.durationMinutes = Math.max(0, Math.floor(diff / 60000));
//       } else {
//         attendance.durationMinutes = undefined;
//       }

//       await attendance.save({ session });

//       if (!attendance.checkInTime && !attendance.checkOutTime)
//         throw new Error('Cannot determine day for recalculation');

//       const baseDate = normalizeDay(attendance.checkInTime || attendance.checkOutTime);
//       targetDate = baseDate.toISOString().slice(0, 10);

//       if (!attendance.metadata?.overriddenByLeave) {
//         recalculatedSummary = await recalculateDayForUser(user._id, baseDate, session);
//       }

//       await Log.create([{
//         userId: req.user._id, action: 'adminEditAttendance', status: 'success',
//         metadata: { attendanceId: attendance._id, before, after: attendance,
//           daySummary: recalculatedSummary }
//       }], { session });
//     });

//     // ✅ aggregate خارج الـ transaction تماماً (مش بيحجز lock)
//     if (targetUserId) {
//       const agg = await Attendance.aggregate([
//         { $match: { user: targetUserId,
//             $or: [{ invalidated: { $exists: false } }, { invalidated: false }] } },
//         { $group: { _id: null,
//             totalLate:    { $sum: { $ifNull: ['$lateMinutes', 0] } },
//             totalEarly:   { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } },
//             totalTransit: { $sum: { $ifNull: ['$transitDeductionMinutes', 0] } } } }
//       ]);
//       const stats   = agg[0] || {};
//       const userDoc = await User.findById(targetUserId);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalLateMinutes             = stats.totalLate    || 0;
//         userDoc.stats.totalEarlyLeaves             = stats.totalEarly   || 0;
//         userDoc.stats.totalTransitDeductionMinutes = stats.totalTransit || 0;
//         await userDoc.save();
//       }
//     }

//     // ✅ Cache Invalidation
//     if (targetUserId) {
//       await _invalidateUserCache(targetUserId, targetDate);
//     }

//     const updated = await Attendance.findById(id).populate('user branch');
//     return res.json({ message: 'Attendance updated and day recalculated', attendance: updated });

//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     return res.status(err.status || 500).json({ message: 'Failed to update attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // GET MONTHLY / YEARLY ABSENCE — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getMonthlyAbsence = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     const y = Number(year), m = Number(month) - 1;
//     const start = new Date(y, m, 1);
//     const end   = new Date(y, m + 1, 0, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId, date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).sort({ date: 1 }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId, year: y, month: m + 1,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays:             unpaidLeaveDays.length,
//         totalDeductedDays:           absentWithoutPermission.length + unpaidLeaveDays.length
//       },
//       days: days.map(d => ({
//         date: d.date, dayStatus: d.dayStatus, effectiveWorkingDay: d.effectiveWorkingDay,
//         absenceType: d.decisionType === 'ABSENT_NO_PERMISSION' ? 'without_permission' : 'approved_unpaid_leave',
//         absenceSnapshot: d.absenceSnapshot || null,
//         adminOverride: d.adminOverride || null, adminNotes: d.adminNotes || []
//       }))
//     });
//   } catch (err) {
//     console.error('getMonthlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load monthly absence' });
//   }
// };

// exports.getYearlyAbsence = async (req, res) => {
//   try {
//     const { userId, year } = req.query;
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     if (!userId || !year)
//       return res.status(400).json({ message: 'userId and year are required' });

//     const y     = Number(year);
//     const start = new Date(y, 0, 1);
//     const end   = new Date(y, 11, 31, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId, date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId, year: y,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays:             unpaidLeaveDays.length,
//         totalDeductedDays:           absentWithoutPermission.length + unpaidLeaveDays.length
//       }
//     });
//   } catch (err) {
//     console.error('getYearlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load yearly absence' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // OVERRIDE DAY DECISION
// // ✅ تغيير واحد فقط: إصلاح المتغيرات في cache invalidation
// //    summary.user بدل userId (غير موجود هنا)
// //    summary.date بدل createdAttendance (غير موجود هنا)
// // ══════════════════════════════════════════════════════════════
// exports.overrideDayDecision = async (req, res) => {
//   const adminId       = req.user._id;
//   const { summaryId } = req.params;
//   const { decision, reason } = req.body;

//   const summary = await DailyAttendanceSummary.findById(summaryId);
//   if (!summary) return res.status(404).json({ message: 'Day summary not found' });

//   if (!await scopeGuard.canAccessScopedResource(req.user, { user: summary.user }))
//     return res.status(403).json({ message: 'User outside your scope' });

//   if (summary.payrollLocked)
//     return res.status(400).json({ message: 'Payroll already approved for this period' });

//   summary.adminOverride = {
//     applied: true, decision, decidedBy: adminId, decidedAt: new Date(), reason
//   };

//   if (decision === 'count_as_working') {
//     summary.decisionType            = 'WORKING_DAY';
//     summary.dayStatus               = 'working';
//     summary.absenceSnapshot         = null;
//     summary.attendedWhileNotWorking = false;
//     summary.hasConflict             = false;
//   }
//   if (decision === 'keep_leave') summary.hasConflict = false;

//   await summary.save();

//   try {
//     await applyAdminOverrideEffects(summary, decision);
//     await recalculateDayForUser(summary.user, summary.date);
//   } catch (e) {
//     return res.status(500).json({ message: 'Decision saved but recalculation failed' });
//   }

//   // ✅ الإصلاح: summary.user و summary.date (مش userId/createdAttendance اللي مش موجودين)
//   const dateStr = new Date(summary.date).toISOString().slice(0, 10);
//   await _invalidateUserCache(summary.user, dateStr);

//   await Log.create({
//     userId: adminId, action: 'adminOverrideDay',
//     metadata: { employee: summary.user, date: summary.date, decision, reason }
//   });

//   res.json({ message: 'Decision applied', summary });
// };







// // controllers/attendanceController.js
// // ════════════════════════════════════════════════════════════════
// // التغييرات عن الـ original:
// //  ✅ إضافة cache + cacheKeys imports
// //  ✅ checkIn    — cache invalidation (attendance متغير صح)
// //  ✅ checkOut   — cache invalidation (attendance بدل createdAttendance)
// //  ✅ recordUnpaidAbsence — cache invalidation
// //  ✅ adminUpdateAttendance — cache invalidation + aggregate خارج transaction
// //  ✅ overrideDayDecision  — cache invalidation (summary.user بدل userId)
// // ════════════════════════════════════════════════════════════════

// const { scheduleCheckoutReminder } = require('../jobs/agenda');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const Attendance = require("../models/Attendance");
// const User = require("../models/User");
// const Branch = require("../models/Branch");
// const { isWithinRadius } = require("../helpers/location");
// const Log = require("../models/Log");
// const { sendAlert } = require("../config/nodemailer");
// const mongoose = require('mongoose');
// const Leave = require('../models/leave.model');
// const notifyAdminsNewDevice = require('../helpers/notifyAdminsNewDevice');
// const { handleBiometricsOnCheck } = require('../helpers/biometricsHelper');
// const { applyAdminOverrideEffects } = require('../helpers/adminDayOverrideEffects');
// const scopeGuard = require('../security/scopeGuard');
// const normalizeDay = require('../helpers/normalizeDay');

// // ✅ إضافة جديدة فقط — باقي الكود زي ما هو
// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');

// // ────────────────────────────────────────────────────────────────
// // Helper مركّز للـ cache invalidation — بنستخدمه في كل write
// // ────────────────────────────────────────────────────────────────
// async function _invalidateUserCache(userId, dateStr = null) {
//   const ops = [
//     cache.delByPattern(cacheKeys.attSummaryPattern('*')),
//     cache.delByPattern(cacheKeys.attByUserPattern(String(userId)))
//   ];
//   if (dateStr) {
//     ops.push(cache.del(cacheKeys.attDayDetails(String(userId), dateStr)));
//   }
//   await Promise.all(ops).catch(err =>
//     console.warn('[Cache] invalidation error:', err.message)
//   );
// }

// // ✅ local date string — يطابق الـ date اللي الفرونت بيبعته (بدون UTC offset)
// function _localDateStr(value) {
//   const d = new Date(value);
//   return [
//     d.getFullYear(),
//     String(d.getMonth() + 1).padStart(2, '0'),
//     String(d.getDate()).padStart(2, '0')
//   ].join('-');
// }



// // ══════════════════════════════════════════════════════════════
// // verifyAndRegisterDevice — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// const verifyAndRegisterDevice = async (user, deviceInfo, req) => {
//   const { deviceId, browserFingerprint, userAgent, platform } = deviceInfo || {};

//   if (!deviceId) {
//     return { approved: false, isNewDevice: false, reason: 'missing_device_id' };
//   }

//   if (!Array.isArray(user.registeredDevices)) {
//     user.registeredDevices = [];
//   }

//   const registeredDevice = user.registeredDevices.find(
//     d => d.deviceId === deviceId
//   );

//   if (!registeredDevice) {
//     const isFirstDevice = user.registeredDevices.length === 0;
//     const newDevice = {
//       deviceId, userAgent, platform,
//       deviceFingerprint: browserFingerprint,
//       approved: isFirstDevice,
//       isActive: true,
//       registeredAt: new Date(),
//       lastUsed: new Date(),
//       approvedAt: isFirstDevice ? new Date() : null,
//       approvedBy: isFirstDevice ? req.user?._id : null
//     };

//     user.registeredDevices.push(newDevice);
//     await user.save();

//     if (!isFirstDevice) {
//       Log.create({
//         userId: user._id, action: 'newDevicePendingApproval',
//         ip: req?.ip, deviceId, userAgent, status: 'pending'
//       }).catch(() => {});
//       notifyAdminsNewDevice(user, newDevice).catch(() => {});
//     }

//     return { approved: isFirstDevice, isNewDevice: true };
//   }

//   if (!registeredDevice.isActive) return { approved: false, status: 'disabled' };
//   if (!registeredDevice.approved) return { approved: false, status: 'pending' };

//   registeredDevice.lastUsed = new Date();
//   registeredDevice.deviceFingerprint = browserFingerprint || registeredDevice.deviceFingerprint;
//   await user.save().catch(() => {});
//   return { approved: true, isNewDevice: false };
// };


// // ══════════════════════════════════════════════════════════════
// // CHECK-IN
// // ✅ تغيير واحد فقط: إضافة _invalidateUserCache بعد recalculate
// // ══════════════════════════════════════════════════════════════
// exports.checkIn = async (req, res) => {
//   const session = await mongoose.startSession();
//   const ip = req.ip;
//   const now = new Date();
//   const userId = req.user && req.user._id;
//   const notifications = [];
//   let createdAttendance = null;
//   let notifyUser_missingCheckout = false;

//   try {
//     const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//     if (!userId) return res.status(401).json({ message: 'User not registered' });
//     if (!deviceInfo || !deviceInfo.deviceId) return res.status(400).json({ message: 'Device information is required' });
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) return res.status(400).json({ message: 'branchId is invalid' });

//     const user = await User.findById(userId).populate('branches');

//     if (!user || !user.branches || user.branches.length === 0)
//       return res.status(400).json({ message: 'User not found or not linked to any branch' });

//     if (!user.isActive)
//       return res.status(403).json({ message: 'Account is not activated yet' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status !== 'active')
//       return res.status(403).json({ message: 'Employee is no longer active' });

//     if (accuracy > 300) {
//       await Log.create({ userId, action: 'checkIn', ip, lat, lng, accuracy, branchId,
//         status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low. Please enable GPS or move outdoors.' });
//     }

//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => String(b._id) === String(branchId)))
//       return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });

//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved)
//       return res.status(403).json({ message: 'Device not approved', deviceStatus: deviceCheck });

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkIn', req });

//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || String(p.branchId) === String(branchId);
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;
//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'Cannot verify location and no remote permission exists' }).catch(() => {});
//         return res.status(400).json({ message: 'Location (GPS) activation required or obtain remote work permission.' });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'failed', reason: 'Outside branch radius' }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'IP not allowed (WiFi not registered)' }).catch(() => {});
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi or obtain special permission.' });
//       }
//     }

//     if (user.workStartTime && user.workEndTime) {
//       const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//       const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//       let workStart = new Date(now); workStart.setHours(startHour, startMin, 0, 0);
//       let workEnd   = new Date(now); workEnd.setHours(endHour, endMin, 0, 0);
//       if (endHour < startHour || user.isNightShift) {
//         if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
//         workEnd = new Date(workStart); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour) workEnd.setDate(workEnd.getDate() + 1);
//       }
//       const workEndWithGrace = new Date(workEnd.getTime());
//       if (now > workEndWithGrace)
//         return res.status(400).json({ message: 'Cannot check in after official shift time has ended. Please refer to management.' });
//     }

//     await session.withTransaction(async () => {
//       const openAttendance = await Attendance.findOne({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true }
//       }).sort({ checkInTime: -1 }).session(session);

//       const targetBranchId = branchId ? String(branchId) : null;
//       let openBranchId = null;
//       if (openAttendance?.branch) {
//         openBranchId = String(openAttendance.branch._id || openAttendance.branch);
//       }

//       if (openAttendance && openBranchId && targetBranchId && openBranchId === targetBranchId) {
//         const err = new Error('You already have an open check-in for this branch');
//         err.isDuplicateOpen = true;
//         throw err;
//       }

//       if (openAttendance && openBranchId && targetBranchId && openBranchId !== targetBranchId) {
//         const prev = openAttendance;
//         prev.invalidated       = true;
//         prev.invalidatedAt     = now;
//         prev.invalidatedBy     = 'system';
//         prev.invalidatedReason = `auto_invalidate_before_new_checkin_in_branch_${branchId}`;
//         prev.notes = (prev.notes || '') + ` | auto-invalidated at ${now.toISOString()}`;
//         await prev.save({ session });
//         notifyUser_missingCheckout = !!user.email;
//         await Log.create([{
//           userId, action: 'autoInvalidate_missingCheckout', status: 'success',
//           reason: 'Previous open attendance invalidated before new check-in in another branch',
//           metadata: { prevAttendanceId: prev._id, newBranchId: branchId }
//         }], { session });
//       }

//       const hasValidAttendanceToday = await Attendance.exists({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//       }).session(session);

//       let lateMinutes = 0;
//       if (user.workStartTime && user.workEndTime) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//         let workStart = new Date(now); workStart.setHours(startHour, startMin, 0, 0);
//         let workEnd   = new Date(now); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour || user.isNightShift) {
//           if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
//           workEnd = new Date(workStart); workEnd.setHours(endHour, endMin, 0, 0);
//           if (endHour < startHour) workEnd.setDate(workEnd.getDate() + 1);
//         }
//         const isAfterShift = now >= workEnd;
//         if (!hasValidAttendanceToday && !isAfterShift)
//           lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
//         else
//           lateMinutes = 0;
//       }

//       const attendance = new Attendance({
//         user: userId, branch: branchId, checkInTime: now,
//         locationIn: (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
//         dayStatus: 'working', lateMinutes,
//         outOfLocation: !isWithin && !hasRemotePermission,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip,
//         isRemoteCheckin: Boolean(hasRemotePermission),
//         workMode: hasRemotePermission ? 'REMOTE' : 'ONSITE'
//       });

//       await attendance.save({ session });
//       createdAttendance = attendance;

//       const userDoc = await User.findById(userId).session(session);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalCheckIns    = (Number(userDoc.stats.totalCheckIns)    || 0) + 1;
//         userDoc.stats.lastCheckIn      = now;
//         userDoc.stats.totalLateMinutes = (Number(userDoc.stats.totalLateMinutes) || 0) + (lateMinutes || 0);
//         await userDoc.save({ session });
//       }

//       await Log.create([{
//         userId, action: 'checkIn', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'success',
//         metadata: { isWithin, hasRemotePermission, isEmergencyMode,
//           createdAttendanceId: attendance._id }
//       }], { session });

//     }, { readPreference: 'primary', readConcern: { level: 'local' }, writeConcern: { w: 'majority' } });

//     if (createdAttendance) {
//       await recalculateDayForUser(userId, createdAttendance.checkInTime);

//       // ✅ Cache Invalidation
//       const dateStr = _localDateStr(createdAttendance.checkInTime);
//       await _invalidateUserCache(userId, dateStr);
//     }

//     if (createdAttendance && typeof scheduleCheckoutReminder === 'function') {
//       try {
//         await scheduleCheckoutReminder(createdAttendance._id, userId);
//       } catch (e) {
//         console.warn('failed to enqueue reminder (after commit):', e.message);
//         await Log.create({ userId, action: 'checkoutReminder', status: 'warning',
//           reason: `Failed to schedule agenda reminder after commit: ${e.message}`,
//           metadata: { attendanceId: createdAttendance._id.toString() } }).catch(() => {});
//       }
//     }

//     if (notifyUser_missingCheckout && createdAttendance) {
//       notifications.push({
//         to: user.email,
//         subject: 'Alert: Attendance record needs review (check-out not recorded)',
//         body: `A previous attendance record without check-out was detected before new check-in on ${now.toLocaleString()}. The previous record was automatically invalidated. Please refer to management if needed.`
//       });
//     }

//     (async () => {
//       for (const n of notifications) {
//         try {
//           if (n.to) await sendAlert(n.to, n.subject, n.body);
//         } catch (e) {
//           console.warn('notify failed:', e.message);
//           await Log.create({ userId, action: 'systemNotification', status: 'warning',
//             reason: `Failed to send notification to ${n.to}: ${e.message}`,
//             metadata: { notification: n } }).catch(() => {});
//         }
//       }
//     })();

//     return res.json({
//       message: 'Check-in recorded successfully',
//       attendance: createdAttendance,
//       lateMinutes: createdAttendance ? createdAttendance.lateMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-in:', err);
//     try { await session.abortTransaction(); } catch (e) {}
//     if (err && err.isDuplicateOpen) return res.status(409).json({ message: err.message });
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     await Log.create({ userId: req.user ? req.user._id : null, action: 'checkIn',
//       ip: req.ip, status: 'error', reason: err.message }).catch(() => {});
//     return res.status(500).json({ message: 'Check-in failed' });
//   } finally {
//     try { await session.endSession(); } catch (e) {}
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // CHECK-OUT
// // ✅ تغيير واحد فقط: إضافة _invalidateUserCache
// //    والمتغير الصح هو (attendance) مش (createdAttendance)
// // ══════════════════════════════════════════════════════════════
// exports.checkOut = async (req, res) => {
//   const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId = req.user._id;
//   const ip     = req.ip;

//   try {
//     const user = await User.findById(userId).populate('branches');
//     if (!user || !user.branches || user.branches.length === 0)
//       return res.status(400).json({ message: 'User or branches not found' });

//     if (accuracy > 300) {
//       await Log.create({ userId, action: 'checkOut', ip, lat, lng, accuracy, branchId,
//         status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low. Please enable GPS or move outdoors.' });
//     }

//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });

//     const branch = await Branch.findById(branchId);
//     if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//       return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });

//     if (!deviceInfo || !deviceInfo.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });

//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved)
//       return res.status(403).json({ message: 'Device not approved', deviceStatus: deviceCheck });

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkOut', req });

//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     const attendance = await Attendance.findOne({
//       user: userId, branch: branchId,
//       checkInTime: { $gte: todayStart, $lte: todayEnd },
//       checkOutTime: { $exists: false },
//       invalidated: { $ne: true }
//     });

//     if (!attendance)
//       return res.status(400).json({ message: 'No open attendance record today for this branch' });

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || p.branchId.toString() === branchId;
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;
//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'Cannot verify location and no remote permission exists' }).catch(() => {});
//         return res.status(400).json({ message: 'Location (GPS) activation required or obtain remote work permission.' });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'failed', reason: 'Outside branch radius and remote check-in not allowed' }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius and remote check-out is not allowed!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'IP not allowed (WiFi not registered)' }).catch(() => {});
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi or obtain special permission.' });
//       }
//     }

//     const now             = new Date();
//     const durationMs      = now - new Date(attendance.checkInTime);
//     const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

//     let earlyLeaveMinutes = 0;
//     if (user.workEndTime && user.workStartTime) {
//       const checkInDate = new Date(attendance.checkInTime);
//       const weekdayName = checkInDate.toLocaleDateString('en-US', { weekday: 'long' });
//       const isWorkingDay = user.workingDaysNames?.includes(weekdayName);
//       if (isWorkingDay) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//         let workStart = new Date(checkInDate); workStart.setHours(startHour, startMin, 0, 0);
//         let workEnd   = new Date(checkInDate); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour || user.isNightShift) workEnd.setDate(workEnd.getDate() + 1);
//         if (now <= workStart) earlyLeaveMinutes = 0;
//         else if (now < workEnd) earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
//         else earlyLeaveMinutes = 0;
//       }
//     }

//     attendance.checkOutTime      = now;
//     attendance.durationMinutes   = durationMinutes;
//     attendance.locationOut       = (typeof lat === 'number' && typeof lng === 'number')
//       ? { lat, lng } : attendance.locationOut || undefined;
//     attendance.outOfLocation     = !isWithin && !hasRemotePermission;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout  = Boolean(hasRemotePermission);
//     if (hasRemotePermission) attendance.workMode = 'REMOTE';
//     if (typeof attendance.calculateSecurityScore === 'function')
//       attendance.calculateSecurityScore();

//     await attendance.save();
//     await recalculateDayForUser(userId, attendance.checkInTime);

//     // ✅ Cache Invalidation — attendance (مش createdAttendance)
//     const dateStr = _localDateStr(attendance.checkInTime);
//     await _invalidateUserCache(userId, dateStr);

//     await Log.create({
//       userId, action: 'checkOut', ip, lat, lng,
//       deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//       branchId, status: 'success',
//       metadata: { isWithin, hasRemotePermission, isEmergencyMode, durationMinutes, earlyLeaveMinutes }
//     }).catch(() => {});

//     user.stats = user.stats || {};
//     user.stats.lastCheckOut    = now;
//     user.stats.totalEarlyLeaves = (Number(user.stats.totalEarlyLeaves) || 0) + (earlyLeaveMinutes || 0);
//     await user.save();

//     return res.json({
//       message: 'Check-out recorded successfully',
//       attendance, durationMinutes,
//       outOfLocation: attendance.outOfLocation,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-out:', err);
//     await Log.create({ userId, action: 'checkOut', ip: req.ip, status: 'error',
//       reason: err.message }).catch(() => {});
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Check-out failed' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // RECORD UNPAID ABSENCE
// // ✅ إضافة _invalidateUserCache بعد recalculate
// // ══════════════════════════════════════════════════════════════
// exports.recordUnpaidAbsence = async (req, res) => {
//   const { lat, lng, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId     = req.user._id;
//   const ip         = req.ip;
//   const session    = await mongoose.startSession();
//   const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

//   try {
//     await session.withTransaction(async () => {
//       const user = await User.findById(userId).session(session);
//       if (!user) throw new Error('User not found');
//       if (!user.allowRemoteAbsence)
//         throw Object.assign(new Error('You are not authorized to record absence'), { status: 403 });

//       const branch = await Branch.findById(branchId).session(session);
//       if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//         throw Object.assign(new Error('Invalid branch'), { status: 400 });
//       if (!deviceInfo || !deviceInfo.deviceId)
//         throw Object.assign(new Error('Device information is required'), { status: 400 });

//       const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//       if (!deviceCheck.approved)
//         throw Object.assign(new Error('Device not approved'), { status: 403 });

//       await handleBiometricsOnCheck({ user, biometricVerified, type: 'recordUnpaidAbsence', req });

//       const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
//       const existing = await Attendance.findOne({
//         user: userId, branch: branchId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd }
//       }).session(session);
//       if (existing)
//         throw Object.assign(new Error('A status has already been recorded for this day'), { status: 400 });

//       const attendance = await Attendance.create([{
//         user: userId, branch: branchId, checkInTime: todayStart,
//         locationIn: { lat, lng }, dayStatus: 'absent',
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip, isRemoteCheckin: true,
//         notes: 'Self-reported unpaid absence',
//         metadata: { selfReported: true, intendedDecision: 'LEAVE_UNPAID' }
//       }], { session });

//       await Log.create([{
//         userId, action: 'recordAbsence', branchId, ip, status: 'success',
//         reason: 'User reported unpaid absence',
//         metadata: { attendanceId: attendance[0]._id }
//       }], { session });

//       res.__attendance = attendance[0];
//     });

//     await recalculateDayForUser(userId, todayStart);

//     // ✅ Cache Invalidation
//     const dateStr = _localDateStr(todayStart);
//     await _invalidateUserCache(userId, dateStr);

//     return res.json({ message: 'Absence recorded for today', attendance: res.__attendance });

//   } catch (err) {
//     console.error('recordUnpaidAbsence error:', err);
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Failed to record absence' });
//   } finally {
//     session.endSession();
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // toggleEmergency — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.toggleEmergency = async (req, res) => {
//   const { branchId, allowRemote } = req.body;
//   try {
//     if (!branchId) {
//       if (!scopeGuard.isGlobalAdmin(req.user))
//         return res.status(403).json({ message: 'Only global admin can toggle all branches' });
//       await Branch.updateMany({}, { allowRemoteCheckin: allowRemote });
//       return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for ALL branches` });
//     }
//     if (!await scopeGuard.canAccessBranch(req.user, branchId))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     const branch = await Branch.findById(branchId);
//     if (!branch) return res.status(404).json({ message: 'Branch not found' });
//     branch.allowRemoteCheckin = allowRemote;
//     await branch.save();
//     return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}` });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to toggle emergency mode' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getUserAttendance — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getUserAttendance = async (req, res) => {
//   try {
//     const userId = req.params.id;
//     if (!userId) return res.status(400).json({ message: 'userId is required' });

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);
//     if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Not allowed' });
//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     }

//     let { page = 1, limit = 20, status, invalidated, branchId, absenceType, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const query = { user: userId };

//     if (invalidated === 'true') query.invalidated = true;
//     else if (invalidated === 'false')
//       query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     if (status) {
//       const statuses = status.split(',').map(s => s.trim()).filter(Boolean);
//       if (statuses.length) query.dayStatus = { $in: statuses };
//     }
//     if (branchId && branchId !== 'all') query.branch = branchId;
//     if (absenceType) query.absenceType = absenceType;

//     let startDate = null, endDate = null;
//     if (from || to) {
//       if (from) { startDate = new Date(from); startDate.setHours(0, 0, 0, 0); }
//       if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }
//     } else if (period && date) {
//       const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//       if (period === 'week') {
//         const day = ref.getDay();
//         const diffToMonday = (day + 6) % 7;
//         startDate = new Date(ref); startDate.setDate(ref.getDate() - diffToMonday); startDate.setHours(0,0,0,0);
//         endDate   = new Date(startDate); endDate.setDate(startDate.getDate() + 6); endDate.setHours(23,59,59,999);
//       } else if (period === 'month') {
//         startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//         endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//       }
//     }
//     if (startDate || endDate) {
//       query.checkInTime = {};
//       if (startDate) query.checkInTime.$gte = startDate;
//       if (endDate)   query.checkInTime.$lte = endDate;
//     }

//     const skip = (page - 1) * limit;
//     const [records, total] = await Promise.all([
//       Attendance.find(query).populate('branch', 'name').sort({ checkInTime: -1 }).skip(skip).limit(limit),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getUserAttendance:', error);
//     res.status(500).json({ message: 'Failed to fetch attendance records' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getCurrentAttendanceByBranch — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getCurrentAttendanceByBranch = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     if (req.scopeFilter?.branch) {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let { page = 1, limit = 10 } = req.query;
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'Invalid branchId' });

//     page  = Number(page);
//     limit = Number(limit);
//     const skip     = (page - 1) * limit;
//     const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
//     const endOfDay   = new Date(); endOfDay.setHours(23, 59, 59, 999);

//     const query = {
//       branch: branchId,
//       checkInTime: { $gte: startOfDay, $lte: endOfDay },
//       checkOutTime: { $exists: false },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//     };

//     const [records, total] = await Promise.all([
//       Attendance.find(query)
//         .populate({ path: 'user', select: 'name email departments',
//           populate: { path: 'departments', select: 'name' } })
//         .sort({ checkInTime: 1 }).skip(skip).limit(limit),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({ branchId, date: startOfDay.toISOString().slice(0, 10),
//       page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getCurrentAttendanceByBranch:', error);
//     return res.status(500).json({ message: 'Failed to fetch current attendance' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getAttendanceReports — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getAttendanceReports = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     const { startDate, endDate, userId } = req.query;

//     if (req.scopeFilter?.branch && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let query = {};
//     if (branchId !== 'all') query.branch = branchId;
//     if (userId) query.user = userId;
//     if (startDate && endDate)
//       query.checkInTime = { $gte: new Date(startDate), $lte: new Date(endDate) };
//     if (!req.query.includeInvalid)
//       query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     const records = await Attendance.find(query)
//       .populate('user', 'name email').populate('branch', 'name')
//       .sort({ checkInTime: -1 }).limit(1000);

//     res.json(records);
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch attendance reports' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getSecurityLogs — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getSecurityLogs = async (req, res) => {
//   try {
//     const { page = 1, limit = 100, securityLevel, status } = req.query;
//     let query = {};
//     if (securityLevel) query.securityLevel = securityLevel;
//     if (status)        query.status        = status;

//     const logs = await Log.find(query)
//       .populate('userId', 'name email').populate('branchId', 'name')
//       .sort({ timestamp: -1 }).limit(limit * 1).skip((page - 1) * limit);

//     const total = await Log.countDocuments(query);
//     res.json({ logs, currentPage: page, totalPages: Math.ceil(total / limit), totalLogs: total });
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch security logs' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // ADMIN UPDATE ATTENDANCE
// // ✅ تغييران:
// //    1. aggregate خارج الـ transaction (بعد withTransaction)
// //    2. _invalidateUserCache في الآخر
// // ══════════════════════════════════════════════════════════════
// exports.adminUpdateAttendance = async (req, res) => {
//   const session = await mongoose.startSession();

//   // نحتاجهم بعد الـ transaction عشان aggregate + cache
//   let targetUserId = null;
//   let targetDate   = null;  // بنبنيه بـ local date methods عشان يطابق الـ frontend

//   try {
//     const { id } = req.params;
//     const rawUpdates = req.body || {};

//     const ALLOWED_FIELDS = ['checkInTime', 'checkOutTime', 'notes', 'branch',
//       'locationIn', 'locationOut', 'deviceInfo', 'invalidated', 'invalidatedReason'];

//     const updates = {};
//     for (const key of ALLOWED_FIELDS)
//       if (Object.prototype.hasOwnProperty.call(rawUpdates, key))
//         updates[key] = rawUpdates[key];

//     let recalculatedSummary = null;

//     await session.withTransaction(async () => {
//       const attendance = await Attendance.findById(id).populate('user').session(session);
//       if (!attendance) {
//         const err = new Error('Attendance record not found'); err.status = 404; throw err;
//       }
//       const user = attendance.user;
//       if (!user) throw new Error('Related user not found');

//       if (!await scopeGuard.canAccessScopedResource(req.user, attendance)) {
//         const err = new Error('Not allowed to manage this attendance'); err.status = 403; throw err;
//       }

//       // نحفظ للاستخدام بعد الـ transaction
//       targetUserId = user._id;

//       const before = {
//         checkInTime: attendance.checkInTime, checkOutTime: attendance.checkOutTime,
//         branch: attendance.branch, invalidated: attendance.invalidated,
//         lateMinutes: attendance.lateMinutes || 0,
//         earlyLeaveMinutes: attendance.earlyLeaveMinutes || 0,
//         transitDeductionMinutes: attendance.transitDeductionMinutes || 0
//       };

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
//       if (updates.branch) {
//         if (!user.branches.some(b => String(b._id) === String(updates.branch)))
//           throw new Error('User is not assigned to this branch');
//         attendance.branch = updates.branch;
//       }
//       if (updates.locationIn)  attendance.locationIn  = updates.locationIn;
//       if (updates.locationOut) attendance.locationOut = updates.locationOut;
//       if (updates.deviceInfo)  attendance.deviceInfo  = updates.deviceInfo;
//       if (updates.notes !== undefined) attendance.notes = updates.notes;

//       if (typeof updates.invalidated === 'boolean') {
//         attendance.invalidated = updates.invalidated;
//         if (updates.invalidated) {
//           attendance.invalidatedAt     = attendance.invalidatedAt || new Date();
//           attendance.invalidatedReason = updates.invalidatedReason || attendance.invalidatedReason;
//         } else {
//           attendance.invalidatedAt = null; attendance.invalidatedBy = null;
//           attendance.invalidatedReason = null;
//         }
//       }

//       if (attendance.checkInTime && attendance.checkOutTime) {
//         const diff = new Date(attendance.checkOutTime) - new Date(attendance.checkInTime);
//         attendance.durationMinutes = Math.max(0, Math.floor(diff / 60000));
//       } else {
//         attendance.durationMinutes = undefined;
//       }

//       await attendance.save({ session });

//       if (!attendance.checkInTime && !attendance.checkOutTime)
//         throw new Error('Cannot determine day for recalculation');

//       const baseDate = normalizeDay(attendance.checkInTime || attendance.checkOutTime);

//       // ✅ استخدم local date methods عشان يطابق الـ date اللي الفرونت بيبعته
//       // toISOString() بيرجع UTC وممكن يختلف عن local date بسبب الـ timezone
//       const d = new Date(attendance.checkInTime || attendance.checkOutTime);
//       targetDate = [
//         d.getFullYear(),
//         String(d.getMonth() + 1).padStart(2, '0'),
//         String(d.getDate()).padStart(2, '0')
//       ].join('-');

//       if (!attendance.metadata?.overriddenByLeave) {
//         recalculatedSummary = await recalculateDayForUser(user._id, baseDate, session);
//       }

//       await Log.create([{
//         userId: req.user._id, action: 'adminEditAttendance', status: 'success',
//         metadata: { attendanceId: attendance._id, before, after: attendance,
//           daySummary: recalculatedSummary }
//       }], { session });
//     });

//     // ✅ aggregate خارج الـ transaction تماماً (مش بيحجز lock)
//     if (targetUserId) {
//       const agg = await Attendance.aggregate([
//         { $match: { user: targetUserId,
//             $or: [{ invalidated: { $exists: false } }, { invalidated: false }] } },
//         { $group: { _id: null,
//             totalLate:    { $sum: { $ifNull: ['$lateMinutes', 0] } },
//             totalEarly:   { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } },
//             totalTransit: { $sum: { $ifNull: ['$transitDeductionMinutes', 0] } } } }
//       ]);
//       const stats   = agg[0] || {};
//       const userDoc = await User.findById(targetUserId);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalLateMinutes             = stats.totalLate    || 0;
//         userDoc.stats.totalEarlyLeaves             = stats.totalEarly   || 0;
//         userDoc.stats.totalTransitDeductionMinutes = stats.totalTransit || 0;
//         await userDoc.save();
//       }
//     }

//     // ✅ Cache Invalidation
//     if (targetUserId) {
//       await _invalidateUserCache(targetUserId, targetDate);
//     }

//     const updated = await Attendance.findById(id).populate('user branch');
//     return res.json({ message: 'Attendance updated and day recalculated', attendance: updated });

//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     return res.status(err.status || 500).json({ message: 'Failed to update attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // GET MONTHLY / YEARLY ABSENCE — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getMonthlyAbsence = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     const y = Number(year), m = Number(month) - 1;
//     const start = new Date(y, m, 1);
//     const end   = new Date(y, m + 1, 0, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId, date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).sort({ date: 1 }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId, year: y, month: m + 1,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays:             unpaidLeaveDays.length,
//         totalDeductedDays:           absentWithoutPermission.length + unpaidLeaveDays.length
//       },
//       days: days.map(d => ({
//         date: d.date, dayStatus: d.dayStatus, effectiveWorkingDay: d.effectiveWorkingDay,
//         absenceType: d.decisionType === 'ABSENT_NO_PERMISSION' ? 'without_permission' : 'approved_unpaid_leave',
//         absenceSnapshot: d.absenceSnapshot || null,
//         adminOverride: d.adminOverride || null, adminNotes: d.adminNotes || []
//       }))
//     });
//   } catch (err) {
//     console.error('getMonthlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load monthly absence' });
//   }
// };

// exports.getYearlyAbsence = async (req, res) => {
//   try {
//     const { userId, year } = req.query;
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     if (!userId || !year)
//       return res.status(400).json({ message: 'userId and year are required' });

//     const y     = Number(year);
//     const start = new Date(y, 0, 1);
//     const end   = new Date(y, 11, 31, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId, date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId, year: y,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays:             unpaidLeaveDays.length,
//         totalDeductedDays:           absentWithoutPermission.length + unpaidLeaveDays.length
//       }
//     });
//   } catch (err) {
//     console.error('getYearlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load yearly absence' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // OVERRIDE DAY DECISION
// // ✅ تغيير واحد فقط: إصلاح المتغيرات في cache invalidation
// //    summary.user بدل userId (غير موجود هنا)
// //    summary.date بدل createdAttendance (غير موجود هنا)
// // ══════════════════════════════════════════════════════════════
// exports.overrideDayDecision = async (req, res) => {
//   const adminId       = req.user._id;
//   const { summaryId } = req.params;
//   const { decision, reason } = req.body;

//   const summary = await DailyAttendanceSummary.findById(summaryId);
//   if (!summary) return res.status(404).json({ message: 'Day summary not found' });

//   if (!await scopeGuard.canAccessScopedResource(req.user, { user: summary.user }))
//     return res.status(403).json({ message: 'User outside your scope' });

//   if (summary.payrollLocked)
//     return res.status(400).json({ message: 'Payroll already approved for this period' });

//   summary.adminOverride = {
//     applied: true, decision, decidedBy: adminId, decidedAt: new Date(), reason
//   };

//   if (decision === 'count_as_working') {
//     summary.decisionType            = 'WORKING_DAY';
//     summary.dayStatus               = 'working';
//     summary.absenceSnapshot         = null;
//     summary.attendedWhileNotWorking = false;
//     summary.hasConflict             = false;
//   }
//   if (decision === 'keep_leave') summary.hasConflict = false;

//   await summary.save();

//   try {
//     await applyAdminOverrideEffects(summary, decision);
//     await recalculateDayForUser(summary.user, summary.date);
//   } catch (e) {
//     return res.status(500).json({ message: 'Decision saved but recalculation failed' });
//   }

//   // ✅ الإصلاح: summary.user و summary.date (مش userId/createdAttendance اللي مش موجودين)
//   const dateStr = _localDateStr(summary.date);
//   await _invalidateUserCache(summary.user, dateStr);

//   await Log.create({
//     userId: adminId, action: 'adminOverrideDay',
//     metadata: { employee: summary.user, date: summary.date, decision, reason }
//   });

//   res.json({ message: 'Decision applied', summary });
// };


// // controllers/attendanceController.js
// // ════════════════════════════════════════════════════════════════
// // التغييرات عن الـ original:
// //  ✅ إضافة cache + cacheKeys imports
// //  ✅ checkIn    — cache invalidation (attendance متغير صح)
// //  ✅ checkOut   — cache invalidation (attendance بدل createdAttendance)
// //  ✅ recordUnpaidAbsence — cache invalidation
// //  ✅ adminUpdateAttendance — cache invalidation + aggregate خارج transaction
// //  ✅ overrideDayDecision  — cache invalidation (summary.user بدل userId)
// // ════════════════════════════════════════════════════════════════

// const { scheduleCheckoutReminder } = require('../jobs/agenda');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const Attendance = require("../models/Attendance");
// const User = require("../models/User");
// const Branch = require("../models/Branch");
// const { isWithinRadius } = require("../helpers/location");
// const Log = require("../models/Log");
// const { sendAlert } = require("../config/nodemailer");
// const mongoose = require('mongoose');
// const Leave = require('../models/leave.model');
// const notifyAdminsNewDevice = require('../helpers/notifyAdminsNewDevice');
// const { handleBiometricsOnCheck } = require('../helpers/biometricsHelper');
// const { applyAdminOverrideEffects } = require('../helpers/adminDayOverrideEffects');
// const scopeGuard = require('../security/scopeGuard');
// const normalizeDay = require('../helpers/normalizeDay');

// // ✅ إضافة جديدة فقط — باقي الكود زي ما هو
// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');

// // ────────────────────────────────────────────────────────────────
// // Helper مركّز للـ cache invalidation — بنستخدمه في كل write
// // ────────────────────────────────────────────────────────────────
// async function _invalidateUserCache(userId, dateStr = null) {
//   const ops = [
//     cache.delByPattern(cacheKeys.attSummaryPattern('*')),
//     cache.delByPattern(cacheKeys.attByUserPattern(String(userId)))
//   ];
//   if (dateStr) {
//     ops.push(cache.del(cacheKeys.attDayDetails(String(userId), dateStr)));
//   }
//   await Promise.all(ops).catch(err =>
//     console.warn('[Cache] invalidation error:', err.message)
//   );
// }

// // ✅ local date string — يطابق الـ date اللي الفرونت بيبعته (بدون UTC offset)
// function _localDateStr(value) {
//   const d = new Date(value);
//   return [
//     d.getFullYear(),
//     String(d.getMonth() + 1).padStart(2, '0'),
//     String(d.getDate()).padStart(2, '0')
//   ].join('-');
// }



// // ══════════════════════════════════════════════════════════════
// // verifyAndRegisterDevice — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// const verifyAndRegisterDevice = async (user, deviceInfo, req) => {
//   const { deviceId, browserFingerprint, userAgent, platform } = deviceInfo || {};

//   if (!deviceId) {
//     return { approved: false, isNewDevice: false, reason: 'missing_device_id' };
//   }

//   if (!Array.isArray(user.registeredDevices)) {
//     user.registeredDevices = [];
//   }

//   const registeredDevice = user.registeredDevices.find(
//     d => d.deviceId === deviceId
//   );

//   if (!registeredDevice) {
//     const isFirstDevice = user.registeredDevices.length === 0;
//     const newDevice = {
//       deviceId, userAgent, platform,
//       deviceFingerprint: browserFingerprint,
//       approved: isFirstDevice,
//       isActive: true,
//       registeredAt: new Date(),
//       lastUsed: new Date(),
//       approvedAt: isFirstDevice ? new Date() : null,
//       approvedBy: isFirstDevice ? req.user?._id : null
//     };

//     user.registeredDevices.push(newDevice);
//     await user.save();

//     if (!isFirstDevice) {
//       Log.create({
//         userId: user._id, action: 'newDevicePendingApproval',
//         ip: req?.ip, deviceId, userAgent, status: 'pending'
//       }).catch(() => {});
//       notifyAdminsNewDevice(user, newDevice).catch(() => {});
//     }

//     return { approved: isFirstDevice, isNewDevice: true };
//   }

//   if (!registeredDevice.isActive) return { approved: false, status: 'disabled' };
//   if (!registeredDevice.approved) return { approved: false, status: 'pending' };

//   registeredDevice.lastUsed = new Date();
//   registeredDevice.deviceFingerprint = browserFingerprint || registeredDevice.deviceFingerprint;
//   await user.save().catch(() => {});
//   return { approved: true, isNewDevice: false };
// };


// // ══════════════════════════════════════════════════════════════
// // CHECK-IN
// // ✅ تغيير واحد فقط: إضافة _invalidateUserCache بعد recalculate
// // ══════════════════════════════════════════════════════════════
// exports.checkIn = async (req, res) => {
//   const session = await mongoose.startSession();
//   const ip = req.ip;
//   const now = new Date();
//   const userId = req.user && req.user._id;
//   const notifications = [];
//   let createdAttendance = null;
//   let notifyUser_missingCheckout = false;

//   try {
//     const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//     if (!userId) return res.status(401).json({ message: 'User not registered' });
//     if (!deviceInfo || !deviceInfo.deviceId) return res.status(400).json({ message: 'Device information is required' });
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) return res.status(400).json({ message: 'branchId is invalid' });

//     // ✅ parallel fetch — User + Branch في نفس الوقت
//     const [user, branch] = await Promise.all([
//       User.findById(userId).populate('branches'),
//       Branch.findById(branchId)
//     ]);

//     if (!user || !user.branches || user.branches.length === 0)
//       return res.status(400).json({ message: 'User not found or not linked to any branch' });

//     if (!user.isActive)
//       return res.status(403).json({ message: 'Account is not activated yet' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status !== 'active')
//       return res.status(403).json({ message: 'Employee is no longer active' });

//     if (accuracy > 300) {
//       await Log.create({ userId, action: 'checkIn', ip, lat, lng, accuracy, branchId,
//         status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low. Please enable GPS or move outdoors.' });
//     }

//     if (!branch || !user.branches.some(b => String(b._id) === String(branchId)))
//       return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });

//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved)
//       return res.status(403).json({ message: 'Device not approved', deviceStatus: deviceCheck });

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkIn', req });

//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || String(p.branchId) === String(branchId);
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;
//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'Cannot verify location and no remote permission exists' }).catch(() => {});
//         return res.status(400).json({ message: 'Location (GPS) activation required or obtain remote work permission.' });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'failed', reason: 'Outside branch radius' }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({ userId, action: 'checkIn', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'IP not allowed (WiFi not registered)' }).catch(() => {});
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi or obtain special permission.' });
//       }
//     }

//     if (user.workStartTime && user.workEndTime) {
//       const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//       const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//       let workStart = new Date(now); workStart.setHours(startHour, startMin, 0, 0);
//       let workEnd   = new Date(now); workEnd.setHours(endHour, endMin, 0, 0);
//       if (endHour < startHour || user.isNightShift) {
//         if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
//         workEnd = new Date(workStart); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour) workEnd.setDate(workEnd.getDate() + 1);
//       }
//       const workEndWithGrace = new Date(workEnd.getTime());
//       if (now > workEndWithGrace)
//         return res.status(400).json({ message: 'Cannot check in after official shift time has ended. Please refer to management.' });
//     }

//     await session.withTransaction(async () => {
//       const openAttendance = await Attendance.findOne({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true }
//       }).sort({ checkInTime: -1 }).session(session);

//       const targetBranchId = branchId ? String(branchId) : null;
//       let openBranchId = null;
//       if (openAttendance?.branch) {
//         openBranchId = String(openAttendance.branch._id || openAttendance.branch);
//       }

//       if (openAttendance && openBranchId && targetBranchId && openBranchId === targetBranchId) {
//         const err = new Error('You already have an open check-in for this branch');
//         err.isDuplicateOpen = true;
//         throw err;
//       }

//       if (openAttendance && openBranchId && targetBranchId && openBranchId !== targetBranchId) {
//         const prev = openAttendance;
//         prev.invalidated       = true;
//         prev.invalidatedAt     = now;
//         prev.invalidatedBy     = 'system';
//         prev.invalidatedReason = `auto_invalidate_before_new_checkin_in_branch_${branchId}`;
//         prev.notes = (prev.notes || '') + ` | auto-invalidated at ${now.toISOString()}`;
//         await prev.save({ session });
//         notifyUser_missingCheckout = !!user.email;
//         await Log.create([{
//           userId, action: 'autoInvalidate_missingCheckout', status: 'success',
//           reason: 'Previous open attendance invalidated before new check-in in another branch',
//           metadata: { prevAttendanceId: prev._id, newBranchId: branchId }
//         }], { session });
//       }

//       const hasValidAttendanceToday = await Attendance.exists({
//         user: userId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//       }).session(session);

//       let lateMinutes = 0;
//       if (user.workStartTime && user.workEndTime) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//         let workStart = new Date(now); workStart.setHours(startHour, startMin, 0, 0);
//         let workEnd   = new Date(now); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour || user.isNightShift) {
//           if (now.getHours() < startHour) workStart.setDate(workStart.getDate() - 1);
//           workEnd = new Date(workStart); workEnd.setHours(endHour, endMin, 0, 0);
//           if (endHour < startHour) workEnd.setDate(workEnd.getDate() + 1);
//         }
//         const isAfterShift = now >= workEnd;
//         if (!hasValidAttendanceToday && !isAfterShift)
//           lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
//         else
//           lateMinutes = 0;
//       }

//       const attendance = new Attendance({
//         user: userId, branch: branchId, checkInTime: now,
//         locationIn: (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
//         dayStatus: 'working', lateMinutes,
//         outOfLocation: !isWithin && !hasRemotePermission,
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip,
//         isRemoteCheckin: Boolean(hasRemotePermission),
//         workMode: hasRemotePermission ? 'REMOTE' : 'ONSITE'
//       });

//       await attendance.save({ session });
//       createdAttendance = attendance;

//       const userDoc = await User.findById(userId).session(session);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalCheckIns    = (Number(userDoc.stats.totalCheckIns)    || 0) + 1;
//         userDoc.stats.lastCheckIn      = now;
//         userDoc.stats.totalLateMinutes = (Number(userDoc.stats.totalLateMinutes) || 0) + (lateMinutes || 0);
//         await userDoc.save({ session });
//       }

//       await Log.create([{
//         userId, action: 'checkIn', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'success',
//         metadata: { isWithin, hasRemotePermission, isEmergencyMode,
//           createdAttendanceId: attendance._id }
//       }], { session });

//     }, { readPreference: 'primary', readConcern: { level: 'local' }, writeConcern: { w: 'majority' } });

//     if (createdAttendance) {
//       await recalculateDayForUser(userId, createdAttendance.checkInTime);

//       // ✅ Cache Invalidation
//       const dateStr = _localDateStr(createdAttendance.checkInTime);
//       await _invalidateUserCache(userId, dateStr);
//     }

//     if (createdAttendance && typeof scheduleCheckoutReminder === 'function') {
//       try {
//         await scheduleCheckoutReminder(createdAttendance._id, userId);
//       } catch (e) {
//         console.warn('failed to enqueue reminder (after commit):', e.message);
//         await Log.create({ userId, action: 'checkoutReminder', status: 'warning',
//           reason: `Failed to schedule agenda reminder after commit: ${e.message}`,
//           metadata: { attendanceId: createdAttendance._id.toString() } }).catch(() => {});
//       }
//     }

//     if (notifyUser_missingCheckout && createdAttendance) {
//       notifications.push({
//         to: user.email,
//         subject: 'Alert: Attendance record needs review (check-out not recorded)',
//         body: `A previous attendance record without check-out was detected before new check-in on ${now.toLocaleString()}. The previous record was automatically invalidated. Please refer to management if needed.`
//       });
//     }

//     (async () => {
//       for (const n of notifications) {
//         try {
//           if (n.to) await sendAlert(n.to, n.subject, n.body);
//         } catch (e) {
//           console.warn('notify failed:', e.message);
//           await Log.create({ userId, action: 'systemNotification', status: 'warning',
//             reason: `Failed to send notification to ${n.to}: ${e.message}`,
//             metadata: { notification: n } }).catch(() => {});
//         }
//       }
//     })();

//     return res.json({
//       message: 'Check-in recorded successfully',
//       attendance: createdAttendance,
//       lateMinutes: createdAttendance ? createdAttendance.lateMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-in:', err);
//     try { await session.abortTransaction(); } catch (e) {}
//     if (err && err.isDuplicateOpen) return res.status(409).json({ message: err.message });
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     await Log.create({ userId: req.user ? req.user._id : null, action: 'checkIn',
//       ip: req.ip, status: 'error', reason: err.message }).catch(() => {});
//     return res.status(500).json({ message: 'Check-in failed' });
//   } finally {
//     try { await session.endSession(); } catch (e) {}
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // CHECK-OUT
// // ✅ تغيير واحد فقط: إضافة _invalidateUserCache
// //    والمتغير الصح هو (attendance) مش (createdAttendance)
// // ══════════════════════════════════════════════════════════════
// exports.checkOut = async (req, res) => {
//   const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId = req.user._id;
//   const ip     = req.ip;

//   try {
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });

//     if (!deviceInfo || !deviceInfo.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });

//     const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//     const todayEnd   = new Date(); todayEnd.setHours(23, 59, 59, 999);

//     // ✅ parallel fetch — User + Branch + Attendance في نفس الوقت
//     const [user, branch, attendance] = await Promise.all([
//       User.findById(userId).populate('branches'),
//       Branch.findById(branchId),
//       Attendance.findOne({
//         user: userId, branch: branchId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true }
//       })
//     ]);

//     if (!user || !user.branches || user.branches.length === 0)
//       return res.status(400).json({ message: 'User or branches not found' });

//     if (accuracy > 300) {
//       await Log.create({ userId, action: 'checkOut', ip, lat, lng, accuracy, branchId,
//         status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low. Please enable GPS or move outdoors.' });
//     }

//     if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//       return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });

//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved)
//       return res.status(403).json({ message: 'Device not approved', deviceStatus: deviceCheck });

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkOut', req });

//     if (!attendance)
//       return res.status(400).json({ message: 'No open attendance record today for this branch' });

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = new Date(p.date); pDate.setHours(0, 0, 0, 0);
//         const branchMatches = !p.branchId || p.branchId.toString() === branchId;
//         return branchMatches && pDate.getTime() === todayStart.getTime();
//       } catch (e) { return false; }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;
//     if (hasRemotePermission) {
//       isWithin = true;
//     } else {
//       if (typeof lat === 'number' && typeof lng === 'number') {
//         isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//       } else {
//         await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'Cannot verify location and no remote permission exists' }).catch(() => {});
//         return res.status(400).json({ message: 'Location (GPS) activation required or obtain remote work permission.' });
//       }
//     }

//     if (!isWithin && !hasRemotePermission) {
//       await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//         deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//         branchId, status: 'failed', reason: 'Outside branch radius and remote check-in not allowed' }).catch(() => {});
//       return res.status(400).json({ message: 'You are outside the branch radius and remote check-out is not allowed!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs || !branch.allowedIPs.includes(ip)) {
//         await Log.create({ userId, action: 'checkOut', ip, lat, lng,
//           deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//           branchId, status: 'failed', reason: 'IP not allowed (WiFi not registered)' }).catch(() => {});
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi or obtain special permission.' });
//       }
//     }

//     const now             = new Date();
//     const durationMs      = now - new Date(attendance.checkInTime);
//     const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

//     let earlyLeaveMinutes = 0;
//     if (user.workEndTime && user.workStartTime) {
//       const checkInDate = new Date(attendance.checkInTime);
//       const weekdayName = checkInDate.toLocaleDateString('en-US', { weekday: 'long' });
//       const isWorkingDay = user.workingDaysNames?.includes(weekdayName);
//       if (isWorkingDay) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour, endMin]     = user.workEndTime.split(':').map(Number);
//         let workStart = new Date(checkInDate); workStart.setHours(startHour, startMin, 0, 0);
//         let workEnd   = new Date(checkInDate); workEnd.setHours(endHour, endMin, 0, 0);
//         if (endHour < startHour || user.isNightShift) workEnd.setDate(workEnd.getDate() + 1);
//         if (now <= workStart) earlyLeaveMinutes = 0;
//         else if (now < workEnd) earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
//         else earlyLeaveMinutes = 0;
//       }
//     }

//     attendance.checkOutTime      = now;
//     attendance.durationMinutes   = durationMinutes;
//     attendance.locationOut       = (typeof lat === 'number' && typeof lng === 'number')
//       ? { lat, lng } : attendance.locationOut || undefined;
//     attendance.outOfLocation     = !isWithin && !hasRemotePermission;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout  = Boolean(hasRemotePermission);
//     if (hasRemotePermission) attendance.workMode = 'REMOTE';
//     if (typeof attendance.calculateSecurityScore === 'function')
//       attendance.calculateSecurityScore();

//     // ✅ parallel: attendance.save + user stats update في نفس الوقت
//     const dateStr = _localDateStr(attendance.checkInTime);
//     await Promise.all([
//       attendance.save(),
//       User.updateOne(
//         { _id: userId },
//         { $set: {
//             'stats.lastCheckOut': now,
//             'stats.totalEarlyLeaves': (Number(user.stats?.totalEarlyLeaves) || 0) + (earlyLeaveMinutes || 0)
//           }
//         }
//       )
//     ]);

//     await recalculateDayForUser(userId, attendance.checkInTime);
//     await _invalidateUserCache(userId, dateStr);

//     // fire-and-forget — مش بنستنى الـ Log يخلص عشان نرد على الـ user
//     Log.create({
//       userId, action: 'checkOut', ip, lat, lng,
//       deviceId: deviceInfo.deviceId, deviceFingerprint: deviceInfo.browserFingerprint,
//       branchId, status: 'success',
//       metadata: { isWithin, hasRemotePermission, isEmergencyMode, durationMinutes, earlyLeaveMinutes }
//     }).catch(() => {});

//     return res.json({
//       message: 'Check-out recorded successfully',
//       attendance, durationMinutes,
//       outOfLocation: attendance.outOfLocation,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null
//     });

//   } catch (err) {
//     console.error('Error in check-out:', err);
//     await Log.create({ userId, action: 'checkOut', ip: req.ip, status: 'error',
//       reason: err.message }).catch(() => {});
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Check-out failed' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // RECORD UNPAID ABSENCE
// // ✅ إضافة _invalidateUserCache بعد recalculate
// // ══════════════════════════════════════════════════════════════
// exports.recordUnpaidAbsence = async (req, res) => {
//   const { lat, lng, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId     = req.user._id;
//   const ip         = req.ip;
//   const session    = await mongoose.startSession();
//   const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

//   try {
//     await session.withTransaction(async () => {
//       const user = await User.findById(userId).session(session);
//       if (!user) throw new Error('User not found');
//       if (!user.allowRemoteAbsence)
//         throw Object.assign(new Error('You are not authorized to record absence'), { status: 403 });

//       const branch = await Branch.findById(branchId).session(session);
//       if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//         throw Object.assign(new Error('Invalid branch'), { status: 400 });
//       if (!deviceInfo || !deviceInfo.deviceId)
//         throw Object.assign(new Error('Device information is required'), { status: 400 });

//       const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//       if (!deviceCheck.approved)
//         throw Object.assign(new Error('Device not approved'), { status: 403 });

//       await handleBiometricsOnCheck({ user, biometricVerified, type: 'recordUnpaidAbsence', req });

//       const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
//       const existing = await Attendance.findOne({
//         user: userId, branch: branchId,
//         checkInTime: { $gte: todayStart, $lte: todayEnd }
//       }).session(session);
//       if (existing)
//         throw Object.assign(new Error('A status has already been recorded for this day'), { status: 400 });

//       const attendance = await Attendance.create([{
//         user: userId, branch: branchId, checkInTime: todayStart,
//         locationIn: { lat, lng }, dayStatus: 'absent',
//         deviceFingerprint: deviceInfo.browserFingerprint,
//         deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform,
//           browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip, isRemoteCheckin: true,
//         notes: 'Self-reported unpaid absence',
//         metadata: { selfReported: true, intendedDecision: 'LEAVE_UNPAID' }
//       }], { session });

//       await Log.create([{
//         userId, action: 'recordAbsence', branchId, ip, status: 'success',
//         reason: 'User reported unpaid absence',
//         metadata: { attendanceId: attendance[0]._id }
//       }], { session });

//       res.__attendance = attendance[0];
//     });

//     await recalculateDayForUser(userId, todayStart);

//     // ✅ Cache Invalidation
//     const dateStr = _localDateStr(todayStart);
//     await _invalidateUserCache(userId, dateStr);

//     return res.json({ message: 'Absence recorded for today', attendance: res.__attendance });

//   } catch (err) {
//     console.error('recordUnpaidAbsence error:', err);
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Failed to record absence' });
//   } finally {
//     session.endSession();
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // toggleEmergency — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.toggleEmergency = async (req, res) => {
//   const { branchId, allowRemote } = req.body;
//   try {
//     if (!branchId) {
//       if (!scopeGuard.isGlobalAdmin(req.user))
//         return res.status(403).json({ message: 'Only global admin can toggle all branches' });
//       await Branch.updateMany({}, { allowRemoteCheckin: allowRemote });
//       return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for ALL branches` });
//     }
//     if (!await scopeGuard.canAccessBranch(req.user, branchId))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     const branch = await Branch.findById(branchId);
//     if (!branch) return res.status(404).json({ message: 'Branch not found' });
//     branch.allowRemoteCheckin = allowRemote;
//     await branch.save();
//     return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}` });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to toggle emergency mode' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getUserAttendance — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getUserAttendance = async (req, res) => {
//   try {
//     const userId = req.params.id;
//     if (!userId) return res.status(400).json({ message: 'userId is required' });

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);
//     if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Not allowed' });
//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     }

//     let { page = 1, limit = 20, status, invalidated, branchId, absenceType, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const query = { user: userId };

//     if (invalidated === 'true') query.invalidated = true;
//     else if (invalidated === 'false')
//       query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     if (status) {
//       const statuses = status.split(',').map(s => s.trim()).filter(Boolean);
//       if (statuses.length) query.dayStatus = { $in: statuses };
//     }
//     if (branchId && branchId !== 'all') query.branch = branchId;
//     if (absenceType) query.absenceType = absenceType;

//     let startDate = null, endDate = null;
//     if (from || to) {
//       if (from) { startDate = new Date(from); startDate.setHours(0, 0, 0, 0); }
//       if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }
//     } else if (period && date) {
//       const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//       if (period === 'week') {
//         const day = ref.getDay();
//         const diffToMonday = (day + 6) % 7;
//         startDate = new Date(ref); startDate.setDate(ref.getDate() - diffToMonday); startDate.setHours(0,0,0,0);
//         endDate   = new Date(startDate); endDate.setDate(startDate.getDate() + 6); endDate.setHours(23,59,59,999);
//       } else if (period === 'month') {
//         startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//         endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//       }
//     }
//     if (startDate || endDate) {
//       query.checkInTime = {};
//       if (startDate) query.checkInTime.$gte = startDate;
//       if (endDate)   query.checkInTime.$lte = endDate;
//     }

//     const skip = (page - 1) * limit;
//     const [records, total] = await Promise.all([
//       Attendance.find(query).populate('branch', 'name').sort({ checkInTime: -1 }).skip(skip).limit(limit).lean(),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getUserAttendance:', error);
//     res.status(500).json({ message: 'Failed to fetch attendance records' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getCurrentAttendanceByBranch — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getCurrentAttendanceByBranch = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     if (req.scopeFilter?.branch) {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let { page = 1, limit = 10 } = req.query;
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'Invalid branchId' });

//     page  = Number(page);
//     limit = Number(limit);
//     const skip     = (page - 1) * limit;
//     const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
//     const endOfDay   = new Date(); endOfDay.setHours(23, 59, 59, 999);

//     const query = {
//       branch: branchId,
//       checkInTime: { $gte: startOfDay, $lte: endOfDay },
//       checkOutTime: { $exists: false },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }]
//     };

//     const [records, total] = await Promise.all([
//       Attendance.find(query)
//         .populate({ path: 'user', select: 'name email departments',
//           populate: { path: 'departments', select: 'name' } })
//         .sort({ checkInTime: 1 }).skip(skip).limit(limit).lean(),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({ branchId, date: startOfDay.toISOString().slice(0, 10),
//       page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getCurrentAttendanceByBranch:', error);
//     return res.status(500).json({ message: 'Failed to fetch current attendance' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getAttendanceReports — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getAttendanceReports = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     const { startDate, endDate, userId } = req.query;

//     if (req.scopeFilter?.branch && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let query = {};
//     if (branchId !== 'all') query.branch = branchId;
//     if (userId) query.user = userId;
//     if (startDate && endDate)
//       query.checkInTime = { $gte: new Date(startDate), $lte: new Date(endDate) };
//     if (!req.query.includeInvalid)
//       query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     const records = await Attendance.find(query)
//       .populate('user', 'name email').populate('branch', 'name')
//       .sort({ checkInTime: -1 }).limit(1000).lean();

//     res.json(records);
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch attendance reports' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // getSecurityLogs — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getSecurityLogs = async (req, res) => {
//   try {
//     const { page = 1, limit = 100, securityLevel, status } = req.query;
//     let query = {};
//     if (securityLevel) query.securityLevel = securityLevel;
//     if (status)        query.status        = status;

//     // ✅ parallel + lean()
//     const [logs, total] = await Promise.all([
//       Log.find(query)
//         .populate('userId', 'name email').populate('branchId', 'name')
//         .sort({ timestamp: -1 }).limit(limit * 1).skip((page - 1) * limit)
//         .lean(),
//       Log.countDocuments(query)
//     ]);

//     res.json({ logs, currentPage: page, totalPages: Math.ceil(total / limit), totalLogs: total });
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch security logs' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // ADMIN UPDATE ATTENDANCE
// // ✅ تغييران:
// //    1. aggregate خارج الـ transaction (بعد withTransaction)
// //    2. _invalidateUserCache في الآخر
// // ══════════════════════════════════════════════════════════════
// exports.adminUpdateAttendance = async (req, res) => {
//   const session = await mongoose.startSession();

//   // نحتاجهم بعد الـ transaction عشان aggregate + cache
//   let targetUserId = null;
//   let targetDate   = null;  // بنبنيه بـ local date methods عشان يطابق الـ frontend

//   try {
//     const { id } = req.params;
//     const rawUpdates = req.body || {};

//     const ALLOWED_FIELDS = ['checkInTime', 'checkOutTime', 'notes', 'branch',
//       'locationIn', 'locationOut', 'deviceInfo', 'invalidated', 'invalidatedReason'];

//     const updates = {};
//     for (const key of ALLOWED_FIELDS)
//       if (Object.prototype.hasOwnProperty.call(rawUpdates, key))
//         updates[key] = rawUpdates[key];

//     let recalculatedSummary = null;

//     await session.withTransaction(async () => {
//       const attendance = await Attendance.findById(id).populate('user').session(session);
//       if (!attendance) {
//         const err = new Error('Attendance record not found'); err.status = 404; throw err;
//       }
//       const user = attendance.user;
//       if (!user) throw new Error('Related user not found');

//       if (!await scopeGuard.canAccessScopedResource(req.user, attendance)) {
//         const err = new Error('Not allowed to manage this attendance'); err.status = 403; throw err;
//       }

//       // نحفظ للاستخدام بعد الـ transaction
//       targetUserId = user._id;

//       const before = {
//         checkInTime: attendance.checkInTime, checkOutTime: attendance.checkOutTime,
//         branch: attendance.branch, invalidated: attendance.invalidated,
//         lateMinutes: attendance.lateMinutes || 0,
//         earlyLeaveMinutes: attendance.earlyLeaveMinutes || 0,
//         transitDeductionMinutes: attendance.transitDeductionMinutes || 0
//       };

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
//       if (updates.branch) {
//         if (!user.branches.some(b => String(b._id) === String(updates.branch)))
//           throw new Error('User is not assigned to this branch');
//         attendance.branch = updates.branch;
//       }
//       if (updates.locationIn)  attendance.locationIn  = updates.locationIn;
//       if (updates.locationOut) attendance.locationOut = updates.locationOut;
//       if (updates.deviceInfo)  attendance.deviceInfo  = updates.deviceInfo;
//       if (updates.notes !== undefined) attendance.notes = updates.notes;

//       if (typeof updates.invalidated === 'boolean') {
//         attendance.invalidated = updates.invalidated;
//         if (updates.invalidated) {
//           attendance.invalidatedAt     = attendance.invalidatedAt || new Date();
//           attendance.invalidatedReason = updates.invalidatedReason || attendance.invalidatedReason;
//         } else {
//           attendance.invalidatedAt = null; attendance.invalidatedBy = null;
//           attendance.invalidatedReason = null;
//         }
//       }

//       if (attendance.checkInTime && attendance.checkOutTime) {
//         const diff = new Date(attendance.checkOutTime) - new Date(attendance.checkInTime);
//         attendance.durationMinutes = Math.max(0, Math.floor(diff / 60000));
//       } else {
//         attendance.durationMinutes = undefined;
//       }

//       await attendance.save({ session });

//       if (!attendance.checkInTime && !attendance.checkOutTime)
//         throw new Error('Cannot determine day for recalculation');

//       const baseDate = normalizeDay(attendance.checkInTime || attendance.checkOutTime);

//       // ✅ استخدم local date methods عشان يطابق الـ date اللي الفرونت بيبعته
//       // toISOString() بيرجع UTC وممكن يختلف عن local date بسبب الـ timezone
//       const d = new Date(attendance.checkInTime || attendance.checkOutTime);
//       targetDate = [
//         d.getFullYear(),
//         String(d.getMonth() + 1).padStart(2, '0'),
//         String(d.getDate()).padStart(2, '0')
//       ].join('-');

//       if (!attendance.metadata?.overriddenByLeave) {
//         recalculatedSummary = await recalculateDayForUser(user._id, baseDate, session);
//       }

//       await Log.create([{
//         userId: req.user._id, action: 'adminEditAttendance', status: 'success',
//         metadata: { attendanceId: attendance._id, before, after: attendance,
//           daySummary: recalculatedSummary }
//       }], { session });
//     });

//     // ✅ aggregate خارج الـ transaction تماماً (مش بيحجز lock)
//     if (targetUserId) {
//       const agg = await Attendance.aggregate([
//         { $match: { user: targetUserId,
//             $or: [{ invalidated: { $exists: false } }, { invalidated: false }] } },
//         { $group: { _id: null,
//             totalLate:    { $sum: { $ifNull: ['$lateMinutes', 0] } },
//             totalEarly:   { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } },
//             totalTransit: { $sum: { $ifNull: ['$transitDeductionMinutes', 0] } } } }
//       ]);
//       const stats   = agg[0] || {};
//       const userDoc = await User.findById(targetUserId);
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalLateMinutes             = stats.totalLate    || 0;
//         userDoc.stats.totalEarlyLeaves             = stats.totalEarly   || 0;
//         userDoc.stats.totalTransitDeductionMinutes = stats.totalTransit || 0;
//         await userDoc.save();
//       }
//     }

//     // ✅ Cache Invalidation
//     if (targetUserId) {
//       await _invalidateUserCache(targetUserId, targetDate);
//     }

//     const updated = await Attendance.findById(id).populate('user branch');
//     return res.json({ message: 'Attendance updated and day recalculated', attendance: updated });

//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     return res.status(err.status || 500).json({ message: 'Failed to update attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // GET MONTHLY / YEARLY ABSENCE — بدون تغيير
// // ══════════════════════════════════════════════════════════════
// exports.getMonthlyAbsence = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     const y = Number(year), m = Number(month) - 1;
//     const start = new Date(y, m, 1);
//     const end   = new Date(y, m + 1, 0, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId, date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).sort({ date: 1 }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId, year: y, month: m + 1,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays:             unpaidLeaveDays.length,
//         totalDeductedDays:           absentWithoutPermission.length + unpaidLeaveDays.length
//       },
//       days: days.map(d => ({
//         date: d.date, dayStatus: d.dayStatus, effectiveWorkingDay: d.effectiveWorkingDay,
//         absenceType: d.decisionType === 'ABSENT_NO_PERMISSION' ? 'without_permission' : 'approved_unpaid_leave',
//         absenceSnapshot: d.absenceSnapshot || null,
//         adminOverride: d.adminOverride || null, adminNotes: d.adminNotes || []
//       }))
//     });
//   } catch (err) {
//     console.error('getMonthlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load monthly absence' });
//   }
// };

// exports.getYearlyAbsence = async (req, res) => {
//   try {
//     const { userId, year } = req.query;
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     if (!userId || !year)
//       return res.status(400).json({ message: 'userId and year are required' });

//     const y     = Number(year);
//     const start = new Date(y, 0, 1);
//     const end   = new Date(y, 11, 31, 23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       user: userId, date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId, year: y,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays:             unpaidLeaveDays.length,
//         totalDeductedDays:           absentWithoutPermission.length + unpaidLeaveDays.length
//       }
//     });
//   } catch (err) {
//     console.error('getYearlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load yearly absence' });
//   }
// };


// // ══════════════════════════════════════════════════════════════
// // OVERRIDE DAY DECISION
// // ✅ تغيير واحد فقط: إصلاح المتغيرات في cache invalidation
// //    summary.user بدل userId (غير موجود هنا)
// //    summary.date بدل createdAttendance (غير موجود هنا)
// // ══════════════════════════════════════════════════════════════
// exports.overrideDayDecision = async (req, res) => {
//   const adminId       = req.user._id;
//   const { summaryId } = req.params;
//   const { decision, reason } = req.body;

//   const summary = await DailyAttendanceSummary.findById(summaryId);
//   if (!summary) return res.status(404).json({ message: 'Day summary not found' });

//   if (!await scopeGuard.canAccessScopedResource(req.user, { user: summary.user }))
//     return res.status(403).json({ message: 'User outside your scope' });

//   if (summary.payrollLocked)
//     return res.status(400).json({ message: 'Payroll already approved for this period' });

//   summary.adminOverride = {
//     applied: true, decision, decidedBy: adminId, decidedAt: new Date(), reason
//   };

//   if (decision === 'count_as_working') {
//     summary.decisionType            = 'WORKING_DAY';
//     summary.dayStatus               = 'working';
//     summary.absenceSnapshot         = null;
//     summary.attendedWhileNotWorking = false;
//     summary.hasConflict             = false;
//   }
//   if (decision === 'keep_leave') summary.hasConflict = false;

//   await summary.save();

//   try {
//     await applyAdminOverrideEffects(summary, decision);
//     await recalculateDayForUser(summary.user, summary.date);
//   } catch (e) {
//     return res.status(500).json({ message: 'Decision saved but recalculation failed' });
//   }

//   // ✅ الإصلاح: summary.user و summary.date (مش userId/createdAttendance اللي مش موجودين)
//   const dateStr = _localDateStr(summary.date);
//   await _invalidateUserCache(summary.user, dateStr);

//   await Log.create({
//     userId: adminId, action: 'adminOverrideDay',
//     metadata: { employee: summary.user, date: summary.date, decision, reason }
//   });

//   res.json({ message: 'Decision applied', summary });
// };
















































// //-------------------------------------------------------------


// /* ============================================================
//    controllers/attendanceController.js
//    ✅ tenantId في كل query + cacheKeys + applyAdminOverrideEffects
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// //const { scheduleCheckoutReminder }    = require('../jobs/agenda');




// const { scheduleCheckoutReminder } = require('../jobs/cronJobs');


// const recalculateDayForUser           = require('../helpers/recalculateDayForUser');
// const DailyAttendanceSummary          = require('../models/DailyAttendanceSummary');
// const Attendance                      = require('../models/Attendance');
// const User                            = require('../models/User');

// const Device = require('../models/Device');

// const Branch                          = require('../models/Branch');
// const { isWithinRadius }              = require('../helpers/location');
// const Log                             = require('../models/Log');
// const { sendAlert }                   = require('../config/nodemailer');
// const mongoose                        = require('mongoose');
// const Leave                           = require('../models/leave.model');
// const notifyAdminsNewDevice           = require('../helpers/notifyAdminsNewDevice');
// const { handleBiometricsOnCheck }     = require('../helpers/biometricsHelper');
// const { applyAdminOverrideEffects }   = require('../helpers/adminDayOverrideEffects');
// const scopeGuard                      = require('../security/scopeGuard');
// const { normalizeDay, resolveTimezone,getDayBoundaries } = require('../helpers/normalizeDay');
// const { buildDateRange } = require('../helpers/buildDateRange');

// const cache                           = require('../services/cacheService');
// const cacheKeys                       = require('../services/cacheKeys');

// // ─────────────────────────────────────────────────────────────
// // Cache invalidation helper
// // ✅ tenantId parameter مضاف
// // ─────────────────────────────────────────────────────────────
// async function _invalidateUserCache(userId, dateStr = null, tenantId = '') {
//   const ops = [
//     cache.delByPattern(cacheKeys.attSummaryPattern('*', tenantId)),
//     cache.delByPattern(cacheKeys.attByUserPattern(String(userId), tenantId)),
//   ];
//   if (dateStr) ops.push(cache.del(cacheKeys.attDayDetails(String(userId), dateStr, tenantId)));
//   await Promise.all(ops).catch(err => console.warn('[Cache] invalidation error:', err.message));
// }

// // function _localDateStr(value) {
// //   const d = new Date(value);
// //   return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
// // }
// function _localDateStr(value, tz) {
//   return normalizeDay(value, tz).toISOString().slice(0, 10);
// }

// //______________________________________________________________
// // ✅ helper بيستخدم normalizeDay
// // const formatDate = (date) => {
// //   const d = normalizeDay(date);
// //   return [
// //     d.getFullYear(),
// //     String(d.getMonth() + 1).padStart(2, '0'),
// //     String(d.getDate()).padStart(2, '0')
// //   ].join('-');
// // };

// const formatDate = (date, timezone = 'UTC') => {
//   const d = normalizeDay(date, timezone);
//   return d.toISOString().slice(0, 10); // ✅ أبسط وأصح
// };


// // ─────────────────────────────────────────────────────────────
// // verifyAndRegisterDevice
// // ─────────────────────────────────────────────────────────────

// const verifyAndRegisterDevice = async (user, deviceInfo, req) => {

//    const { deviceId, browserFingerprint, userAgent, platform } = deviceInfo || {};

  
//   if (!deviceId) {
//     return { approved: false, reason: 'missing_device_id', message: 'Device information is missing. Please try again.' };
//   }

//   // 🔍 هل الجهاز موجود لهذا الموظف؟
//   // let device = await Device.findOne({
//   //   tenantId: user.tenantId,
//   //   user:     user._id,
//   //   deviceId,
//   // });
// let device = await Device.findOne({
//   tenantId: user.tenantId,
//   user:     user._id,
//   $or: [
//     { deviceId },
//     { deviceFingerprint: browserFingerprint }
//   ]
// });
//   // 🆕 جهاز جديد
//   if (!device) {
//     const isFirstDevice = (await Device.countDocuments({
//       tenantId: user.tenantId,
//       user:     user._id,
//     })) === 0;

//     // 🔥 check لو الجهاز مستخدم بالفعل (active بس)
// // const existingActiveDevice = await Device.findOne({
// //   tenantId: user.tenantId,
// //   deviceId,
// //   isActive: true // ✅ أهم حاجة
// // });

// const existingActiveDevice = await Device.findOne({
//   tenantId: user.tenantId,
//   isActive: true,
//   $or: [
//     { deviceId },
//     { deviceFingerprint: browserFingerprint }
//   ]
// });

// if (existingActiveDevice && String(existingActiveDevice.user) !== String(user._id)) {
//   const e = new Error('This device is already registered to another employee. Please contact your administrator.');
//   e.status = 409;
//   throw e;
// }


// // 🔍 هل الجهاز موجود بس inactive؟
// let existingInactiveDevice = await Device.findOne({
//   tenantId: user.tenantId,
//   deviceId,
//   isActive: false
// });

// if (existingInactiveDevice) {
//   // 🔄 reuse الجهاز بدل create جديد
//   existingInactiveDevice.user = user._id;
//   existingInactiveDevice.isActive = true;
//   existingInactiveDevice.approved = isFirstDevice;
//   existingInactiveDevice.lastUsed = new Date();
//   existingInactiveDevice.userAgent = userAgent;
//   existingInactiveDevice.platform = platform;

//   await existingInactiveDevice.save();

//   return {
//     approved:    isFirstDevice,
//     isNewDevice: true,
//     message:     isFirstDevice
//       ? 'Device reactivated and approved.'
//       : 'Device re-registered. Awaiting approval.',
//   };
// }



//     device = await Device.create({
//       tenantId:          user.tenantId,
//       user:              user._id,
//       deviceId,
//       userAgent,
//       platform,
//       deviceFingerprint: browserFingerprint,
//       approved:          isFirstDevice,
//       isActive:          isFirstDevice,
//       registeredAt:      new Date(),
//       lastUsed:          new Date(),
//       approvedAt:        isFirstDevice ? new Date() : null,
//       approvedBy:        isFirstDevice ? req.user?._id : null,
//     })
//     // .catch(err => {
//     //   if (err.code === 11000) {
//     //     const e = new Error('This device is already registered to another employee. Please contact your administrator.');
//     //     e.status = 409;
//     //     throw e;
//     //   }
//     //   throw err;
//     // });

//     if (!isFirstDevice) {
//       Log.create({
//         tenantId: user.tenantId,
//         userId:   user._id,
//         action:   'newDevicePendingApproval',
//         deviceId,
//         userAgent,
//         status:   'pending',
//       }).catch(() => {});
//     }

//     return {
//       approved:    isFirstDevice,
//       isNewDevice: true,
//       message:     isFirstDevice
//         ? 'Device registered and approved automatically as your first device.'
//         : 'New device registered successfully. Please wait for administrator approval before you can check in.',
//     };
//   }

//   // ❌ disabled
//   if (!device.isActive) {
//     return {
//       approved: false,
//       status:   'disabled',
//       message:  'This device has been disabled. Please contact your administrator to re-enable it.',
//     };
//   }

//   // ❌ pending
//   if (!device.approved) {
//     return {
//       approved: false,
//       status:   'pending',
//       message:  'This device is pending administrator approval. You will be notified once it is approved.',
//     };
//   }

//   // ✅ update last used
//   device.lastUsed          = new Date();
//   device.deviceFingerprint = browserFingerprint || device.deviceFingerprint;
//   await device.save().catch(() => {});

//   return {
//     approved:    true,
//     isNewDevice: false,
//     message:     'Device verified successfully.',
//   };
// };


// /* ============================================================
//    CHECK-IN
// // ============================================================ */

// exports.checkIn = async (req, res) => {
//   const session = await mongoose.startSession();
//   const ip      = req.ip;
//   const now     = new Date();
//   const userId  = req.user?._id;

//   let createdAttendance = null;
//   let notifyUser_missingCheckout = false;

//   try {
//     const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//     if (!userId)
//       return res.status(401).json({ message: 'User not registered' });

//     if (!deviceInfo?.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });

//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });

//     // ─────────────────────────────
//     // 🟢 Fetch user + branch
//     // ─────────────────────────────
//     const [user, branch] = await Promise.all([
//       User.findOne({ _id: userId, tenantId: req.tenantId }).populate('branches'),
//       Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean(),
//     ]);

//     if (!user || !user.branches?.length)
//       return res.status(400).json({ message: 'User not found or not linked to any branch' });

//     if (!user.isActive)
//       return res.status(403).json({ message: 'Account is not activated yet' });

//     if (!branch)
//       return res.status(404).json({ message: 'Branch not found' });

//     if (!user.branches.some(b => String(b._id) === String(branchId)))
//       return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status !== 'active')
//       return res.status(403).json({ message: 'Employee is no longer active' });

//     // ─────────────────────────────
//     // 🟢 Device validation
//     // ─────────────────────────────
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);

//     if (!deviceCheck.approved) {
//       return res.status(
//         deviceCheck.status === 'disabled' ? 403 :
//         deviceCheck.status === 'pending'  ? 202 : 403
//       ).json({
//         message: deviceCheck.message,
//         deviceStatus: deviceCheck.status
//       });
//     }

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkIn', req });

//     // ─────────────────────────────
//     // 🟢 Timezone handling
//     // ─────────────────────────────
//      const tz = resolveTimezone(branch, req.tenant);

//     //const tz = req.tenantTimezone;

// const { summaryDate, queryStart} = getDayBoundaries(now, tz);


//     //const todayStart = normalizeDay(now, tz);
//    // const todayEnd   = new Date(summaryDate);
//    // todayEnd.setUTCHours(23, 59, 59, 999);

//     // ─────────────────────────────
//     // 🟢 Location validation
//     // ─────────────────────────────
//     if (accuracy > 300)
//       return res.status(400).json({ message: 'Location accuracy is too low.' });

//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = normalizeDay(p.date, tz);
//         return (!p.branchId || String(p.branchId) === String(branchId)) &&
//                pDate.getTime() === summaryDate.getTime();
//       } catch {
//         return false;
//       }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;

//     if (hasRemotePermission) {
//       isWithin = true;
//     } else if (typeof lat === 'number' && typeof lng === 'number') {
//       isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//     } else {
//       return res.status(400).json({ message: 'Location (GPS) required.' });
//     }

//     if (!isWithin && !hasRemotePermission)
//       return res.status(400).json({ message: 'You are outside the branch radius!' });

//     if (!hasRemotePermission && !isEmergencyMode && !branch.allowedIPs?.includes(ip))
//       return res.status(403).json({ message: 'Must connect to branch WiFi.' });

//     // ─────────────────────────────
//     // 🟢 Shift validation (basic safe)
//     // ─────────────────────────────
//     if (user.workStartTime && user.workEndTime) {
//       const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//       const [endHour, endMin]     = user.workEndTime.split(':').map(Number);

//       // let workStart = new Date(now);
//       // let workEnd   = new Date(now);

//       // workStart.setHours(startHour, startMin, 0, 0);
//       // workEnd.setHours(endHour, endMin, 0, 0);
// // const { queryStart } = getDayBoundaries(now, tz);

// const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);
// const workEnd   = new Date(queryStart.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

//       // if (user.isNightShift || endHour < startHour) {
//       //   if (now.getHours() < endHour) workStart.setDate(workStart.getDate() - 1);
//       //   workEnd.setDate(workEnd.getDate() + 1);
//       // }
// if (user.isNightShift && workEnd <= workStart)
//   workEnd.setUTCDate(workEnd.getUTCDate() + 1);


//       if (now > workEnd)
//         return res.status(400).json({ message: 'Cannot check in after shift end.' });
//     }

//     // ─────────────────────────────
//     // 🟢 Transaction (race-safe)
//     // ─────────────────────────────
//     await session.withTransaction(async () => {

//       const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);


//       const openAttendance = await Attendance.findOne({
//         tenantId: req.tenantId,
//         user: userId,
//           checkInTime:  { $gte: searchFrom }, // ✅ 36 ساعة بدل todayStart/todayEnd

//         // checkInTime: { $gte: todayStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true },
//       }).session(session);

//       if (openAttendance && String(openAttendance.branch) === String(branchId)) {
//         const err = new Error('Already checked in');
//         err.isDuplicateOpen = true;
//         throw err;
//       }

//       if (openAttendance && String(openAttendance.branch) !== String(branchId)) {
//         openAttendance.invalidated = true;
//         openAttendance.invalidatedAt = now;
//         openAttendance.invalidatedBy = 'system';
//         await openAttendance.save({ session });
//         notifyUser_missingCheckout = true;
//       }

//       let lateMinutes = 0;

//         if (user.workStartTime && user.workEndTime) {
//     const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//     const [endHour, endMin]     = user.workEndTime.split(':').map(Number);

//     // const { queryStart } = getDayBoundaries(now, tz);
//     const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);
//     let   workEnd   = new Date(queryStart.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

//     if (user.isNightShift && workEnd <= workStart)
//       workEnd.setUTCDate(workEnd.getUTCDate() + 1);

//     // ✅ مش بعد نهاية الشفت
//     const isAfterShift = now >= workEnd;

//     if (!isAfterShift)
//       lateMinutes = now > workStart ? Math.floor((now - workStart) / 60000) : 0;
//   }

//       const attendance = new Attendance({
//         tenantId: req.tenantId,
//         user: userId,
//         branch: branch._id,
//         checkInTime: now,
//         lateMinutes,
//         locationIn: (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
//         outOfLocation: !isWithin && !hasRemotePermission,
//         deviceId: deviceInfo.deviceId,
//         ipAddress: ip,
//         isRemoteCheckin: Boolean(hasRemotePermission),
//         workMode: hasRemotePermission ? 'REMOTE' : 'ONSITE',
//       });

//       await attendance.save({ session });
//       createdAttendance = attendance;
//     });



//     //email notification for missing checkout
//     if (notifyUser_missingCheckout) {
//   sendAlert(
//     user.email,
//     'Missing Check-out Detected',
//     `You checked in at another branch without checking out from the previous one.`,
//     false,
//     req.tenantId
//   ).catch(() => {});
// }

//     // ─────────────────────────────
//     // 🟢 Post-processing
//     // ─────────────────────────────
    
//     if (createdAttendance) {
//       await recalculateDayForUser(userId, req.tenantId, createdAttendance.checkInTime ,tz);

// await scheduleCheckoutReminder(createdAttendance._id, userId);

//       await _invalidateUserCache(
//         userId,
//         _localDateStr(createdAttendance.checkInTime, tz),
//         req.tenantId
//       );
//     }

//     return res.json({
//       message: 'Check-in recorded successfully',
//       attendance: createdAttendance,
//        lateMinutes: createdAttendance?.lateMinutes || 0,
//     });

//   } catch (err) {
//     console.error('Error in check-in:', err);

//     if (err?.isDuplicateOpen)
//       return res.status(409).json({ message: err.message });

//    return res.status(err.status || 500).json({
//   message: err.message || 'Check-in failed'
// });

//   } finally {
//     await session.endSession();
//   }
// };

// /* ============================================================
//    CHECK-OUT
// ============================================================ */


// exports.checkOut = async (req, res) => {
//   const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId = req.user._id;
//   const ip     = req.ip;

//   try {
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });

//     if (!deviceInfo?.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });

//     // ─────────────────────────────
//     // 🟢 get user (night shift)
//     // ─────────────────────────────
//     // const userForShift = await User.findOne({
//     //   _id: userId,
//     //   tenantId: req.tenantId
//     // }).select('isNightShift').lean();

//     // ─────────────────────────────
//     // 🟢 get branch + timezone
//     // ─────────────────────────────
//     const branch = await Branch.findOne({
//       _id: branchId,
//       tenantId: req.tenantId
//     }).lean();

//     if (!branch)
//       return res.status(404).json({ message: 'Branch not found' });

//      const tz = resolveTimezone(branch, req.tenant);
//      //const tz = req.tenantTimezone;
//     // ─────────────────────────────
//     // 🟢 day boundaries
//     // ─────────────────────────────
//     // const todayStart = normalizeDay(new Date(), tz);

//     // const todayEnd = new Date(todayStart);
//     // todayEnd.setUTCHours(23, 59, 59, 999);

//     const { summaryDate, queryStart, queryEnd } = getDayBoundaries(new Date(), tz);

//     // const searchStart = userForShift?.isNightShift
//     //   ? new Date(todayStart.getTime() - 24 * 60 * 60 * 1000)
//     //   : todayStart;
// // ✅ بعد — 36 ساعة safety net
// const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

//     // ─────────────────────────────
//     // 🟢 get user + open attendance
//     // ─────────────────────────────
//     const [user, attendance] = await Promise.all([
//       User.findOne({ _id: userId, tenantId: req.tenantId }).populate('branches'),
//       Attendance.findOne({
//         tenantId: req.tenantId,
//         user: userId,
//         branch: branch._id,
//           checkInTime:  { $gte: searchFrom },

//         // checkInTime: { $gte: searchStart, $lte: todayEnd },
//         checkOutTime: { $exists: false },
//         invalidated: { $ne: true },
//       }),
//     ]);

//     if (!user || !user.branches?.length)
//       return res.status(400).json({ message: 'User or branches not found' });

//     if (!attendance)
//       return res.status(400).json({ message: 'No open attendance record today for this branch' });

//     // ─────────────────────────────
//     // 🟢 accuracy check
//     // ─────────────────────────────
//     if (accuracy > 300) {
//       Log.create({
//         tenantId: req.tenantId,
//         userId,
//         action: 'checkOut',
//         ip,
//         lat,
//         lng,
//         accuracy,
//         branchId,
//         status: 'failed',
//         reason: 'Location accuracy too low'
//       }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low.' });
//     }

//     if (!user.branches.some(b => b._id.toString() === branchId))
//       return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });

//     // ─────────────────────────────
//     // 🟢 device check (PRO handling)
//     // ─────────────────────────────
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);

//     if (!deviceCheck.approved) {
//       return res.status(
//         deviceCheck.status === 'disabled' ? 403 :
//         deviceCheck.status === 'pending'  ? 202 : 403
//       ).json({
//         message: deviceCheck.message,
//         deviceStatus: deviceCheck.status
//       });
//     }

//     await handleBiometricsOnCheck({
//       user,
//       biometricVerified,
//       type: 'checkOut',
//       req
//     });

//     // ─────────────────────────────
//     // 🟢 remote permission
//     // ─────────────────────────────
//     const hasRemotePermission = (user.remotePermissions || []).some(p => {
//       try {
//         const pDate = normalizeDay(p.date, tz);
//         return (!p.branchId || String(p.branchId) === String(branchId)) &&
//               //  pDate.getTime() === todayStart.getTime();
//              // pDate.getTime() === summaryDate.getTime()
//               pDate?.getTime() === summaryDate.getTime();
//           ;
//       } catch {
//         return false;
//       }
//     });

//     const isEmergencyMode = !!branch.allowRemoteCheckin;

//     let isWithin = false;

//     if (hasRemotePermission) {
//       isWithin = true;
//     } else if (typeof lat === 'number' && typeof lng === 'number') {
//       isWithin = isWithinRadius(
//         { lat, lng },
//         branch.location,
//         branch.radius,
//         accuracy
//       );
//     } else {
//       Log.create({
//         tenantId: req.tenantId,
//         userId,
//         action: 'checkOut',
//         ip,
//         lat,
//         lng,
//         deviceId: deviceInfo.deviceId,
//         branchId,
//         status: 'failed',
//         reason: 'Cannot verify location'
//       }).catch(() => {});
//       return res.status(400).json({ message: 'Location (GPS) activation required.' });
//     }

//     if (!isWithin && !hasRemotePermission) {
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     }

//     if (!hasRemotePermission && !isEmergencyMode) {
//       if (!branch.allowedIPs?.includes(ip)) {
//         return res.status(403).json({ message: 'Must connect to registered branch WiFi.' });
//       }
//     }

//     // ─────────────────────────────
//     // 🟢 duration + early leave
//     // ─────────────────────────────
//     const now             = new Date();
//     const durationMs      = now - new Date(attendance.checkInTime);
//     const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

//     let earlyLeaveMinutes = 0;

//     if (user.workEndTime && user.workStartTime) {
//       const checkInDate  = new Date(attendance.checkInTime);


//       // const weekdayName  = checkInDate.toLocaleDateString('en-US', { weekday: 'long' });
// const { queryStart } = getDayBoundaries(new Date(attendance.checkInTime), tz);



// // const weekdayName = new Date(attendance.checkInTime)
// //   .toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' }); // checkInTime UTC


// // ✅ استخدم timezone الفرع
// const weekdayName = new Date(attendance.checkInTime)
//   .toLocaleString('en-US', { weekday: 'long', timeZone: tz });

//       const isWorkingDay = user.workingDaysNames?.includes(weekdayName);

//       if (isWorkingDay) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour,   endMin]   = user.workEndTime.split(':').map(Number);

//         // let workStart = new Date(checkInDate);
//         // let workEnd   = new Date(checkInDate);

//         // workStart.setHours(startHour, startMin, 0, 0);
//         // workEnd.setHours(endHour, endMin, 0, 0);

//         // if (endHour < startHour || user.isNightShift)
//         //   workEnd.setDate(workEnd.getDate() + 1);

// const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);
// const workEnd   = new Date(queryStart.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);
// if (endHour < startHour || user.isNightShift)
//   workEnd.setUTCDate(workEnd.getUTCDate() + 1);


//         if (now > workStart && now < workEnd)
//           earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
//       }
//     }

//     // ─────────────────────────────
//     // 🟢 save attendance
//     // ─────────────────────────────
//     attendance.checkOutTime      = now;
//     attendance.durationMinutes   = durationMinutes;
//     attendance.locationOut       = (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : attendance.locationOut;
//     attendance.outOfLocation     = !isWithin && !hasRemotePermission;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout  = Boolean(hasRemotePermission);

//     if (hasRemotePermission) attendance.workMode = 'REMOTE';

//     const dateStr = _localDateStr(attendance.checkInTime, tz);

//     await Promise.all([
//       attendance.save(),
//       User.updateOne(
//         { _id: userId, tenantId: req.tenantId },
//         {
//           $set: { 'stats.lastCheckOut': now },
//           $inc: { 'stats.totalEarlyLeaves': earlyLeaveMinutes || 0 }
//         }
//       ),
//     ]);

//     // ─────────────────────────────
//     // 🟢 recalc + cache
//     // ─────────────────────────────
//     await recalculateDayForUser(userId, req.tenantId, attendance.checkInTime ,tz);
//     await _invalidateUserCache(userId, dateStr, req.tenantId);

//     // ─────────────────────────────
//     // 🟢 success
//     // ─────────────────────────────
//     return res.json({
//       message: 'Check-out recorded successfully',

//       attendance,
//       durationMinutes,
//       outOfLocation: attendance.outOfLocation,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null,
    
//     });

//   } catch (err) {
//     console.error('Error in check-out:', err);

//     Log.create({
//       tenantId: req.tenantId,
//       userId,
//       action: 'checkOut',
//       ip: req.ip,
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});

//    return res.status(err.status || 500).json({
//   message: err.message || 'Check-out failed' });
//   }
// };

// /* ============================================================
//    RECORD UNPAID ABSENCE
// ============================================================ */
// exports.recordUnpaidAbsence = async (req, res) => {
//   const { lat, lng, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId     = req.user._id;
//   const ip         = req.ip;
//   const session    = await mongoose.startSession();
//   // const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
//   // ✅ بعد — جيب الـ branch timezone بعد ما تجيب الـ branch
//     const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean();
// const tz = branch ? resolveTimezone(branch, req.tenant) : req.tenantTimezone; // ✅ fallback

// //const tz = req.tenantTimezone;

// const { summaryDate, queryStart, queryEnd } = getDayBoundaries(new Date(), tz);

//   //  const todayStart = normalizeDay(new Date(), tz);
//   //   const todayEnd   = new Date(todayStart);
//   //      todayEnd.setUTCHours(23, 59, 59, 999);


//      try {
//     await session.withTransaction(async () => {
//       const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).session(session);
//       if (!user) throw new Error('User not found');
//       if (!user.allowRemoteAbsence) throw Object.assign(new Error('You are not authorized to record absence'), { status: 403 });

//       const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).session(session);


//       if (!branch || !user.branches.some(b => b._id.toString() === branchId))
//         throw Object.assign(new Error('Invalid branch'), { status: 400 });
//       if (!deviceInfo?.deviceId) throw Object.assign(new Error('Device information is required'), { status: 400 });

//       const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//       if (!deviceCheck.approved) throw Object.assign(new Error('Device not approved'), { status: 403 });

//       await handleBiometricsOnCheck({ user, biometricVerified, type: 'recordUnpaidAbsence', req });

//       // const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
//       const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

//       const existing = await Attendance.findOne({ tenantId: req.tenantId,
//          user: userId,
//           branch: branchId,
//           //  checkInTime: { $gte: todayStart, $lte: todayEnd }
//             checkInTime: { $gte: searchFrom },
//   invalidated: { $ne: true }

          
//           }).session(session);
//       if (existing) throw Object.assign(new Error('A status has already been recorded for this day'), { status: 400 });

//       const attendance = await Attendance.create([{
//         tenantId: req.tenantId, user: userId, branch: branchId,
//         // checkInTime: todayStart,
//         checkInTime: summaryDate,
//         locationIn: { lat, lng }, dayStatus: 'absent',
//         deviceFingerprint: deviceInfo.browserFingerprint, deviceId: deviceInfo.deviceId,
//         deviceInfo: { userAgent: deviceInfo.userAgent, platform: deviceInfo.platform, browserFingerprint: deviceInfo.browserFingerprint },
//         ipAddress: ip, isRemoteCheckin: true, notes: 'Self-reported unpaid absence',
//         metadata: { selfReported: true, intendedDecision: 'LEAVE_UNPAID' },
//       }], { session });

//       await Log.create([{ tenantId: req.tenantId, userId, action: 'recordAbsence', branchId, ip, status: 'success', reason: 'User reported unpaid absence', metadata: { attendanceId: attendance[0]._id } }], { session });
//       res.__attendance = attendance[0];
//     });

//     //await recalculateDayForUser(userId, req.tenantId, todayStart,tz);
    
//     await recalculateDayForUser(userId, req.tenantId, summaryDate, tz);

//     await _invalidateUserCache(
//     userId,
//      //_localDateStr(todayStart, tz),
//      _localDateStr(summaryDate, tz),
//       req.tenantId
//       );

//     return res.json({ message: 'Absence recorded for today', attendance: res.__attendance });

//    } catch (err) {
//     console.error('recordUnpaidAbsence error:', err);
//     if (err.status) return res.status(err.status).json({ message: err.message });
//     return res.status(500).json({ message: 'Failed to record absence' });
//     } finally {
//     session.endSession();
//   }
// };


// /* ============================================================
//    TOGGLE EMERGENCY
// ============================================================ */
// exports.toggleEmergency = async (req, res) => {
//   const { branchId, allowRemote } = req.body;
//   try {
//     if (!branchId) {
//       if (!scopeGuard.isGlobalAdmin(req.user)) return res.status(403).json({ message: 'Only global admin can toggle all branches' });
//       await Branch.updateMany({ tenantId: req.tenantId }, { allowRemoteCheckin: allowRemote });
//       return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for ALL branches` });
//     }
//     if (!await scopeGuard.canAccessBranch(req.user, branchId)) return res.status(403).json({ message: 'Branch outside your scope' });
//     const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId });
//     if (!branch) return res.status(404).json({ message: 'Branch not found' });
//     branch.allowRemoteCheckin = allowRemote;
//     await branch.save();
//     return res.json({ message: `Emergency mode ${allowRemote ? 'enabled' : 'disabled'} for branch ${branch.name}` });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to toggle emergency mode' });
//   }
// };


// /* ============================================================
//    GET USER ATTENDANCE
// ============================================================ */
// exports.getUserAttendance = async (req, res) => {
//       try {
//     const userId  = req.params.id;
//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Not allowed' });
//     if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

//     let { page = 1, limit = 20, status, invalidated, branchId, absenceType, from, to, period, date } = req.query;
//     page = Number(page) || 1; limit = Number(limit) || 20;

//     const query = { tenantId: req.tenantId, user: userId };

//     if (invalidated === 'true')       query.invalidated = true;
//     else if (invalidated === 'false') query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     if (status) { const statuses = status.split(',').map(s => s.trim()).filter(Boolean); if (statuses.length) query.dayStatus = { $in: statuses }; }
//     if (branchId && branchId !== 'all') query.branch = branchId;
//     if (absenceType)                    query.absenceType = absenceType;

//     // let startDate = null,
//     //  endDate = null;
//     // if (from || to) {
//     //   if (from) { startDate = new Date(from); 
        
//     //     startDate.setHours(0, 0, 0, 0); }
//     //   if (to)   { endDate   = new Date(to);   
        
//     //     endDate.setHours(23, 59, 59, 999);
      
//     //   }
   
//     // } else if (period && date) {
//     //   const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//     //   if (period === 'week') {
//     //     const diffToMonday = (ref.getDay() + 6) % 7;
//     //     startDate = new Date(ref); startDate.setDate(ref.getDate() - diffToMonday); startDate.setHours(0,0,0,0);
//     //     endDate   = new Date(startDate); endDate.setDate(startDate.getDate() + 6); endDate.setHours(23,59,59,999);
//     //   } else if (period === 'month') {
//     //     startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//     //     endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//     //   }
//     // }


//     const user = await User.findById(userId).select('branches').lean();

// // const branch = user?.branches?.[0]
// //   ? await Branch.findById(user.branches[0]).select('timezone').lean()
// //   : null;

// // const tz = resolveTimezone(branch, req.tenant);

// const tz = req.tenantTimezone;

// const { startDate, endDate } = buildDateRange(
//   { from, to, period, date },
//   tz // ✅
// );
// //     const { startDate, endDate } = buildDateRange(
// //   { from, to, period, date },
// //   req.tenantTimezone
// //  );

// if (startDate || endDate) {
//   query.checkInTime = {};
//   if (startDate) query.checkInTime.$gte = startDate;

//   // if (endDate) {
//   //   const nextDay = new Date(endDate);
//   //   nextDay.setUTCDate(nextDay.getUTCDate() + 1);
//   //   query.checkInTime.$lt = nextDay; // ✅
//   // }
//   if (endDate) {
//   query.checkInTime.$lt = new Date(endDate.getTime() + 24 * 60 * 60 * 1000);
// }

// }


//     // if (startDate || endDate) {
//     //   query.checkInTime = {};
//     //   if (startDate) query.checkInTime.$gte = startDate;
//     //   if (endDate)   query.checkInTime.$lte = endDate;
//     // }

//     const skip = (page - 1) * limit;
//     const [records, total] = await Promise.all([
//       Attendance.find(query).populate('branch', 'name timezone').sort({ checkInTime: -1 }).skip(skip).limit(limit).lean(),
//       Attendance.countDocuments(query),
//     ]);

//     return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getUserAttendance:', error);
//     res.status(500).json({ message: 'Failed to fetch attendance records' });
//   }
// };


// /* ============================================================
//    GET CURRENT ATTENDANCE BY BRANCH
// ============================================================ */
// exports.getCurrentAttendanceByBranch = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId)) return res.status(400).json({ message: 'Invalid branchId' });

//     if (req.scopeFilter?.branch) {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId)) return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     let { page = 1, limit = 10 } = req.query;
//     page = Number(page); limit = Number(limit);
//     const skip       = (page - 1) * limit;
//     // const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
//     // const endOfDay   = new Date(); endOfDay.setHours(23, 59, 59, 999);
// const branchDoc  = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })
//   .select('timezone').lean();
// const tz  = resolveTimezone(branchDoc, req.tenant);
// //const tz = req.tenantTimezone;

// // const startOfDay = normalizeDay(new Date(), tz);
// // const endOfDay   = new Date(startOfDay);
// // endOfDay.setUTCHours(23, 59, 59, 999);
// // const nextDayStart = new Date(startOfDay);
// // nextDayStart.setUTCDate(nextDayStart.getUTCDate() + 1);

// const { summaryDate, queryStart, queryEnd } = getDayBoundaries(new Date(), tz);

//     const query = {
//       tenantId: req.tenantId, branch: branchId,
//      // checkInTime: { $gte: startOfDay, $lte: endOfDay },
//      checkInTime: {
//   $gte: queryStart,
//   $lt: queryEnd
// }
// ,
//   //       checkInTime: {
//   //   $gte: startOfDay,
//   //   $lt: nextDayStart
//   // },

//       checkOutTime: { $exists: false },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
//     };

//     const [records, total] = await Promise.all([
//       Attendance.find(query).populate({ path: 'user', select: 'name email departments', populate: { path: 'departments', select: 'name' } }).sort({ checkInTime: 1 }).skip(skip).limit(limit).lean(),
//       Attendance.countDocuments(query),
//     ]);

//     return res.json({ branchId,
//      //  date: startOfDay.toISOString().slice(0, 10), 
//        date: summaryDate.toISOString().slice(0, 10),
//        page, limit, total, pages: Math.ceil(total / limit), data: records });
//   } catch (error) {
//     console.error('Error in getCurrentAttendanceByBranch:', error);
//     return res.status(500).json({ message: 'Failed to fetch current attendance' });
//   }
// };


// /* ============================================================
//    GET ATTENDANCE REPORTS
// ============================================================ */
// exports.getAttendanceReports = async (req, res) => {
//   try {
//     const { branchId } = req.params;
//     const {  userId } = req.query;
// const { startDate, endDate } = buildDateRange(req.query, req.tenantTimezone);

//     if (req.scopeFilter?.branch && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId)) return res.status(403).json({ message: 'Branch outside your scope' });
//     }

//     const query = { tenantId: req.tenantId };
//     if (branchId !== 'all') query.branch = branchId;
//     if (userId)             query.user   = userId;


//     // if (startDate && endDate) query.checkInTime = { $gte: new Date(startDate), $lte: new Date(endDate) };


// if (startDate || endDate) {
//   query.checkInTime = {};
//   if (startDate) query.checkInTime.$gte = startDate;
//   if (endDate) query.checkInTime.$lt = endDate;
// }

//     if (!req.query.includeInvalid) query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//     const records = await Attendance.find(query).populate('user', 'name email').populate('branch', 'name timezone').sort({ checkInTime: -1 }).limit(1000).lean();
//     res.json(records);
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch attendance reports' });
//   }
// };


// /* ============================================================
//    GET SECURITY LOGS
// ============================================================ */
// exports.getSecurityLogs = async (req, res) => {
//   try {
//     const { page = 1, limit = 100, securityLevel, status } = req.query;

//     const query = { tenantId: req.tenantId };
//     if (securityLevel) query.securityLevel = securityLevel;
//     if (status)        query.status        = status;

//     const [logs, total] = await Promise.all([
//       Log.find(query).populate('userId', 'name email').populate('branchId', 'name').sort({ timestamp: -1 }).limit(limit * 1).skip((page - 1) * limit).lean(),
//       Log.countDocuments(query),
//     ]);

//     res.json({ logs, currentPage: page, totalPages: Math.ceil(total / limit), totalLogs: total });
//   } catch (error) {
//     res.status(500).json({ message: 'Failed to fetch security logs' });
//   }
// };


// /* ============================================================
//    ADMIN UPDATE ATTENDANCE
// ============================================================ */
// exports.adminUpdateAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
//   let targetUserId = null, targetDate = null;

//   try {
//     const { id }     = req.params;
//     const rawUpdates = req.body || {};
//     const ALLOWED_FIELDS = ['checkInTime', 'checkOutTime', 'notes', 'branch', 'locationIn', 'locationOut', 'deviceInfo', 'invalidated', 'invalidatedReason'];
//     const updates = {};
//     for (const key of ALLOWED_FIELDS)
//       if (Object.prototype.hasOwnProperty.call(rawUpdates, key)) updates[key] = rawUpdates[key];

//     let recalculatedSummary = null;

//     await session.withTransaction(async () => {
//       const attendance = await Attendance.findOne({ _id: id, tenantId: req.tenantId }).populate('user').session(session);
//       if (!attendance) { const err = new Error('Attendance record not found'); err.status = 404; throw err; }

//       const user = attendance.user;
//       if (!user) throw new Error('Related user not found');
//       if (!await scopeGuard.canAccessScopedResource(req.user, attendance)) { const err = new Error('Not allowed'); err.status = 403; throw err; }

//       targetUserId = user._id;
//       const before = { checkInTime: attendance.checkInTime, checkOutTime: attendance.checkOutTime, branch: attendance.branch, invalidated: attendance.invalidated, lateMinutes: attendance.lateMinutes || 0, earlyLeaveMinutes: attendance.earlyLeaveMinutes || 0 };

//       if (updates.checkInTime)  { const d = new Date(updates.checkInTime);  if (isNaN(d.getTime())) throw new Error('Invalid checkInTime');  attendance.checkInTime  = d; }
//       if (updates.checkOutTime) { const d = new Date(updates.checkOutTime); if (isNaN(d.getTime())) throw new Error('Invalid checkOutTime'); attendance.checkOutTime = d; }
//       if (updates.branch) {
//         if (!user.branches.some(b => String(b._id) === String(updates.branch))) throw new Error('User is not assigned to this branch');
//         attendance.branch = updates.branch;
//       }
//       if (updates.locationIn)  attendance.locationIn  = updates.locationIn;
//       if (updates.locationOut) attendance.locationOut = updates.locationOut;
//       if (updates.deviceInfo)  attendance.deviceInfo  = updates.deviceInfo;
//       if (updates.notes !== undefined) attendance.notes = updates.notes;

//       if (typeof updates.invalidated === 'boolean') {
//         attendance.invalidated = updates.invalidated;
//         if (updates.invalidated) {
//           attendance.invalidatedAt     = attendance.invalidatedAt || new Date();
//           attendance.invalidatedReason = updates.invalidatedReason || attendance.invalidatedReason;
//         } else {
//           attendance.invalidatedAt = null; attendance.invalidatedBy = null; attendance.invalidatedReason = null;
//         }
//       }

//       if (attendance.checkInTime && attendance.checkOutTime)
//         attendance.durationMinutes = Math.max(0, Math.floor((new Date(attendance.checkOutTime) - new Date(attendance.checkInTime)) / 60000));
//       else attendance.durationMinutes = undefined;

//       await attendance.save({ session });
//       if (!attendance.checkInTime && !attendance.checkOutTime) throw new Error('Cannot determine day for recalculation');

//       // const baseDate = normalizeDay(attendance.checkInTime || attendance.checkOutTime);
//       // ✅ بعد — جيب timezone الـ branch
// const attBranch = await Branch.findOne({ _id: attendance.branch, tenantId: req.tenantId })
//   .select('timezone').lean();
// const tz  = resolveTimezone(attBranch, req.tenant);


// //const tz = req.tenantTimezone;


// // const baseDate = normalizeDay(
// //   attendance.checkInTime || attendance.checkOutTime,
// //   tz
// // );

// const { summaryDate } = getDayBoundaries(
//   attendance.checkInTime || attendance.checkOutTime,
//   tz
// );

// const baseDate = summaryDate;

//       // const d = new Date(attendance.checkInTime || attendance.checkOutTime);
//       // targetDate = [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
// targetDate = _localDateStr(
//   attendance.checkInTime || attendance.checkOutTime,
//   tz
// );
//       if (!attendance.metadata?.overriddenByLeave)
//         recalculatedSummary = await recalculateDayForUser(user._id, req.tenantId, baseDate,tz, session);

//       await Log.create([{ tenantId: req.tenantId, userId: req.user._id, action: 'adminEditAttendance', status: 'success', metadata: { attendanceId: attendance._id, before, after: attendance, daySummary: recalculatedSummary } }], { session });
//     });

//     if (targetUserId) {
//       const agg = await Attendance.aggregate([
//         { $match: { tenantId: req.tenantId, user: targetUserId, $or: [{ invalidated: { $exists: false } }, { invalidated: false }] } },
//         { $group: { _id: null, totalLate: { $sum: { $ifNull: ['$lateMinutes', 0] } }, totalEarly: { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } }, totalTransit: { $sum: { $ifNull: ['$transitDeductionMinutes', 0] } } } },
//       ]);
//       const stats   = agg[0] || {};
//       const userDoc = await User.findOne({ _id: targetUserId, tenantId: req.tenantId });
//       if (userDoc) {
//         userDoc.stats = userDoc.stats || {};
//         userDoc.stats.totalLateMinutes             = stats.totalLate    || 0;
//         userDoc.stats.totalEarlyLeaves             = stats.totalEarly   || 0;
//         userDoc.stats.totalTransitDeductionMinutes = stats.totalTransit || 0;
//         await userDoc.save();
//       }
//     }

//     if (targetUserId) await _invalidateUserCache(targetUserId, targetDate, req.tenantId);

//     const updated = await Attendance.findOne({ _id: id, tenantId: req.tenantId }).populate('user')
// .populate('branch', 'name timezone');
//     return res.json({ message: 'Attendance updated and day recalculated', attendance: updated });

//   } catch (err) {
//     console.error('adminUpdateAttendance error:', err);
//     return res.status(err.status || 500).json({ message: 'Failed to update attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// /* ============================================================
//    GET MONTHLY / YEARLY ABSENCE
// ============================================================ */


// exports.getMonthlyAbsence = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     // if (!await scopeGuard.canAccessUser(req.user, userId))
//     const isSelf = String(req.user._id) === String(userId);
// const isGlobalAdmin = req.user.role === 'admin' && req.user.adminScope?.type === 'GLOBAL';

// if (!isSelf && !isGlobalAdmin && !await scopeGuard.canAccessUserOrSelf(req.user, userId)) {
//   return res.status(403).json({ message: 'User outside your scope' });
// }

//       //return res.status(403).json({ message: 'User outside your scope' });

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     const y = Number(year);
//     const m = Number(month) - 1;

//    // const tz = req.tenantTimezone;
// const user = await User.findById(userId).select('branches').lean();

// //  const branch = user?.branches?.[0]
// //   ? await Branch.findById(user.branches[0]).select('timezone').lean()
// //   : null;

// // const tz = resolveTimezone(branch, req.tenant);

// const tz = req.tenantTimezone;

//     //const start = normalizeDay(new Date(y, m, 1), tz);

//     const { summaryDate: start } = getDayBoundaries(new Date(y, m, 1), tz);

//     // const end = new Date(start);
//     //  const end = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));

//     // end.setUTCMonth(end.getUTCMonth() + 1);
//     // end.setUTCHours(23, 59, 59, 999);
// const end = new Date(start);
// end.setUTCMonth(end.getUTCMonth() + 1);
// end.setUTCMilliseconds(-1);

//  //end.setUTCHours(23, 59, 59, 999);

//     const days = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user: userId,
//       date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).sort({ date: 1 }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId,
//       year: y,
//       month: m + 1,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays: unpaidLeaveDays.length,
//         totalDeductedDays: absentWithoutPermission.length + unpaidLeaveDays.length
//       },
//       days: days.map(d => ({
//         date: formatDate(d.date, tz),
//         dayStatus: d.dayStatus,
//         absenceType: d.decisionType === 'ABSENT_NO_PERMISSION'
//           ? 'without_permission'
//           : 'approved_unpaid_leave',
//         absenceSnapshot: d.absenceSnapshot || null,
//         adminOverride: d.adminOverride || null,
//         adminNotes: d.adminNotes || []
//       }))
//     });

//   } catch (err) {
//     console.error('getMonthlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load monthly absence' });
//   }
// };


// exports.getYearlyAbsence = async (req, res) => {
//   try {
//     const { userId, year } = req.query;

//     // if (!await scopeGuard.canAccessUser(req.user, userId))
//     const isSelf = String(req.user._id) === String(userId);
// const isGlobalAdmin = req.user.role === 'admin' && req.user.adminScope?.type === 'GLOBAL';

// if (!isSelf && !isGlobalAdmin && !await scopeGuard.canAccessUserOrSelf(req.user, userId)) {
//   return res.status(403).json({ message: 'User outside your scope' });
// }

//      // return res.status(403).json({ message: 'User outside your scope' });

//     if (!userId || !year)
//       return res.status(400).json({ message: 'userId and year are required' });

//     const y  = Number(year);
//     //const tz = req.tenantTimezone;

//     const user = await User.findById(userId).select('branches').lean();

// // const branch = user?.branches?.[0]
// //   ? await Branch.findById(user.branches[0]).select('timezone').lean()
// //   : null;

// // const tz = resolveTimezone(branch, req.tenant);
// const tz = req.tenantTimezone;

// const { summaryDate: start } = getDayBoundaries(new Date(y, 0, 1), tz);
//    // const start = normalizeDay(new Date(y, 0, 1), tz);   // أول يناير
// const end = new Date(start);
// end.setUTCFullYear(end.getUTCFullYear() + 1);
// end.setUTCMilliseconds(-1);                   // ✅ نهاية اليوم
//     const days = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user: userId,
//       date: { $gte: start, $lte: end },
//       decisionType: { $in: ['ABSENT_NO_PERMISSION', 'LEAVE_UNPAID'] }
//     }).lean();

//     const absentWithoutPermission = days.filter(d => d.decisionType === 'ABSENT_NO_PERMISSION');
//     const unpaidLeaveDays         = days.filter(d => d.decisionType === 'LEAVE_UNPAID');

//     return res.json({
//       userId,
//       year: y,
//       summary: {
//         absentWithoutPermissionDays: absentWithoutPermission.length,
//         unpaidLeaveDays: unpaidLeaveDays.length,
//         totalDeductedDays: absentWithoutPermission.length + unpaidLeaveDays.length
//       }
//     });

//   } catch (err) {
//     console.error('getYearlyAbsence error:', err);
//     return res.status(500).json({ message: 'Failed to load yearly absence' });
//   }
// };

// /* ============================================================
//    OVERRIDE DAY DECISION
// ============================================================ */
// exports.overrideDayDecision = async (req, res) => {




//   const adminId       = req.user._id;
//   const { summaryId } = req.params;
//   const { decision, reason } = req.body;

//   const summary = await DailyAttendanceSummary.findOne({ _id: summaryId, tenantId: req.tenantId });
//   if (!summary) return res.status(404).json({ message: 'Day summary not found' });

//       const branch = await Branch.findOne({
//   _id: summary.branch,
//   tenantId: req.tenantId
// }).select('timezone').lean();

// const tz = resolveTimezone(branch, req.tenant);


//   if (!await scopeGuard.canAccessScopedResource(req.user, { user: summary.user }))
//     return res.status(403).json({ message: 'User outside your scope' });

//   if (summary.payrollLocked)
//     return res.status(400).json({ message: 'Payroll already approved for this period' });

//   summary.adminOverride = { applied: true, decision, decidedBy: adminId, decidedAt: new Date(), reason };

//   if (decision === 'count_as_working') {
//     summary.decisionType            = 'WORKING_DAY';
//     summary.dayStatus               = 'working';
//     summary.absenceSnapshot         = null;
//     summary.attendedWhileNotWorking = false;
//     summary.hasConflict             = false;
//   }
//   if (decision === 'keep_leave') summary.hasConflict = false;

//   await summary.save();

//   try {
//     // ✅ tenantId ممرر لـ applyAdminOverrideEffects
//     await applyAdminOverrideEffects(summary, decision, req.tenantId);


//     await recalculateDayForUser(summary.user, req.tenantId, summary.date,tz);
//   } catch (e) {
//     return res.status(500).json({ message: 'Decision saved but recalculation failed' });
//   }


// //const tz = req.tenantTimezone;

// const dateStr = _localDateStr(summary.date, tz);
//   // ✅ tenantId ممرر للـ cache invalidation
//   await _invalidateUserCache(summary.user, dateStr, req.tenantId);

//   Log.create({ tenantId: req.tenantId, userId: adminId, action: 'adminOverrideDay', metadata: { employee: summary.user, date: summary.date, decision, reason } }).catch(() => {});

//   res.json({ message: 'Decision applied', summary });
// };

























//-----------------------------tz2--------------------------------------------------------------



/* ============================================================
   controllers/attendanceController.js
   ✅ tenantId في كل query + cacheKeys + applyAdminOverrideEffects
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const { scheduleCheckoutReminder } = require('../jobs/cronJobs');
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

const cache                           = require('../services/cacheService');
const cacheKeys                       = require('../services/cacheKeys');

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

      await   DeviceNotificationService.sendPendingApproval({
    tenantId: user.tenantId,
    employee: user,
    branchName: branch?.name,
    //device,
    deviceName: platform,

    deviceId,
 
    registeredAt: device.registeredAt,
  });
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


/* ============================================================
   CHECK-IN
============================================================ */

// exports.checkIn = async (req, res) => {
//   const session = await mongoose.startSession();
//   const ip      = req.ip;
//   const now     = new Date();
//   const userId  = req.user?._id;

//   let createdAttendance          = null;
//   let notifyUser_missingCheckout = false;

//   try {
//     const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;

//     console.log(`[CheckIn] Attempt - User: ${userId}, Branch: ${branchId}, Time: ${now}`);

//     if (!userId)
//       return res.status(401).json({ message: 'User not registered' });
//     if (!deviceInfo?.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });

//     const [user, branch] = await Promise.all([
//       User.findOne({ _id: userId, tenantId: req.tenantId }).populate('branches'),
//       Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean(),
//     ]);

//     if (!user || !user.branches?.length)
//       return res.status(400).json({ message: 'User not found or not linked to any branch' });
//     if (!user.isActive)
//       return res.status(403).json({ message: 'Account is not activated yet' });
//     if (!branch)
//       return res.status(404).json({ message: 'Branch not found' });
//     if (!user.branches.some(b => String(b._id) === String(branchId)))
//       return res.status(400).json({ message: 'Invalid branch or employee not assigned to this branch' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status !== 'active')
//       return res.status(403).json({ message: 'Employee is no longer active' });

//     // ─────────────────────────────
//     // Device validation
//     // ─────────────────────────────
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved) {
//       return res.status(
//         deviceCheck.status === 'disabled' ? 403 :
//         deviceCheck.status === 'pending'  ? 202 : 403
//       ).json({ message: deviceCheck.message, deviceStatus: deviceCheck.status });
//     }

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkIn', req });

//     // ─────────────────────────────
//     // Timezone handling — Fixed & Safe
//     // ─────────────────────────────
//     let tz = resolveTimezone(branch, req.tenant);
//  if (!tz) {
//   tz = branch?.timezone || req.tenant?.timezone || 'UTC';
// }

//     const { summaryDate, queryStart } = getDayBoundaries(now, tz);

//     console.log(`[CheckIn] TZ: ${tz} | queryStart: ${queryStart.toISOString()} | Now Local: ${now.toLocaleString('en-US', { timeZone: tz })}`);

//     // ─────────────────────────────
//     // Location validation
//     // ─────────────────────────────
//     if (accuracy > 300)
//       return res.status(400).json({ message: 'Location accuracy is too low.' });

//     // const hasRemotePermission = (user.remotePermissions || []).some(p => {
//     //   try {
//     //     const pDate = normalizeDay(p.date, tz);
//     //     return (!p.branchId || String(p.branchId) === String(branchId)) &&
//     //            pDate.getTime() === summaryDate.getTime();
//     //   } catch { return false; }
//     // });
    
// const permissions = await RemotePermission.find({
//   tenantId: req.tenantId,
//   user: userId,
//   isActive: true,
//   date: {
//     $gte: summaryDate,
//     $lt: new Date(summaryDate.getTime() + 24 * 60 * 60 * 1000)
//   },
//   $or: [
//     { branch: branchId },   // permission لنفس الفرع
//     { branch: null }        // permission لكل الفروع
//   ]
// }).lean();

// const hasRemotePermission = permissions.length > 0;



//     const isEmergencyMode = !!branch.allowRemoteCheckin;
//     let isWithin = false;

//     if (hasRemotePermission) {
//       isWithin = true;
//     } else if (typeof lat === 'number' && typeof lng === 'number') {
//       isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//     } else {
//       return res.status(400).json({ message: 'Location (GPS) required.' });
//     }

//     if (!isWithin && !hasRemotePermission)
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     if (!hasRemotePermission && !isEmergencyMode && !branch.allowedIPs?.includes(ip))
//       return res.status(403).json({ message: 'Must connect to branch WiFi.' });

//     // ─────────────────────────────
//     // Shift validation — Late Check-in flag
//     // ─────────────────────────────
//     let isLateCheckIn = false;

//     if (user.workStartTime && user.workEndTime) {
//       const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//       const [endHour,   endMin]   = user.workEndTime.split(':').map(Number);

//       const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);
//       let   workEnd   = new Date(queryStart.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

//       // ✅ crossesMidnight بالأرقام الأصلية — مش بالـ timestamps
//       const crossesMidnight = user.isNightShift && (
//         endHour < startHour || (endHour === startHour && endMin < startMin)
//       );
//       if (crossesMidnight) workEnd.setUTCDate(workEnd.getUTCDate() + 1);

//       if (now > workEnd) isLateCheckIn = true;

//       console.log(`[CheckIn] Shift: ${workStart.toISOString()} → ${workEnd.toISOString()} | Now: ${now.toISOString()} | isLateCheckIn: ${isLateCheckIn}`);
//     }

//     // ─────────────────────────────
//     // Transaction
//     // ─────────────────────────────
//     await session.withTransaction(async () => {
//       const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

//       const openAttendance = await Attendance.findOne({
//         tenantId:     req.tenantId,
//         user:         userId,
//         checkInTime:  { $gte: searchFrom },
//         checkOutTime: { $exists: false },
//         invalidated:  { $ne: true },
//       }).session(session);

//       if (openAttendance && String(openAttendance.branch) === String(branchId)) {
//         const err = new Error('Already checked in');
//         err.isDuplicateOpen = true;
//         throw err;
//       }

//       if (openAttendance && String(openAttendance.branch) !== String(branchId)) {
//         openAttendance.invalidated   = true;
//         openAttendance.invalidatedAt = now;
//         openAttendance.invalidatedBy = 'system';
//         await openAttendance.save({ session });
//         notifyUser_missingCheckout = true;
//       }

//       // ✅ lateMinutes فقط لو مش isLateCheckIn
//       let lateMinutes = 0;
//       if (!isLateCheckIn && user.workStartTime && user.workEndTime) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour,   endMin]   = user.workEndTime.split(':').map(Number);

//         const workStart = new Date(queryStart.getTime() + (startHour * 60 + startMin) * 60 * 1000);
//         let   workEnd   = new Date(queryStart.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

//         const crossesMidnight = user.isNightShift && (
//           endHour < startHour || (endHour === startHour && endMin < startMin)
//         );
//         if (crossesMidnight) workEnd.setUTCDate(workEnd.getUTCDate() + 1);

//         if (now > workStart) {
//           lateMinutes = Math.floor((now - workStart) / 60000);
//         }
//       }

//       const attendance = new Attendance({
//         tenantId:        req.tenantId,
//         user:            userId,
//         branch:          branch._id,
//         checkInTime:     now,
//         lateMinutes,
//         locationIn:      (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : undefined,
//         outOfLocation:   !isWithin && !hasRemotePermission,
//         deviceId:        deviceInfo.deviceId,
//         ipAddress:       ip,
//         isRemoteCheckin: Boolean(hasRemotePermission),
//         workMode:        hasRemotePermission ? 'REMOTE' : 'ONSITE',

//         // ✅ invalidated لو بعد نهاية الشيفت
//         invalidated:       isLateCheckIn ? true                            : undefined,
//         invalidatedAt:     isLateCheckIn ? now                             : undefined,
//         invalidatedBy:     isLateCheckIn ? 'system'                        : undefined,
//         invalidatedReason: isLateCheckIn ? 'LATE_CHECK_IN_AFTER_SHIFT_END' : undefined,
//       });

//       await attendance.save({ session });
//       createdAttendance = attendance;
//     });

//     // ─────────────────────────────
//     // Missing checkout notification
//     // ─────────────────────────────
//     if (notifyUser_missingCheckout) {
//       sendAlert(
//         user.email,
//         'Missing Check-out Detected',
//         `You checked in at another branch without checking out from the previous one.`,
//         false,
//         req.tenantId
//       ).catch(() => {});
//     }

//     // ─────────────────────────────
//     // Post-processing
//     // ─────────────────────────────
//     if (createdAttendance) {
//       // await recalculateDayForUser(userId, req.tenantId, createdAttendance.checkInTime, tz);
// await recalculateDayForUser(userId, req.tenantId, createdAttendance.checkInTime, null);
//       await scheduleCheckoutReminder(createdAttendance._id, userId);
//       await _invalidateUserCache(userId, _localDateStr(createdAttendance.checkInTime, tz), req.tenantId);
//     }

//     return res.json({
//       message:    isLateCheckIn
//                     ? 'Check-in recorded but marked as invalid — shift has already ended.'
//                     : 'Check-in recorded successfully',
//       attendance: createdAttendance,
//       lateMinutes: createdAttendance?.lateMinutes || 0,

//       // ✅ الفرونت يعرض توست تحذير لو isLateCheckIn
//       warning: isLateCheckIn ? {
//         code:    'LATE_CHECK_IN_AFTER_SHIFT_END',
//         message: 'Your check-in was recorded but will not count — you checked in after your shift ended. Please contact your manager.',
//       } : null,
//     });

//   } catch (err) {
//     console.error('Error in check-in:', err);
//     if (err?.isDuplicateOpen)
//       return res.status(409).json({ message: err.message });
//     return res.status(err.status || 500).json({ message: err.message || 'Check-in failed' });
//   } finally {
//     await session.endSession();
//   }
// };
// /* ============================================================
//    CHECK-OUT + RECORD UNPAID ABSENCE + TOGGLE EMERGENCY + GET USER ATTENDANCE 
//    + GET CURRENT ATTENDANCE BY BRANCH + GET ATTENDANCE REPORTS + GET SECURITY LOGS 
//    + ADMIN UPDATE ATTENDANCE + GET MONTHLY/YEARLY ABSENCE + OVERRIDE DAY DECISION
//    (كلها بدون حذف أي شيء، فقط التعديلات الضرورية للـ tz)
// ============================================================ */

// /* ============================================================
//    CHECK-OUT — النسخة النهائية المصححة للـ Night Shift + TZ
// ============================================================ */
// exports.checkOut = async (req, res) => {
//   const { lat, lng, accuracy = 0, branchId, deviceInfo, biometricVerified } = req.body;
//   const userId = req.user._id;
//   const ip     = req.ip;

//   try {
//     if (!branchId || !mongoose.Types.ObjectId.isValid(branchId))
//       return res.status(400).json({ message: 'branchId is invalid' });
//     if (!deviceInfo?.deviceId)
//       return res.status(400).json({ message: 'Device information is required' });

//     const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).lean();
//     if (!branch) return res.status(404).json({ message: 'Branch not found' });

//     // ─────────────────────────────
//     // Timezone handling — Fixed & Safe
//     // ─────────────────────────────
//     let tz = resolveTimezone(branch, req.tenant);
//   if (!tz) {
//   tz = branch?.timezone || req.tenant?.timezone || 'UTC';
// }

//     const { summaryDate, queryStart, queryEnd } = getDayBoundaries(new Date(), tz);

//     console.log(`[CheckOut] TZ: ${tz} | queryStart: ${queryStart.toISOString()} | Now Local: ${new Date().toLocaleString('en-US', { timeZone: tz })}`);

//     const searchFrom = new Date(Date.now() - 36 * 60 * 60 * 1000);

//     const [user, attendance] = await Promise.all([
//       User.findOne({ _id: userId, tenantId: req.tenantId }).populate('branches'),
//       Attendance.findOne({
//         tenantId:     req.tenantId,
//         user:         userId,
//         branch:       branch._id,
//         checkInTime:  { $gte: searchFrom },
//         checkOutTime: { $exists: false },
//         invalidated:  { $ne: true },
//       }),
//     ]);

//     if (!user || !user.branches?.length)
//       return res.status(400).json({ message: 'User or branches not found' });
//     if (!attendance)
//       return res.status(400).json({ message: 'No open attendance record today for this branch' });

//     if (accuracy > 300) {
//       Log.create({ tenantId: req.tenantId, userId, action: 'checkOut', ip, lat, lng, accuracy, branchId, status: 'failed', reason: 'Location accuracy too low' }).catch(() => {});
//       return res.status(400).json({ message: 'Location accuracy is too low.' });
//     }

//     if (!user.branches.some(b => b._id.toString() === branchId))
//       return res.status(400).json({ message: 'Invalid branch or user not assigned to this branch' });

//     // ─────────────────────────────
//     // Device validation
//     // ─────────────────────────────
//     const deviceCheck = await verifyAndRegisterDevice(user, deviceInfo, req);
//     if (!deviceCheck.approved) {
//       return res.status(
//         deviceCheck.status === 'disabled' ? 403 :
//         deviceCheck.status === 'pending'  ? 202 : 403
//       ).json({ message: deviceCheck.message, deviceStatus: deviceCheck.status });
//     }

//     await handleBiometricsOnCheck({ user, biometricVerified, type: 'checkOut', req });

//     // ─────────────────────────────
//     // Remote permission
//     // ─────────────────────────────
//     // const hasRemotePermission = (user.remotePermissions || []).some(p => {
//     //   try {
//     //     const pDate = normalizeDay(p.date, tz);
//     //     return (!p.branchId || String(p.branchId) === String(branchId)) &&
//     //            pDate?.getTime() === summaryDate.getTime();
//     //   } catch { return false; }
//     // });

//  const permissions = await RemotePermission.find({
//   tenantId: req.tenantId,
//   user: userId,
//   isActive: true,
//   date: {
//     $gte: summaryDate,
//     $lt: new Date(summaryDate.getTime() + 24 * 60 * 60 * 1000)
//   },
//   $or: [
//     { branch: branchId },   // permission لنفس الفرع
//     { branch: null }        // permission لكل الفروع
//   ]
// }).lean();

// const hasRemotePermission = permissions.length > 0;


//     const isEmergencyMode = !!branch.allowRemoteCheckin;
//     let isWithin = false;

//     if (hasRemotePermission) {
//       isWithin = true;
//     } else if (typeof lat === 'number' && typeof lng === 'number') {
//       isWithin = isWithinRadius({ lat, lng }, branch.location, branch.radius, accuracy);
//     } else {
//       Log.create({ tenantId: req.tenantId, userId, action: 'checkOut', ip, lat, lng, deviceId: deviceInfo.deviceId, branchId, status: 'failed', reason: 'Cannot verify location' }).catch(() => {});
//       return res.status(400).json({ message: 'Location (GPS) activation required.' });
//     }

//     if (!isWithin && !hasRemotePermission)
//       return res.status(400).json({ message: 'You are outside the branch radius!' });
//     if (!hasRemotePermission && !isEmergencyMode && !branch.allowedIPs?.includes(ip))
//       return res.status(403).json({ message: 'Must connect to registered branch WiFi.' });

//     // ─────────────────────────────
//     // Duration
//     // ─────────────────────────────
//     const now             = new Date();
//     const durationMs      = now - new Date(attendance.checkInTime);
//     const durationMinutes = Math.max(0, Math.floor(durationMs / 60000));

//     // ─────────────────────────────
//     // Early Leave — Night Shift Fixed
//     // ─────────────────────────────
//     let earlyLeaveMinutes = 0;

//     if (user.workEndTime && user.workStartTime) {
//       const { queryStart: qs } = getDayBoundaries(new Date(attendance.checkInTime), tz);

//       const weekdayName  = new Date(attendance.checkInTime).toLocaleString('en-US', {
//         weekday: 'long',
//         timeZone: tz,
//       });
//       const isWorkingDay = user.workingDaysNames?.includes(weekdayName) ?? true;

//       if (isWorkingDay) {
//         const [startHour, startMin] = user.workStartTime.split(':').map(Number);
//         const [endHour,   endMin]   = user.workEndTime.split(':').map(Number);

//         const workStart = new Date(qs.getTime() + (startHour * 60 + startMin) * 60 * 1000);
//         let   workEnd   = new Date(qs.getTime() + (endHour   * 60 + endMin)   * 60 * 1000);

//         // ✅ نفس الـ crossesMidnight logic الصح — بالأرقام الأصلية
//         const crossesMidnight = user.isNightShift && (
//           endHour < startHour || (endHour === startHour && endMin < startMin)
//         );
//         if (crossesMidnight) workEnd.setUTCDate(workEnd.getUTCDate() + 1);

//         console.log(`[CheckOut] EarlyLeave Shift: ${workStart.toISOString()} → ${workEnd.toISOString()} | Now: ${now.toISOString()}`);

//         if (now > workStart && now < workEnd) {
//           earlyLeaveMinutes = Math.floor((workEnd - now) / 60000);
//         }
//       }
//     }

//     // ─────────────────────────────
//     // Save attendance
//     // ─────────────────────────────
//     attendance.checkOutTime      = now;
//     attendance.durationMinutes   = durationMinutes;
//     attendance.locationOut       = (typeof lat === 'number' && typeof lng === 'number') ? { lat, lng } : attendance.locationOut;
//     attendance.outOfLocation     = !isWithin && !hasRemotePermission;
//     attendance.earlyLeaveMinutes = earlyLeaveMinutes;
//     attendance.isRemoteCheckout  = Boolean(hasRemotePermission);

//     if (hasRemotePermission) attendance.workMode = 'REMOTE';

//     const dateStr = _localDateStr(attendance.checkInTime, tz);

//     await Promise.all([
//       attendance.save(),
//       User.updateOne(
//         { _id: userId, tenantId: req.tenantId },
//         {
//           $set: { 'stats.lastCheckOut': now },
//           $inc: { 'stats.totalEarlyLeaves': earlyLeaveMinutes || 0 },
//         }
//       ),
//     ]);

//     // ─────────────────────────────
//     // Recalc + Cache
//     // ─────────────────────────────
//     // await recalculateDayForUser(userId, req.tenantId, attendance.checkInTime, tz);
//      await recalculateDayForUser(userId, req.tenantId, attendance.checkInTime, null);
//     await _invalidateUserCache(userId, dateStr, req.tenantId);

//     return res.json({
//       message:           'Check-out recorded successfully',
//       attendance,
//       durationMinutes,
//       outOfLocation:     attendance.outOfLocation,
//       earlyLeaveMinutes: earlyLeaveMinutes > 0 ? earlyLeaveMinutes : null,
//     });

//   } catch (err) {
//     console.error('Error in check-out:', err);
//     Log.create({
//       tenantId: req.tenantId,
//       userId,
//       action:   'checkOut',
//       ip:       req.ip,
//       status:   'error',
//       reason:   err.message,
//     }).catch(() => {});
//     return res.status(err.status || 500).json({ message: err.message || 'Check-out failed' });
//   }
// };


async function hasValidRemotePermission({
 userId,
 tenantId,
 branchId,
 now
}){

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

exports.checkIn = async (req, res) => {
  const session = await mongoose.startSession();
  const ip      = req.ip;
  const now     = new Date();
  const userId  = req.user?._id;

  let createdAttendance          = null;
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
   now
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

  await openAttendance.save({ session });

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
    // Post-processing
    // ─────────────────────────────
    if (createdAttendance) {
      await recalculateDayForUser(userId, req.tenantId, createdAttendance.checkInTime, null);
      await scheduleCheckoutReminder(createdAttendance._id, userId);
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
   now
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
  let targetUserId = null, targetDate = null;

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

  Log.create({ tenantId: req.tenantId, userId: adminId, action: 'adminOverrideDay', metadata: { employee: summary.user, date: summary.date, decision, reason } }).catch(() => {});

  res.json({ message: 'Decision applied', summary });
};

