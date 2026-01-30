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
  getAttendanceByUser,
  getTotalSalaries,
  getYearlySalaries,
  getUserMonthlyReport,
  getAttendanceSummary,
  getAttendanceDayDetails,
  createManualAttendance,
  getAdminDevices,
  getAdminWeeklyAttendance,
  getSelfAttendanceSummary,
  getSelfDayDetails,

} = require("../controllers/adminController");

const { adminUpdateAttendance } = require("../controllers/attendanceController");
const { protect, adminOnly } = require("../middleware/auth");

// ===== Attendance =====
router.get("/attendance", protect, adminOnly, getAllAttendance);
router.get("/attendance/:id", protect, adminOnly, getAttendanceByUser);
router.put("/attendance/:id", protect, adminOnly, adminUpdateAttendance);
// ✅ الجدول الرئيسي (Pagination مظبوط)
router.get(
  "/attendance-summary",
  protect,
  adminOnly,
  getAttendanceSummary
);
router.get(
  '/users/:userId/attendance-week',
  protect,
  adminOnly,
  getAdminWeeklyAttendance
);

router.post('/attendance/manual', protect,adminOnly, createManualAttendance)
// ✅ تفاصيل يوم واحد (لما نفتح الصف)
// router.get("/attendance/day-details", protect, getAttendanceDayDetails);
router.put("/attendance/:id",protect,adminOnly,adminUpdateAttendance );
// ===== Payroll =====
router.get("/total-salaries", protect, adminOnly, getTotalSalaries);
router.get("/yearly-salaries", protect, adminOnly, getYearlySalaries);


//===== Devices =====
router.get(
  '/devices',
  protect,
  adminOnly,
  getAdminDevices
);
// ===== Reports =====
router.get("/user-monthly-report", protect, getUserMonthlyReport);


// للموظف يشوف حضوره الشهري (self only)
router.get('/my-attendance-summary', protect, getSelfAttendanceSummary);

// لتفاصيل يوم واحد (self only)
router.get('/my-attendance/day-details', protect, getSelfDayDetails);

//=====================leave year

module.exports = router;
