// module.exports = function adminScopeMiddleware(req, res, next) {
//   const user = req.user;

//   if (!user || user.role !== 'admin') return next();

//   // Super Admin
//   if (user.adminScope?.type === 'GLOBAL') {
//     req.scopeFilter = {};
//     return next();
//   }

//   // Branch Admin
//   if (
//     user.adminScope?.type === 'BRANCH' &&
//     Array.isArray(user.adminScope.branches) &&
//     user.adminScope.branches.length
//   ) {
//     req.scopeFilter = {
//       branch: { $in: user.adminScope.branches }
//     };
//     return next();
//   }

//   return res.status(403).json({ message: 'Admin scope not allowed' });
// };

const User = require('../models/User');

module.exports = async function adminScopeMiddleware(req, res, next) {
  const user = req.user;

  // مش Admin → سيبه
  if (!user || user.role !== 'admin') return next();

  /* ===============================
     🟢 GLOBAL ADMIN → Full Access
  =============================== */
  if (user.adminScope?.type === 'GLOBAL') {
    return next();
  }

  /* ===============================
     🟡 BRANCH ADMIN
  =============================== */
  if (
    user.adminScope?.type === 'BRANCH' &&
    Array.isArray(user.adminScope.branches)
  ) {
    const allowedBranches = user.adminScope.branches.map(String);

    /* ===============================
       📖 READ REQUESTS (GET)
       مفيش أي validation هنا
    =============================== */
    // if (req.method === 'GET') {
    //   req.allowedBranches = allowedBranches;
    //   return next();
    // }
if (req.method === 'GET') {

   req.scopeFilter = {
      branches: { $in: allowedBranches }
   };

   return next();
}

    /* ===============================
       🔒 WRITE REQUESTS ONLY
       POST / PUT / PATCH / DELETE
    =============================== */
    const body = req.body || {};
    const query = req.query || {};

    const scope = body.scope ?? query.scope ?? null;
    const branch = body.branch ?? query.branch ?? null;
    const targetUser = body.user ?? query.user ?? null;

    // ❌ ممنوع Global
    if (scope === 'global') {
      return res.status(403).json({
        message: 'Branch admin cannot manage global data'
      });
    }

    // ❌ فرع مش تابع له
    if (scope === 'branch') {
      if (!branch || !allowedBranches.includes(String(branch))) {
        return res.status(403).json({
          message: 'You are not allowed to manage this branch'
        });
      }
    }

    // ❌ موظف خارج فروعه
    if (scope === 'user') {
      if (!targetUser) {
        return res.status(400).json({
          message: 'User is required'
        });
      }

      const userDoc = await User.findById(targetUser)
        .select('branches')
        .lean();

      const allowed = userDoc?.branches?.some(b =>
        allowedBranches.includes(String(b))
      );

      if (!allowed) {
        return res.status(403).json({
          message: 'You are not allowed to manage this user'
        });
      }
    }

    return next();
  }

  /* ===============================
     🚫 INVALID ADMIN SCOPE
  =============================== */
  return res.status(403).json({
    message: 'Admin scope not allowed'
  });
};

