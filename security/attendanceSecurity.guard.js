// // security/attendanceSecurity.guard.js
// //no need 
// const User = require('../models/User');
// const Branch = require('../models/Branch');

// async function verifyUserBranchAccess(userId, branchId){

//    const user = await User.findById(userId)
//       .select('branches employmentStatus isActive')
//       .lean();

//    if (!user)
//       throw new Error('User not found');

//    if (user.employmentStatus !== 'active')
//       throw Object.assign(
//          new Error('Employee is not active'),
//          { status:403 }
//       );

//    if (!user.isActive)
//       throw Object.assign(
//          new Error('Account not activated'),
//          { status:403 }
//       );

//    const belongs = user.branches?.some(
//       b => String(b) === String(branchId)
//    );

//    if (!belongs)
//       throw Object.assign(
//          new Error('User not assigned to this branch'),
//          { status:403 }
//       );

//    return user;
// }

// module.exports = {
//    verifyUserBranchAccess
// };



//--------------------------------------------------------------------------------



// security/attendanceSecurity.guard.js
// ✅ tenantId في الـ User query
// ✅ currentEmploymentStatus بدل employmentStatus — متوافق مع باقي الـ codebase

const User   = require('../models/User');

async function verifyUserBranchAccess(userId, branchId, tenantId) {
  // ✅ tenantId في الـ User query
  const query = { _id: userId };
  if (tenantId) query.tenantId = tenantId;

  const user = await User.findOne(query)
    .select('branches currentEmploymentStatus isActive')
    .lean();

  if (!user)
    throw new Error('User not found');

  // ✅ currentEmploymentStatus بدل employmentStatus
  if (user.currentEmploymentStatus !== 'active')
    throw Object.assign(new Error('Employee is not active'), { status: 403 });

  if (!user.isActive)
    throw Object.assign(new Error('Account not activated'), { status: 403 });

  const belongs = user.branches?.some(b => String(b) === String(branchId));
  if (!belongs)
    throw Object.assign(new Error('User not assigned to this branch'), { status: 403 });

  return user;
}

module.exports = { verifyUserBranchAccess };