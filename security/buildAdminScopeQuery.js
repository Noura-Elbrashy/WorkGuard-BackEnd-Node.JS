
// // security/buildAdminScopeQuery.js

const mongoose = require('mongoose');
const { getScopedUserIds } = require('./scopeGuard');

module.exports = async function buildAdminScopeQuery(admin) {
  const tenantFilter = admin.tenantId
    ? { tenantId: admin.tenantId }
    : {};

  if (admin.adminScope?.type === 'GLOBAL')
    return tenantFilter;

  if (!admin.adminScope?.branches?.length)
    return { ...tenantFilter, _id: null };

  const allowedBranches = admin.adminScope.branches.map(
    id => new mongoose.Types.ObjectId(String(id))
  );

  const userIds = await getScopedUserIds(admin);

  return {
    ...tenantFilter,
    $or: [
      { scope: 'global' },
      { scope: 'branch', branch: { $in: allowedBranches } },
      { scope: 'user', user: { $in: userIds } },
    ],
  };
};