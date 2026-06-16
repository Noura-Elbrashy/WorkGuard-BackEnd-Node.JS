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


//security/policyGuard.js
// // ✅ الحل: لو scope=user لازم نجيب branches الـ user ونقارن
// const User = require('../models/User');

// module.exports = async function canManagePolicy(admin, policy) {
//   if (admin.adminScope?.type === 'GLOBAL') return true;

//   if (policy.scope === 'global') return false;
//   if (policy.scope === 'role')   return false;

//   if (policy.scope === 'branch') {
//     return admin.adminScope?.branches
//       ?.map(String)
//       .includes(String(policy.scopeId));
//   }

//   if (policy.scope === 'user') {
//     // ✅ جيب فروع الـ user وقارن
//     const userDoc = await User.findById(policy.scopeId)
//       .select('branches')
//       .lean();

//     return userDoc?.branches?.some(b =>
//       admin.adminScope?.branches?.map(String).includes(String(b))
//     ) ?? false;
//   }

//   return false;
// };


















//=========================================================================



// const mongoose = require('mongoose');
// const Department = require('../models/Department');
// const User = require('../models/User');

// module.exports = async function canManagePolicy(admin, policy){
// console.log("CHECK POLICY ACCESS");
// console.log("ADMIN:", admin.adminScope);
// console.log("POLICY:", policy.scope, policy.scopeId);
//   // GLOBAL ADMIN → يقدر يعدل أي حاجة
//   if(admin.adminScope?.type === 'GLOBAL'){
//     return true;
//   }

//   // لو مش branch admin
//   if(admin.adminScope?.type !== 'BRANCH'){
//     return false;
//   }

//   const allowedBranches = admin.adminScope.branches.map(String);

//   /* ===============================
//      Branch Policy
//   =============================== */

//   if(policy.scope === 'branch'){
//     return allowedBranches.includes(String(policy.scopeId));
//   }

//   /* ===============================
//      Department Policy
//   =============================== */

//   if(policy.scope === 'department'){

//     const dept = await Department.findById(policy.scopeId)
//       .select('branches')
//       .lean();

//     if(!dept) return false;

//     return dept.branches.some(b =>
//       allowedBranches.includes(String(b))
//     );
//   }

//   /* ===============================
//      User Policy
//   =============================== */

//   if(policy.scope === 'user'){

//     const user = await User.findById(policy.scopeId)
//       .select('branches')
//       .lean();

//     if(!user) return false;

//     return user.branches.some(b =>
//       allowedBranches.includes(String(b))
//     );
//   }

//   /* ===============================
//      Role Policy → رؤية فقط
//   =============================== */

//   if(policy.scope === 'role'){
//     return false;
//   }

//   /* ===============================
//      Global Policy → رؤية فقط
//   =============================== */

//   if(policy.scope === 'global'){
//     return false;
//   }

//   return false;

// };

//------------------------------------------------------------------------------------------------------------------------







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
























































// security/policyGuard.js
// const User = require('../models/User');

// module.exports = async function canManagePolicy(admin, policy) {

//   // GLOBAL ADMIN → مسموح كل شيء
//   if (admin.adminScope?.type === 'GLOBAL') return true;

//   // حماية إضافية
//   const adminBranches = (admin.adminScope?.branches || []).map(String);

//   if (!adminBranches.length) return false;

//   // branch admin لا يلمس global أو role
//   if (policy.scope === 'global') return false;
//   if (policy.scope === 'role')   return false;

//   // branch policy
//   if (policy.scope === 'branch') {

//     if (!policy.scopeId) return false;

//     return adminBranches.includes(String(policy.scopeId));
//   }

//   // user policy
//   if (policy.scope === 'user') {

//     if (!policy.scopeId) return false;

//     const userDoc = await User.findById(policy.scopeId)
//       .select('branches')
//       .lean();

//     if (!userDoc?.branches?.length) return false;

//     return userDoc.branches.some(b =>
//       adminBranches.includes(String(b))
//     );
//   }

//   return false;
// };