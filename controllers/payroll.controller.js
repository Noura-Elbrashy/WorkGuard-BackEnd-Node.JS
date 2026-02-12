const PayrollRun = require('../models/PayrollRun');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const Branch = require('../models/Branch');
const User = require('../models/User');

/**
 * 👀 Preview Payroll (NO SAVE)
 */
exports.previewPayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.query;

    if (!userId || !year || !month) {
      return res.status(400).json({ message: 'Missing parameters' });
    }
if (req.user.adminScope?.type === 'BRANCH') {
  const allowedBranches = req.user.adminScope.branches.map(String);

  const user = await User.findById(userId)
    .select('branches')
    .lean();

  const allowed = user?.branches?.some(b =>
    allowedBranches.includes(String(b))
  );

  if (!allowed) {
    return res.status(403).json({
      code: 'ADMIN_SCOPE_FORBIDDEN',
      message: 'You are not allowed to preview payroll for this user'
    });
  }
}
    const payroll = await calcPayrollForUser(userId, year, month);


    // ✅ جيب أسماء الـ Branches
    const branchIds = payroll.audit.policies
      .filter(p => p.scope === 'branch' && p.scopeId)
      .map(p => p.scopeId);
    
    const branches = await Branch.find({ 
      _id: { $in: branchIds } 
    }).select('_id name').lean();
    
    const branchMap = new Map(
      branches.map(b => [b._id.toString(), b.name])
    );
    
    // ✅ أضف أسماء الـ Branches للـ policies
    payroll.audit.policies = payroll.audit.policies.map(p => ({
      ...p,
      branchName: p.scope === 'branch' && p.scopeId 
        ? branchMap.get(p.scopeId.toString()) 
        : null
    }));
    res.json({
      preview: true,
      payroll
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * 🧾 Generate Payroll (SAVE SNAPSHOT)
 */
exports.generatePayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.body;

    if (!userId || !year || !month) {
      return res.status(400).json({ message: 'Missing parameters' });
    }

    // ❌ منع التكرار
    const existing = await PayrollRun.findOne({
      user: userId,
      'period.year': year,
      'period.month': month
    });

    // if (existing) {
    //   return res.status(400).json({
    //     message: 'Payroll already generated for this period'
    //   });
    // }
if (existing && existing.status === 'approved') {
  return res.status(400).json({
    message: 'Payroll already approved and locked'
  });
}

if (req.user.adminScope?.type === 'BRANCH') {
  const allowedBranches = req.user.adminScope.branches.map(String);

  const user = await User.findById(userId)
    .select('branches')
    .lean();

  const allowed = user?.branches?.some(b =>
    allowedBranches.includes(String(b))
  );

  if (!allowed) {
    return res.status(403).json({
      code: 'ADMIN_SCOPE_FORBIDDEN',
      message: 'You are not allowed to generate payroll for this user'
    });
  }
}
    const payroll = await calcPayrollForUser(userId, year, month);


    // ✅ جيب أسماء الـ Branches للـ policyTimeline
    const branchIds = payroll.audit.policies
      .filter(p => p.scope === 'branch' && p.scopeId)
      .map(p => p.scopeId);
    
    let enrichedPolicies = payroll.audit.policies;
    
    if (branchIds.length > 0) {
      const branches = await Branch.find({ 
        _id: { $in: branchIds } 
      }).select('_id name').lean();
      
      const branchMap = new Map(
        branches.map(b => [b._id.toString(), b.name])
      );
      
      enrichedPolicies = payroll.audit.policies.map(p => ({
        ...p,
        branchName: p.scope === 'branch' && p.scopeId 
          ? branchMap.get(p.scopeId.toString()) 
          : null
      }));
    }

    if (existing) {
  // UPDATE draft
  existing.set({
    baseSalary: payroll.baseSalary,
    dailySalary: payroll.dailySalary,
    hourlySalary: payroll.hourlySalary,
    expectedWorkingDays: payroll.expectedWorkingDays,
    actualWorkingDays: payroll.actualWorkingDays,
    deductions: payroll.deductions,
    netSalary: payroll.netSalary,
    // policyTimeline: payroll.audit.policies,
    policyTimeline: enrichedPolicies, // ✅ استخدم الـ enriched version

    // audit: payroll.audit,
      audit: { source: payroll.audit.source },

regeneratedAt: new Date(),
  regeneratedBy: req.user.id
  });

  await existing.save();
  return res.json({ payrollRun: existing });
}

// CREATE new
    const run = await PayrollRun.create({
      user: userId,
      period: { year, month },

      baseSalary: payroll.baseSalary,
      dailySalary: payroll.dailySalary,
      hourlySalary: payroll.hourlySalary,

      expectedWorkingDays: payroll.expectedWorkingDays,
      actualWorkingDays: payroll.actualWorkingDays,

      // deductions: {
      //   absence: payroll.absenceDeduction,
      //   late: payroll.lateDeduction,
      //   earlyLeave: payroll.earlyDeduction,
      //   transit: payroll.transitDeduction,
      //   total: payroll.totalDeductions
      // },
deductions: payroll.deductions,

      netSalary: payroll.netSalary,
// audit: payroll.audit,
// policyTimeline: payroll.audit.policies
// , 
      policyTimeline: enrichedPolicies, // ✅ استخدم الـ enriched version
 audit: { source: payroll.audit.source },

  generatedAt: new Date(),

      // attendancePolicySnapshot:
      //   payroll.policyBased
      //     ? payroll.details?.attendancePolicySnapshot || null
      //     : null,


// attendancePolicySnapshot: payroll.audit?.policySnapshot || null
// ,
      generatedBy: req.user.id
    });

    res.status(201).json({ payrollRun: run });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * 🔒 Approve Payroll (LOCK)
 */
exports.approvePayroll = async (req, res) => {
  try {
    const run = await PayrollRun.findById(req.params.id);


    if (!run) {
      return res.status(404).json({ message: 'Payroll not found' });
    }
if (req.user.adminScope?.type === 'BRANCH') {
  const allowedBranches = req.user.adminScope.branches.map(String);

  await run.populate('user', 'branches');

  const allowed = run.user?.branches?.some(b =>
    allowedBranches.includes(String(b))
  );

  if (!allowed) {
    return res.status(403).json({
      code: 'ADMIN_SCOPE_FORBIDDEN',
      message: 'You are not allowed to approve payroll for this user'
    });
  }
}
    if (run.status === 'approved') {
      return res.status(400).json({
        message: 'Payroll already approved'
      });
    }

    run.status = 'approved';
    run.approvedBy = req.user.id;
    run.approvedAt = new Date();

    await run.save();

    res.json({ payrollRun: run });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * 📋 List Payroll Runs
 */
exports.listPayrollRuns = async (req, res) => {
  try {
    const { page = 1, limit = 10, userId, year, month, status } = req.query;

    const query = {};
    if (userId) query.user = userId;
    if (status) query.status = status;
    if (year) query['period.year'] = Number(year);
    if (month) query['period.month'] = Number(month);
if (req.user.adminScope?.type === 'BRANCH') {
  const allowedBranches = req.user.adminScope.branches.map(String);

  const users = await User.find({
    branches: { $in: allowedBranches }
  }).select('_id').lean();

  query.user = { $in: users.map(u => u._id) };
}
    const runs = await PayrollRun.find(query)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await PayrollRun.countDocuments(query);

    res.json({
      data: runs,
      pagination: {
        page: Number(page),
        pages: Math.ceil(total / limit),
        total
      }
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * 👁️ Get Payroll Run By ID
 */
exports.getPayrollRunById = async (req, res) => {
  try {
    const run = await PayrollRun.findById(req.params.id)
      .populate('user', 'name email')
.populate('generatedBy', 'name')
  .populate('regeneratedBy', 'name')
  .populate('approvedBy', 'name');


    if (!run) {
      return res.status(404).json({ message: 'Payroll run not found' });
    }
if (req.user.adminScope?.type === 'BRANCH') {
  const allowedBranches = req.user.adminScope.branches.map(String);

  await run.populate('user', 'branches');

  const allowed = run.user?.branches?.some(b =>
    allowedBranches.includes(String(b))
  );

  if (!allowed) {
    return res.status(403).json({
      code: 'ADMIN_SCOPE_FORBIDDEN',
      message: 'You are not allowed to access this payroll'
    });
  }
}

    res.json({ payrollRun: run });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
