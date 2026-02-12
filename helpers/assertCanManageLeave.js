module.exports = function assertCanManageLeave(req, leave) {
  if (req.user.role !== 'admin') {
    throw new Error('Not authorized');
  }

  // ✅ Super Admin
  if (req.user.adminScope?.type === 'GLOBAL') {
    return;
  }

  // ✅ Branch Admin
  if (req.user.adminScope?.type === 'BRANCH') {
    const allowedBranches =
      (req.user.adminScope.branches || []).map(String);

    if (!allowedBranches.includes(String(leave.branch))) {
      throw new Error(
        'You are not allowed to manage leave for this branch'
      );
    }
    return;
  }

  throw new Error('Admin scope not allowed');
};
