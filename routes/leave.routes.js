

// routes/leave.js
const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

const { protect, adminOnly } = require('../middleware/auth');
const leaveController = require('../controllers/leaveController');
const Leave = require('../models/leave.model');

const protectAdminActions = require('../middleware/protectAdminActions');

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
// router.get('/my', protect, (req, res, next) => {
//   req.query.userId =req.user._id;
//   //  req.user.id || req.user.userId;
//     req.query.forceOwn  = 'true'; // ✅ flag جديد


//   return leaveController.getLeaves(req, res, next);
// });
// في الروتر
router.get('/my', protect, (req, res, next) => {
  // ✅ force query.user مباشرة بدل flag
  req.forceOwnLeaves = true; // ✅ على الـ req object مش query
  return leaveController.getLeaves(req, res, next);
});

// All leaves (admin)
router.get('/all', protect, adminOnly, adminScopeMiddleware,leaveController.getLeaves);

router.get('/availability', protect, leaveController.getLeaveAvailability);




// Leave summary per user (admin)
router.get(
  '/users/:userId/summary',
  protect,
  // adminOnly,
  // adminScopeMiddleware,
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
  protectAdminActions,
  validateObjectIdParam,
  leaveController.approveLeave
);

// Reject (admin)
router.put(
  '/:id/reject',
  protect,
  adminOnly,
  protectAdminActions,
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
