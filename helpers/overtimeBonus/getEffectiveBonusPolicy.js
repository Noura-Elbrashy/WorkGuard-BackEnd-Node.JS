// const BonusPolicy = require('../../models/BonusPolicy');

// /* ==============================================
//    📜 getEffectiveBonusPolicy Helper

//    بتجيب أنسب BonusPolicy للموظف
//    بناءً على الـ Scope Priority (نفس OvertimePolicy):

//    1. user
//    2. role
//    3. department
//    4. branch
//    5. global

//    @param {Object} params
//    @param {string|ObjectId} params.userId
//    @param {string}          params.role
//    @param {string|ObjectId} params.departmentId
//    @param {string|ObjectId} params.branchId
//    @returns {Promise<Object|null>}
// ============================================== */


// ✅ tenantId في الـ BonusPolicy query — بنجيب policies الشركة بس

const mongoose    = require('mongoose');
const BonusPolicy = require('../../models/BonusPolicy');
const { getSafeTimezone } = require('../normalizeDay');

const toObjectId = (val) => {
  if (!val) return null;
  try { return new mongoose.Types.ObjectId(String(val)); }
  catch { return null; }
};


async function getEffectiveBonusPolicy({ tenantId, userId, role, departmentId, branchId ,isMultiBranchDay      = false,
  isMultiDepartmentUser = false,}) {
  if (!userId) {
    console.warn('[getEffectiveBonusPolicy] userId is required');
    return null;
  }

  // const userObjectId = new mongoose.Types.ObjectId(userId);


   const userObjectId    = toObjectId(userId);
  const allowBranchScopes = !isMultiBranchDay;
  const allowDeptScopes   = !isMultiDepartmentUser;



  const conditions = [
    { scope: 'user',       scopeId: userObjectId },

        // ✅ role policy: scopeId = null, role field = role name

   role && { scope: 'role', role: String(role) },

   allowBranchScopes && branchId && {
      scope: 'branch',
      scopeId: toObjectId(branchId),
    },

    allowDeptScopes && departmentId && {
      scope: 'department',
      scopeId: toObjectId(departmentId),
    },
    // departmentId && { scope: 'department', scopeId: departmentId },
    // branchId     && { scope: 'branch',     scopeId: branchId },
    { scope: 'global' },
  ].filter(Boolean);

  // ✅ tenantId في الـ BonusPolicy query
  const query = { isActive: true, $or: conditions };
  if (tenantId) query.tenantId = tenantId;

  const policies = await BonusPolicy.find(query)
  .select('name scope scopeId role rules isActive version timezoneSnapshot')

    .lean();



  if (!policies.length) {
    console.warn('[getEffectiveBonusPolicy] No active BonusPolicy found for:', {
      userId: userId?.toString(), role,
      departmentId: departmentId?.toString(), branchId: branchId?.toString(),
    });
    return null;
  }

  const priority = ['user', 'role', 'department', 'branch', 'global'];

  for (const scope of priority) {
    const policy = policies.find(p => {
      if (p.scope !== scope) return false;
      if (scope === 'user')       return String(p.scopeId) === String(userId);


      // if (scope === 'role')       return String(p.scopeId) === String(role);
if (scope === 'role') return String(p.role) === String(role);


      if (scope === 'department') return String(p.scopeId) === String(departmentId);


     

      if (scope === 'branch') {
  if (!branchId) return false;
  return String(p.scopeId) === String(branchId);
}
      if (scope === 'global')     return true;
      return false;
    });
    if (policy) { 
      policy._resolvedScope = scope;
      policy._timezone = getSafeTimezone(policy.timezoneSnapshot?.timezone, 'UTC');
     policy._timezoneSource = policy.timezoneSnapshot?.source || 'tenant';

     
      
      return policy; }
  }

  return null;
}

module.exports = getEffectiveBonusPolicy;



