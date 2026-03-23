// //security/scopeQueryBuilder.js
// //فايل الREAD المونجو بيفلتر الاول وبيبعت الداتا المسموحه مش كل الداتا 
// // Builders = READ ONLY
// const mongoose = require('mongoose');
// const User = require('../models/User');



// /* ─────────────────────────────────────────────────────────────
//    HELPERS
// ───────────────────────────────────────────────────────────── */

// /**
//  * TRUE if admin is global
//  */
// const isGlobal = (admin) =>
//   admin?.adminScope?.type === 'GLOBAL';

// /**
//  * return allowed branch ids as ObjectIds
//  */
// const allowedBranchIds = (admin) => {

//   if (isGlobal(admin)) return null;

//   return admin.adminScope.branches.map(
//     // id => new mongoose.Types.ObjectId(id)
//      id => new mongoose.Types.ObjectId(String(id))
//   );
// };


// /* =====================================================
//    USER SCOPE
// ===================================================== */

// // function buildUserScope(admin){

// //   if (isGlobal(admin)) return {};

// //   return {
// //     branches: {
// //       $in: allowedBranchIds(admin)
// //     }
// //   };
// // }
// function buildUserScope(admin){

//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);

//   if (!branches?.length) {
//     return { _id: null }; // match nothing intentionally
//   }

//   return {
//     branches: { $in: branches }
//   };
// }


// /* =====================================================
//    ATTENDANCE SCOPE
//    ⚠️ CRITICAL — employees may belong to multiple branches
// ===================================================== */

// function buildAttendanceScope(admin){

//   if (isGlobal(admin)) return {};

//   return {
//     branch: {
//       $in: allowedBranchIds(admin)
//     }
//   };
// }


// /* =====================================================
//    DAILY SUMMARY SCOPE
//    (depends on USER not branch sometimes)
// ===================================================== */

// function buildSummaryScope(admin){

//   if (isGlobal(admin)) return {};

//   return {
//     userBranches: {
//       $in: allowedBranchIds(admin)
//     }
//   };
// }


// /* =====================================================
//    PAYROLL SCOPE
// ===================================================== */

// function buildPayrollScope(admin){

//   if (isGlobal(admin)) return {};

//   return {
//     branches: {
//       $in: allowedBranchIds(admin)
//     }
//   };
// }



// /* =====================================================
//    GENERIC BUILDER (Most Powerful)
// ===================================================== */

// function buildScopedQuery(admin, options = {}){

//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);

//   const query = {};

//   if (options.branchField){
//     query[options.branchField] = { $in: branches };
//   }

//   if (options.userBranchesField){
//     query[options.userBranchesField] = { $in: branches };
//   }

//   return query;
// }

// //
// // module.exports = 
// function buildBranchScopeQuery(admin){

//   if (admin.adminScope?.type === 'GLOBAL') {
//     return {};
//   }

//   return {
//     _id: { $in: admin.adminScope.branches }
//   };
// };


// function buildPermissionReadScope(admin, mode = 'standalone') {
//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);
//   if (!branches?.length) return { _id: null }; // match nothing

//   /* ── Standalone RemotePermission model ── */
//   if (mode === 'standalone') {
//     return {
//       $or: [
//         { branch: { $in: branches } }, // إذن فرع محدد
//         { branch: null }               // إذن global — branch admin يشوفه لكن ما يعدلوش
//       ]
//     };
//   }

//   /* ── Embedded in User (legacy / old aggregations) ── */
//   return {
//     $or: [
//       { 'remotePermissions.branchId': { $in: branches } },
//       { 'remotePermissions.branchId': null }
//     ]
//   };
// }

// // function buildPermissionReadScope(admin){

// //   if (isGlobal(admin)) return {};

// //   const branches = allowedBranchIds(admin);

// //   if (!branches?.length){
// //     return { _id: null }; // match nothing
// //   }

// //   return {
// //     $or: [

// //       // permission for admin branches
// //       { 'remotePermissions.branchId': { $in: branches } },

// //       // global permissions
// //       { 'remotePermissions.branchId': null }

// //     ]
// //   };
// // }

// module.exports = {
//   buildUserScope,
//   buildAttendanceScope,
//   buildSummaryScope,
//   buildPayrollScope,
//   buildScopedQuery,
//   buildBranchScopeQuery,
//   buildPermissionReadScope,
// };


//=======================================================================================================






// // security/scopeQueryBuilder.js
// // فايل الـ READ — MongoDB بيفلتر الأول ويبعت الداتا المسموحة مش كل الداتا
// // Builders = READ ONLY
// 'use strict';

// const mongoose = require('mongoose');
// const User     = require('../models/User');

// /* ─────────────────────────────────────────────────────────────
//    HELPERS
// ───────────────────────────────────────────────────────────── */

// const isGlobal = (admin) =>
//   admin?.adminScope?.type === 'GLOBAL';

// // ✅ FIX 1 — safe optional chaining + empty check
// const allowedBranchIds = (admin) => {
//   if (isGlobal(admin)) return null;
//   const branches = admin?.adminScope?.branches ?? [];
//   if (!branches.length) return [];
//   return branches.map(id => new mongoose.Types.ObjectId(String(id)));
// };

// /* =====================================================
//    USER SCOPE
// ===================================================== */
// function buildUserScope (admin) {
//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);
//   if (!branches?.length) return { _id: null }; // match nothing intentionally

//   return { branches: { $in: branches } };
// }

// /* =====================================================
//    ATTENDANCE SCOPE
//    ⚠️ CRITICAL — employees may belong to multiple branches
// ===================================================== */
// function buildAttendanceScope (admin) {
//   if (isGlobal(admin)) return {};
//   return { branch: { $in: allowedBranchIds(admin) } };
// }

// /* =====================================================
//    DAILY SUMMARY SCOPE
//    ✅ FIX 2 — DailyAttendanceSummary بيستخدم user field مش userBranches
//    استخدم getScopedUserIds من scopeGuard بدل الـ field الخاطئ
// ===================================================== */
// function buildSummaryScope (admin) {
//   if (isGlobal(admin)) return {};
//   // ⚠️ هذا الـ builder محتاج user IDs — استخدم scopeGuard.getScopedUserIds بدله
//   // لو محتاج branch filter بس، استخدم buildAttendanceScope
//   const branches = allowedBranchIds(admin);
//   if (!branches?.length) return { _id: null };
//   return { branch: { $in: branches } };
// }

// /* =====================================================
//    PAYROLL SCOPE
// ===================================================== */
// function buildPayrollScope (admin) {
//   if (isGlobal(admin)) return {};
//   return { branches: { $in: allowedBranchIds(admin) } };
// }

// /* =====================================================
//    GENERIC BUILDER
// ===================================================== */
// function buildScopedQuery (admin, options = {}) {
//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);
//   const query    = {};

//   if (options.branchField)
//     query[options.branchField] = { $in: branches };

//   if (options.userBranchesField)
//     query[options.userBranchesField] = { $in: branches };

//   return query;
// }

// /* =====================================================
//    BRANCH SCOPE QUERY
//    ✅ FIX 3 — مضافة للـ exports
// ===================================================== */
// function buildBranchScopeQuery (admin) {
//   if (admin?.adminScope?.type === 'GLOBAL') return {};
//   return { _id: { $in: admin?.adminScope?.branches ?? [] } };
// }

// /* =====================================================
//    PERMISSION READ SCOPE
// ===================================================== */
// function buildPermissionReadScope (admin, mode = 'standalone') {
//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);
//   if (!branches?.length) return { _id: null };

//   if (mode === 'standalone') {
//     return {
//       $or: [
//         { branch: { $in: branches } },
//         { branch: null }
//       ]
//     };
//   }

//   return {
//     $or: [
//       { 'remotePermissions.branchId': { $in: branches } },
//       { 'remotePermissions.branchId': null }
//     ]
//   };
// }

// /* =====================================================
//    EXPORTS — ✅ كل الـ functions مضافة
// ===================================================== */
// module.exports = {
//   buildUserScope,
//   buildAttendanceScope,
//   buildSummaryScope,
//   buildPayrollScope,
//   buildScopedQuery,
//   buildBranchScopeQuery,   // ✅ FIX 3 — كانت missing
//   buildPermissionReadScope,
// };

//----------------------------------------------------------------------------------------------------------------












// security/scopeQueryBuilder.js
// ✅ tenantId في كل الـ builders — بيتجاب من admin.tenantId
// فايل الـ READ — MongoDB بيفلتر الأول ويبعت الداتا المسموحة مش كل الداتا
'use strict';

const mongoose = require('mongoose');

const isGlobal = (admin) => admin?.adminScope?.type === 'GLOBAL';

const allowedBranchIds = (admin) => {
  if (isGlobal(admin)) return null;
  const branches = admin?.adminScope?.branches ?? [];
  if (!branches.length) return [];
  return branches.map(id => new mongoose.Types.ObjectId(String(id)));
};

// ✅ helper — بيضيف tenantId لأي query لو موجود
function withTenant(query, admin) {
  if (admin?.tenantId) query.tenantId = admin.tenantId;
  return query;
}

/* =====================================================
   USER SCOPE
===================================================== */
function buildUserScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  if (!branches?.length) return withTenant({ _id: null }, admin);
  return withTenant({ branches: { $in: branches } }, admin);
}

/* =====================================================
   ATTENDANCE SCOPE
===================================================== */
function buildAttendanceScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  return withTenant({ branch: { $in: allowedBranchIds(admin) } }, admin);
}

/* =====================================================
   DAILY SUMMARY SCOPE
===================================================== */
function buildSummaryScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  if (!branches?.length) return withTenant({ _id: null }, admin);
  return withTenant({ branch: { $in: branches } }, admin);
}

/* =====================================================
   PAYROLL SCOPE
===================================================== */
function buildPayrollScope(admin) {
  if (isGlobal(admin)) return withTenant({}, admin);
  return withTenant({ branches: { $in: allowedBranchIds(admin) } }, admin);
}

/* =====================================================
   GENERIC BUILDER
===================================================== */
function buildScopedQuery(admin, options = {}) {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  const query    = {};
  if (options.branchField)      query[options.branchField]      = { $in: branches };
  if (options.userBranchesField) query[options.userBranchesField] = { $in: branches };
  return withTenant(query, admin);
}

/* =====================================================
   BRANCH SCOPE QUERY
===================================================== */
function buildBranchScopeQuery(admin) {
  if (admin?.adminScope?.type === 'GLOBAL') return withTenant({}, admin);
  return withTenant({ _id: { $in: admin?.adminScope?.branches ?? [] } }, admin);
}

/* =====================================================
   PERMISSION READ SCOPE
===================================================== */
function buildPermissionReadScope(admin, mode = 'standalone') {
  if (isGlobal(admin)) return withTenant({}, admin);
  const branches = allowedBranchIds(admin);
  if (!branches?.length) return withTenant({ _id: null }, admin);

  if (mode === 'standalone') {
    return withTenant({ $or: [{ branch: { $in: branches } }, { branch: null }] }, admin);
  }

  return withTenant({
    $or: [
      { 'remotePermissions.branchId': { $in: branches } },
      { 'remotePermissions.branchId': null },
    ],
  }, admin);
}

module.exports = {
  buildUserScope,
  buildAttendanceScope,
  buildSummaryScope,
  buildPayrollScope,
  buildScopedQuery,
  buildBranchScopeQuery,
  buildPermissionReadScope,
};