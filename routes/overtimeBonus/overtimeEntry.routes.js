const express = require('express');
const router  = express.Router();

const {
  getEntries,
  getEntryById,
  addExceptional,
  approveEntry,
  rejectEntry,
  deleteEntry,
  getOvertimeStats,
  bulkApprove,
  bulkReject
} = require('../../controllers/overtimeBonus/overtimeEntry.controller');

const { protect, adminOnly } = require('../../middleware/auth');

const protectAdminActions = require('../../middleware/protectAdminActions');

const adminScopeMiddleware = require('../../middleware/adminScope.middleware');

/* ==============================================
   📋 OvertimeEntry Routes

   Base: /api/overtime-entries
============================================== */
// GET /api/overtime-entries/stats
router.get(
  '/stats',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getOvertimeStats
);
// GET  /api/overtime-entries?userId=&type=&status=&dateFrom=&dateTo=
router.get(
  '/',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getEntries
);



// POST /api/overtime-entries/exceptional
// ⚠️ قبل /:id عشان مش يتعامل معاه كـ id
router.post(
  '/exceptional',
  protect,
  adminOnly,
  protectAdminActions,
  adminScopeMiddleware,
  addExceptional
);


// POST /api/overtime-entries/bulk-approve
// body: { entryIds: [...] }  أو  { allPending: true, dateFrom?, dateTo? }
router.post(
  '/bulk-approve',
  protect,
  adminOnly,
  adminScopeMiddleware,
  bulkApprove
);

// POST /api/overtime-entries/bulk-reject
// body: { entryIds: [...] | allPending: true, reason }
router.post(
  '/bulk-reject',
  protect,
  adminOnly,
  adminScopeMiddleware,
  bulkReject
);

// GET /api/overtime-entries/:id
router.get(
  '/:id',
  protect,
  adminOnly,
  adminScopeMiddleware,
  getEntryById
);

// PATCH /api/overtime-entries/:id/approve
router.patch(
  '/:id/approve',
  protect,
  adminOnly,
  adminScopeMiddleware,
  approveEntry
);

// PATCH /api/overtime-entries/:id/reject
router.patch(
  '/:id/reject',
  protect,
  adminOnly,
  adminScopeMiddleware,
  rejectEntry
);

// DELETE /api/overtime-entries/:id  (manual only)
router.delete(
  '/:id',
  protect,
  adminOnly,
  deleteEntry
);

module.exports = router;