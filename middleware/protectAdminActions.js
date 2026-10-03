const mongoose = require('mongoose');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const PayrollRun = require('../models/PayrollRun');
module.exports = async function protectAdminActions(req, res, next) {
  try {
    const currentUser = req.user;

    if (!currentUser) return next();

    const tenantId = req.tenantId;

    // 🧠 استخرج الـ target user من أي مكان
    // const targetUserId =
    //   req.params.userId ||
    //   req.params.id ||
    //   req.body.userId ||
    //   req.body.user ||
    //   req.query.userId ||
    //   req.query.user ||
    //   null;
/* ============================================================
   Resolve target user safely
   IMPORTANT:
   /attendance/attendance/:id
   req.params.id = Attendance ID
   وليس User ID
============================================================ */

// let targetUserId =
//   req.params.userId ||
//   req.body.userId ||
//   req.body.user ||
//   req.query.userId ||
//   req.query.user ||
//   null;
let targetUserId =
  req.params.userId ||
  req.body?.userId ||
  req.body?.user ||
  req.query?.userId ||
  req.query?.user ||
  null;
/* ============================================================
   Attendance Edit special case
   لا يؤثر على أي route آخر يستخدم params.id كـ User ID
============================================================ */

const isAttendanceEdit =
  req.method === 'PATCH' &&
  req.route?.path === '/attendance/:id';

if (isAttendanceEdit && req.params.id) {

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      message: 'Invalid attendance record id'
    });
  }

  const attendance = await Attendance.findOne({
    _id: req.params.id,
    tenantId
  })
    .select('user')
    .lean();

  if (!attendance) {
    return res.status(404).json({
      message: 'Attendance record not found'
    });
  }

  if (!attendance.user) {
    return res.status(404).json({
      message: 'Related user not found'
    });
  }

  targetUserId = attendance.user;
}



/* ============================================================
   Payroll Run special case
   /:id/adjustment → req.params.id = PayrollRun ID وليس User ID
============================================================ */
const isPayrollAdjustment =
  req.method === 'PATCH' &&
  req.route?.path === '/:id/adjustment';

if (isPayrollAdjustment && req.params.id) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid payroll run id' });
  }

  const run = await PayrollRun.findOne({
    _id: req.params.id,
    tenantId
  })
    .select('user')
    .lean();

  if (!run) {
    return res.status(404).json({ message: 'Payroll not found' });
  }

  if (!run.user) {
    return res.status(404).json({ message: 'Related user not found' });
  }

  targetUserId = run.user;
}
/* ============================================================
   Existing behavior for all other routes
============================================================ */

if (!targetUserId && req.params.id) {
  targetUserId = req.params.id;
}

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
    // if (isBranchAdmin && isSelfAction) {
    //   return res.status(403).json({
    //     message: 'Branch admin cannot perform actions on themselves',
    //   });
    // }
if (isBranchAdmin && isSelfAction) {
  return res.status(403).json({
    message: isAttendanceEdit
      ? 'Branch admin cannot modify their own attendance'
      : 'Branch admin cannot perform actions on themselves',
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