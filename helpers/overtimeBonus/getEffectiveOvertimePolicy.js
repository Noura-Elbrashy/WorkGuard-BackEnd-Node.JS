

/* ==============================================
   📜 getEffectiveOvertimePolicy Helper

   بتجيب أنسب OvertimePolicy للموظف
   بناءً على الـ Scope Priority:

   1. user       → policy خاصة بالموظف ده بالذات
   2. role       → policy لكل موظفين بنفس الـ role
   3. department → policy للـ department بتاعته
   4. branch     → policy للفرع بتاعه
   5. global     → السياسة الافتراضية للشركة كلها

   أول policy تتلاقى بترتيع الأولوية دي هي اللي بتتطبق.
   لو مفيش أي policy → بترجع null.

   @param {Object} params
   @param {string|ObjectId} params.userId
   @param {string}          params.role
   @param {string|ObjectId} params.departmentId
   @param {string|ObjectId} params.branchId
   @param {Date}            params.date          - مستقبلاً لو عايزين date-based policies
   @returns {Promise<Object|null>}
============================================== */

// async function getEffectiveOvertimePolicy({
//   userId,
//   role,
//   departmentId,
//   branchId,
//   date,
// }) {
//   // -----------------------------------------------
//   // 🛡️ Guard
//   // -----------------------------------------------
//   if (!userId) {
//     console.warn('[getEffectiveOvertimePolicy] userId is required');
//     return null;
//   }

//   // -----------------------------------------------
//   // 1️⃣ User-specific (أعلى أولوية)
//   // -----------------------------------------------
//   let policy = await OvertimePolicy.findOne({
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
//     policy = await OvertimePolicy.findOne({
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
//     policy = await OvertimePolicy.findOne({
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
//     policy = await OvertimePolicy.findOne({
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
//   // 5️⃣ Global (أدنى أولوية - الافتراضي)
//   // -----------------------------------------------
//   policy = await OvertimePolicy.findOne({
//     scope: 'global',
//     isActive: true,
//   }).lean();

//   if (policy) {
//     policy._resolvedScope = 'global';
//     return policy;
//   }

//   // -----------------------------------------------
//   // ❌ مفيش policy خالص
//   // -----------------------------------------------
//   console.warn('[getEffectiveOvertimePolicy] No active OvertimePolicy found for:', {
//     userId: userId?.toString(),
//     role,
//     departmentId: departmentId?.toString(),
//     branchId: branchId?.toString(),
//   });

//   return null;
// }



//===================================================================================================



// const mongoose = require('mongoose');

// const OvertimePolicy = require('../../models/OvertimePolicy');
// async function getEffectiveOvertimePolicy({
//   userId,
//   role,
//   departmentId,
//   branchId
// }) {

//   if (!userId) {
//     console.warn('[getEffectiveOvertimePolicy] userId is required');
//     return null;
//   }

//   const userObjectId = new mongoose.Types.ObjectId(userId);

//   const conditions = [
//     { scope: 'user', scopeId: userObjectId  },
//     role && { scope: 'role', scopeId: role },
//     departmentId && { scope: 'department', scopeId: departmentId },
//     branchId && { scope: 'branch', scopeId: branchId },
//     { scope: 'global' }
//   ].filter(Boolean);

//   const policies = await OvertimePolicy.find({
//     isActive: true,
//     $or: conditions
//   }).lean();

//   if (!policies.length) return null;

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
// module.exports = getEffectiveOvertimePolicy;
//-------------------------------------------------------------------------------------------------





// helpers/overtimeBonus/getEffectiveOvertimePolicy.js
// ✅ tenantId في الـ OvertimePolicy query — بنجيب policies الشركة بس

const mongoose        = require('mongoose');
const OvertimePolicy  = require('../../models/OvertimePolicy');

async function getEffectiveOvertimePolicy({ tenantId, userId, role, departmentId, branchId }) {
  if (!userId) {
    console.warn('[getEffectiveOvertimePolicy] userId is required');
    return null;
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);

  const conditions = [
    { scope: 'user',       scopeId: userObjectId },
    role         && { scope: 'role',       scopeId: role },
    departmentId && { scope: 'department', scopeId: departmentId },
    branchId     && { scope: 'branch',     scopeId: branchId },
    { scope: 'global' },
  ].filter(Boolean);

  // ✅ tenantId في الـ OvertimePolicy query
  const query = { isActive: true, $or: conditions };
  if (tenantId) query.tenantId = tenantId;

  const policies = await OvertimePolicy.find(query).lean();

  if (!policies.length) return null;

  const priority = ['user', 'role', 'department', 'branch', 'global'];

  for (const scope of priority) {
    const policy = policies.find(p => {
      if (p.scope !== scope) return false;
      if (scope === 'user')       return String(p.scopeId) === String(userId);
      if (scope === 'role')       return String(p.scopeId) === String(role);
      if (scope === 'department') return String(p.scopeId) === String(departmentId);
      if (scope === 'branch')     return String(p.scopeId) === String(branchId);
      if (scope === 'global')     return true;
      return false;
    });
    if (policy) { policy._resolvedScope = scope; return policy; }
  }

  return null;
}

module.exports = getEffectiveOvertimePolicy;