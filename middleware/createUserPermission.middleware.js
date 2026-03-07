// module.exports = function canCreateUser(req, res, next) {
//   const creator = req.user;
//   const { role, branches } = req.body;

//   // Branch Admin
//   if (
//     creator.role === 'admin' &&
//     creator.adminScope?.type === 'BRANCH'
//   ) {
//     // ❌ ممنوع يعمل admin
//     if (role === 'admin') {
//       return res.status(403).json({
//         message: 'Branch admin cannot create admin users'
//       });
//     }

//     // ❌ ممنوع يضيف موظف في برانش مش تبعه
//     const allowed = branches?.every(b =>
//       creator.adminScope.branches
//         .map(id => id.toString())
//         .includes(b)
//     );

//     if (!allowed) {
//       return res.status(403).json({
//         message: 'Cannot assign user to branches outside your scope'
//       });
//     }
//   }

//   next();
// };

module.exports = function canCreateUser(req, res, next) {
  const creator = req.user;
  const { role, branches } = req.body;

  // ✅ Global Admin → full access
  if (
    creator.role === 'admin' &&
    creator.adminScope?.type === 'GLOBAL'
  ) {
    return next();
  }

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

    // ✅ FIX: branches لازم تكون موجودة ومش فاضية
    // الـ bug القديم: branches?.every() على undefined بترجع undefined = truthy = bypass!
    if (!branches || !Array.isArray(branches) || branches.length === 0) {
      return res.status(400).json({
        message: 'Branches are required when creating a user'
      });
    }

    const allowedBranches = creator.adminScope.branches.map(id =>
      id.toString()
    );

    // ✅ كل branch في الـ request لازم تكون في نطاق الـ branch admin
    const allAllowed = branches.every(b =>
      allowedBranches.includes(b.toString())
    );

    if (!allAllowed) {
      return res.status(403).json({
        message: 'Cannot assign user to branches outside your scope'
      });
    }
  }

  next();
};