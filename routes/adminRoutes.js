// const express = require("express");
// const router = express.Router();
// const { getAllAttendance, getAttendanceByUser ,getTotalSalaries} = require("../controllers/adminController");
// const { adminUpdateAttendance } = require("../controllers/attendanceController");
// const { protect, adminOnly } = require("../middleware/auth");

// router.get("/attendance", protect, adminOnly, getAllAttendance);
// router.get("/attendance/:id", protect, adminOnly, getAttendanceByUser);
// router.get("/total-salaries", protect, adminOnly, getTotalSalaries);
// // مثال route خاص بالأدمن
// router.put('/attendance/:id', protect, adminOnly,adminUpdateAttendance);

// module.exports = router;

// routes/adminRoutes.js


const express = require("express");
const router = express.Router();

const {
  getAllAttendance,
  // getAttendanceByUser,
  // getTotalSalaries,
  // getYearlySalaries,
  getUserMonthlyReport,
  getAttendanceSummary,
  getAttendanceDayDetails,
  createManualAttendance,
  // getAdminDevices,
  // getAdminWeeklyAttendance,
  // getSelfAttendanceSummary,
  getSelfDayDetails,

adminRecalculateDay,
adminBulkRecalculateDay,
// adminCloseOpenAttendance,
adminBulkCloseOpenAttendances,
} = require("../controllers/adminController");

// const { adminUpdateAttendance } = require("../controllers/attendanceController");

const {
  getJobScheduling,
  updateJobScheduling,
} = require('../controllers/tenantJobScheduling.controller');

const { protect, adminOnly } = require("../middleware/auth");

const protectAdminActions = require('../middleware/protectAdminActions');


const adminScopeMiddleware= require("../middleware/adminScope.middleware")
const canCreateUser =require('../middleware/createUserPermission.middleware')
const  enforceScopedAccess =require('../middleware/enforceScopedAccess')

// ===== Attendance =====
router.get("/attendance", protect, adminOnly, adminScopeMiddleware, getAllAttendance);
// ✅ لازم يكون موجود
router.get(
  "/attendance/day-details",
  protect,
  // adminOnly,
  // adminScopeMiddleware,
  getAttendanceDayDetails
);


// router.get("/attendance/:id", protect, adminOnly, adminScopeMiddleware,
//     // enforceScopedAccess,
//      getAttendanceByUser);



// router.put("/attendance/:id", protect, adminOnly, adminScopeMiddleware, adminUpdateAttendance);
// ✅ الجدول الرئيسي (Pagination مظبوط)
router.get(
  "/attendance-summary",
  protect,
  adminOnly,
    adminScopeMiddleware,
  getAttendanceSummary
);
// router.get(
//   '/users/:userId/attendance-week',
//   protect,
//   adminOnly, adminScopeMiddleware,
//   getAdminWeeklyAttendance
// );

router.post('/attendance/manual', protect,adminOnly, 
  protectAdminActions,adminScopeMiddleware, createManualAttendance)
// ✅ تفاصيل يوم واحد (لما نفتح الصف)
// router.get("/attendance/day-details", protect, getAttendanceDayDetails);
// router.put("/attendance/:id",protect,adminOnly, adminScopeMiddleware,adminUpdateAttendance );


router.post('/attendance/recalculate-day',  protect, adminOnly, adminScopeMiddleware, adminRecalculateDay);
router.post('/attendance/recalculate-bulk', protect, adminOnly, adminScopeMiddleware, adminBulkRecalculateDay);
// router.post('/attendance/close-open',       protect, adminOnly, adminScopeMiddleware, adminCloseOpenAttendance);
router.post('/attendance/close-open-bulk',  protect, adminOnly, adminScopeMiddleware, adminBulkCloseOpenAttendances);

// ===== Job Scheduling =====

// Global + Branch Admin: view only
router.get(
  '/job-scheduling',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getJobScheduling
);

// Global Admin only: modify
router.patch(
  '/job-scheduling',
  protect,
  adminOnly,
  adminScopeMiddleware,
  updateJobScheduling
);

// ===== Payroll =====
// router.get("/total-salaries", protect, adminOnly, adminScopeMiddleware, getTotalSalaries);

// router.get("/yearly-salaries", protect, adminOnly, adminScopeMiddleware, getYearlySalaries);


//===== Devices =====
// router.get(
//   '/devices',
//   protect,
//   adminOnly, adminScopeMiddleware,
//   getAdminDevices
// );
// ===== Reports =====
router.get("/user-monthly-report", protect, getUserMonthlyReport);


// للموظف يشوف حضوره الشهري (self only)
// router.get('/my-attendance-summary', protect, getSelfAttendanceSummary);

// لتفاصيل يوم واحد (self only)
// router.get('/my-attendance/day-details', protect, getSelfDayDetails);

//=====================leave year






// router.post('/attendance/:id/close-open', protect, adminOnly, adminScopeMiddleware, adminCloseOpenAttendance);

// router.post('/attendance/:id/recalculate-day', protect, adminOnly, adminScopeMiddleware, adminRecalculateDay);
module.exports = router;
