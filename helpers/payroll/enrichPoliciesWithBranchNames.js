// Helper — enrich policies بأسماء الـ branches

const Branch = require('../../models/Branch');

async function enrichPoliciesWithBranchNames(
  policies = [],
  tenantId
) {
  const branchIds = policies
    .filter(p => p.scope === 'branch' && p.scopeId)
    .map(p => p.scopeId);

  if (!branchIds.length) return policies;

  const branches = await Branch.find({
    _id: { $in: branchIds },
    tenantId
  })
    .select('_id name')
    .lean();

  const branchMap = new Map(
    branches.map(b => [b._id.toString(), b.name])
  );

  return policies.map(p => ({
    ...p,

    branchName:
      p.scope === 'branch' && p.scopeId
        ? branchMap.get(p.scopeId.toString()) || null
        : null,
  }));
}

module.exports = enrichPoliciesWithBranchNames;