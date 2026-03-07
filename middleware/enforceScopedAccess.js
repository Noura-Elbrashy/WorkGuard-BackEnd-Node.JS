// mirge 
// enforceUserScope
// enforceCreationScope
// verifyUserScope
// verifyBranchScope




// const scopeGuard = require('../security/scopeGuard');

// module.exports = function enforceScopedAccess(options = {}) {

//   const {
//     userKey = 'userId',
//     branchKey = 'branchId',
//     allowCreationCheck = true,
//   } = options;

//   return async function(req, res, next) {

//     try {

//       if (!req.user) {
//         return res.status(401).json({
//           message: 'Unauthorized'
//         });
//       }

//       /* =========================
//          GLOBAL ADMIN → bypass
//       ========================= */
//       if (scopeGuard.isGlobalAdmin(req.user)) {
//         return next();
//       }

//       /* =========================
//          Resolve Targets
//       ========================= */

//       const targetUser =
//         req.params[userKey] ||
//         req.params.id ||
//         req.body[userKey] ||
//         req.query[userKey];

//       const targetBranch =
//         req.params[branchKey] ||
//         req.body[branchKey] ||
//         req.query[branchKey];

//       /* =========================
//          USER ACCESS
//       ========================= */
//       if (targetUser) {

//         const allowed =
//           await scopeGuard.canAccessUser(
//             req.user,
//             targetUser
//           );

//         if (!allowed) {
//           return res.status(403).json({
//             message: 'User outside your scope'
//           });
//         }
//       }

//       /* =========================
//          BRANCH ACCESS
//       ========================= */
//       if (targetBranch) {

//         const allowed =
//           await scopeGuard.canAccessBranch(
//             req.user,
//             targetBranch
//           );

//         if (!allowed) {
//           return res.status(403).json({
//             message: 'Branch outside your scope'
//           });
//         }
//       }

//       /* =========================
//          CREATION CHECK
//       ========================= */

//       if (
//         allowCreationCheck &&
//         req.method === 'POST'
//       ) {

//         const branches =
//           req.body.branches ||
//           req.body.branch;

//         if (branches) {

//           const branchList =
//             Array.isArray(branches)
//               ? branches
//               : [branches];

//           for (const b of branchList) {

//             const allowed =
//               await scopeGuard.canAccessBranch(
//                 req.user,
//                 b
//               );

//             if (!allowed) {
//               return res.status(403).json({
//                 message:
//                   'Cannot create resource outside your scope'
//               });
//             }
//           }
//         }
//       }

//       next();

//     } catch (err) {

//       console.error(
//         'ScopedAccess error:',
//         err
//       );

//       res.status(500).json({
//         message: 'Authorization failed'
//       });

//     }

//   };
// };

const scopeGuard = require('../security/scopeGuard');

module.exports = function enforceScopedAccess(options = {}) {

  const {
    userKey = 'userId',
    branchKey = 'branchId',
    allowCreationCheck = true,
    // ✅ option جديدة: هل لازم يكون في target؟
    requireTarget = false
  } = options;

  return async function (req, res, next) {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      /* =========================
         GLOBAL ADMIN → bypass
      ========================= */
      if (scopeGuard.isGlobalAdmin(req.user)) {
        return next();
      }

      /* =========================
         Resolve Targets
      ========================= */
      const targetUser =
        req.params[userKey] ||
        req.params.id ||
        req.body[userKey] ||
        req.query[userKey];

      const targetBranch =
        req.params[branchKey] ||
        req.body[branchKey] ||
        req.query[branchKey];

      // ✅ FIX: لو مفيش target والـ route محتاج target → ارفض
      // الـ bug القديم: مفيش targetUser ولا targetBranch → بيعدي أي حد مش global admin
      if (!targetUser && !targetBranch) {
        if (requireTarget) {
          return res.status(400).json({
            message: 'Target user or branch is required'
          });
        }
        // لو مش required → اسمح بالـ pass (مثلاً dashboard عام)
        return next();
      }

      /* =========================
         USER ACCESS
      ========================= */
      if (targetUser) {
        const allowed = await scopeGuard.canAccessUser(
          req.user,
          targetUser
        );

        if (!allowed) {
          return res.status(403).json({
            message: 'User outside your scope'
          });
        }
      }

      /* =========================
         BRANCH ACCESS
      ========================= */
      if (targetBranch) {
        const allowed = await scopeGuard.canAccessBranch(
          req.user,
          targetBranch
        );

        if (!allowed) {
          return res.status(403).json({
            message: 'Branch outside your scope'
          });
        }
      }

      /* =========================
         CREATION CHECK
      ========================= */
      if (allowCreationCheck && req.method === 'POST') {
        const branches =
          req.body.branches ||
          req.body.branch;

        if (branches) {
          const branchList = Array.isArray(branches)
            ? branches
            : [branches];

          for (const b of branchList) {
            const allowed = await scopeGuard.canAccessBranch(
              req.user,
              b
            );

            if (!allowed) {
              return res.status(403).json({
                message: 'Cannot create resource outside your scope'
              });
            }
          }
        }
      }

      next();

    } catch (err) {
      console.error('ScopedAccess error:', err.message);
      res.status(500).json({ message: 'Authorization failed' });
    }
  };
};