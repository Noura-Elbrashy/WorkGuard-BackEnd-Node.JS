
// /**
//  * ============================================================
//  * routes/companyReportRoutes.js
//  * ============================================================
//  *
//  * Mount in server.js:
//  *   const companyReportRoutes = require('./routes/companyReportRoutes');
//  *   app.use('/api/reports/company', companyReportRoutes);
//  *
//  * ┌────────────────────────────────────────────────────────────┐
//  * │  METHOD  PATH               DESCRIPTION                   │
//  * ├────────────────────────────────────────────────────────────┤
//  * │  GET     /month             Monthly company report         │
//  * │  GET     /year              Annual  company report         │
//  * └────────────────────────────────────────────────────────────┘
//  *
//  * Shared query params:
//  *   year         {Number}   required
//  *   month        {Number}   required for /month (1–12)
//  *   branchId     {String}   ObjectId | 'all'   (default: all)
//  *   departmentId {String}   ObjectId | 'all'   (default: all)
//  *   format       {String}   'json' | 'excel' | 'pdf'
//  *   topLimit     {Number}   default 10, max 50
//  *   includeDays  {Boolean}  default false — adds day-breakdown sheet (Excel)
//  *   mode         {String}   'readonly' | 'smart' | 'force'
//  */

// const express = require('express');
// const router  = express.Router();
// const adminScopeMiddleware = require('../middleware/adminScope.middleware');
// const superAdminOnly = require('../middleware/superAdminOnly.middleware');
// const { protect, adminOnly } = require('../middleware/auth');

// const {
//   getCompanyMonthReport,
//   getCompanyYearReport
// } = require('../controllers/report/companyreportcontroller');

// /* ============================================================
//    🔒  All routes require authentication + admin role
// ============================================================ */
// router.use(protect, adminOnly,adminScopeMiddleware);

// /* ============================================================
//    📅  Monthly report
//    GET /api/reports/company/month
//       ?year=2025&month=3
//       &branchId=64abc...        (optional)
//       &departmentId=64def...    (optional)
//       &format=json|excel|pdf    (default: json)
//       &topLimit=10              (default: 10)
//       &includeDays=false        (default: false)
//       &mode=readonly            (default: readonly)
// ============================================================ */
// router.get('/month', getCompanyMonthReport);

// /* ============================================================
//    📆  Annual report
//    GET /api/reports/company/year
//       ?year=2025
//       &branchId=64abc...        (optional)
//       &departmentId=64def...    (optional)
//       &format=json|excel|pdf    (default: json)
//       &topLimit=10              (default: 10)
//       &includeDays=false        (default: false)
//       &mode=readonly            (default: readonly)
// ============================================================ */
// router.get('/year', getCompanyYearReport);

// module.exports = router;


// 'use strict';
// /**
//  * ============================================================
//  * routes/companyReportRoutes.js
//  * ============================================================
//  *
//  * Mount in server.js:
//  *   app.use('/api/reports/company', require('./routes/companyReportRoutes'));
//  *
//  * GET /month  — Monthly company report
//  * GET /year   — Annual  company report
//  */

// const express = require('express');
// const router  = express.Router();

// const adminScopeMiddleware = require('../middleware/adminScope.middleware');
// // ✅ FIX: شيل superAdminOnly — كان imported وغير مستخدم
// const { protect, adminOnly } = require('../middleware/auth');

// // ✅ FIX: case-correct path (Linux case-sensitive)
// const {
//   getCompanyMonthReport,
//   getCompanyYearReport
// } = require('../controllers/report/companyReportController');

// // ── All routes: auth + admin + scope ─────────────────────────
// router.use(protect, adminOnly, adminScopeMiddleware);

// router.get('/month', getCompanyMonthReport);
// router.get('/year',  getCompanyYearReport);

// module.exports = router;

'use strict';
/**
 * routes/companyReportRoutes.js
 * ─────────────────────────────────────────────────────────────
 * Company-level + User-level report routes
 *
 * Mount in server.js:
 *   const reportRoutes = require('./routes/companyReportRoutes');
 *   app.use('/api/reports', auth, scopeFilterMiddleware, reportRoutes);
 */




const express = require('express');
const router  = express.Router();

const {
  getCompanyMonthReport,
  getCompanyYearReport
} = require('../controllers/report/companyreportcontroller');

const {
  getUserMonthReport
} = require('../controllers/report/userReportController');


const adminScopeMiddleware = require('../middleware/adminScope.middleware');

const { protect, adminOnly } = require('../middleware/auth');


router.use(protect, adminOnly,adminScopeMiddleware );
/* ──────────────────────────────────────────────────────────────
   COMPANY REPORTS
   GET /api/reports/company/month?year=2025&month=3&format=json|pdf|excel
   GET /api/reports/company/year?year=2025&format=json|pdf|excel

   Optional filters:
     &branchId=xxx          (or 'all')
     &departmentId=xxx      (or 'all')
     &payrollApprovedOnly=true|false   (default: true)
     &topLimit=10
─────────────────────────────────────────────────────────────── */
router.get('/company/month', getCompanyMonthReport);
router.get('/company/year',  getCompanyYearReport);

/* ──────────────────────────────────────────────────────────────
   USER REPORTS
   GET /api/reports/user/:userId/month?year=2025&month=3&format=json|pdf|excel

   Optional:
     &requireApprovedPayroll=true|false   (default: true)
     &includePayroll=true|false           (default: true)
─────────────────────────────────────────────────────────────── */
router.get('/user/:userId/month', getUserMonthReport);

module.exports = router;