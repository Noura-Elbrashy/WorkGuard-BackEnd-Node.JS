const AttendancePolicy = require('../models/AttendancePolicy');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const scopeGuard =require('../security/scopeGuard');
const buildPolicyScopeFilter =
 require('../security/Attendance-policyScopeFilter');
const canManagePolicy = require('../security/Attendance-policyGuard')

// const getEffectiveAttendancePolicy = require('../helpers/getEffectiveAttendancePolicy');
// const { clear: clearPolicyCache } =
//   require('../helpers/getEffectiveAttendancePolicy');
const {
  getEffectiveAttendancePolicy,
  clearPolicyCache
} = require('../helpers/getEffectiveAttendancePolicy');


//helper 
async function checkPolicyOverlap({
  scope,
  scopeId,
  role,
  effectiveFrom,
  effectiveTo,
  excludeId
}) {
  const query = {
    scope,
    active: true,
    effectiveFrom: { $lte: effectiveTo || new Date('9999-12-31') },
    $or: [
      { effectiveTo: null },
      { effectiveTo: { $gte: effectiveFrom } }
    ]
  };

  if (scope === 'branch' || scope === 'user') {
    query.scopeId = scopeId;
  }

  if (scope === 'role') {
    query.role = role;
  }

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const exists = await AttendancePolicy.findOne(query);
  if (exists) {
   throw new Error(
  'Attendance policy overlaps with an existing policy for the same scope and period'
);

  }
}

/**
 * 📋 List policies
 */
exports.getPolicies = async (req, res) => {
  try {
    const { page = 1, limit = 10, scope, active, role,branchId } = req.query;
  const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 50);

    // const query = {};
    
const query = {
   ...buildPolicyScopeFilter(req.user)
};
    if (scope) query.scope = scope;
    if (active !== undefined) query.active = active === 'true';
 if (role) query.role = role;
    if (branchId) query.scopeId = branchId;

    const [policies, total] = await Promise.all([
      AttendancePolicy.find(query)
        .populate('scopeId', 'name')
        .sort({ active: -1, createdAt: -1  }) // active first
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      AttendancePolicy.countDocuments(query)
    ]);
    res.json({
      data: policies,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * ➕ Create
 */
exports.createPolicy = async (req, res) => {
  try {
    const payload = { ...req.body };

    if (payload.scope === 'branch') {
      payload.scopeId = payload.branch;
      payload.scopeModel = 'Branch';
      delete payload.branch;
    }

    if (payload.scope === 'user') {
      payload.scopeId = payload.userId;
      payload.scopeModel = 'User';
      delete payload.userId;
    }
if (payload.scope === 'branch'){

   const allowed =
     await scopeGuard.canAccessBranch(
        req.user,
        payload.scopeId
     );

   if (!allowed){
      return res.status(403).json({
         message:'Branch outside your scope'
      });
   }
}

if (
   req.user.adminScope?.type !== 'GLOBAL' &&
   ['global','role'].includes(payload.scope)
){
   return res.status(403).json({
      message:'Only global admin can create global or role policies'
   });
}

//   if (req.scopeFilter?.branch && payload.scope === 'branch') {
//   if (!req.scopeFilter.branch.$in.includes(String(payload.scopeId))) {
//     return res.status(403).json({
//       message: 'Branch outside your scope'
//     });
//   }
// }
   //  overlap ONLY if active

    if (payload.active === true) {
        await checkPolicyOverlap({
    scope: payload.scope,
    scopeId: payload.scopeId,
    role: payload.role,
    effectiveFrom: payload.effectiveFrom,
    effectiveTo: payload.effectiveTo
  });
      const deactivateQuery = {
        scope: payload.scope,
        active: true
      };

      if (payload.scope === 'branch') {
        deactivateQuery.scopeId = payload.scopeId;
      }

      if (payload.scope === 'role') {
        deactivateQuery.role = payload.role;
      }

      await AttendancePolicy.updateMany(
        deactivateQuery,
        { $set: { active: false } }
      );

    }



        // 💾 3. create
    const policy = await AttendancePolicy.create(payload);
policy.activationHistory.push({
  active: policy.active,
  changedAt: policy.effectiveFrom || new Date()
});
await policy.save();
// ================================
clearPolicyCache();

    res.status(201).json({ data: policy });

  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};


/**
 * ✏️ Update

 */

exports.updatePolicy = async (req, res) => {
  try {
    const policy = await AttendancePolicy.findById(req.params.id);
    if (!policy) {
      return res.status(404).json({ message: 'Policy not found' });
    }

    // ❌ ممنوع تغيير scope
    delete req.body.scope;

    const payload = { ...req.body };

    /* =========================
       🔁 Map scope-specific fields
    ========================= */

    // Branch policy
    if (policy.scope === 'branch') {
      if (!payload.branch && !policy.scopeId) {
        return res.status(400).json({
          message: 'Branch is required for branch policy'
        });
      }

      if (payload.branch) {
        payload.scopeId = payload.branch;
        payload.scopeModel = 'Branch';
        delete payload.branch;
      }
    }

    // Role policy
    if (policy.scope === 'role') {
      if (!payload.role && !policy.role) {
        return res.status(400).json({
          message: 'Role is required for role policy'
        });
      }
    }

    // User policy (لو استخدمتيه مستقبلاً)
    if (policy.scope === 'user') {
      if (payload.userId) {
        payload.scopeId = payload.userId;
        payload.scopeModel = 'User';
        delete payload.userId;
      }
    }
    
// if (req.scopeFilter?.branch && policy.scope === 'branch') {
//   if (!req.scopeFilter.branch.$in.includes(String(policy.scopeId))) {
//     return res.status(403).json({
//       message: 'Branch outside your scope'
//     });
//   }
// }
if (!canManagePolicy(req.user, policy)){
  //  return res.sendStatus(404);
  return res.status(403).json({
   message: 'You are not allowed to manage this policy'
});

}

    /* =========================
       🚫 Overlap validation
    ========================= */
if (payload.active === true) {

  await checkPolicyOverlap({
    scope: policy.scope,
    scopeId: payload.scopeId ?? policy.scopeId,
    role: payload.role ?? policy.role,
    effectiveFrom: payload.effectiveFrom ?? policy.effectiveFrom,
    effectiveTo: payload.effectiveTo ?? policy.effectiveTo,
    excludeId: policy._id
  });
}


    // 🔥 لو بيتفعل → اقفل الباقي
if (payload.active === true) {
  const deactivateQuery = {
    scope: policy.scope,
    active: true,
    _id: { $ne: policy._id } // مهم جدًا
  };

  if (policy.scope === 'branch') {
    deactivateQuery.scopeId = payload.scopeId ?? policy.scopeId;
  }

  if (policy.scope === 'role') {
    deactivateQuery.role = payload.role ?? policy.role;
  }

  await AttendancePolicy.updateMany(
    deactivateQuery,
    { $set: { active: false } }
  );
}

const wasActive = policy.active;
const willBeActive =
  payload.active !== undefined ? payload.active : policy.active;

// 🔄 لو الحالة اتغيرت
if (wasActive !== willBeActive) {
  policy.activationHistory.push({
    active: willBeActive,
    changedAt: new Date()
  });
}



    /* =========================
       💾 Save
    ========================= */
    Object.assign(policy, payload);
    await policy.save();

// ================================
    clearPolicyCache();

    res.json({ data: policy });

  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};


/**
 * 🔄 Enable / Disable
 */



exports.setActive = async (req, res) => {
  try {
    const policy = await AttendancePolicy.findById(req.params.id);

    
    if (!policy) {
      return res.status(404).json({ message: 'Policy not found' });
    }
// if (req.scopeFilter?.branch && policy.scope === 'branch') {
//   if (!req.scopeFilter.branch.$in.includes(String(policy.scopeId))) {
//     return res.status(403).json({
//       message: 'Branch outside your scope'
//     });
//   }
// }

if (!canManagePolicy(req.user, policy)){
  //  return res.sendStatus(404);
  return res.status(403).json({
   message: 'You are not allowed to manage this policy'
});

}

    const activate = !!req.body.active;

    // =========================
    // 🔥 لو بنفعل Policy
    // =========================
    if (activate) {
      const deactivateQuery = {
        scope: policy.scope,
        active: true,
        _id: { $ne: policy._id }
      };

      // scope-specific narrowing
      if (policy.scope === 'branch') {
        deactivateQuery.scopeId = policy.scopeId;
      }

      if (policy.scope === 'role') {
        deactivateQuery.role = policy.role;
      }

      if (policy.scope === 'user') {
        deactivateQuery.scopeId = policy.scopeId;
      }


      // 🔒 اقفل أي policy تانية
      await AttendancePolicy.updateMany(
        deactivateQuery,
        { $set: { active: false } }
      );
    }

    // =========================
    // ✅ فعل / اقفل الحالية
    // =========================
    policy.active = activate;
    policy.activationHistory.push({
  active: activate,
  changedAt: new Date()
});

    await policy.save();
// ================================
    clearPolicyCache();

    res.json({ data: policy });

  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

/**
 * 🗑️ Delete
 */
exports.deletePolicy = async (req, res) => {
  try {
    const policy = await AttendancePolicy.findById(req.params.id);

    if (!policy) {
      return res.status(404).json({ message: 'Policy not found' });
    }

    // if (req.scopeFilter?.branch && policy.scope === 'branch') {
    //   if (!req.scopeFilter.branch.$in.includes(String(policy.scopeId))) {
    //     return res.status(403).json({
    //       message: 'Branch outside your scope'
    //     });
    //   }
    // }
if (!canManagePolicy(req.user, policy)){
  //  return res.sendStatus(404);
  return res.status(403).json({
   message: 'You are not allowed to manage this policy'
});

}

    await AttendancePolicy.findByIdAndDelete(policy._id);
    clearPolicyCache();

    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};



exports.getUserEffectivePolicy = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

if (!await scopeGuard.canAccessUser(
      req.user,
      req.params.id
)){
  //  return res.sendStatus(404);
  return res.status(403).json({
   message: 'You are not allowed to manage this policy'
});

}

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    // ✅ أول check-in صالح فقط
    const firstAttendance = await Attendance.findOne({
      user: user._id,
      checkInTime: { $gte: startOfDay },
      invalidated: { $ne: true },
      checkOutTime: { $ne: null }
    }).sort({ checkInTime: 1 });

    const effectiveBranchId = firstAttendance
      ? firstAttendance.branch
      : null;

    const policy = await getEffectiveAttendancePolicy({
      userId: user._id,
      role: user.role,
      branchId: effectiveBranchId,
      date: new Date()
    });

    res.json({
      policy,
      meta: {
        appliedBranch: effectiveBranchId,
        source: firstAttendance
          ? 'attendance:first-valid-checkin'
          : 'no-valid-attendance'
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};
exports.getUserBranchPolicies = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('branches', 'name');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
if (!await scopeGuard.canAccessUser(
      req.user,
      req.params.id
)){
  //  return res.sendStatus(404);
  return res.status(403).json({
   message: 'You are not allowed to manage this policy'
});

}

    const branchIds = user.branches?.map(b => b._id) || [];

    if (!branchIds.length) {
      return res.json({
        branches: [],
        meta: { note: 'User has no assigned branches' }
      });
    }

    const now = new Date();

    const policies = await AttendancePolicy.find({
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
      .sort({ effectiveFrom: -1 }) // الأحدث أولاً
      .lean();

    res.json({
      branches: policies.map(p => ({
        branchId: p.scopeId._id,
        branchName: p.scopeId.name,
        policy: {
          grace: p.grace,
          rates: p.rates,
          absence: p.absence,
          effectiveFrom: p.effectiveFrom,
          effectiveTo: p.effectiveTo
        }
      })),
      meta: {
        userId: user._id,
        branchesCount: branchIds.length
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};
exports.getUserAssignedAttendancePolicies = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('branches', 'name');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
if (!await scopeGuard.canAccessUser(
      req.user,
      req.params.id
)){
  //  return res.sendStatus(404);
  return res.status(403).json({
   message: 'You are not allowed to manage this policy'
});

}

    const now = new Date();

    // =========================
    // Global policy
    // =========================
    const globalPolicy = await AttendancePolicy.findOne({
      active: true,
      scope: 'global',
      effectiveFrom: { $lte: now },
      $or: [{ effectiveTo: null }, { effectiveTo: { $gte: now } }]
    }).lean();

    // =========================
    // Role policy
    // =========================
    const rolePolicy = user.role
      ? await AttendancePolicy.findOne({
          active: true,
          scope: 'role',
          role: user.role,
          effectiveFrom: { $lte: now },
          $or: [{ effectiveTo: null }, { effectiveTo: { $gte: now } }]
        }).lean()
      : null;

    // =========================
    // Branch policies (only branches that actually have policies)
    // =========================
    const branchIds = user.branches?.map(b => b._id) || [];

    const branchPolicies = branchIds.length
      ? await AttendancePolicy.find({
          active: true,
          scope: 'branch',
          scopeId: { $in: branchIds },
          effectiveFrom: { $lte: now },
          $or: [{ effectiveTo: null }, { effectiveTo: { $gte: now } }]
        })
          .populate('scopeId', 'name')
          .lean()
      : [];

    /**
     * =========================
     * 🎯 FINAL DECISION
     * =========================
     * Role → overrides everything
     * No Role →
     *   - show all branch policies (if any)
     *   - AND show global policy as fallback
     */

    // =========================
    // Build response
    // =========================
    const response = {};

    // 🔥 Case 1: Role exists → ONLY role
    if (rolePolicy) {
      response.appliedScope = 'role';
      response.role = {
        role: user.role,
        policy: rolePolicy
      };

      return res.json(response);
    }

    // 🔥 Case 2: No role → branches + global
    response.appliedScope = 'branch-or-global';

    if (branchPolicies.length > 0) {
      response.branches = branchPolicies.map(p => ({
        branchId: p.scopeId._id,
        branchName: p.scopeId.name,
        policy: p
      }));
    }

    if (globalPolicy) {
      response.global = {
        policy: globalPolicy
      };
    }

    res.json(response);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

exports.getActivationHistory = async (req, res) => {
  try {
    const { id } = req.params;

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Number(req.query.limit) || 10, 50);

    const skip = (page - 1) * limit;

    const policy = await AttendancePolicy.findById(id)
      .select('activationHistory');

    if (!policy) {
      return res.status(404).json({
        message: 'Attendance policy not found'
      });
    }

    const total = policy.activationHistory.length;

    // newest first
    const history = policy.activationHistory
      .slice()
      .reverse()
      .slice(skip, skip + limit);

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
    res.status(500).json({
      message: 'Failed to load activation history'
    });
  }
};


