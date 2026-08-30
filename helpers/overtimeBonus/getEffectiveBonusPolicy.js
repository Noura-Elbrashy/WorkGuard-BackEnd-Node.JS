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

// async function getEffectiveBonusPolicy({
//   userId,
//   role,
//   departmentId,
//   branchId,
// }) {
//   // -----------------------------------------------
//   // 🛡️ Guard
//   // -----------------------------------------------
//   if (!userId) {
//     console.warn('[getEffectiveBonusPolicy] userId is required');
//     return null;
//   }

//   // -----------------------------------------------
//   // 1️⃣ User-specific
//   // -----------------------------------------------
//   let policy = await BonusPolicy.findOne({
//     scope: 'user',
//     scopeId: userId,
//     isActive: true,
//   }).lean();

//   if (policy) {
//     policy._resolvedScope = 'user';
//     return policy;
//   }

//   // -----------------------------------------------
//   // 2️⃣ Role
//   // -----------------------------------------------
//   if (role) {
//     policy = await BonusPolicy.findOne({
//       scope: 'role',
//       scopeId: role,
//       isActive: true,
//     }).lean();

//     if (policy) {
//       policy._resolvedScope = 'role';
//       return policy;
//     }
//   }

//   // -----------------------------------------------
//   // 3️⃣ Department
//   // -----------------------------------------------
//   if (departmentId) {
//     policy = await BonusPolicy.findOne({
//       scope: 'department',
//       scopeId: departmentId,
//       isActive: true,
//     }).lean();

//     if (policy) {
//       policy._resolvedScope = 'department';
//       return policy;
//     }
//   }

//   // -----------------------------------------------
//   // 4️⃣ Branch
//   // -----------------------------------------------
//   if (branchId) {
//     policy = await BonusPolicy.findOne({
//       scope: 'branch',
//       scopeId: branchId,
//       isActive: true,
//     }).lean();

//     if (policy) {
//       policy._resolvedScope = 'branch';
//       return policy;
//     }
//   }

//   // -----------------------------------------------
//   // 5️⃣ Global
//   // -----------------------------------------------
//   policy = await BonusPolicy.findOne({
//     scope: 'global',
//     isActive: true,
//   }).lean();

//   if (policy) {
//     policy._resolvedScope = 'global';
//     return policy;
//   }

//   // -----------------------------------------------
//   // ❌ مفيش policy
//   // -----------------------------------------------
//   console.warn('[getEffectiveBonusPolicy] No active BonusPolicy found for:', {
//     userId: userId?.toString(),
//     role,
//     departmentId: departmentId?.toString(),
//     branchId: branchId?.toString(),
//   });

//   return null;
// }

// module.exports = getEffectiveBonusPolicy;






///* ==================================================================================



// //preformance optimization
// const mongoose = require('mongoose');
// const BonusPolicy = require('../../models/BonusPolicy');

// /* ==============================================
//    📜 getEffectiveBonusPolicy Helper

//    Scope Priority:
//    1. user
//    2. role
//    3. department
//    4. branch
//    5. global
// ============================================== */

// async function getEffectiveBonusPolicy({
//   userId,
//   role,
//   departmentId,
//   branchId
// }) {

//   if (!userId) {
//     console.warn('[getEffectiveBonusPolicy] userId is required');
//     return null;
//   }

//   const userObjectId = new mongoose.Types.ObjectId(userId);
//   // -----------------------------------------------
//   // 🎯 Build conditions
//   // -----------------------------------------------
//   const conditions = [
//     { scope: 'user', scopeId: userObjectId},
//     role && { scope: 'role',scopeId: String(role) },
//     departmentId && { scope: 'department', scopeId: departmentId },
//     branchId && { scope: 'branch', scopeId: branchId },
//     { scope: 'global' }
//   ].filter(Boolean);

//   // -----------------------------------------------
//   // 🔍 Fetch possible policies
//   // -----------------------------------------------
//   const policies = await BonusPolicy.find({
//     isActive: true,
//     $or: conditions
//   }).lean();

//   if (!policies.length) {
//     console.warn('[getEffectiveBonusPolicy] No active BonusPolicy found for:', {
//       userId: userId?.toString(),
//       role,
//       departmentId: departmentId?.toString(),
//       branchId: branchId?.toString(),
//     });

//     return null;
//   }

//   // -----------------------------------------------
//   // 🧠 Priority Resolution
//   // -----------------------------------------------
//   const priority = ['user','role','department','branch','global'];

// //   for (const scope of priority) {
// //    const policy = policies.find(
// //   p => p.scope === scope && p.isActive === true
// // );

// //     if (policy) {
// //       policy._resolvedScope = scope;
// //       return policy;
// //     }
// //   }
// for (const scope of priority) {

//   const policy = policies.find(p => {

//     if (p.scope !== scope) return false;

//     if (scope === 'user')
//       return String(p.scopeId) === String(userId);

//     if (scope === 'role')
//       return String(p.scopeId) === String(role);

//     if (scope === 'department')
//       return String(p.scopeId) === String(departmentId);

//     if (scope === 'branch')
//       return String(p.scopeId) === String(branchId);

//     if (scope === 'global')
//       return true;

//     return false;
//   });

//   if (policy) {
//     policy._resolvedScope = scope;
//     return policy;
//   }
// }
//   return null;
// }

// module.exports = getEffectiveBonusPolicy;

//--------------------------------------------------------------








// helpers/overtimeBonus/getEffectiveBonusPolicy.js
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
// const policies = await BonusPolicy.find(query)
//   .select(`
//     scope
//     scopeId
//     bonusType
//     conditions
//     amount
//     percentage
//   `)
//   .lean();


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


      // if (scope === 'branch')     return String(p.scopeId) === String(branchId);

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

      //  console.log('[getEffectiveBonusPolicy] Resolved:', {
      //   name: policy.name, scope: policy.scope, scopeId: policy.scopeId,
      // });

      
      return policy; }
  }

  return null;
}

module.exports = getEffectiveBonusPolicy;



