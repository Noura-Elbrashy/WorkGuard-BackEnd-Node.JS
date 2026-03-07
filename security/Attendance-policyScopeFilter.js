// module.exports = function buildPolicyScopeFilter(admin){

//    if (admin.adminScope?.type === 'GLOBAL'){
//       return {};
//    }

//    const allowed =
//       admin.adminScope.branches.map(String);

//    return {
//       $or: [

//          { scope: 'global' }, // allowed to SEE
//                { scope:'role' },


//          {
//             scope: 'branch',
//             scopeId: { $in: allowed }
//          }

//       ]
//    };
// };

//security/Attendance-policyScopeFilter.js
const mongoose = require('mongoose');

module.exports = function buildPolicyScopeFilter(admin) {
  if (admin.adminScope?.type === 'GLOBAL') return {};

  if (!admin.adminScope?.branches?.length) {
    return { _id: null };
  }

  const allowed = admin.adminScope.branches.map(
    id => new mongoose.Types.ObjectId(String(id))
  );

  return {
    $or: [
      { scope: 'global' }, // يشوف بس، مش يعدّل (الـ canManagePolicy بيمنعه)
      { scope: 'branch', scopeId: { $in: allowed } }
      // ✅ شيلنا role لأن branch admin معندوش دعوة بيها
    ]
  };
};