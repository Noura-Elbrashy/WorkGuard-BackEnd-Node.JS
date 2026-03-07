// // routes/leave.js
// const express = require('express');
// const router = express.Router();
// const mongoose = require('mongoose');

// const { protect, adminOnly } = require('../middleware/auth');
// const leaveController = require('../controllers/leaveController');

// // helper middleware: validate Mongo ObjectId param
// function validateObjectIdParam(req, res, next) {
//   const id = req.params.id;
//   if (!mongoose.Types.ObjectId.isValid(id)) {
//     return res.status(400).json({ message: 'Invalid id parameter' });
//   }
//   next();
// }

// // owner-or-admin middleware for breakdown (allows owner or admin)
// async function ownerOrAdmin(req, res, next) {
//   // protect must run first to set req.user
//   const isAdmin = req.user && (req.user.role === 'admin' || req.user.isAdmin);
//   if (isAdmin) return next();

//   // if not admin, check ownership: load leave and compare
//   try {
//     const Leave = require('../models/leave.model');
//     const leave = await Leave.findById(req.params.id).select('user').lean();
//     if (!leave) return res.status(404).json({ message: 'Leave not found' });
//     const uid = String(req.user.id || req.user.userId);
//     if (String(leave.user) === uid) return next();
//     return res.status(403).json({ message: 'Forbidden' });
//   } catch (err) {
//     console.error('ownerOrAdmin error:', err);
//     return res.status(500).json({ message: 'Server error' });
//   }
// }

// // Routes
// router.post('/', protect, leaveController.submitLeave);

// // Get my leaves (force userId in query then forward)
// router.get('/my', protect, (req, res, next) => {
//   req.query = req.query || {};
//   req.query.userId = req.user.id || req.user.userId;
//   return leaveController.getLeaves(req, res, next);
// });

// // Get all leaves (admin)
// router.get('/all', protect, adminOnly, leaveController.getLeaves);

// // Get leave summary for a user (admin)

// // router.get('/:id/summary', protect, validateObjectIdParam, ownerOrAdmin, leaveController.getLeaveSummary);
// // routes/leave.js
// router.get(
//   '/users/:userId/summary',protect,adminOnly,
// leaveController.getLeaveSummary
// );

// // IMPORTANT: put more specific route BEFORE the param route
// // Get per-day breakdown for a leave (admin or owner)
// router.get('/:id/breakdown', protect, validateObjectIdParam, ownerOrAdmin, leaveController.getLeaveBreakdown);

// // Get a single leave by id
// router.get('/:id', protect, validateObjectIdParam, leaveController.getLeaveById);

// // Approve a leave (admin)
// router.put('/:id/approve', protect, adminOnly, validateObjectIdParam, leaveController.approveLeave);

// // Reject a leave (admin)
// router.put('/:id/reject', protect, adminOnly, validateObjectIdParam, leaveController.rejectLeave);
// // Cancel a leave (owner or admin)
// // Cancel leave
// router.put(
//   '/:id/cancel',
//   protect,
//   validateObjectIdParam,
//   leaveController.cancelLeave
// );


// module.exports = router;


// routes/leave.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const { protect, adminOnly } = require('../middleware/auth');
const leaveController = require('../controllers/leaveController');
const Leave = require('../models/leave.model');
const adminScopeMiddleware = require('../middleware/adminScope.middleware');

// =========================
// Helpers
// =========================
function validateObjectIdParam(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id parameter' });
  }
  next();
}

// Owner OR Admin access
async function ownerOrAdmin(req, res, next) {
  const isAdmin = req.user?.role === 'admin' || req.user?.isAdmin;
  if (isAdmin) return next();

  try {
    const leave = await Leave.findById(req.params.id)
      .select('user')
      .lean();

    if (!leave) {
      return res.status(404).json({ message: 'Leave not found' });
    }

    const uid = String(req.user._id);
    // (req.user.id || req.user.userId);
    if (String(leave.user) === uid) return next();

    return res.status(403).json({ message: 'Forbidden' });
  } catch (err) {
    console.error('ownerOrAdmin error:', err);
    return res.status(500).json({ message: 'Server error' });
  }
}

// =========================
// Routes
// =========================

// Submit leave (staff / admin)
router.post('/', protect, leaveController.submitLeave);

// My leaves (force userId)
router.get('/my', protect, (req, res, next) => {
  req.query.userId =req.user._id;
  //  req.user.id || req.user.userId;
  return leaveController.getLeaves(req, res, next);
});


// All leaves (admin)
router.get('/all', protect, adminOnly, adminScopeMiddleware,leaveController.getLeaves);

router.get('/leaves/availability', protect, leaveController.getLeaveAvailability);

// Leave summary per user (admin)
router.get(
  '/users/:userId/summary',
  protect,
  adminOnly,
  adminScopeMiddleware,
  leaveController.getLeaveSummary
);

router.get(
  '/users/:userId/effective-policy',
  protect,ownerOrAdmin, leaveController.getEffectiveLeavePolicyForUser
);


router.get(
  '/users/:userId/leave-year',
  protect,
  leaveController.getUserLeaveYear
);

// Leave breakdown (admin OR owner)
router.get(
  '/:id/breakdown',
  protect,
  validateObjectIdParam,
  ownerOrAdmin,
  leaveController.getLeaveBreakdown
);







// Single leave
router.get(
  '/:id',
  protect,
  validateObjectIdParam,
  leaveController.getLeaveById
);

// Approve (admin)
router.put(
  '/:id/approve',
  protect,
  adminOnly,
  validateObjectIdParam,
  leaveController.approveLeave
);

// Reject (admin)
router.put(
  '/:id/reject',
  protect,
  adminOnly,
  validateObjectIdParam,
  leaveController.rejectLeave
);

// Cancel
// - pending: owner OR admin
// - approved: admin only (handled in controller)
router.put(
  '/:id/cancel',
  protect,
  validateObjectIdParam,
  leaveController.cancelLeave
);

module.exports = router;
