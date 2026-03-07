   //security/authorizeScopedResource.js
   //  قبل التعديل / الحذف / التفعيل شغال فقط على الموارد اللي عندها scope model.

// const User = require('../models/User');

// module.exports = async function authorizeScopedResource
// (admin, record){

//   // GLOBAL → كله مسموح
//   if (admin.adminScope?.type === 'GLOBAL') {
//     return true;
//   }

//   const allowedBranches = admin.adminScope.branches.map(String);

//   // global holiday ❌
//   if (record.scope === 'global') {
//     return false;
//   }

//   // branch holiday
//   if (record.scope === 'branch') {
//     return allowedBranches.includes(String(record.branch));
//   }

//   // user holiday
//   if (record.scope === 'user') {

//     if (!record.user) return false;


//     const userDoc = await User.findById(record.user)
//       .select('branches')
//       .lean();

//     return userDoc?.branches?.some(b =>
//       allowedBranches.includes(String(b))
//     );
//   }

//   return false;
// };




// security/authorizeScopedResource.js
const User = require('../models/User');

module.exports = async function authorizeScopedResource(admin, record) {

  // GLOBAL → كله مسموح
  if (admin.adminScope?.type === 'GLOBAL') {
    return true;
  }

  // ✅ FIX: تأكد إن branches موجودة قبل ما نكمل
  if (
    !admin.adminScope?.branches ||
    !Array.isArray(admin.adminScope.branches) ||
    admin.adminScope.branches.length === 0
  ) {
    return false;
  }

  const allowedBranches = admin.adminScope.branches.map(String);

  // branch admin ❌ ممنوع يتحكم في global holiday
  if (record.scope === 'global') {
    return false;
  }

  // branch holiday → تأكد إن الفرع في نطاقه
  if (record.scope === 'branch') {
    if (!record.branch) return false;
    return allowedBranches.includes(String(record.branch));
  }

  // user holiday → جيب فروع الموظف وشوف في النطاق
  if (record.scope === 'user') {
    if (!record.user) return false;

    const userDoc = await User.findById(record.user)
      .select('branches')
      .lean();

    if (!userDoc?.branches?.length) return false;

    return userDoc.branches.some(b =>
      allowedBranches.includes(String(b))
    );
  }

  return false;
};