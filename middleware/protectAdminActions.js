const mongoose = require('mongoose');
const User = require('../models/User');

module.exports = async function protectAdminActions(req, res, next) {
  try {
    const currentUser = req.user;

    if (!currentUser) return next();

    const tenantId = req.tenantId;

    // 🧠 استخرج الـ target user من أي مكان
    const targetUserId =
      req.params.userId ||
      req.params.id ||
      req.body.userId ||
      req.body.user ||
      req.query.userId ||
      req.query.user ||
      null;

    // لو مفيش target خلاص
    if (!targetUserId) return next();

    // validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({ message: 'Invalid target user id' });
    }

    // 🧠 هل هو بيعمل action على نفسه؟
    const isSelfAction =
      currentUser._id.toString() === targetUserId.toString();

    const isAdmin = currentUser.role === 'admin';

    const isBranchAdmin =
      isAdmin && currentUser.adminScope?.type === 'BRANCH';

    const isGlobalAdmin =
      isAdmin && currentUser.adminScope?.type === 'GLOBAL';

    // 🔥 1. منع أي self action للـ Branch Admin
    if (isBranchAdmin && isSelfAction) {
      return res.status(403).json({
        message: 'Branch admin cannot perform actions on themselves',
      });
    }

    // 🔥 2. لو Global Admin → تمام
    if (isGlobalAdmin) return next();

    // 🔥 3. لو مش Branch Admin → سيبه
    if (!isBranchAdmin) return next();

    // 🧠 4. هات بيانات اليوزر الهدف (مع tenant)
    const targetUser = await User.findOne({
      _id: targetUserId,
      tenantId: tenantId,
    })
      .select('branches role')
      .lean();

    if (!targetUser) {
      return res.status(404).json({ message: 'Target user not found' });
    }

    const allowedBranches = (currentUser.adminScope.branches || []).map(String);

    const targetBranches = (targetUser.branches || []).map(String);

    const hasAccess = targetBranches.some(b =>
      allowedBranches.includes(b)
    );

    // 🔥 5. منع التعامل خارج نطاق الفروع
    if (!hasAccess) {
      return res.status(403).json({
        message: 'You are not allowed to manage this user',
      });
    }

    // 🔥 6. منع Branch Admin يتحكم في Admin أعلى منه
    const isTargetAdmin = targetUser.role === 'admin';

    if (isTargetAdmin) {
      return res.status(403).json({
        message: 'You cannot manage another admin',
      });
    }

    // 🔥 7. منع approve لنفسه (extra safety)
    const isApprovalAction =
      req.baseUrl.includes('approve') ||
      req.baseUrl.includes('reject');

    if (isBranchAdmin && isSelfAction && isApprovalAction) {
      return res.status(403).json({
        message: 'You cannot approve or reject your own requests',
      });
    }

    return next();
  } catch (error) {
    console.error('[protectAdminActions] error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};