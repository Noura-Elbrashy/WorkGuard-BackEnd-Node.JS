// const BonusPolicy = require('../../models/BonusPolicy');

// /* ==============================================
//    📜 BonusPolicy Controller

//    Endpoints:
//    POST   /bonus-policies              → createPolicy
//    GET    /bonus-policies              → getAllPolicies
//    GET    /bonus-policies/:id          → getPolicyById
//    PUT    /bonus-policies/:id          → updatePolicy
//    DELETE /bonus-policies/:id          → deletePolicy (soft)
//    PATCH  /bonus-policies/:id/activate → activatePolicy
// ============================================== */


//------------------------------------------------------------------------------------------------

/* ============================================================
  
   Multi-tenant SaaS — tenantId في كل query بدون استثناء
   
   ============================================================ */

const BonusPolicy            = require('../../models/BonusPolicy');
const Branch                 = require('../../models/Branch');
const Department             = require('../../models/Department');
const User                   = require('../../models/User');
const mongoose               = require('mongoose');
const Log                    = require('../../models/Log');
const { resolveTimezone }    = require('../../helpers/normalizeDay');
const scopeGuard             = require('../../security/scopeGuard');
const buildPolicyScopeFilter = require('../../security/policyScopeFilter');
const canManagePolicy        = require('../../security/policyGuard');

const VALID_SCOPES = ['global', 'branch', 'department', 'role', 'user'];




const PARTIAL_MONTH_MODES = ['prorate', 'none', 'full'];

function validateBonusRules(rules) {
  if (!rules) return null;
  const { attendanceBonus: ab, fixedBonus: fb } = rules;

  if (ab) {
    if (ab.reward) {
      if (!['fixed', 'percentage'].includes(ab.reward.type) || !(Number(ab.reward.value) >= 0))
        return 'rules.attendanceBonus.reward needs type (fixed|percentage) and value >= 0';
      if (ab.reward.type === 'percentage' && Number(ab.reward.value) > 100)
        return 'rules.attendanceBonus.reward percentage cannot exceed 100';
    }
    if (ab.partialMonth !== undefined && !PARTIAL_MONTH_MODES.includes(ab.partialMonth))
      return `rules.attendanceBonus.partialMonth must be one of: ${PARTIAL_MONTH_MODES.join(', ')}`;
  }

  if (fb) {
    if (fb.amount !== undefined && !(Number(fb.amount) >= 0)) return 'rules.fixedBonus.amount must be >= 0';
    if (fb.condition !== undefined && !['always', 'active_only'].includes(fb.condition))
      return 'rules.fixedBonus.condition must be always or active_only';
    if (fb.partialMonth !== undefined && !PARTIAL_MONTH_MODES.includes(fb.partialMonth))
      return `rules.fixedBonus.partialMonth must be one of: ${PARTIAL_MONTH_MODES.join(', ')}`;
  }
  return null;
}
/* =========================================================
   CREATE BONUS POLICY
========================================================= */
exports.createPolicy = async (req, res) => {
  try {
    const { name, scope, scopeId,role, rules } = req.body;

    if (!name?.trim())
      return res.status(400).json({ message: 'name is required' });
    if (!scope || !VALID_SCOPES.includes(scope))
      return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });
    if (scope === 'role' && req.user.adminScope?.type !== 'GLOBAL')
      return res.status(403).json({ message: 'Only GLOBAL admin can create role policies' });
if (scope === 'role' && !role)
      return res.status(400).json({ message: 'role is required when scope is role' });

    if (scope !== 'global' && !scopeId)
      return res.status(400).json({ message: 'scopeId is required' });

if (['branch', 'department', 'user'].includes(scope) && !mongoose.Types.ObjectId.isValid(scopeId))
  return res.status(400).json({ message: 'Invalid scopeId' });

    const rulesErr = validateBonusRules(rules);
if (rulesErr) return res.status(400).json({ message: rulesErr });

    // Security checks
    if (scope === 'branch' && !await scopeGuard.canAccessBranch(req.user, scopeId))
      return res.status(403).json({ message: 'Branch outside your scope' });

    if (scope === 'user' && !await scopeGuard.canAccessUser(req.user, scopeId))
      return res.status(403).json({ message: 'User outside your scope' });

    if (scope === 'department') {
  const dept = await Department.findOne({ _id: scopeId, tenantId: req.tenantId })
    .select('branches').lean();
  if (!dept) return res.status(400).json({ message: 'Department not found' });

  const allowedSet = scopeGuard.getAllowedBranchesSet(req.user);
  const allowed =
    scopeGuard.isGlobalAdmin(req.user) ||
    (dept.branches || []).some(b => allowedSet.has(String(b)));

  if (!allowed) return res.status(403).json({ message: 'Department outside your scope' });
}



    // ✅ حساب التايم زون الخاص بالسياسة وقت إنشائها — نفس منطق OvertimePolicy بالظبط
    let tz = req.tenantTimezone;
    let timezoneSource = 'tenant';

    if (scope === 'branch' && scopeId) {
      const branchDoc = await Branch.findOne({ _id: scopeId, tenantId: req.tenantId })
  .select('timezone').lean();

      if (!branchDoc) return res.status(404).json({ message: 'Branch not found' });
      tz = resolveTimezone(branchDoc, req.tenant);
      timezoneSource = 'branch';
    }

    if (scope === 'user' && scopeId) {
      const userDoc = await User.findOne({ _id: scopeId, tenantId: req.tenantId })
  .select('workTimezone').lean();
      if (!userDoc) return res.status(404).json({ message: 'User not found' });
      tz = userDoc.workTimezone || req.tenantTimezone;
      timezoneSource = 'user';
    }

    // ✅ tenantId في الـ duplicate check
    const dupQuery = {
      tenantId: req.tenantId,
      scope,
      isActive: true,
    };
        if (scope === 'role') {
      dupQuery.role = role;
    } else {
      dupQuery.scopeId = scopeId || null;
    }
    const existing = await BonusPolicy.findOne(dupQuery);
    if (existing)
      return res.status(409).json({ message: 'Active BonusPolicy already exists', existingId: existing._id });

    // ✅ tenantId في الـ create
    const policy = await BonusPolicy.create({
      tenantId:  req.tenantId,
      name:      name.trim(),
      scope,
  //     scopeId:   scope === 'role' ? 
  //     scopeId: scope === 'global'
  // ? null
  // : mongoose.Types.ObjectId.isValid(scopeId)
  //   ? new mongoose.Types.ObjectId(scopeId)
  //   : scopeId,

    scopeId:
  scope === 'global'
    ? null
    : mongoose.Types.ObjectId.isValid(scopeId)
      ? new mongoose.Types.ObjectId(scopeId)
      : scopeId,


      //scopeId : scope === 'global' ? null : new mongoose.Types.ObjectId(scopeId),
      role: scope === 'role' ? role : null,
      rules,
            timezoneSnapshot: { timezone: tz, source: timezoneSource, capturedAt: new Date() },

      createdBy: req.user._id,
    });

    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'createBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});


    res.status(201).json({ data: policy });

  } catch (err) {
    console.error('CREATE BONUS POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to create bonus policy' });
  }
};


/* =========================================================
   GET ALL POLICIES
========================================================= */
exports.getAllPolicies = async (req, res) => {
  try {
    const { page = 1, limit = 20, scope, isActive } = req.query;
    const pageNum  = Math.max(parseInt(page)  || 1,  1);
    const limitNum = Math.min(parseInt(limit) || 20, 100);
    const skip     = (pageNum - 1) * limitNum;

    const ALLOWED_SORT_FIELDS = [
  'createdAt',
  'name',
  'scope',
  'isActive',
  'version'
];

const sortBy =
  ALLOWED_SORT_FIELDS.includes(req.query.sortBy)
    ? req.query.sortBy
    : 'createdAt';

const sortOrder =
  req.query.sortOrder === 'asc'
    ? 1
    : -1;

    // ✅ scopeFilter أول — tenantId آخر
    const scopeQuery = await buildPolicyScopeFilter(req.user);
    const query      = { ...scopeQuery, tenantId: req.tenantId };

    if (scope) {
      if (!VALID_SCOPES.includes(scope))
        return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });
      query.scope = scope;
    }


    // if (isActive !== undefined) query.isActive = isActive === 'true';
if (['true', 'false'].includes(isActive)) {
  query.isActive = isActive === 'true';
}
    const [policies, total] = await Promise.all([
      BonusPolicy.find(query)
.select(`
  name
  scope
  scopeId
  rules
  isActive
  version
  createdAt
`).sort({ [sortBy]: sortOrder }).skip(skip).limit(limitNum).lean(),
      BonusPolicy.countDocuments(query),
    ]);

    // const branchIds = [], departmentIds = [], userIds = [];

    const branchIds = new Set();
const departmentIds = new Set();
const userIds = new Set();

    for (const p of policies) {
      if (p.scope === 'branch')     branchIds.add(String(p.scopeId));
      if (p.scope === 'department') departmentIds.add(String(p.scopeId));
      if (p.scope === 'user')       userIds.add(String(p.scopeId));
    }


    const statsFilter = { ...query };

delete statsFilter.scope;
delete statsFilter.isActive;

    // ✅ tenantId في الـ sub-queries
    const [branches, depts, users,
       totalPolicies,
  activePolicies,
  inactivePolicies,
  globalPolicies

    ] = await Promise.all([
      branchIds.size    ? Branch.find({ _id: { $in: [...branchIds] }, tenantId: req.tenantId }).select('name').lean()         : [],
      departmentIds.size ? Department.find({ _id: { $in: [...departmentIds] }, tenantId: req.tenantId }).select('name').lean() : [],
      userIds.size       ? User.find({ _id: { $in: [...userIds] }, tenantId: req.tenantId }).select('name').lean()             : [],



      BonusPolicy.countDocuments(statsFilter),

BonusPolicy.countDocuments({
  ...statsFilter,
  isActive: true
}),

BonusPolicy.countDocuments({
  ...statsFilter,
  isActive: false
}),

BonusPolicy.countDocuments({
  ...statsFilter,
  scope: 'global'
}),

    ]);

    const branchMap = new Map(branches.map(b => [String(b._id), b.name]));
    const deptMap   = new Map(depts.map(d => [String(d._id), d.name]));
    const userMap   = new Map(users.map(u => [String(u._id), u.name]));

    for (const p of policies) {
      if (p.scope === 'branch')     p.scopeName = branchMap.get(String(p.scopeId)) || null;
      if (p.scope === 'department') p.scopeName = deptMap.get(String(p.scopeId))   || null;
      if (p.scope === 'user')       p.scopeName = userMap.get(String(p.scopeId))   || null;
      if (p.scope === 'role')       p.scopeName = p.scopeId;
    }

    res.json({ data: policies, 
      
      pagination: {
  page: pageNum,
  limit: limitNum,
  total,
  pages: Math.ceil(total / limitNum),

  hasNextPage:
    pageNum < Math.ceil(total / limitNum),

  hasPrevPage:
    pageNum > 1
},
      // pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) }
   stats: {
    totalPolicies,
    activePolicies,
    inactivePolicies,
    globalPolicies
  }
  });

  } catch (err) {
    console.error('GET BONUS POLICIES ERROR:', err);
    res.status(500).json({ message: 'Failed to fetch bonus policies' });
  }
};


/* =========================================================
   GET POLICY BY ID
========================================================= */
exports.getPolicyById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId }).lean();
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to view this policy' });

    res.json({ data: policy });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch policy' });
  }
};


/* =========================================================
   UPDATE POLICY
========================================================= */
exports.updatePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    delete req.body.scope;
    delete req.body.scopeId;

      const rulesErr = validateBonusRules(req.body.rules);
    if (rulesErr) return res.status(400).json({ message: rulesErr });

    const UPDATABLE = ['name', 'rules'];
const updates = {};
for (const f of UPDATABLE) {
  if (req.body[f] !== undefined) updates[f] = req.body[f];
}

const incoming = JSON.stringify(updates);

    const current  = JSON.stringify({ name: policy.name, rules: policy.rules });

    if (incoming === current)
      return res.status(200).json({ data: policy, message: 'No changes detected' });


        // ✅ إعادة حساب التايم زون وقت كل تعديل (السياسة ممكن الفرع بتاعها يتغيّر تايم زونه)
    let tz = req.tenantTimezone;
    let timezoneSource = 'tenant';

    if (policy.scope === 'branch' && policy.scopeId) {
      const branchDoc = await Branch.findById(policy.scopeId).select('timezone').lean();
      tz = resolveTimezone(branchDoc, req.tenant);
      timezoneSource = 'branch';
    }

    if (policy.scope === 'user' && policy.scopeId) {
      const userDoc = await User.findById(policy.scopeId).select('workTimezone').lean();
      tz = userDoc?.workTimezone || req.tenantTimezone;
      timezoneSource = 'user';
    }
    Object.assign(policy, updates);
        policy.timezoneSnapshot = { timezone: tz, source: timezoneSource, capturedAt: new Date() };

    policy.version = (policy.version || 1) + 1;
    await policy.save();
    
  await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'updateBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ data: policy });

  } catch (err) {
    console.error('UPDATE BONUS POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to update bonus policy' });
  }
};


/* =========================================================
   DELETE POLICY (SOFT)
========================================================= */
exports.deletePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    policy.isActive = false;
    await policy.save();

      await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'deleteBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete bonus policy' });
  }
};


/* =========================================================
   ACTIVATE POLICY
========================================================= */
exports.activatePolicy = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    if (policy.isActive)
      return res.status(400).json({ message: 'Policy already active' });

    // ✅ tenantId في الـ conflict check
       const conflictQuery = {
      tenantId: req.tenantId,
      _id:      { $ne: policy._id },
      scope:    policy.scope,
      isActive: true,
    };
    if (policy.scope === 'role') {
      conflictQuery.role = policy.role;
    } else {
      conflictQuery.scopeId = policy.scopeId;
    }
    const conflict = await BonusPolicy.findOne(conflictQuery);

    if (conflict)
      return res.status(409).json({ message: `Active BonusPolicy already exists for ${policy.scope}`, conflictId: conflict._id });

    policy.isActive = true;
    await policy.save();

        await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'activateBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ data: policy });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to activate policy' });
  }
};


/* =========================================================
   HARD DELETE
========================================================= */
exports.hardDeletePolicy = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await BonusPolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });

    
    if (!policy) return res.status(404).json({ message: 'Policy not found' });


if (!await canManagePolicy(req.user, policy))
  return res.status(403).json({
    message:
      'You are not allowed to manage this policy'
  });


    await policy.deleteOne();
            await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'hardDeleteBonusPolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.json({ success: true });

  } catch (err) {
    console.error('HARD DELETE BONUS POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to hard delete bonus policy' });
  }
};