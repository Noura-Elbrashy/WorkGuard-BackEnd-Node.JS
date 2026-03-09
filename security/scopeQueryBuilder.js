//security/scopeQueryBuilder.js
//فايل الREAD المونجو بيفلتر الاول وبيبعت الداتا المسموحه مش كل الداتا 
// Builders = READ ONLY
const mongoose = require('mongoose');
const User = require('../models/User');



/* ─────────────────────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────────────────────── */

/**
 * TRUE if admin is global
 */
const isGlobal = (admin) =>
  admin?.adminScope?.type === 'GLOBAL';

/**
 * return allowed branch ids as ObjectIds
 */
const allowedBranchIds = (admin) => {

  if (isGlobal(admin)) return null;

  return admin.adminScope.branches.map(
    // id => new mongoose.Types.ObjectId(id)
     id => new mongoose.Types.ObjectId(String(id))
  );
};


/* =====================================================
   USER SCOPE
===================================================== */

// function buildUserScope(admin){

//   if (isGlobal(admin)) return {};

//   return {
//     branches: {
//       $in: allowedBranchIds(admin)
//     }
//   };
// }
function buildUserScope(admin){

  if (isGlobal(admin)) return {};

  const branches = allowedBranchIds(admin);

  if (!branches?.length) {
    return { _id: null }; // match nothing intentionally
  }

  return {
    branches: { $in: branches }
  };
}


/* =====================================================
   ATTENDANCE SCOPE
   ⚠️ CRITICAL — employees may belong to multiple branches
===================================================== */

function buildAttendanceScope(admin){

  if (isGlobal(admin)) return {};

  return {
    branch: {
      $in: allowedBranchIds(admin)
    }
  };
}


/* =====================================================
   DAILY SUMMARY SCOPE
   (depends on USER not branch sometimes)
===================================================== */

function buildSummaryScope(admin){

  if (isGlobal(admin)) return {};

  return {
    userBranches: {
      $in: allowedBranchIds(admin)
    }
  };
}


/* =====================================================
   PAYROLL SCOPE
===================================================== */

function buildPayrollScope(admin){

  if (isGlobal(admin)) return {};

  return {
    branches: {
      $in: allowedBranchIds(admin)
    }
  };
}



/* =====================================================
   GENERIC BUILDER (Most Powerful)
===================================================== */

function buildScopedQuery(admin, options = {}){

  if (isGlobal(admin)) return {};

  const branches = allowedBranchIds(admin);

  const query = {};

  if (options.branchField){
    query[options.branchField] = { $in: branches };
  }

  if (options.userBranchesField){
    query[options.userBranchesField] = { $in: branches };
  }

  return query;
}

//
// module.exports = 
function buildBranchScopeQuery(admin){

  if (admin.adminScope?.type === 'GLOBAL') {
    return {};
  }

  return {
    _id: { $in: admin.adminScope.branches }
  };
};


function buildPermissionReadScope(admin, mode = 'standalone') {
  if (isGlobal(admin)) return {};

  const branches = allowedBranchIds(admin);
  if (!branches?.length) return { _id: null }; // match nothing

  /* ── Standalone RemotePermission model ── */
  if (mode === 'standalone') {
    return {
      $or: [
        { branch: { $in: branches } }, // إذن فرع محدد
        { branch: null }               // إذن global — branch admin يشوفه لكن ما يعدلوش
      ]
    };
  }

  /* ── Embedded in User (legacy / old aggregations) ── */
  return {
    $or: [
      { 'remotePermissions.branchId': { $in: branches } },
      { 'remotePermissions.branchId': null }
    ]
  };
}

// function buildPermissionReadScope(admin){

//   if (isGlobal(admin)) return {};

//   const branches = allowedBranchIds(admin);

//   if (!branches?.length){
//     return { _id: null }; // match nothing
//   }

//   return {
//     $or: [

//       // permission for admin branches
//       { 'remotePermissions.branchId': { $in: branches } },

//       // global permissions
//       { 'remotePermissions.branchId': null }

//     ]
//   };
// }

module.exports = {
  buildUserScope,
  buildAttendanceScope,
  buildSummaryScope,
  buildPayrollScope,
  buildScopedQuery,
  buildBranchScopeQuery,
  buildPermissionReadScope,
};
