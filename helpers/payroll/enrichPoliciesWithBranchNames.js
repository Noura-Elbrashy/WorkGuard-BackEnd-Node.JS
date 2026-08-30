// Helper — enrich policies بأسماء الـ branches

const Branch = require('../../models/Branch');

async function enrichPoliciesWithBranchNames(
  policies = [],
  tenantId
) {
  // ✅ Snapshot-first: لو الـ policy entry معاها branchName محفوظ بالفعل
  // (اتخزن وقت الـ generate/calc)، استخدميه زي ما هو — ده الاسم الصحيح
  // تاريخيًا حتى لو الفرع اتغيّر اسمه بعد كده. متعملش live lookup ليه.
  const needsLookup = p =>
    p.scope === 'branch' &&
    p.scopeId &&
    !p.branchName; // مفيش snapshot محفوظ — ده اللي محتاج fallback فعلاً


  const branchIds = policies
    // .filter(p => p.scope === 'branch' && p.scopeId)
    .filter(needsLookup)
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

    // branchName:
    //   p.scope === 'branch' && p.scopeId
    //     ? branchMap.get(p.scopeId.toString()) || null
    //     : null,

    
    // ✅ الأولوية دايمًا لـ p.branchName لو موجود بالفعل (snapshot ثابت).
    // اللي فعلاً محتاج fallback (مفيش branchName جواه) بس بيتعوّض من الـ live lookup.
    branchName:
      p.branchName
        ?? (p.scope === 'branch' && p.scopeId
              ? branchMap.get(p.scopeId.toString()) || null
              : null),
  }));
}

module.exports = enrichPoliciesWithBranchNames;