    //  قبل التعديل / الحذف / التفعيل شغال فقط على الموارد اللي عندها scope model.
const User = require('../models/User');

module.exports = async function authorizeScopedResource
(admin, record){

  // GLOBAL → كله مسموح
  if (admin.adminScope?.type === 'GLOBAL') {
    return true;
  }

  const allowedBranches = admin.adminScope.branches.map(String);

  // global holiday ❌
  if (record.scope === 'global') {
    return false;
  }

  // branch holiday
  if (record.scope === 'branch') {
    return allowedBranches.includes(String(record.branch));
  }

  // user holiday
  if (record.scope === 'user') {

    if (!record.user) return false;


    const userDoc = await User.findById(record.user)
      .select('branches')
      .lean();

    return userDoc?.branches?.some(b =>
      allowedBranches.includes(String(b))
    );
  }

  return false;
};
