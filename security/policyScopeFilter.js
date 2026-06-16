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




//security/policyScopeFilter.js
/*
تصفية نتائج MongoDB عند القراءة بناءً على صلاحيات الـ admin

يسمح لـ Global Admin يرى كل السياسات

يسمح لـ Branch Admin يرى:

global policies

branch policies الخاصة بفروعه فقط

يمنع branch admin من رؤية role policies

الك
*/

// const mongoose = require('mongoose');
// const Department = require('../models/Department');
// const User = require('../models/User');

// // module.exports = async function buildPolicyScopeFilter(admin){

// //    if (admin.adminScope?.type === 'GLOBAL'){
// //       return {};
// //    }

// //    const allowedBranches =
// //       admin.adminScope?.branches?.map(
// //          id => new mongoose.Types.ObjectId(String(id))
// //       ) || [];

// //    if(!allowedBranches.length){
// //       return { _id:null };
// //    }

// //    const departments = await Department.find({
// //       branch:{ $in: allowedBranches }
// //    }).select('_id').lean();

// //    const departmentIds = departments.map(d=>d._id);

// //    const users = await User.find({
// //       branches:{ $in: allowedBranches }
// //    }).select('_id').lean();

// //    const userIds = users.map(u=>u._id);

// //    return {

// //       $or:[

// //          { scope:'global' },

// //          { scope:'role' },

// //          { scope:'branch', scopeId:{ $in: allowedBranches } },

// //          { scope:'department', scopeId:{ $in: departmentIds } },

// //          { scope:'user', scopeId:{ $in: userIds } }

// //       ]

// //    };

// // };

// module.exports = async function buildPolicyScopeFilter(admin){

//    console.log("ADMIN TYPE:", admin.adminScope?.type);
//    console.log("ADMIN BRANCHES:", admin.adminScope?.branches);

//    if (admin.adminScope?.type === 'GLOBAL'){
//       return {};
//    }

//   const allowedBranches =
//    admin.adminScope?.branches?.map(
//       id => new mongoose.Types.ObjectId(id)
//    ) || [];

// const departments = await Department.find({
//   branches: { $in: allowedBranches }
// }).select('_id').lean();


//    const departmentIds = departments.map(d=>d._id);

//    const users = await User.find({
//       branches:{ $in: allowedBranches }
//    }).select('_id').lean();

//    const userIds = users.map(u=>u._id);

//    const filter = {

//       $or:[

//          { scope:'global' },

//          { scope:'role' },

//          { scope:'branch', scopeId:{ $in: allowedBranches } },

//          { scope:'department', scopeId:{ $in: departmentIds } },

//          { scope:'user', scopeId:{ $in: userIds } }

//       ]

//    };

//    console.log("FILTER:", JSON.stringify(filter,null,2));

//    return filter;
// };
//------------------------------------------------------------------------------------------------------------







// security/policyScopeFilter.js
/*
تصفية نتائج MongoDB عند القراءة بناءً على صلاحيات الـ admin

يسمح لـ Global Admin يرى كل السياسات

يسمح لـ Branch Admin يرى:

global policies

branch policies الخاصة بفروعه فقط

يمنع branch admin من رؤية role policies

الك
*/
// ✅ tenantId في الـ Department + User queries — بنجيب داتا الشركة بس

const mongoose   = require('mongoose');
const Department = require('../models/Department');
const User       = require('../models/User');

module.exports = async function buildPolicyScopeFilter(admin) {
  // console.log('ADMIN TYPE:',     admin.adminScope?.type);
  // console.log('ADMIN BRANCHES:', admin.adminScope?.branches);

  if (admin.adminScope?.type === 'GLOBAL') return {};

  const allowedBranches = admin.adminScope?.branches?.map(
    id => new mongoose.Types.ObjectId(id)
  ) || [];

  if (!allowedBranches.length) return { _id: null };

  // ✅ tenantId في الـ Department query
  const deptQuery = { branches: { $in: allowedBranches } };
  if (admin.tenantId) deptQuery.tenantId = admin.tenantId;

  const departments = await Department.find(deptQuery).select('_id').lean();
  const departmentIds = departments.map(d => d._id);

  // ✅ tenantId في الـ User query
  const userQuery = { branches: { $in: allowedBranches } };
  if (admin.tenantId) userQuery.tenantId = admin.tenantId;

  const users = await User.find(userQuery).select('_id').lean();
  const userIds = users.map(u => u._id);

  const filter = {
    $or: [
      { scope: 'global' },
      { scope: 'role' },
      { scope: 'branch',     scopeId: { $in: allowedBranches  } },
      { scope: 'department', scopeId: { $in: departmentIds    } },
      { scope: 'user',       scopeId: { $in: userIds          } },
    ],
  };

  // console.log('FILTER:', JSON.stringify(filter, null, 2));
  return filter;
};

//=======================================================














// const mongoose = require('mongoose');

// module.exports = function buildPolicyScopeFilter(admin) {
//   if (admin.adminScope?.type === 'GLOBAL') return {};

//   if (!admin.adminScope?.branches?.length) {
//     return { _id: null };
//   }

//   const allowed = admin.adminScope.branches.map(
//     id => new mongoose.Types.ObjectId(String(id))
//   );

//   return {
//     $or: [
//       { scope: 'global' }, // يشوف بس، مش يعدّل (الـ canManagePolicy بيمنعه)
//       { scope: 'branch', scopeId: { $in: allowed } }
//       // ✅ شيلنا role لأن branch admin معندوش دعوة بيها
//     ]
//   };
// };