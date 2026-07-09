const express = require('express');
const router  = express.Router();

const { protect, adminOnly }  = require('../middleware/auth');
const protectAdminActions = require('../middleware/protectAdminActions');

const adminScopeMiddleware     = require('../middleware/adminScope.middleware');

const {
  addFeedback,
  getUserFeedbacks,
  updateFeedback,
  deleteFeedback,
} = require('../controllers/feedbackController');


// ➕ Add feedback
router.post(
  '/:id/feedback',
  protect,
  adminOnly,
  protectAdminActions,
  adminScopeMiddleware,
  addFeedback
);

// 📋 Get feedbacks (admin sees all, employee sees visibleToEmployee only)
router.get(
  '/:userId/feedback',
  protect,
  getUserFeedbacks
);

// ✏️ Update feedback
router.put(
  '/:userId/feedback/:feedbackId',
  protect,
  adminOnly,
    protectAdminActions,

  adminScopeMiddleware,
  updateFeedback
);

// ❌ Delete feedback (soft)
router.delete(
  '/:userId/feedback/:feedbackId',
  protect,
  adminOnly,
    protectAdminActions,

  adminScopeMiddleware,
  deleteFeedback
);


module.exports = router;