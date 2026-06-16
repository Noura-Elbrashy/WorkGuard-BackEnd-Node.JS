
// const User = require('../models/User');

// module.exports = async function adminScopeMiddleware(req, res, next) {
//   const user = req.user;

//   // مش Admin → سيبه
//   if (!user || user.role !== 'admin') return next();

//   /* ===============================
//      🟢 GLOBAL ADMIN → Full Access
//   =============================== */
//   if (user.adminScope?.type === 'GLOBAL') {
//     return next();
//   }

//   /* ===============================
//      🟡 BRANCH ADMIN
//   =============================== */
//   if (
//     user.adminScope?.type === 'BRANCH' &&
//     Array.isArray(user.adminScope.branches)
//   ) {
//     const allowedBranches = user.adminScope.branches.map(String);

//     /* ===============================
//        📖 READ REQUESTS (GET)
//        مفيش أي validation هنا
//     =============================== */
//     // if (req.method === 'GET') {
//     //   req.allowedBranches = allowedBranches;
//     //   return next();
//     // }
// if (req.method === 'GET') {

//    req.scopeFilter = {
//       branches: { $in: allowedBranches }
//    };

//    return next();
// }

//     /* ===============================
//        🔒 WRITE REQUESTS ONLY
//        POST / PUT / PATCH / DELETE
//     =============================== */
//     const body = req.body || {};
//     const query = req.query || {};

//     const scope = body.scope ?? query.scope ?? null;
//     const branch = body.branch ?? query.branch ?? null;
//     const targetUser = body.user ?? query.user ?? null;

//     // ❌ ممنوع Global
//     if (scope === 'global') {
//       return res.status(403).json({
//         message: 'Branch admin cannot manage global data'
//       });
//     }

//     // ❌ فرع مش تابع له
//     if (scope === 'branch') {
//       if (!branch || !allowedBranches.includes(String(branch))) {
//         return res.status(403).json({
//           message: 'You are not allowed to manage this branch'
//         });
//       }
//     }

//     // ❌ موظف خارج فروعه
//     if (scope === 'user') {
//       if (!targetUser) {
//         return res.status(400).json({
//           message: 'User is required'
//         });
//       }

//       const userDoc = await User.findById(targetUser)
//         .select('branches')
//         .lean();

//       const allowed = userDoc?.branches?.some(b =>
//         allowedBranches.includes(String(b))
//       );

//       if (!allowed) {
//         return res.status(403).json({
//           message: 'You are not allowed to manage this user'
//         });
//       }
//     }

//     return next();
//   }

//   /* ===============================
//      🚫 INVALID ADMIN SCOPE
//   =============================== */
//   return res.status(403).json({
//     message: 'Admin scope not allowed'
//   });
// };
//=============================2===================

// const User = require('../models/User');

// module.exports = async function adminScopeMiddleware(req, res, next) {
//   const user = req.user;
// console.log("ADMIN SCOPE MIDDLEWARE HIT");
//   // مش Admin → سيبه
//   if (!user || user.role !== 'admin') return next();

//   /* ===============================
//      🟢 GLOBAL ADMIN → Full Access
//   =============================== */
//   if (user.adminScope?.type === 'GLOBAL') {
//     return next();
//   }

//   /* ===============================
//      🟡 BRANCH ADMIN
//   =============================== */
//   if (
//     user.adminScope?.type === 'BRANCH' &&
//     Array.isArray(user.adminScope.branches) &&
//     user.adminScope.branches.length > 0
//   ) {
//     const allowedBranches = user.adminScope.branches.map(String);

//     /* ===============================
//        📖 READ REQUESTS (GET)
//     =============================== */
//     if (req.method === 'GET') {
//       req.scopeFilter = {
//         branches: { $in: allowedBranches }
//       };
//       return next();
//     }

//     /* ===============================
//        🔒 WRITE REQUESTS ONLY
//        POST / PUT / PATCH / DELETE
//     =============================== */
//     const body = req.body || {};
//     const query = req.query || {};

//     // const scope = body.scope ?? query.scope ?? null;
//     // const branch = body.branch ?? query.branch ?? null;
//     // const targetUser = body.user ?? query.user ?? null;


    
// const scope = body.scope ?? query.scope ?? null;

// const branch =
//   body.branch ??
//   body.scopeId ??
//   query.branch ??
//   query.scopeId ??
//   null;

// const targetUser =
//   body.user ??
//   body.scopeId ??
//   query.user ??
//   query.scopeId ??
//   null;

  

// /* ===============================
//    POLICY UPDATE / ACTIVATE / DELETE
//    لا يحتاج scope
// =============================== */

// if (
//   ['PUT','PATCH','DELETE'].includes(req.method) &&
//   (
//     req.originalUrl.includes('overtime-policies') ||
//     req.originalUrl.includes('bonus-policies') 
//   )
// ) {
//   return next();
// }
//     // ✅ FIX: scope مش optional في الـ write requests
//     // الـ bug القديم: لو scope = null كان بيعدي من غير validation!
//     if (!scope) {
//       return res.status(400).json({
//         message: 'scope is required for write operations'
//       });
//     }

//     // ❌ ممنوع Global
//     if (scope === 'global') {
//       return res.status(403).json({
//         message: 'Branch admin cannot manage global data'
//       });
//     }

//     // ❌ فرع مش تابع له
//     if (scope === 'branch') {
//       if (!branch || !allowedBranches.includes(String(branch))) {
//         return res.status(403).json({
//           message: 'You are not allowed to manage this branch'
//         });
//       }
//     }

//     // ❌ موظف خارج فروعه
//     if (scope === 'user') {
//       if (!targetUser) {
//         return res.status(400).json({
//           message: 'User is required'
//         });
//       }

//       const userDoc = await User.findById(targetUser)
//         .select('branches')
//         .lean();

//       if (!userDoc) {
//         return res.status(404).json({ message: 'Target user not found' });
//       }

//       const allowed = userDoc.branches?.some(b =>
//         allowedBranches.includes(String(b))
//       );

//       if (!allowed) {
//         return res.status(403).json({
//           message: 'You are not allowed to manage this user'
//         });
//       }
//     }

//     // ✅ FIX: scope قيمة غير معروفة
//     if (!['branch', 'user', 'global'].includes(scope)) {
//       return res.status(400).json({
//         message: `Invalid scope value: ${scope}`
//       });
//     }

//     return next();
//   }

//   /* ===============================
//      🚫 INVALID ADMIN SCOPE
//   =============================== */
//   return res.status(403).json({
//     message: 'Admin scope not configured or invalid'
//   });
// };















//============================3===================================================================




// const User = require('../models/User');

// module.exports = async function adminScopeMiddleware(req, res, next) {

//   const user = req.user;

//   console.log("ADMIN SCOPE MIDDLEWARE HIT");

//   /* ===============================
//      Not admin → skip
//   =============================== */

//   if (!user || user.role !== 'admin') {
//     return next();
//   }

//   /* ===============================
//      GLOBAL ADMIN → Full Access
//   =============================== */

//   if (user.adminScope?.type === 'GLOBAL') {
//     return next();
//   }

//   /* ===============================
//      BRANCH ADMIN
//   =============================== */

//   if (
//     user.adminScope?.type === 'BRANCH' &&
//     Array.isArray(user.adminScope.branches) &&
//     user.adminScope.branches.length > 0
//   ) {

//     const allowedBranches = user.adminScope.branches.map(String);

//     /* ===============================
//        READ REQUESTS (GET)
//     =============================== */

//     if (req.method === 'GET') {

//       req.scopeFilter = {
//         branches: { $in: allowedBranches }
//       };

//       return next();
//     }

//     /* ===============================
//        WRITE REQUESTS
//        POST / PUT / PATCH / DELETE
//     =============================== */

//     const body = req.body || {};
//     const query = req.query || {};

//     const scope = body.scope ?? query.scope ?? null;

//     const branch =
//       body.branch ??
//       body.scopeId ??
//       query.branch ??
//       query.scopeId ??
//       null;

//     const targetUser =
//       body.user ??
//       body.userId ??
//       body.scopeId ??
//       query.user ??
//       query.userId ??
//       query.scopeId ??
//       null;

//     /* ===============================
//        Detect POLICY resources
//     =============================== */

//     const POLICY_ROUTES = [
//       'overtime-policies',
//       'bonus-policies',
//       'attendance-policies'
//     ];

//     const isPolicyRoute = POLICY_ROUTES.some(route =>
//       // req.originalUrl.includes(route)
//       req.baseUrl.includes(route)
//     );

//     /* ===============================
//        POLICY SECURITY
//     =============================== */

//     // if (isPolicyRoute) {

//     //   if (!scope) {
//     //     return res.status(400).json({
//     //       message: 'scope is required for policy operations'
//     //     });
//     //   }
// if (isPolicyRoute) {

//   /* ===============================
//      CREATE POLICY → scope required
//   =============================== */

//   if (req.method === 'POST') {

//     if (!scope) {
//       return res.status(400).json({
//         message: 'scope is required when creating a policy'
//       });
//     }

//   }

//   /* ===============================
//      UPDATE / ACTIVATE / DELETE
//      scope not required
//   =============================== */

//   // if (req.method !== 'POST') {
//   //   return next();
//   // }
// if (['PUT','PATCH','DELETE'].includes(req.method)) {
//   return next();
// }
  
//       if (!['global','branch','department','role','user'].includes(scope)) {
//         return res.status(400).json({
//           message: `Invalid scope value: ${scope}`
//         });
//       }

//       if (scope === 'global') {
//         return res.status(403).json({
//           message: 'Branch admin cannot manage global policies'
//         });
//       }

//       /* ===== Branch Policy ===== */

//       if (scope === 'branch') {

//         if (!branch || !allowedBranches.includes(String(branch))) {
//           return res.status(403).json({
//             message: 'You are not allowed to manage this branch'
//           });
//         }

//       }

//       /* ===== User Policy ===== */

//       if (scope === 'user') {

//         if (!targetUser) {
//           return res.status(400).json({
//             message: 'User is required'
//           });
//         }

//         const userDoc = await User.findById(targetUser)
//           .select('branches')
//           .lean();

//         if (!userDoc) {
//           return res.status(404).json({
//             message: 'Target user not found'
//           });
//         }

//         const allowed = userDoc.branches?.some(b =>
//           allowedBranches.includes(String(b))
//         );

//         if (!allowed) {
//           return res.status(403).json({
//             message: 'You are not allowed to manage this user'
//           });
//         }

//       }

//       return next();
//     }

//     /* ===============================
//        USER BASED RESOURCES
//        (OvertimeEntry / Attendance / Payroll / Leave)
//     =============================== */

//     if (targetUser) {

//       const userDoc = await User.findById(targetUser)
//         .select('branches')
//         .lean();

//       if (!userDoc) {
//         return res.status(404).json({
//           message: 'Target user not found'
//         });
//       }

//       const allowed = userDoc.branches?.some(b =>
//         allowedBranches.includes(String(b))
//       );

//       if (!allowed) {
//         return res.status(403).json({
//           message: 'You are not allowed to manage this user'
//         });
//       }

//     }

//     return next();

//   }

//   /* ===============================
//      INVALID ADMIN SCOPE
//   =============================== */

//   return res.status(403).json({
//     message: 'Admin scope not configured or invalid'
//   });

// };

//------------------------------------------------------------------------------------------------------






// middleware/adminScopeMiddleware.js
// ✅ tenantId في الـ User queries — موظف من شركة تانية مش بيتعرف عليه

const User = require('../models/User');

module.exports = async function adminScopeMiddleware(req, res, next) {
  const user = req.user;

  //console.log('ADMIN SCOPE MIDDLEWARE HIT');

  if (!user || user.role !== 'admin') return next();

  if (user.adminScope?.type === 'GLOBAL') return next();

  if (
    user.adminScope?.type === 'BRANCH' &&
    Array.isArray(user.adminScope.branches) &&
    user.adminScope.branches.length > 0
  ) {
    const allowedBranches = user.adminScope.branches.map(String);

    /* GET */
    if (req.method === 'GET') {
      req.scopeFilter = { branches: { $in: allowedBranches } };
      return next();
    }

    /* WRITE */
    const body  = req.body  || {};
    const query = req.query || {};

    const scope = body.scope ?? query.scope ?? null;

    const branch =
      body.branch  ?? body.scopeId  ?? query.branch  ?? query.scopeId  ?? null;

    const targetUser =
      body.user ?? body.userId ?? body.scopeId ??
      query.user ?? query.userId ?? query.scopeId ?? null;

    const POLICY_ROUTES = ['overtime-policies', 'bonus-policies', 'attendance-policies'];
    const isPolicyRoute = POLICY_ROUTES.some(route => req.baseUrl.includes(route));

    /* POLICY ROUTES */
    if (isPolicyRoute) {

      if (req.method === 'POST' && !scope)
        return res.status(400).json({ message: 'scope is required when creating a policy' });

      if (['PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

      if (!['global', 'branch', 'department', 'role', 'user'].includes(scope))
        return res.status(400).json({ message: `Invalid scope value: ${scope}` });

      if (scope === 'global')
        return res.status(403).json({ message: 'Branch admin cannot manage global policies' });

      if (scope === 'branch') {
        if (!branch || !allowedBranches.includes(String(branch)))
          return res.status(403).json({ message: 'You are not allowed to manage this branch' });
      }

      if (scope === 'user') {
        if (!targetUser) return res.status(400).json({ message: 'User is required' });

        // ✅ tenantId في الـ User.findOne
        const userDoc = await User.findOne({ _id: targetUser, tenantId: req.tenantId })
          .select('branches').lean();

        if (!userDoc) return res.status(404).json({ message: 'Target user not found' });

        const allowed = userDoc.branches?.some(b => allowedBranches.includes(String(b)));
        if (!allowed) return res.status(403).json({ message: 'You are not allowed to manage this user' });
      }

      return next();
    }

    /* USER-BASED RESOURCES */
    if (targetUser) {
      // ✅ tenantId في الـ User.findOne
      const userDoc = await User.findOne({ _id: targetUser, tenantId: req.tenantId })
        .select('branches').lean();

      if (!userDoc) return res.status(404).json({ message: 'Target user not found' });

      const allowed = userDoc.branches?.some(b => allowedBranches.includes(String(b)));
      if (!allowed) return res.status(403).json({ message: 'You are not allowed to manage this user' });
    }

    return next();
  }

  return res.status(403).json({ message: 'Admin scope not configured or invalid' });
};