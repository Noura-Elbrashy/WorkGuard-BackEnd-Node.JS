// const express = require("express");
// const router = express.Router();
// const { 
//   checkIn, 
//   checkOut, 
//   toggleEmergency,
//   recordAbsence,
//   grantRemotePermission,
//   getUserAttendance,
//   approveDevice,
//   getPendingDevices,
//   getAttendanceReports,
//   getSecurityLogs,
//   bulkGrantRemotePermission
// } = require("../controllers/attendanceController");
// const { protect, adminOnly } = require("../middleware/auth");

// // روتس الحضور والانصراف الأساسية
// router.post("/checkin", protect, checkIn);
// router.post("/checkout", protect, checkOut);
// router.post("/record-absence", protect, recordAbsence);

// // روتس الإدارة (تتطلب صلاحيات أدمن)
// router.post("/toggle-emergency", protect, adminOnly, toggleEmergency);
// router.post("/grant-remote-permission", protect, adminOnly, grantRemotePermission);

// // روتس إدارة الأجهزة
// router.post("/approve-device", protect, adminOnly, approveDevice);
// router.get("/pending-devices", protect, adminOnly, getPendingDevices);

// // روتس التقارير والسجلات
// router.get("/user/:id", protect, getUserAttendance);
// router.get("/reports/:branchId", protect, adminOnly, getAttendanceReports);
// router.get("/security-logs", protect, adminOnly, getSecurityLogs);

// // روت لحذف جهاز مسجل
// router.delete("/device/:userId/:deviceId", protect, adminOnly, async (req, res) => {
//   try {
//     const User = require("../models/User");
//     const Log = require("../models/Log");
//     const { userId, deviceId } = req.params;
    
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'المستخدم غير موجود' });
//     }

//     // البحث عن الجهاز وحذفه
//     const deviceIndex = user.registeredDevices.findIndex(d => d.deviceId === deviceId);
//     if (deviceIndex === -1) {
//       return res.status(404).json({ message: 'الجهاز غير موجود' });
//     }

//     const removedDevice = user.registeredDevices[deviceIndex];
//     user.registeredDevices.splice(deviceIndex, 1);
//     await user.save();

//     // تسجيل العملية في اللوجات
//     await Log.create({
//       userId: req.user.userId, // المدير الذي قام بالحذف
//       action: 'deviceRemoval',
//       deviceId,
//       status: 'success',
//       reason: `تم حذف الجهاز للمستخدم ${user.name}`,
//       metadata: {
//         removedDeviceInfo: {
//           userAgent: removedDevice.userAgent,
//           registeredAt: removedDevice.registeredAt
//         },
//         targetUserId: userId
//       }
//     });

//     res.json({ message: 'تم حذف الجهاز بنجاح' });
//   } catch (error) {
//     console.error('خطأ في حذف الجهاز:', error);
//     res.status(500).json({ message: 'فشل في حذف الجهاز', error: error.message });
//   }
// });

// // روت لتعطيل/تفعيل جهاز
// router.patch("/device/:userId/:deviceId/toggle", protect, adminOnly, async (req, res) => {
//   try {
//     const User = require("../models/User");
//     const Log = require("../models/Log");
//     const { userId, deviceId } = req.params;
//     const { isActive } = req.body;
    
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'المستخدم غير موجود' });
//     }

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device) {
//       return res.status(404).json({ message: 'الجهاز غير موجود' });
//     }

//     device.isActive = isActive;
//     await user.save();

//     await Log.create({
//       userId: req.user.userId,
//       action: 'deviceToggle',
//       deviceId,
//       status: 'success',
//       reason: `تم ${isActive ? 'تفعيل' : 'تعطيل'} الجهاز للمستخدم ${user.name}`,
//       metadata: {
//         targetUserId: userId,
//         newStatus: isActive
//       }
//     });

//     res.json({ 
//       message: `تم ${isActive ? 'تفعيل' : 'تعطيل'} الجهاز بنجاح`,
//       device 
//     });
//   } catch (error) {
//     console.error('خطأ في تغيير حالة الجهاز:', error);
//     res.status(500).json({ message: 'فشل في تغيير حالة الجهاز', error: error.message });
//   }
// });

// // روت للحصول على أجهزة مستخدم محدد
// router.get("/user/:userId/devices", protect, adminOnly, async (req, res) => {
//   try {
//     const User = require("../models/User");
//     const { userId } = req.params;
    
//     const user = await User.findById(userId).select('name email registeredDevices');
//     if (!user) {
//       return res.status(404).json({ message: 'المستخدم غير موجود' });
//     }

//     res.json({
//       userName: user.name,
//       userEmail: user.email,
//       devices: user.registeredDevices
//     });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });
// router.post('/remote-permissions', protect, adminOnly,bulkGrantRemotePermission);

// // روت لإحصائيات الحضور
// router.get("/stats/:branchId", protect, adminOnly, async (req, res) => {
//   try {
//     const Attendance = require("../models/Attendance");
//     const { branchId } = req.params;
//     const { startDate, endDate } = req.query;

//     let matchQuery = {};
    
//     if (branchId !== 'all') {
//       matchQuery.branch = require('mongoose').Types.ObjectId(branchId);
//     }
    
//     if (startDate && endDate) {
//       matchQuery.checkInTime = {
//         $gte: new Date(startDate),
//         $lte: new Date(endDate)
//       };
//     } else {
//       // آخر 30 يوم افتراضياً
//       const thirtyDaysAgo = new Date();
//       thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
//       matchQuery.checkInTime = { $gte: thirtyDaysAgo };
//     }

//     const stats = await Attendance.aggregate([
//       { $match: matchQuery },
//       {
//         $group: {
//           _id: null,
//           totalRecords: { $sum: 1 },
//           totalWorking: { $sum: { $cond: [{ $eq: ["$dayStatus", "working"] }, 1, 0] } },
//           totalAbsent: { $sum: { $cond: [{ $eq: ["$dayStatus", "absent"] }, 1, 0] } },
//           totalLateMinutes: { $sum: "$lateMinutes" },
//           totalEarlyLeaveMinutes: { $sum: "$earlyLeaveMinutes" },
//           averageDuration: { $avg: "$durationMinutes" },
//           remoteCheckIns: { $sum: { $cond: ["$isRemoteCheckin", 1, 0] } },
//           outOfLocationCheckouts: { $sum: { $cond: ["$outOfLocation", 1, 0] } }
//         }
//       }
//     ]);

//     const result = stats[0] || {
//       totalRecords: 0,
//       totalWorking: 0,
//       totalAbsent: 0,
//       totalLateMinutes: 0,
//       totalEarlyLeaveMinutes: 0,
//       averageDuration: 0,
//       remoteCheckIns: 0,
//       outOfLocationCheckouts: 0
//     };

//     res.json(result);
//   } catch (error) {
//     console.error('خطأ في جلب الإحصائيات:', error);
//     res.status(500).json({ message: error.message });
//   }
// });

// // روت للتنبيهات والإشعارات الأمنية
// router.get("/security-alerts", protect, adminOnly, async (req, res) => {
//   try {
//     const Log = require("../models/Log");
    
//     const alerts = await Log.find({
//       securityLevel: { $in: ['high', 'critical'] },
//       requiresAttention: true,
//       followUpStatus: { $in: ['pending', 'in_progress'] }
//     })
//     .populate('userId', 'name email')
//     .populate('branchId', 'name')
//     .sort({ timestamp: -1 })
//     .limit(50);

//     res.json(alerts);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // روت لتحديث حالة التنبيه
// router.patch("/security-alert/:logId", protect, adminOnly, async (req, res) => {
//   try {
//     const Log = require("../models/Log");
//     const { logId } = req.params;
//     const { followUpStatus, followUpNotes } = req.body;
    
//     const log = await Log.findById(logId);
//     if (!log) {
//       return res.status(404).json({ message: 'السجل غير موجود' });
//     }

//     log.followUpStatus = followUpStatus;
//     log.followUpNotes = followUpNotes;
    
//     if (followUpStatus === 'resolved') {
//       log.resolvedBy = req.user.userId;
//       log.resolvedAt = new Date();
//       log.requiresAttention = false;
//     }

//     await log.save();

//     res.json({ message: 'تم تحديث حالة التنبيه بنجاح', log });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// module.exports = router;

/**
 * routes/attendanceRoutes.js
 * Router احترافي لإدارة الحضور/الانصراف، الأجهزة، الأذونات، والتقارير
 */

const express = require('express');
const router = express.Router();

const attendanceController = require('../controllers/attendanceController');
// const auth = require('../middleware/auth'); // { protect, adminOnly }

// const { protect, adminOnly } = auth || {};
const { protect, adminOnly } = require('../middleware/auth');


// helper: يتأكد أن الهاندلر دالة وإلا يرمى خطأ واضح وقت بدء السيرفر
function ensureHandler(fn, name) {
  if (typeof fn !== 'function') {
    throw new TypeError(`Route handler "${name}" is not a function (type: ${typeof fn}). Check exports in controllers/attendanceController.js`);
  }
  return fn;
}

// استخراج الدوال المتوقعة من الكنترولر (لو أضفت/غيرت اسم، سيظهر خطأ واضح)
const {
  checkIn,
  checkOut,
  toggleEmergency,
  recordUnpaidAbsence,
  // grantRemotePermission,
  getUserAttendance,
  getCurrentAttendanceByBranch,
  // approveDevice,
  // getPendingDevices,
  getAttendanceReports,
  getSecurityLogs,
  // bulkGrantRemotePermission,
  adminUpdateAttendance,
  getMonthlyAbsence,
  getYearlyAbsence,
  overrideDayDecision
} = attendanceController || {};
const {
  getAttendanceDayDetails
} = require('../controllers/adminController');


const protectAdminActions = require('../middleware/protectAdminActions');


const adminScopeMiddleware = require('../middleware/adminScope.middleware');

// فحص الـ middlewares الأساسية
if (typeof protect !== 'function') {
  throw new TypeError(`auth.protect is not a function (type: ${typeof protect}). Check middleware/auth.js`);
}
if (typeof adminOnly !== 'function') {
  // تحذير فقط لأن بعض روتات قد لا تحتاج adminOnly أثناء التطوير
  console.warn(`auth.adminOnly is not a function (type: ${typeof adminOnly}). Ensure adminOnly middleware exists if you expect admin-protected routes.`);
}

/* ============================
   Basic attendance routes
   ============================ */
router.post('/checkin', protect, ensureHandler(checkIn, 'checkIn'));
router.post('/checkout', protect, ensureHandler(checkOut, 'checkOut'));

// تسمية راوتر الغياب: /record-absence (يستخدم recordUnpaidAbsence في الكنترولر)
router.post('/record-absence', protect, ensureHandler(recordUnpaidAbsence, 'recordUnpaidAbsence'));

/* ============================
   Admin routes (require adminOnly)
   ============================ */
router.post('/toggle-emergency', protect, adminOnly,  adminScopeMiddleware,
 ensureHandler(toggleEmergency, 'toggleEmergency'));
// router.post('/grant-remote-permission', protect, adminOnly, ensureHandler(grantRemotePermission, 'grantRemotePermission'));
// router.post('/remote-permissions', protect, adminOnly, ensureHandler(bulkGrantRemotePermission, 'bulkGrantRemotePermission'));

// تحديث سجل حضور يدوياً (Admin)
router.patch('/attendance/:id', protect, adminOnly,
  protectAdminActions,  adminScopeMiddleware,
 ensureHandler(adminUpdateAttendance, 'adminUpdateAttendance'));


/* ============================
   Reports & stats (some admin)
   ============================ */

// استعلام حضور لمستخدم (صلاحية المستخدم أو الأدمن يمكن تعديلها في middleware)
router.get('/user/:id', protect, ensureHandler(getUserAttendance, 'getUserAttendance'));
router.get(
  '/day-details',
  protect,

  adminScopeMiddleware,
  getAttendanceDayDetails
);

// تقارير الحضور (admin)
router.get('/reports/:branchId', protect, adminOnly,  adminScopeMiddleware, ensureHandler(getAttendanceReports, 'getAttendanceReports'));

// إحصائيات عامة (admin)
router.get('/stats/:branchId', protect, adminOnly,  adminScopeMiddleware, async (req, res) => {
  try {
    const Attendance = require('../models/Attendance');
    const { branchId } = req.params;
    const { startDate, endDate } = req.query;

    let matchQuery = {};
    if (branchId !== 'all') matchQuery.branch = require('mongoose').Types.ObjectId(branchId);

    if (startDate && endDate) {
      matchQuery.checkInTime = { $gte: new Date(startDate), $lte: new Date(endDate) };
    } else {
      const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      matchQuery.checkInTime = { $gte: thirtyDaysAgo };
    }

    const stats = await Attendance.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          totalWorking: { $sum: { $cond: [{ $eq: ['$dayStatus', 'working'] }, 1, 0] } },
          totalAbsent: { $sum: { $cond: [{ $eq: ['$dayStatus', 'absent'] }, 1, 0] } },
          totalLateMinutes: { $sum: { $ifNull: ['$lateMinutes', 0] } },
          totalEarlyLeaveMinutes: { $sum: { $ifNull: ['$earlyLeaveMinutes', 0] } },
          averageDuration: { $avg: '$durationMinutes' },
          remoteCheckIns: { $sum: { $cond: ['$isRemoteCheckin', 1, 0] } },
          outOfLocationCheckouts: { $sum: { $cond: ['$outOfLocation', 1, 0] } }
        }
      }
    ]);

    const result = stats[0] || {
      totalRecords: 0, totalWorking: 0, totalAbsent: 0, totalLateMinutes: 0,
      totalEarlyLeaveMinutes: 0, averageDuration: 0, remoteCheckIns: 0, outOfLocationCheckouts: 0
    };

    res.json(result);
  } catch (error) {
    console.error('Failed to fetch stats:', error);
    res.status(500).json({ message:'Failed to fetch stats'
       //error.message
       });
  }
});

/* ============================
   Security logs & alerts (admin)
   ============================ */
router.get('/security-logs', protect, adminOnly,adminScopeMiddleware, ensureHandler(getSecurityLogs, 'getSecurityLogs'));

router.get('/security-alerts', protect, adminOnly, async (req, res) => {
  try {
    const Log = require('../models/Log');
    const alerts = await Log.find({
      securityLevel: { $in: ['high', 'critical'] },
      requiresAttention: true,
      followUpStatus: { $in: ['pending', 'in_progress'] }
    })
      .populate('userId', 'name email')
      .populate('branchId', 'name')
      .sort({ timestamp: -1 })
      .limit(50);

    res.json(alerts);
  } catch (error) {
    console.error('Error fetching security alerts:', error);
    res.status(500).json({ message: 'Failed to fetch security alerts' });
  }
});

// تحديث حالة تنبيه
router.patch('/security-alert/:logId', protect, adminOnly, async (req, res) => {
  try {
    const Log = require('../models/Log');
    const { logId } = req.params;
    const { followUpStatus, followUpNotes } = req.body;

    const log = await Log.findById(logId);
    if (!log) return res.status(404).json({ message: 'السجل غير موجود' });

    log.followUpStatus = followUpStatus;
    log.followUpNotes = followUpNotes;

    if (followUpStatus === 'resolved') {
      log.resolvedBy =req.user._id;
      //  req.user.userId;
      log.resolvedAt = new Date();
      log.requiresAttention = false;
    }

    await log.save();
    res.json({ message: 'تم تحديث حالة التنبيه بنجاح', log });
  } catch (error) {
    console.error('Error updating alert:', error);
    res.status(500).json({ message: 'Failed to update alert status' });
  }
});

/* ============================
   Misc / fallback
   ============================ */

// تحسين الرد لو أحد الهاندلرز غير مُعرف — (فقط لعرض واضح أثناء التشغيل لا حاجة لاستدعاء)
router.use((req, res, next) => {
  next();
});

// routes/adminAttendance.routes.js
router.get(
  '/absence/month',
  protect,
  // adminOnly,adminScopeMiddleware,
  ensureHandler(getMonthlyAbsence, 'getMonthlyAbsence')
);

router.get(
  '/absence/year',
  protect,
  // adminOnly,adminScopeMiddleware,
  ensureHandler(getYearlyAbsence, 'getYearlyAbsence')
);


router.post(
  '/attendance-summary/:summaryId/override',
  protect,
  adminOnly,adminScopeMiddleware,
  overrideDayDecision
);

router.get(
  '/branches/:branchId/current-attendance',
  protect,
  adminOnly,  adminScopeMiddleware,
  ensureHandler(getCurrentAttendanceByBranch, 'getCurrentAttendanceByBranch')
);


module.exports = router;
