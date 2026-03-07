// security/attendanceSecurity.guard.js
//no need 
const User = require('../models/User');
const Branch = require('../models/Branch');

async function verifyUserBranchAccess(userId, branchId){

   const user = await User.findById(userId)
      .select('branches employmentStatus isActive')
      .lean();

   if (!user)
      throw new Error('User not found');

   if (user.employmentStatus !== 'active')
      throw Object.assign(
         new Error('Employee is not active'),
         { status:403 }
      );

   if (!user.isActive)
      throw Object.assign(
         new Error('Account not activated'),
         { status:403 }
      );

   const belongs = user.branches?.some(
      b => String(b) === String(branchId)
   );

   if (!belongs)
      throw Object.assign(
         new Error('User not assigned to this branch'),
         { status:403 }
      );

   return user;
}

module.exports = {
   verifyUserBranchAccess
};
