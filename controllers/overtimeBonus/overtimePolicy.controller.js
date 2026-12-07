

/* ============================================================
   controllers/overtimeBonus/overtimePolicyController.js
    Multi-tenant SaaS — tenantId في كل query بدون استثناء
  
overtime/night shift -> attendance record timezone |
/**
 * 
 * -The overtime time zone depends on the scope according to the time zone policy and is calculated per record for each attendance record for the entire day.
 * 
 *  -In the case of an employee attending more than one branch on the same day, the overtime for the branch scope and department scope is ignored. 
   ============================================================ */

const OvertimePolicy = require('../../models/OvertimePolicy');
const Branch         = require('../../models/Branch');
const Department     = require('../../models/Department');
const User           = require('../../models/User');
const mongoose       = require('mongoose');
const Log                    = require('../../models/Log');
const scopeGuard             = require('../../security/scopeGuard');
const buildPolicyScopeFilter = require('../../security/policyScopeFilter');
const canManagePolicy        = require('../../security/policyGuard');
const {
  resolveTimezone
} = require('../../helpers/normalizeDay');




const VALID_SCOPES = ['global', 'branch', 'department', 'role', 'user'];

/* =========================================================
   Helpers — pure functions, مش محتاجين تغيير
========================================================= */
function validateTimeFormat(time, field) {
  if (!time) return null;
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(time))
    return `${field} must be in HH:mm format (example: 22:00)`;
  return null;
}

function validateOTRule(rule, field) {
  if (!rule || typeof rule !== 'object') return null;
  if (rule.enabled) {
    if (!['multiplier', 'fixed'].includes(rule.rateType))
      return `${field}.rateType must be multiplier or fixed`;
    if (rule.rateType === 'multiplier' && (typeof rule.multiplier !== 'number' || rule.multiplier < 1))
      return `${field}.multiplier must be >= 1`;
    if (rule.rateType === 'fixed' && (!rule.fixedRatePerHour || rule.fixedRatePerHour <= 0))
      return `${field}.fixedRatePerHour must be > 0`;
    if (rule.minMinutes != null && rule.maxMinutes != null && rule.maxMinutes < rule.minMinutes)
      return `${field}.maxMinutes must be >= minMinutes`;
  }
  return null;
}

function validateRules(rules) {
  if (!rules) return null;
  for (const r of ['beforeShift', 'afterShiftDay', 'afterShiftNight']) {
    const err = validateOTRule(rules[r], `rules.${r}`);
    if (err) return err;
  }
  for (const r of ['weeklyOff', 'holiday']) {
    const rule = rules[r];
    if (rule?.enabled) {
      if (!['multiplier', 'fixed'].includes(rule.rateType)) return `rules.${r}.rateType must be multiplier or fixed`;
      if (rule.rateType === 'multiplier' && (typeof rule.multiplier !== 'number' || rule.multiplier < 1)) return `rules.${r}.multiplier must be >= 1`;
      if (rule.rateType === 'fixed' && (!rule.fixedRatePerHour || rule.fixedRatePerHour <= 0)) return `rules.${r}.fixedRatePerHour must be > 0`;
      if (rule.maxHours != null && rule.maxHours <= 0) return `rules.${r}.maxHours must be > 0`;
    }
  }
  return null;
}


/* =========================================================
   GET ALL POLICIES
========================================================= */
exports.getAllPolicies = async (req, res) => {
  try {
    const { page = 1, limit = 20, scope, isActive } = req.query;
    const pageNum  = Math.max(parseInt(page) || 1, 1);
    const limitNum = Math.min(parseInt(limit) || 20, 100);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ scopeFilter أول — tenantId آخر
    const scopeQuery = await buildPolicyScopeFilter(req.user);
    const query      = { ...scopeQuery, tenantId: req.tenantId };

    // console.log('QUERY USED:', JSON.stringify(query, null, 2));

    if (scope) {
      if (!VALID_SCOPES.includes(scope))
        return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });
      query.scope = scope;
    }


    // if (isActive !== undefined) 
      
      if (['true', 'false'].includes(isActive))query.isActive = isActive === 'true';


      const sortBy = req.query.sortBy || 'createdAt';
const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const [policies, total] = await Promise.all([      
      OvertimePolicy.find(query)
.select(`
  name
  scope
  scopeId
  isActive
  version
  createdAt
  nightShift
  monthlyCap
  timezoneSnapshot
  approvalMode
`)
//.sort({ createdAt: -1 })
.sort({ [sortBy]: sortOrder }).skip(skip).limit(limitNum).lean(),
      OvertimePolicy.countDocuments(query),
    ]);

    const [
  totalPolicies,
  activePolicies,
  inactivePolicies,
  globalPolicies
] = await Promise.all([

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery
  }),

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery,
    isActive: true
  }),

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery,
    isActive: false
  }),

  OvertimePolicy.countDocuments({
    tenantId: req.tenantId,
    ...scopeQuery,
    scope: 'global'
  })
]);
    // const branchIds = [], departmentIds = [], userIds = [];

const branchIds = new Set();
const departmentIds = new Set();
const userIds = new Set();


    for (const p of policies) {
      if (p.scope === 'branch')     
        //branchIds.push(p.scopeId);
      branchIds.add(String(p.scopeId));
      if (p.scope === 'department') 
        
        //departmentIds.push(p.scopeId);
      departmentIds.add(String(p.scopeId))
      if (p.scope === 'user')   
        //    userIds.push(p.scopeId);
      userIds.add(String(p.scopeId))
    }

    // ✅ tenantId في الـ sub-queries
    const [branches, depts, users] = await Promise.all([
      branchIds.size     ? Branch.find({
        // _id: { $in: branchIds }
        _id: { $in: [...branchIds] }
        , tenantId: req.tenantId }).select('name').lean()         : [],
      departmentIds.size ? Department.find({
        // _id: { $in: departmentIds }, 
         _id: { $in: [...departmentIds] },
         tenantId: req.tenantId }).select('name').lean() : [],
      userIds.size       ? User.find({ 
        //_id: { $in: userIds }, 
        _id: { $in: [...userIds] },
        tenantId: req.tenantId }).select('name').lean()             : [],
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

    res.json({ data: policies, pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum),
      hasNextPage: pageNum < Math.ceil(total / limitNum),
  hasPrevPage: pageNum > 1 },

  stats: {
    totalPolicies,
    activePolicies,
    inactivePolicies,
    globalPolicies
  }
});

  } catch (err) {
    console.error('GET OVERTIME POLICIES ERROR:', err);
    res.status(500).json({ message: 'Failed to fetch overtime policies' });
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
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId }).select(`
  name
  scope
  scopeId
  rules
  nightShift
  monthlyCap
  timezoneSnapshot
  isActive
  version
  createdAt
  approvalMode
`).lean();
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to view this policy' });


    if (policy.scope === 'branch') {

  const branch =
    await Branch.findOne({
      _id: policy.scopeId,
      tenantId: req.tenantId
    })
    .select('name timezone')
    .lean();

    policy.scopeTimezone =
  branch?.timezone || null;

  policy.scopeName =
    branch?.name || null;
}

if (policy.scope === 'department') {

  const dept =
    await Department.findOne({
      _id: policy.scopeId,
      tenantId: req.tenantId
    })
    .select('name')
    .lean();

  policy.scopeName =
    dept?.name || null;
}

if (policy.scope === 'user') {

  const user =
    await User.findOne({
      _id: policy.scopeId,
      tenantId: req.tenantId
    })
    .select('name workTimezone')
    .lean();

  policy.scopeName =
    user?.name || null;
}

if (policy.scope === 'role') {
  policy.scopeName =
    policy.scopeId;
}


    res.json({ data: policy });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch policy' });
  }
};


/* =========================================================
   CREATE
========================================================= */
exports.createPolicy = async (req, res) => {
  try {
    const { name, scope, scopeId, nightShift, rules, monthlyCap ,approvalMode = 'auto'} = req.body;


    let tz =
  req.tenantTimezone;

let timezoneSource =
  'tenant';


    // console.log('ADMIN BRANCHES', req.user.adminScope?.branches);
    // console.log('REQUEST BRANCH', scopeId);

    if (!name?.trim())
      return res.status(400).json({ message: 'name is required' });
    if (!scope || !VALID_SCOPES.includes(scope))
      return res.status(400).json({ message: `scope must be one of: ${VALID_SCOPES.join(', ')}` });

    if (scope === 'role' && req.user.adminScope?.type !== 'GLOBAL')
      return res.status(403).json({ message: 'Only GLOBAL admin can create role policies' });

    if (scope !== 'global' && !scopeId)
      return res.status(400).json({ message: 'scopeId is required' });

    if (!['auto', 'manual'].includes(approvalMode))
  return res.status(400).json({ message: 'approvalMode must be auto or manual' });

    if (['branch', 'department', 'user'].includes(scope) && !mongoose.Types.ObjectId.isValid(scopeId))
  return res.status(400).json({ message: 'Invalid scopeId' });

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
    // if (scope === 'department') {
    //   // ✅ tenantId في الـ Department query
    //   const dept = await Department.findOne({ _id: scopeId, tenantId: req.tenantId }).select('branches').lean();
    //   if (!dept) return res.status(400).json({ message: 'Department not found' });
    //   if (!await scopeGuard.canAccessBranch(req.user, dept.branches))
    //     return res.status(403).json({ message: 'Department outside your scope' });
    // }


//
if (
  scope === 'branch' &&
  scopeId
) {

  const branchDoc = await Branch.findOne({ _id: scopeId, tenantId: req.tenantId })
  .select('timezone').lean();

  if (!branchDoc) {
    return res.status(404).json({
      message: 'Branch not found'
    });
  }

  tz = resolveTimezone(
    branchDoc,
    req.tenant
  );

  timezoneSource =
    'branch';
}

if (
  scope === 'user' &&
  scopeId
) {

  const userDoc = await User.findOne({ _id: scopeId, tenantId: req.tenantId })
  .select('workTimezone').lean();

  if (!userDoc) {
    return res.status(404).json({
      message: 'User not found'
    });
  }

  tz =
    userDoc.workTimezone ||
    req.tenantTimezone;

  timezoneSource =
    'user';
}

    // Validation
    if (nightShift) {
      const startErr = validateTimeFormat(nightShift.startTime, 'nightShift.startTime');
      const endErr   = validateTimeFormat(nightShift.endTime,   'nightShift.endTime');
      if (startErr) return res.status(400).json({ message: startErr });
      if (endErr)   return res.status(400).json({ message: endErr });
    }

    const rulesErr = validateRules(rules);
    if (rulesErr) return res.status(400).json({ message: rulesErr });

    if (monthlyCap?.enabled && (!monthlyCap.maxHours || monthlyCap.maxHours <= 0))
      return res.status(400).json({ message: 'monthlyCap.maxHours must be > 0' });

    // ✅ tenantId في الـ duplicate check
    const existing = await OvertimePolicy.findOne({
      tenantId: req.tenantId,
      scope,
      scopeId:  scopeId || null,
      isActive: true,
    });
    if (existing)
      return res.status(409).json({ message: 'Active policy already exists', existingId: existing._id });

    // ✅ tenantId في الـ create
    const policy = await OvertimePolicy.create({
      tenantId:  req.tenantId,
      name:      name.trim(),
      scope,
      scopeId: scope === 'role'
  ? scopeId
  : scopeId
    ? mongoose.Types.ObjectId.isValid(scopeId)
      ? new mongoose.Types.ObjectId(scopeId)
      : scopeId
    : null,
      nightShift, rules, monthlyCap,
      approvalMode,
      timezoneSnapshot: {
  timezone: tz,
  source: timezoneSource,
  capturedAt: new Date()
},

      createdBy: req.user._id,
    });


    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'createOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});

    res.status(201).json({ data: policy });

  } catch (err) {
    console.error('CREATE OVERTIME POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to create overtime policy' });
  }
};


/* =========================================================
   UPDATE
========================================================= */
exports.updatePolicy = async (req, res) => {
  try {


    // console.log('==== UPDATE POLICY START ====');
    // console.log('USER:', req.user?._id);
    // console.log('ADMIN TYPE:', req.user?.adminScope?.type);
    // console.log('BODY:', req.body);

    // ✅ tenantId في الـ findOne
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });

    // console.log('POLICY FOUND:', policy);

    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    const allowed = await canManagePolicy(req.user, policy);

    // console.log('CAN MANAGE POLICY:', allowed);

    if (!allowed) return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    // delete req.body.scope;
    // delete req.body.scopeId;

    const rulesErr = validateRules(req.body.rules);

    // console.log('RULE VALIDATION:', rulesErr);

    if (rulesErr) return res.status(400).json({ message: rulesErr });


    if (req.body.approvalMode !== undefined && !['auto', 'manual'].includes(req.body.approvalMode))
  return res.status(400).json({ message: 'approvalMode must be auto or manual' });

    const UPDATABLE = ['name', 'nightShift', 'rules', 'monthlyCap', 'approvalMode'];
const updates = {};
for (const f of UPDATABLE) {
  if (req.body[f] !== undefined) updates[f] = req.body[f];
}

const incoming = JSON.stringify(updates);

    const currentFull = {
  name: policy.name,
  nightShift: policy.nightShift,
  rules: policy.rules,
  monthlyCap: policy.monthlyCap,
  approvalMode: policy.approvalMode,
};
const current = JSON.stringify(
  Object.fromEntries(Object.keys(updates).map(k => [k, currentFull[k]]))
);

    if (incoming === current)
      return res.status(200).json({ data: policy, message: 'No changes detected' });
//

let tz =
  req.tenantTimezone;

let timezoneSource =
  'tenant';

if (
  policy.scope === 'branch' &&
  policy.scopeId
) {

  const branchDoc =
    await Branch.findById(policy.scopeId)
      .select('timezone')
      .lean();

  tz = resolveTimezone(
    branchDoc,
    req.tenant
  );

  timezoneSource =
    'branch';
}

if (
  policy.scope === 'user' &&
  policy.scopeId
) {

  const userDoc =
    await User.findById(policy.scopeId)
      .select('workTimezone')
      .lean();

  tz =
    userDoc?.workTimezone ||
    req.tenantTimezone;

  timezoneSource =
    'user';
}

    Object.assign(policy, updates);

//


policy.timezoneSnapshot = {
  timezone: tz,
  source: timezoneSource,
  capturedAt: new Date()
};


    // policy.version = (policy.version || 1) + 1;
    await policy.save();

    // console.log('POLICY UPDATED SUCCESS');

    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'updateOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});
    res.json({ data: policy });

  } catch (err) {
    console.error('UPDATE OVERTIME POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to update overtime policy' });
  }
};


/* =========================================================
   DELETE (soft)
========================================================= */
exports.deletePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    policy.isActive = false;
    await policy.save();
    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'softDeleteOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});
    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete overtime policy' });
  }
};


/* =========================================================
   ACTIVATE
========================================================= */
exports.activatePolicy = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    // ✅ tenantId في الـ findOne
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    if (policy.isActive)
      return res.status(400).json({ message: 'Policy already active' });

    // ✅ tenantId في الـ conflict check
    // const conflict = await OvertimePolicy.findOne({
    //   tenantId: req.tenantId,
    //   _id:      { $ne: policy._id },
    //   scope:    policy.scope,
    //   scopeId:  policy.scopeId,
    //   isActive: true,
    // });

    
    const conflictQuery = {
  tenantId: req.tenantId,
  _id: { $ne: policy._id },
  scope: policy.scope,
  isActive: true,
};

if (policy.scope !== 'global') {
  conflictQuery.scopeId = policy.scopeId;
}

const conflict = await OvertimePolicy.findOne(conflictQuery);

    if (conflict)
      return res.status(409).json({ message: 'Another active policy exists', conflictId: conflict._id });

    policy.isActive = true;
    await policy.save();

    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action: 'activateOvertimePolicy',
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
    const policy = await OvertimePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    await policy.deleteOne();
    await Log.create({
  tenantId: req.tenantId,
  userId: req.user._id,
  action:'hardDeleteOvertimePolicy',
  status: 'success',
  metadata: { policyId: policy._id }
});
    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to hard delete policy' });
  }
};