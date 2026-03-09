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


///* ==============================================

//preformance optimization
const BonusPolicy = require('../../models/BonusPolicy');

/* ==============================================
   📜 getEffectiveBonusPolicy Helper

   Scope Priority:
   1. user
   2. role
   3. department
   4. branch
   5. global
============================================== */

async function getEffectiveBonusPolicy({
  userId,
  role,
  departmentId,
  branchId
}) {

  if (!userId) {
    console.warn('[getEffectiveBonusPolicy] userId is required');
    return null;
  }

  // -----------------------------------------------
  // 🎯 Build conditions
  // -----------------------------------------------
  const conditions = [
    { scope: 'user', scopeId: userId },
    role && { scope: 'role',scopeId: String(role) },
    departmentId && { scope: 'department', scopeId: departmentId },
    branchId && { scope: 'branch', scopeId: branchId },
    { scope: 'global' }
  ].filter(Boolean);

  // -----------------------------------------------
  // 🔍 Fetch possible policies
  // -----------------------------------------------
  const policies = await BonusPolicy.find({
    isActive: true,
    $or: conditions
  }).lean();

  if (!policies.length) {
    console.warn('[getEffectiveBonusPolicy] No active BonusPolicy found for:', {
      userId: userId?.toString(),
      role,
      departmentId: departmentId?.toString(),
      branchId: branchId?.toString(),
    });

    return null;
  }

  // -----------------------------------------------
  // 🧠 Priority Resolution
  // -----------------------------------------------
  const priority = ['user','role','department','branch','global'];

  for (const scope of priority) {
   const policy = policies.find(
  p => p.scope === scope && p.isActive === true
);

    if (policy) {
      policy._resolvedScope = scope;
      return policy;
    }
  }

  return null;
}

module.exports = getEffectiveBonusPolicy;