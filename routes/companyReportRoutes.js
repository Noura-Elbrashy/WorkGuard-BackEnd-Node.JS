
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

const {getHistoryReport} = require('../controllers/historyController');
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
router.get('/history',getHistoryReport);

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