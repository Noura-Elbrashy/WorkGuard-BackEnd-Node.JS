// //security/enforceAdminScopeForCreation.js
// //  قبل الإنشاء

// const User = require('../models/User');

// module.exports = async function enforceAdminScopeForCreation(admin, payload) {
//   if (!admin.adminScope?.branches?.length) {
//   throw new Error('Admin scope not configured');
// }


//   // GLOBAL admin → كله مسموح
//   if (admin.adminScope?.type === 'GLOBAL') {
//     return;
//   }

//   const allowedBranches = admin.adminScope.branches.map(String);



//   /* ❌ ممنوع Global */
//   if (!payload.scope || payload.scope === 'global') {
//     throw new Error('Branch admin cannot create global holidays');
//   }

//   /* branch holiday */
//   if (payload.scope === 'branch') {

//     if (!payload.branch) {
//       throw new Error('Branch is required');
//     }

//     if (!allowedBranches.includes(String(payload.branch))) {
//       throw new Error('Not allowed for this branch');
//     }
//   }

//   /* user holiday */
//   if (payload.scope === 'user') {

//     const userId = payload.user || payload.scopeId;

// if (!userId) {
//   throw new Error('User is required');
// }

//    const userDoc = await User.findById(userId)
//       .select('branches')
//       .lean();

//     const belongs = userDoc?.branches?.some(b =>
//       allowedBranches.includes(String(b))
//     );

//     if (!belongs) {
//       throw new Error('User is outside your branches');
//     }
//   }
// };


//-------------------------------------------------------------------------------------------------------










// security/enforceAdminScopeForCreation.js
// ✅ tenantId في الـ User query — بنجيبه من admin.tenantId

const User = require('../models/User');

module.exports = async function enforceAdminScopeForCreation(admin, payload) {

  
  
 if (admin.adminScope?.type === 'GLOBAL') return;
  if (
      admin.adminScope?.type === 'BRANCH' &&
      !admin.adminScope?.branches?.length
  ) {
      throw new Error('Admin scope not configured');
  }
  // if (!admin.adminScope?.branches?.length)
  //   throw new Error('Admin scope not configured');

 

  const allowedBranches = admin.adminScope.branches.map(String);

  if (!payload.scope || payload.scope === 'global')
    throw new Error('Branch admin cannot create global holidays');

  if (payload.scope === 'branch') {
    if (!payload.branch) throw new Error('Branch is required');
    if (!allowedBranches.includes(String(payload.branch)))
      throw new Error('Not allowed for this branch');
  }

  if (payload.scope === 'user') {
    const userId = payload.user || payload.scopeId;
    if (!userId) throw new Error('User is required');

    // ✅ tenantId في الـ User query
    const userQuery = { _id: userId };
    if (admin.tenantId) userQuery.tenantId = admin.tenantId;

    const userDoc = await User.findOne(userQuery).select('branches').lean();

    const belongs = userDoc?.branches?.some(b => allowedBranches.includes(String(b)));
    if (!belongs) throw new Error('User is outside your branches');
  }
};