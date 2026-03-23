//no need

// const express = require("express");
// const router = express.Router();
// // const { getUserReport } = require("../controllers/reportController");
// const { generateUserPDF } = require("../controllers/reportPDFController");
// const { generateUserExcel } = require("../controllers/reportExcelController");

// const { protect, adminOnly } = require("../middleware/auth");
const express = require("express");
const router = express.Router();

const { protect, adminOnly } = require("../middleware/auth");

// ================= USER REPORTS =================
const {
  generateUserPDF,
  generateUserAttendancePDF,
  generateUserPayrollPDF,
} = require("../controllers/reportPDFController");

const {
  generateUserExcel,
  generateUserAttendanceExcel,
  generateUserPayrollExcel,
} = require("../controllers/reportExcelController");

// ================= COMPANY / BRANCH REPORTS =================
const {
  generateCompanyPDF,
  generateCompanyAttendancePDF,
  generateCompanyPayrollPDF,
} = require("../controllers/reportPDFController");

const {
  generateCompanyExcel,
  generateCompanyAttendanceExcel,
  generateCompanyPayrollExcel,
} = require("../controllers/reportExcelController");


/**
 * =========================================================
 * USER REPORTS
 * =========================================================
 * Filters (query):
 *  - from, to
 *  - year, month
 *  - branchId (optional)
 */

// ✅ تقرير شامل (Attendance + Payroll)
router.get(
  "/user/:userId/report/pdf",
  protect,
  adminOnly,
  generateUserPDF
);

router.get(
  "/user/:userId/report/excel",
  protect,
  adminOnly,
  generateUserExcel
);

// ✅ Attendance فقط
router.get(
  "/user/:userId/attendance/pdf",
  protect,
  adminOnly,
  generateUserAttendancePDF
);

router.get(
  "/user/:userId/attendance/excel",
  protect,
  adminOnly,
  generateUserAttendanceExcel
);

// ✅ Payroll فقط
router.get(
  "/user/:userId/payroll/pdf",
  protect,
  adminOnly,
  generateUserPayrollPDF
);

router.get(
  "/user/:userId/payroll/excel",
  protect,
  adminOnly,
  generateUserPayrollExcel
);

/**
 * =========================================================
 * COMPANY / BRANCH REPORTS
 * =========================================================
 * Filters (query):
 *  - year, month (required غالبًا)
 *  - branchId (optional)
 *  - limit (default 100)
 */

// ✅ تقرير شامل (Attendance + Payroll)
router.get(
  "/company/report/pdf",
  protect,
  adminOnly,
  generateCompanyPDF
);

router.get(
  "/company/report/excel",
  protect,
  adminOnly,
  generateCompanyExcel
);

// ✅ Attendance جماعي
router.get(
  "/company/attendance/pdf",
  protect,
  adminOnly,
  generateCompanyAttendancePDF
);

router.get(
  "/company/attendance/excel",
  protect,
  adminOnly,
  generateCompanyAttendanceExcel
);

// ✅ Payroll جماعي
router.get(
  "/company/payroll/pdf",
  protect,
  adminOnly,
  generateCompanyPayrollPDF
);

router.get(
  "/company/payroll/excel",
  protect,
  adminOnly,
  generateCompanyPayrollExcel
);

module.exports = router;


// // router.get("/user/:userId", protect, adminOnly, getUserReport);
// router.get("/user/:userId/pdf", protect, adminOnly, generateUserPDF);
// router.get("/user/:userId/excel", protect, adminOnly, generateUserExcel);

// module.exports = router;
