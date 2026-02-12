//فايل الREAD المونجو بيفلتر الاول وبيبعت الداتا المسموحه مش كل الداتا 
// Builders = READ ONLY
const mongoose = require('mongoose');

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
    id => new mongoose.Types.ObjectId(id)
  );
};


/* =====================================================
   USER SCOPE
===================================================== */

function buildUserScope(admin){

  if (isGlobal(admin)) return {};

  return {
    branches: {
      $in: allowedBranchIds(admin)
    }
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



module.exports = {
  buildUserScope,
  buildAttendanceScope,
  buildSummaryScope,
  buildPayrollScope,
  buildScopedQuery
};
