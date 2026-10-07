/* ============================================================
   controllers/attendancePolicyController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   
✅ المستخدم بيدخل التاريخ حسب timezone الخاص بالـ policy
✅ الفرونت يحوّله UTC
✅ الباك يخزنه UTC
✅ الباك يقارن UTC

   ============================================================ */

const AttendancePolicy = require('../models/AttendancePolicy');
const User = require('../models/User');
const Branch = require('../models/Branch');
const Attendance       = require('../models/Attendance');
const scopeGuard       = require('../security/scopeGuard');
const buildPolicyScopeFilter = require('../security/policyScopeFilter');
const canManagePolicy  = require('../security/policyGuard');
const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
const calcExpectedWorkingDays = require('../helpers/calcExpectedWorkingDays');
const { normalizeDay, resolveTimezone,getDayBoundaries ,resolvePolicyTimezone } = require('../helpers/normalizeDay');

// ─────────────────────────────────────────────────────────────
// Internal Helper — Overlap check
// ✅ tenantId مضاف عشان يتشيك داخل الشركة بس
// ─────────────────────────────────────────────────────────────
async function checkPolicyOverlap({ tenantId, scope, scopeId, role, effectiveFrom, effectiveTo, excludeId }) {
  const query = {
    tenantId,                                              // ✅ العزل
    scope,
    active:        true,
    effectiveFrom: { $lte: effectiveTo || new Date('9999-12-31') },
    $or: [
      { effectiveTo: null },
      { effectiveTo: { $gte: effectiveFrom } },
    ],
  };

  if (scope === 'branch' || scope === 'user') query.scopeId = scopeId;
  if (scope === 'role')                        query.role    = role;
  if (excludeId)                               query._id     = { $ne: excludeId };

  const exists = await AttendancePolicy.findOne(query);
  if (exists) throw new Error('Attendance policy overlaps with an existing policy for the same scope and period');
}





//helper tz

const formatDate = (date, tz) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    year: 'numeric',
    month: 'short',
    day: '2-digit'
  }).format(new Date(date));

/* ============================================================
   GET POLICIES
   ============================================================ */
exports.getPolicies = async (req, res) => {
  try {
    const { page = 1, limit = 10, scope, active, role, branchId } = req.query;
    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 50);

    const isGlobal = req.user.adminScope?.type === 'GLOBAL';

    let query = { tenantId: req.tenantId };

    if (isGlobal) {
      // ✅ Global — يشوف الكل
      if (scope)    query.scope   = scope;
      if (active !== undefined) query.active = active === 'true';
      if (role)     query.role    = role;
      if (branchId) query.scopeId = branchId;
    } else {
      // ✅ Branch Admin — يشوف global + role + branches بتاعته بس
      const allowedBranches = req.user.adminScope?.branches?.map(String) || [];
      query.$or = [
        { scope: 'global' },
        { scope: 'role' },
        { scope: 'branch', scopeId: { $in: allowedBranches } },
      ];
      if (active !== undefined) query.active = active === 'true';
    }

    const [policies, total] = await Promise.all([
      AttendancePolicy.find(query)
        .populate('scopeId', 'name')
        .sort({ active: -1, createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      AttendancePolicy.countDocuments(query),
    ]);


const formatted = await Promise.all(
  policies.map(async (p) => {
 const tz = await resolvePolicyTimezone(p, req.tenant, req.tenantTimezone);

    return {
      ...p,
      display: {
        timezone: tz,
        //effectiveFrom: p.effectiveFrom,
        effectiveFrom: formatDate(p.effectiveFrom, tz),
        effectiveTo: p.effectiveTo ? formatDate(p.effectiveTo, tz) : null
        //effectiveTo: p.effectiveTo
      }
    };
  })
);
//     console.log('REQ.TENANT:', req.tenant);
// console.log('REQ.TENANT TIMEZONE:', req.tenantTimezone);
    res.json({
     // data: policies,
       data: formatted,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
      meta: {
    timezone: req.tenantTimezone
  }
    });

  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch attendance policies' });
  }
};
/* ============================================================
   CREATE POLICY
   ============================================================ */
exports.createPolicy = async (req, res) => {
  try {
    // console.log('RAW effectiveFrom:', JSON.stringify(req.body.effectiveFrom));
    // console.log('RAW effectiveTo:',   JSON.stringify(req.body.effectiveTo));

    const payload = { ...req.body };

    
    if (payload.effectiveFrom) {
      const d = new Date(payload.effectiveFrom);
      if (isNaN(d.getTime())) return res.status(400).json({ message: 'Invalid effectiveFrom date' });
      payload.effectiveFrom = d;
    }
    if (payload.effectiveTo) {
      const d = new Date(payload.effectiveTo);
      if (isNaN(d.getTime())) delete payload.effectiveTo;
      else payload.effectiveTo = d;
    }

    // 1️⃣ Security checks
    if (req.user.adminScope?.type !== 'GLOBAL' && ['global', 'role'].includes(payload.scope))
      return res.status(403).json({ message: 'Only global admin can create global or role policies' });

    if (payload.scope === 'branch') {
      const branchId = payload.branch || payload.scopeId;
      if (!branchId) return res.status(400).json({ message: 'Branch is required' });
      if (!await scopeGuard.canAccessBranch(req.user, branchId))
        return res.status(403).json({ message: 'Branch outside your scope' });
    }

    if (payload.scope === 'user') {
      const userId = payload.userId || payload.scopeId;
      if (!userId) return res.status(400).json({ message: 'User is required' });
      if (!await scopeGuard.canAccessUser(req.user, userId))
        return res.status(403).json({ message: 'User outside your scope' });
    }

    // 2️⃣ Field mapping
    if (payload.scope === 'branch') {
      payload.scopeId    = payload.branch;
      payload.scopeModel = 'Branch';
      delete payload.branch;
    }
    if (payload.scope === 'user') {
      payload.scopeId    = payload.userId;
      payload.scopeModel = 'User';
      delete payload.userId;
    }

    // 3️⃣ Overlap check + deactivate
    if (payload.active === true) {
      // ✅ tenantId في الـ overlap check
      await checkPolicyOverlap({
        tenantId:      req.tenantId,
        scope:         payload.scope,
        scopeId:       payload.scopeId,
        role:          payload.role,
        effectiveFrom: payload.effectiveFrom,
        effectiveTo:   payload.effectiveTo,
      });

      const deactivateQuery = { tenantId: req.tenantId, scope: payload.scope, active: true };
      if (payload.scope === 'branch') deactivateQuery.scopeId = payload.scopeId;
      if (payload.scope === 'role')   deactivateQuery.role    = payload.role;
      if (payload.scope === 'user')   deactivateQuery.scopeId = payload.scopeId;

      // ✅ tenantId في الـ updateMany
      await AttendancePolicy.updateMany(deactivateQuery, { $set: { active: false } });
    }

    //const tz = resolveTimezone(null, req.tenant);
const tz = await resolvePolicyTimezone(payload, req.tenant, req.tenantTimezone);


    // 4️⃣ Create — ✅ tenantId في الـ create
    const policy = await AttendancePolicy.create({ ...payload, tenantId: req.tenantId,timezone: tz  });



policy.activationHistory.push({ active: policy.active,
  // changedAt: policy.effectiveFrom || normalizeDay(new Date(), tz) });
  changedAt: policy.effectiveFrom || new Date() });
    await policy.save();

    clearPolicyCache();
    res.status(201).json({ data: policy });

  } catch (err) {
    const knownErrors = ['overlaps with an existing policy', 'effectiveFrom', 'effectiveTo', 'required', 'duplicate'];
    const isKnown     = knownErrors.some(msg => err.message?.toLowerCase().includes(msg.toLowerCase()));

    if (isKnown) return res.status(400).json({ message: err.message });

    console.error('CREATE POLICY ERROR:', err);
    res.status(400).json({ message: 'Failed to create attendance policy' });
  }
};


/* ============================================================
   UPDATE POLICY
   ============================================================ */
exports.updatePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await AttendancePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    delete req.body.scope;
    const payload = { ...req.body };

    if (payload.effectiveFrom) payload.effectiveFrom = new Date(payload.effectiveFrom);
    if (payload.effectiveTo)   payload.effectiveTo   = new Date(payload.effectiveTo);

    // Field mapping
    if (policy.scope === 'branch') {
      if (!payload.branch && !policy.scopeId)
        return res.status(400).json({ message: 'Branch is required for branch policy' });
      if (payload.branch) { payload.scopeId = payload.branch; payload.scopeModel = 'Branch'; delete payload.branch; }
    }
    if (policy.scope === 'role') {
      if (!payload.role && !policy.role)
        return res.status(400).json({ message: 'Role is required for role policy' });
    }
    if (policy.scope === 'user') {
      if (payload.userId) { payload.scopeId = payload.userId; payload.scopeModel = 'User'; delete payload.userId; }
    }

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    // Overlap check
    if (payload.active === true) {
      // ✅ tenantId في الـ overlap check
      await checkPolicyOverlap({
        tenantId:      req.tenantId,
        scope:         policy.scope,
        scopeId:       payload.scopeId  ?? policy.scopeId,
        role:          payload.role     ?? policy.role,
        effectiveFrom: payload.effectiveFrom ?? policy.effectiveFrom,
        effectiveTo:   payload.effectiveTo   ?? policy.effectiveTo,
        excludeId:     policy._id,
      });
    }

    if (payload.active === true) {
      const deactivateQuery = { tenantId: req.tenantId, scope: policy.scope, active: true, _id: { $ne: policy._id } };
      if (policy.scope === 'branch') deactivateQuery.scopeId = payload.scopeId ?? policy.scopeId;
      if (policy.scope === 'role')   deactivateQuery.role    = payload.role    ?? policy.role;

      // ✅ tenantId في الـ updateMany
      await AttendancePolicy.updateMany(deactivateQuery, { $set: { active: false } });
    }
//const tz = resolveTimezone(null, req.tenant);
     const tz = await resolvePolicyTimezone(policy, req.tenant, req.tenantTimezone);
    const wasActive    = policy.active;
    const willBeActive = payload.active !== undefined ? payload.active : policy.active;
    if (wasActive !== willBeActive) policy.activationHistory.push({ active: willBeActive,
      // changedAt: normalizeDay(new Date(), tz)
      
      changedAt: new Date()
      });

    Object.assign(policy, payload);
    await policy.save();

    clearPolicyCache();
    res.json({ data: policy });

  } catch (err) {
    const knownErrors = ['overlaps with an existing policy', 'effectiveFrom', 'required'];
    const isKnown     = knownErrors.some(msg => err.message?.toLowerCase().includes(msg.toLowerCase()));

    if (isKnown) return res.status(400).json({ message: err.message });

    console.error('UPDATE POLICY ERROR:', err);
    res.status(400).json({ message: 'Failed to update attendance policy' });
  }
};


/* ============================================================
   SET ACTIVE
   ============================================================ */
exports.setActive = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await AttendancePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    const activate = !!req.body.active;
    //const tz = resolveTimezone(null, req.tenant);
const tz = await resolvePolicyTimezone(policy, req.tenant, req.tenantTimezone);
    if (activate) {
      const deactivateQuery = { tenantId: req.tenantId, scope: policy.scope, active: true, _id: { $ne: policy._id } };
      if (policy.scope === 'branch' || policy.scope === 'user') {
  deactivateQuery.scopeId = policy.scopeId;
}

if (policy.scope === 'role') {
  deactivateQuery.role = policy.role;
}

      // ✅ tenantId في الـ updateMany
      await AttendancePolicy.updateMany(deactivateQuery, { $set: { active: false } });
    }

    policy.active = activate;
    policy.activationHistory.push({ active: activate, 
      
 // changedAt:normalizeDay(new Date(), tz)
  changedAt: new Date()
    });
    await policy.save();

    clearPolicyCache();
    res.json({ data: policy });

  } catch (err) {
    res.status(400).json({ message: 'Failed to set attendance policy active status' });
  }
};


/* ============================================================
   DELETE POLICY
   ============================================================ */
exports.deletePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const policy = await AttendancePolicy.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!policy) return res.status(404).json({ message: 'Policy not found' });

    if (!await canManagePolicy(req.user, policy))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    // ✅ tenantId في الـ findOneAndDelete
    await AttendancePolicy.findOneAndDelete({ _id: policy._id, tenantId: req.tenantId });
    clearPolicyCache();

    res.json({ success: true });

  } catch (err) {
    res.status(400).json({ message: 'Failed to delete attendance policy' });
  }
};


/* ============================================================
   GET USER EFFECTIVE POLICY
   ============================================================ */
exports.getUserEffectivePolicy = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
    const user = await User.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!await scopeGuard.canAccessUser(req.user, req.params.id))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });


   // 🟢 الأول: نستخدم tenant timezone مؤقتًا
    const baseTz = req.tenantTimezone;

        const { queryStart } = getDayBoundaries(new Date(), baseTz);

  

    // ✅ tenantId في الـ Attendance.findOne
    const firstAttendance = await Attendance.findOne({
      tenantId:     req.tenantId,
      user:         user._id,
      checkInTime:  { $gte: queryStart },
      invalidated:  { $ne: true },
      checkOutTime: { $ne: null },
    }).sort({ checkInTime: 1 });

// fallback: آخر attendance قبل اليوم
let fallbackAttendance = null;

if (!firstAttendance) {
  fallbackAttendance = await Attendance.findOne({
    tenantId: req.tenantId,
    user: user._id,
    invalidated: { $ne: true },
    checkOutTime: { $ne: null },
  }).sort({ checkInTime: -1 });
}

const attendanceSource = firstAttendance || fallbackAttendance;

const branchDoc = attendanceSource?.branch
  ? await Branch.findById(attendanceSource.branch).select('timezone').lean()
  : null;


  
      

const tz = resolveTimezone(branchDoc, req.tenant);



  

const isMultiBranch = user.branches?.length > 1;

const policyBranchId =
  user.branches?.length === 1
    ? user.branches[0]
    : null;

    const policy = await getEffectiveAttendancePolicy({
      tenantId: req.tenantId,
      userId:   user._id,
      role:     user.role,
     // branchId: effectiveBranchId,
        // branchId: isMultiBranch ? null : effectiveBranchId,
branchId: policyBranchId,
      date:     new Date(),
      timezone: tz
    });

    res.json({
      policy,
      meta: {
        appliedBranch: policyBranchId,
        // effectiveBranchId,
        source: firstAttendance ? 'attendance:first-valid-checkin' : 'no-valid-attendance',
      },
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to get effective attendance policy' });
  }
};


/* ============================================================
   GET USER BRANCH POLICIES
   ============================================================ */

exports.getUserBranchPolicies = async (req, res) => {
  try {
    // ✅ tenant isolation
    const user = await User.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('branches', 'name timezone');

    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!await scopeGuard.canAccessUser(req.user, req.params.id))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    const branchIds = user.branches?.map(b => b._id) || [];

    if (!branchIds.length) {
      return res.json({
        branches: [],
        meta: { note: 'User has no assigned branches' }
      });
    }

    const now = new Date();

    const policies = await AttendancePolicy.find({
      tenantId: req.tenantId,
      active: true,
      scope: 'branch',
      scopeId: { $in: branchIds },
      effectiveFrom: { $lte: now },
      $or: [
        { effectiveTo: null },
        { effectiveTo: { $gte: now } }
      ]
    })
      .populate('scopeId', 'name')
      .sort({ effectiveFrom: -1 })
      .lean();

    // ✅ هنا الصح
    const branches = await Promise.all(
      policies.map(async (p) => {
        const tz = await resolvePolicyTimezone(p, req.tenant, req.tenantTimezone);

        return {
          branchId: p.scopeId._id,
          branchName: p.scopeId.name,
          policy: {
            grace: p.grace,
            rates: p.rates,
            absence: p.absence,
            effectiveFrom: formatDate(p.effectiveFrom, tz),
            effectiveTo: p.effectiveTo
              ? formatDate(p.effectiveTo, tz)
              : null,
            timezone: tz
          }
        };
      })
    );

    res.json({
      branches,
      meta: {
        userId: user._id,
        branchesCount: branchIds.length
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to get user branch policies' });
  }
};
/* ============================================================
   GET USER ASSIGNED ATTENDANCE POLICIES
   ============================================================ */

exports.getUserAssignedAttendancePolicies = async (req, res) => {
  try {
    // ✅ tenant isolation
    const user = await User.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('branches', 'name timezone');

    if (!user) return res.status(404).json({ message: 'User not found' });

    if (!await scopeGuard.canAccessUser(req.user, req.params.id))
      return res.status(403).json({ message: 'You are not allowed to manage this policy' });

    const now = new Date();

    const activeFilter = {
      tenantId: req.tenantId,
      active: true,
      effectiveFrom: { $lte: now },
      $or: [
        { effectiveTo: null },
        { effectiveTo: { $gte: now } }
      ]
    };

    // ✅ fetch policies
    const [globalPolicy, rolePolicy] = await Promise.all([
      AttendancePolicy.findOne({ ...activeFilter, scope: 'global' }).lean(),
      user.role
        ? AttendancePolicy.findOne({ ...activeFilter, scope: 'role', role: user.role }).lean()
        : null,
    ]);

    const branchIds = user.branches?.map(b => b._id) || [];

    const branchPolicies = branchIds.length
      ? await AttendancePolicy.find({
          ...activeFilter,
          scope: 'branch',
          scopeId: { $in: branchIds }
        })
          .populate('scopeId', 'name')
          .lean()
      : [];

    const response = {};

    // =========================
    // 🟢 ROLE (Highest Priority)
    // =========================
    if (rolePolicy) {
     const tz = await resolvePolicyTimezone(rolePolicy, req.tenant, req.tenantTimezone);

      response.appliedScope = 'role';

      response.role = {
        role: user.role,
        policy: {
          ...rolePolicy,
          display: {
            timezone: tz,
            effectiveFrom: formatDate(rolePolicy.effectiveFrom, tz),
            effectiveTo: rolePolicy.effectiveTo
              ? formatDate(rolePolicy.effectiveTo, tz)
              : null
          }
        }
      };

      return res.json(response);
    }

    // =========================
    // 🟡 BRANCH + GLOBAL
    // =========================
    response.appliedScope = 'branch-or-global';

    // 🟢 Branch policies
    if (branchPolicies.length) {
      response.branches = await Promise.all(
        branchPolicies.map(async (p) => {
      const tz = await resolvePolicyTimezone(p, req.tenant, req.tenantTimezone);

          return {
            branchId: p.scopeId._id,
            branchName: p.scopeId.name,
            policy: {
              ...p,
              display: {
                timezone: tz,
                effectiveFrom: formatDate(p.effectiveFrom, tz),
                effectiveTo: p.effectiveTo
                  ? formatDate(p.effectiveTo, tz)
                  : null
              }
            }
          };
        })
      );
    }

    // 🟢 Global policy
    if (globalPolicy) {
    const tz = await resolvePolicyTimezone(globalPolicy, req.tenant, req.tenantTimezone);

      response.global = {
        policy: {
          ...globalPolicy,
          display: {
            timezone: tz,
            effectiveFrom: formatDate(globalPolicy.effectiveFrom, tz),
            effectiveTo: globalPolicy.effectiveTo
              ? formatDate(globalPolicy.effectiveTo, tz)
              : null
          }
        }
      };
    }

    res.json(response);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to get user assigned attendance policies' });
  }
};
/* ============================================================
   GET ACTIVATION HISTORY
   ============================================================ */
// exports.getActivationHistory = async (req, res) => {
//   try {
//     const { id }  = req.params;
//     const page    = Math.max(Number(req.query.page)  || 1, 1);
//     const limit   = Math.min(Number(req.query.limit) || 10, 50);
//     const skip    = (page - 1) * limit;

//     // ✅ tenantId في الـ findOne
//     const policy = await AttendancePolicy.findOne({ _id: id, tenantId: req.tenantId })
//       .select('activationHistory').lean();
//     if (!policy) return res.status(404).json({ message: 'Attendance policy not found' });

//     const total   = policy.activationHistory.length;
//     const history = policy.activationHistory.slice().reverse().slice(skip, skip + limit);

//     res.json({ data: history, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to load activation history' });
//   }
// };

exports.getActivationHistory = async (req, res) => {
  try {
    const { id }  = req.params;
    const page    = Math.max(Number(req.query.page)  || 1, 1);
    const limit   = Math.min(Number(req.query.limit) || 10, 50);
    const skip    = (page - 1) * limit;

    const policy = await AttendancePolicy.findOne({
      _id: id,
      tenantId: req.tenantId
    }).lean();

    if (!policy) {
      return res.status(404).json({ message: 'Attendance policy not found' });
    }

   const tz = await resolvePolicyTimezone(policy, req.tenant, req.tenantTimezone);

    const formatDateTime = (date, tz) =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(date));

    const total = policy.activationHistory.length;

    const history = policy.activationHistory
      .slice()
      .reverse()
      .slice(skip, skip + limit)
      .map(h => ({
        ...h,
        display: {
          changedAt: formatDateTime(h.changedAt, tz),
          timezone: tz
        }
      }));

    res.json({
      data: history,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load activation history' });
  }
};
/* ============================================================
   RESOLVE POLICY
   ============================================================ */
exports.resolvePolicy = async (req, res) => {
  try {
    const {
      userId, branchId, role, salary,
      workingDaysNames,     // 👈 جديد — بديل workingDaysCount
      workingDaysCount,     // ⚠️ سيبناه للـ backward compatibility بس
      workingHoursPerDay,
      year, month,          // 👈 جديد
    } = req.query;

    let tz = req.tenantTimezone || 'UTC';

    if (branchId) {
      const branch = await Branch.findById(branchId).select('timezone').lean();
      if (branch?.timezone) tz = branch.timezone;
    } else if (userId) {
      const user = await User.findById(userId).select('workTimezone').lean();
      if (user?.workTimezone) tz = user.workTimezone;
    }

    const policy = await getEffectiveAttendancePolicy({
      tenantId: req.tenantId,
      userId:   userId   || null,
      role:     role     || null,
      branchId: branchId || null,
      date:     new Date(),
      timezone: tz
    });

    // ─────────────────────────────────────────
    // 🧮 Preview Calculations — نفس معادلة calcPayrollForUser بالظبط
    // ─────────────────────────────────────────
    let preview = null;

    const salaryNum = Number(salary);
    const hoursNum  = Number(workingHoursPerDay);

    // ✅ الشهر/السنة المستهدفين — افتراضيًا الشهر الحالي لو الفرونت مبعتهمش
    const now       = new Date();
    const yearNum   = Number(year)  || now.getFullYear();
    const monthNum  = Number(month) || (now.getMonth() + 1);

    // ✅ تطبيع workingDaysNames — ممكن تيجي array أو comma-separated string
    const workingDaysNamesArr = Array.isArray(workingDaysNames)
      ? workingDaysNames
      : (workingDaysNames ? String(workingDaysNames).split(',').map(s => s.trim()).filter(Boolean) : []);

    // ✅ نفس منطق calcPayrollForUser بالظبط — مصدر حقيقة واحد
    let daysNum;
    if (workingDaysNamesArr.length) {
      daysNum = calcExpectedWorkingDays(workingDaysNamesArr, yearNum, monthNum, tz)
        || workingDaysNamesArr.length; // fallback لو الشهر مالوش أي يوم مطابق (حالة نادرة)
    } else if (workingDaysCount) {
      // ⚠️ Legacy fallback — لحد ما كل نسخ الفرونت تتحدث
      daysNum = Number(workingDaysCount);
    } else {
      daysNum = 0;
    }

    if (salaryNum > 0 && daysNum > 0 && hoursNum > 0) {
      const dailySalary  = salaryNum / daysNum;
      const hourlySalary = dailySalary / hoursNum;

      // ✅ نفس المعادلة الحرفية اللي في calcPayrollForUser:
      // late = (totalLateMinutes / 60) * hourlySalary * rates.latePerMinute
      const lateOneHour  = (60 / 60) * hourlySalary * (policy.rates?.latePerMinute       || 0);
      const earlyOneHour = (60 / 60) * hourlySalary * (policy.rates?.earlyLeavePerMinute || 0);

      const absenceOneDay =
        policy.absence?.deductSalary && !policy.absence?.paid
          ? dailySalary * (policy.absence?.dayRate ?? 1)
          : 0;

      preview = {
        dailySalary:  Number(dailySalary.toFixed(2)),
        hourlySalary: Number(hourlySalary.toFixed(2)),
        expectedWorkingDays: daysNum,   // 👈 جديد — الفرونت أصلاً بيتوقعه (شوفي AddEmployee.jsx)
        period: { year: yearNum, month: monthNum },  // 👈 جديد — عشان الفرونت يقدر يوري "لشهر كذا"
        examples: {
          lateOneHour:   Number(lateOneHour.toFixed(2)),
          earlyOneHour:  Number(earlyOneHour.toFixed(2)),
          absenceOneDay: Number(absenceOneDay.toFixed(2)),
        },
      };
    }

    res.json({
      data: policy,
      preview,
      meta: { timezone: tz },
    });

  } catch (err) {
    console.error('RESOLVE POLICY ERROR:', err);
    res.status(500).json({ message: 'Failed to resolve policy' });
  }
};

