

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





// helpers/overtimeBonus/getEffectiveOvertimePolicy.js
// ✅ tenantId في الـ OvertimePolicy query — بنجيب policies الشركة بس
/**
 * 
 * -The overtime time zone depends on the scope according to the time zone policy and is calculated per record for each attendance record for the entire day.
 * 
 *  -In the case of an employee attending more than one branch on the same day, the overtime for the branch scope and department scope is ignored. */
const mongoose        = require('mongoose');
const OvertimePolicy  = require('../../models/OvertimePolicy');
const {
  getSafeTimezone
} = require('../normalizeDay');


async function getEffectiveOvertimePolicy({ tenantId, userId, role, departmentId, branchId ,
  isMultiBranchOvertimeDay = false,
  isMultiDepartmentUser = false,
}) {
  if (!userId) {
    console.warn('[getEffectiveOvertimePolicy] userId is required');
    return null;
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);
  
  const allowBranchScopes =
  !isMultiBranchOvertimeDay;

 const allowDeptScopes   = !isMultiDepartmentUser; 

  const toObjectId = (val) => {
  if (!val) return null;
  try { return new mongoose.Types.ObjectId(String(val)); }
  catch { return null; }
};

  const conditions = [
    { scope: 'user',       scopeId: userObjectId },
    role         && { scope: 'role',       scopeId: role },


    // departmentId && { scope: 'department', scopeId: departmentId },

    allowBranchScopes &&
branchId && {
  scope: 'branch',
  // scopeId: branchId
       scopeId: toObjectId(branchId)  // ✅ آمن سواء string أو ObjectId


},

// allowBranchScopes &&
// departmentId && {
//   scope: 'department',
//   // scopeId: departmentId
// scopeId: toObjectId(departmentId) 
// },


  allowDeptScopes && departmentId && {  
      scope: 'department',
      scopeId: toObjectId(departmentId)
    },


    // branchId     && { scope: 'branch',     scopeId: branchId },
    { scope: 'global' },
  ].filter(Boolean);

  // ✅ tenantId في الـ OvertimePolicy query
  const query = { isActive: true, $or: conditions };
  if (tenantId) query.tenantId = tenantId;

  // const policies = await OvertimePolicy.find(query).lean();

const policies = await OvertimePolicy.find(query)
  .select(`
    name 
    scope
    scopeId
    timezoneSnapshot
    rules
    nightShift
    monthlyCap
     approvalMode
  `)
  .lean();


  if (!policies.length) return null;






  const priority = ['user', 'role', 'department', 'branch', 'global'];

  for (const scope of priority) {
    const policy = policies.find(p => {
      if (p.scope !== scope) return false;
      if (scope === 'user')       return String(p.scopeId) === String(userId);
      if (scope === 'role')       return String(p.scopeId) === String(role);
      if (scope === 'department') return String(p.scopeId) === String(departmentId);


      // if (scope === 'branch')     return String(p.scopeId) === String(branchId);
if (scope === 'branch') {
  if (!branchId) return false;
  return String(p.scopeId) === String(branchId);
}

      if (scope === 'global')     return true;
      return false;
    });


    // if (policy) { policy._resolvedScope = scope; return policy; }

if (policy) {

  policy._resolvedScope =
    scope;

  policy._timezone =
    getSafeTimezone(
      policy.timezoneSnapshot?.timezone,
      'UTC'
    );

  policy._timezoneSource =
    policy.timezoneSnapshot?.source ||
    'tenant';


  // ✅ هنا بعد ما policy اتأكدت
//   console.log('OT POLICY RESULT:', {
//     found: true,
//     name: policy.name,
//     scope: policy.scope,
//     scopeId: policy.scopeId,
//     branchIdPassed: branchId,  // مش workedBranchIds[0] — ده مش موجود هنا
//   });
// console.log('OT CONDITIONS:', JSON.stringify(conditions, null, 2));


  return policy;
}
  }

  return null;
}

module.exports = getEffectiveOvertimePolicy;