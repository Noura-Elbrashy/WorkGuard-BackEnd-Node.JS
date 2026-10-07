// module.exports= function canManagePolicy(admin, policy){

//    // 🌍 GLOBAL ADMIN
//    if (admin.adminScope?.type === 'GLOBAL')
//       return true;

//    // 🟡 Branch admin rules:

//    // ❌ ممنوع لمس global
//    if (policy.scope === 'global')
//       return false;

//    // ❌ ممنوع role
//    if (policy.scope === 'role')
//       return false;

//    // ✅ branch policy → فقط لو فرعه
//    if (policy.scope === 'branch'){

//       return admin.adminScope?.branches
//          ?.map(String)
//          .includes(String(policy.scopeId));
//    }

//    // future proof
//    if (policy.scope === 'user'){
//       return admin.adminScope?.branches
//          ?.map(String)
//          .includes(String(policy.scopeId));
//    }

//    return false;
// };





// security/policyGuard.js
// ✅ tenantId في الـ Department + User queries — بنجيبه من admin.tenantId

const Department = require('../models/Department');
const User       = require('../models/User');

module.exports = async function canManagePolicy(admin, policy) {

  // console.log('CHECK POLICY ACCESS');
  // console.log('ADMIN:',  admin.adminScope);
  // console.log('POLICY:', policy.scope, policy.scopeId);

  if (admin.adminScope?.type === 'GLOBAL') return true;
  if (admin.adminScope?.type !== 'BRANCH') return false;

  const allowedBranches = admin.adminScope.branches.map(String);

  /* Branch Policy */
  if (policy.scope === 'branch')
    return allowedBranches.includes(String(policy.scopeId));

  /* Department Policy */
  if (policy.scope === 'department') {
    // ✅ tenantId في الـ Department query
    const deptQuery = { _id: policy.scopeId };
    if (admin.tenantId) deptQuery.tenantId = admin.tenantId;

    const dept = await Department.findOne(deptQuery).select('branches').lean();
    if (!dept) return false;
    return dept.branches.some(b => allowedBranches.includes(String(b)));
  }

  /* User Policy */
  if (policy.scope === 'user') {
    // ✅ tenantId في الـ User query
    const userQuery = { _id: policy.scopeId };
    if (admin.tenantId) userQuery.tenantId = admin.tenantId;

    const user = await User.findOne(userQuery).select('branches').lean();
    if (!user) return false;
    return user.branches.some(b => allowedBranches.includes(String(b)));
  }

  /* Role Policy → رؤية فقط */
  if (policy.scope === 'role') return false;

  /* Global Policy → رؤية فقط */
  if (policy.scope === 'global') return false;

  return false;
};



