// helpers/allowances/resolveUserAllowances.js
// Pure — بدون DB. بيطبّق "الأخص يكسب" لكل نوع بدل بشكل مستقل.
//
// نفس عُرف السيستم: موظف في أكتر من فرع/قسم → الـ scope ده بيتجاهل (مفيش اختيار عشوائي).
// الـ user scope والـ role والـ global دايماً صالحين.

const { SCOPE_PRIORITY } = require('./allowanceShared');

function userScopeKeys(user) {
  const keys = [];
  for (const scope of SCOPE_PRIORITY) {
    switch (scope) {
      case 'user':
        keys.push(`user:${user._id}`);
        break;
      case 'department':
        if (Array.isArray(user.departments) && user.departments.length === 1)
          keys.push(`department:${user.departments[0]}`);
        break;
      case 'branch':
        if (Array.isArray(user.branches) && user.branches.length === 1)
          keys.push(`branch:${user.branches[0]?._id || user.branches[0]}`);
        break;
      case 'role':
        if (user.role) keys.push(`role:${user.role}`);
        break;
      case 'global':
        keys.push('global');
        break;
    }
  }
  return keys;
}

/**
 * @returns {{ applied: {type, assignment}[], excluded: {type, assignment}[] }}
 *  applied  → بدلات هتتحسب
 *  excluded → أنواع اتلغت باستثناء (للـ preview/الـ UI: "ليه مش واخد البدل ده")
 */
function resolveUserAllowances(ctx, user) {
  const applied = [], excluded = [];
  if (!ctx?.byScopeKey?.size) return { applied, excluded };

  const decided = new Set();

  for (const key of userScopeKeys(user)) {
    const bucket = ctx.byScopeKey.get(key);
    if (!bucket) continue;

    for (const [typeId, assignment] of bucket) {
      if (decided.has(typeId)) continue;      // نوع اتحسم بـ scope أخص
      const type = ctx.types.get(typeId);
      if (!type) continue;

      decided.add(typeId);
      (assignment.excluded ? excluded : applied).push({ type, assignment });
    }
  }

  return { applied, excluded };
}

module.exports = { resolveUserAllowances, userScopeKeys };