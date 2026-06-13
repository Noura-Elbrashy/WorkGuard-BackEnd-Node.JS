// const Branch = require('../models/Branch');
// const User   = require('../models/User');

// const { resolveTimezone } = require('./normalizeDay');

// async function getScopeTimezone({ scope, branch, user, tenant }) {
//   let branchDoc = null;

//   // branch scope
//   if (scope === 'branch' && branch) {
//     branchDoc = await Branch.findById(branch).select('timezone').lean();
//   }

//   // user scope
//   else if (scope === 'user' && user) {
//     const userDoc = await User.findById(user).select('branches').lean();

//     if (userDoc?.branches?.[0]) {
//       branchDoc = await Branch.findById(userDoc.branches[0])
//         .select('timezone')
//         .lean();
//     }
//   }

//   // global → مفيش branch
//   return resolveTimezone(branchDoc, tenant);
// }

// module.exports = getScopeTimezone;


// helpers/getScopeTimezone.js

/*Holiday timezone by scope:
Global holiday → tenant timezone
Branch holiday → branch timezone
User holiday (single branch) → branch timezone
User holiday (multi-branch) → workTimezone 

*/


//helpers/getScopeTimezone.js

const Branch = require('../models/Branch');
const User   = require('../models/User');
const { resolveTimezone , isValidTimezone } = require('./normalizeDay');

async function getScopeTimezone({ scope, branch, user, tenant }) {
  let branchDoc = null;

  // ✅ 1. // Branch scope
  if (scope === 'branch' && branch) {
    branchDoc = await Branch.findById(branch)
      .select('timezone')
      .lean();

      if (!branchDoc) {
    throw new Error('Invalid branch for timezone resolution');
  }

    return resolveTimezone(branchDoc, tenant);
  }

  // ✅ 2. user scope بدون branch محدد
if (scope === 'user' && user) {
  const userDoc = await User.findById(user)
    .select('branches workTimezone')
    .lean();

     if (!userDoc) {
      throw new Error(
        'Invalid user for timezone resolution'
      );
    }

     // single branch user
  if (userDoc?.branches?.length === 1) {
    const userBranchDoc = await Branch.findById(
      userDoc.branches[0]
    ).select('timezone').lean();

    return resolveTimezone(userBranchDoc, tenant);
  }

  // ✅ multi-branch user 
return isValidTimezone(userDoc?.workTimezone)
  ? userDoc.workTimezone
  : (tenant?.timezone || 'UTC');
}
// global fallback
 return tenant?.timezone || 'UTC';


}
module.exports = getScopeTimezone;