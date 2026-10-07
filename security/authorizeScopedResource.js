
// security/authorizeScopedResource.js
// ✅ tenantId في الـ User query — بنجيبه من admin.tenantId

const User = require('../models/User');

module.exports = async function authorizeScopedResource(admin, record) {
  if (admin.adminScope?.type === 'GLOBAL') return true;

  if (!admin.adminScope?.branches || !Array.isArray(admin.adminScope.branches) || !admin.adminScope.branches.length)
    return false;

  const allowedBranches = admin.adminScope.branches.map(String);

  if (record.scope === 'global') return false;

  if (record.scope === 'branch') {
    if (!record.branch) return false;
    return allowedBranches.includes(String(record.branch));
  }

  if (record.scope === 'user') {
    if (!record.user) return false;

    // ✅ tenantId في الـ User query
    const userQuery = { _id: record.user };
    if (admin.tenantId) userQuery.tenantId = admin.tenantId;

    const userDoc = await User.findOne(userQuery).select('branches').lean();
    if (!userDoc?.branches?.length) return false;

    return userDoc.branches.some(b => allowedBranches.includes(String(b)));
  }

  return false;
};