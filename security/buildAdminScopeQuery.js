//سيء
// قبل القراءة

// const User = require('../models/User');


// module.exports = function buildAdminScopeQuery(admin){

//   // GLOBAL → يشوف كله
//   if (admin.adminScope?.type === 'GLOBAL') {
//     return {};
//   }

//   const allowedBranches = admin.adminScope.branches;

//   return {
//     $or: [

//       { scope: 'global' },

//       {
//         scope: 'branch',
//         branch: { $in: allowedBranches }
//       },

//       {
//         scope: 'user',
//         branch: { $in: allowedBranches }
//       }

//     ]
//   };
// };



// ✅ الكود كامل بعد التعديل:
const mongoose = require('mongoose');

module.exports = function buildAdminScopeQuery(admin) {
  if (admin.adminScope?.type === 'GLOBAL') return {};

  // ✅ FIX: null check + ObjectId cast
  if (!admin.adminScope?.branches?.length) {
    return { _id: null }; // match nothing
  }

  const allowedBranches = admin.adminScope.branches.map(
    id => new mongoose.Types.ObjectId(String(id))
  );

  return {
    $or: [
      { scope: 'global' },
      { scope: 'branch', branch: { $in: allowedBranches } },
      { scope: 'user',   branch: { $in: allowedBranches } }
    ]
  };
};