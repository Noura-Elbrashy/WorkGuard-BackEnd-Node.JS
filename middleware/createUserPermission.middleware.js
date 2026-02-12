module.exports = function canCreateUser(req, res, next) {
  const creator = req.user;
  const { role, branches } = req.body;

  // Branch Admin
  if (
    creator.role === 'admin' &&
    creator.adminScope?.type === 'BRANCH'
  ) {
    // ❌ ممنوع يعمل admin
    if (role === 'admin') {
      return res.status(403).json({
        message: 'Branch admin cannot create admin users'
      });
    }

    // ❌ ممنوع يضيف موظف في برانش مش تبعه
    const allowed = branches?.every(b =>
      creator.adminScope.branches
        .map(id => id.toString())
        .includes(b)
    );

    if (!allowed) {
      return res.status(403).json({
        message: 'Cannot assign user to branches outside your scope'
      });
    }
  }

  next();
};
