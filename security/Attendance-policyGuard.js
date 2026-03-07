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


//security/Attendance-policyScopeFilter.js
// ✅ الحل: لو scope=user لازم نجيب branches الـ user ونقارن
const User = require('../models/User');

module.exports = async function canManagePolicy(admin, policy) {
  if (admin.adminScope?.type === 'GLOBAL') return true;

  if (policy.scope === 'global') return false;
  if (policy.scope === 'role')   return false;

  if (policy.scope === 'branch') {
    return admin.adminScope?.branches
      ?.map(String)
      .includes(String(policy.scopeId));
  }

  if (policy.scope === 'user') {
    // ✅ جيب فروع الـ user وقارن
    const userDoc = await User.findById(policy.scopeId)
      .select('branches')
      .lean();

    return userDoc?.branches?.some(b =>
      admin.adminScope?.branches?.map(String).includes(String(b))
    ) ?? false;
  }

  return false;
};