// const PayrollRun = require('../models/PayrollRun');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const Branch = require('../models/Branch');
// const User = require('../models/User');
// const mongoose = require('mongoose');

// const scopeGuard = require('../security/scopeGuard');


// // ✅ Helper مشترك لإضافة أسماء الـ branches
// async function enrichPoliciesWithBranchNames(policies = []) {
//   const branchIds = policies
//     .filter(p => p.scope === 'branch' && p.scopeId)
//     .map(p => p.scopeId);

//   if (!branchIds.length) return policies;

//   const branches = await Branch.find({ _id: { $in: branchIds } })
//     .select('_id name')
//     .lean();

//   const branchMap = new Map(branches.map(b => [b._id.toString(), b.name]));

//   return policies.map(p => ({
//     ...p,
//     branchName: p.scope === 'branch' && p.scopeId
//       ? branchMap.get(p.scopeId.toString())
//       : null
//   }));
// }



// /**
//  * 👀 Preview Payroll (NO SAVE)
//  */
// exports.previewPayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month) {
//       return res.status(400).json({ message: 'Missing parameters' });
//     }



// if (req.user.adminScope?.type === 'BRANCH') {
//   const allowedBranches = req.user.adminScope.branches.map(String);

//   const user = await User.findById(userId)
//     .select('branches')
//     .lean();

//   const allowed = user?.branches?.some(b =>
//     allowedBranches.includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({
//       code: 'ADMIN_SCOPE_FORBIDDEN',
//       message: 'You are not allowed to preview payroll for this user'
//     });
//   }
// }
//     const payroll = await calcPayrollForUser(userId, year, month);


//     // ✅ جيب أسماء الـ Branches
//     const branchIds = payroll.audit.policies
//       .filter(p => p.scope === 'branch' && p.scopeId)
//       .map(p => p.scopeId);
    
//     const branches = await Branch.find({ 
//       _id: { $in: branchIds } 
//     }).select('_id name').lean();
    
//     const branchMap = new Map(
//       branches.map(b => [b._id.toString(), b.name])
//     );
    
//     // ✅ أضف أسماء الـ Branches للـ policies
//     payroll.audit.policies = payroll.audit.policies.map(p => ({
//       ...p,
//       branchName: p.scope === 'branch' && p.scopeId 
//         ? branchMap.get(p.scopeId.toString()) 
//         : null
//     }));
//     res.json({
//       preview: true,
//       payroll
//     });
//   } catch (err) {
//     res.status(500).json({ message:
//       // err.message 
//       'Failed to calculate payroll preview'
//       });
//   }
// };

// /**
//  * 🧾 Generate Payroll (SAVE SNAPSHOT)
//  */
// exports.generatePayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.body;

//     if (!userId || !year || !month) {
//       return res.status(400).json({ message: 'Missing parameters' });
//     }

//     // ❌ منع التكرار
//     const existing = await PayrollRun.findOne({
//       user: userId,
//       'period.year': year,
//       'period.month': month
//     });

//     // if (existing) {
//     //   return res.status(400).json({
//     //     message: 'Payroll already generated for this period'
//     //   });
//     // }
// if (existing && existing.status === 'approved') {
//   return res.status(400).json({
//     message: 'Payroll already approved and locked'
//   });
// }

// if (req.user.adminScope?.type === 'BRANCH') {
//   const allowedBranches = req.user.adminScope.branches.map(String);

//   const user = await User.findById(userId)
//     .select('branches')
//     .lean();

//   const allowed = user?.branches?.some(b =>
//     allowedBranches.includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({
//       code: 'ADMIN_SCOPE_FORBIDDEN',
//       message: 'You are not allowed to generate payroll for this user'
//     });
//   }
// }
//     const payroll = await calcPayrollForUser(userId, year, month);


//     // ✅ جيب أسماء الـ Branches للـ policyTimeline
//     const branchIds = payroll.audit.policies
//       .filter(p => p.scope === 'branch' && p.scopeId)
//       .map(p => p.scopeId);
    
//     let enrichedPolicies = payroll.audit.policies;
    
//     if (branchIds.length > 0) {
//       const branches = await Branch.find({ 
//         _id: { $in: branchIds } 
//       }).select('_id name').lean();
      
//       const branchMap = new Map(
//         branches.map(b => [b._id.toString(), b.name])
//       );
      
//       enrichedPolicies = payroll.audit.policies.map(p => ({
//         ...p,
//         branchName: p.scope === 'branch' && p.scopeId 
//           ? branchMap.get(p.scopeId.toString()) 
//           : null
//       }));
//     }

//     if (existing) {
//   // UPDATE draft
//   existing.set({
//     baseSalary: payroll.baseSalary,
//     dailySalary: payroll.dailySalary,
//     hourlySalary: payroll.hourlySalary,
//     expectedWorkingDays: payroll.expectedWorkingDays,
//     actualWorkingDays: payroll.actualWorkingDays,
//     deductions: payroll.deductions,
//     netSalary: payroll.netSalary,
//     // policyTimeline: payroll.audit.policies,
//     policyTimeline: enrichedPolicies, // ✅ استخدم الـ enriched version

//     // audit: payroll.audit,
//       audit: { source: payroll.audit.source },

// regeneratedAt: new Date(),
//   regeneratedBy:req.user._id
//   //  req.user.id
//   });

//   await existing.save();
//   return res.json({ payrollRun: existing });
// }

// // CREATE new
//     const run = await PayrollRun.create({
//       user: userId,
//       period: { year, month },

//       baseSalary: payroll.baseSalary,
//       dailySalary: payroll.dailySalary,
//       hourlySalary: payroll.hourlySalary,

//       expectedWorkingDays: payroll.expectedWorkingDays,
//       actualWorkingDays: payroll.actualWorkingDays,

//       // deductions: {
//       //   absence: payroll.absenceDeduction,
//       //   late: payroll.lateDeduction,
//       //   earlyLeave: payroll.earlyDeduction,
//       //   transit: payroll.transitDeduction,
//       //   total: payroll.totalDeductions
//       // },
// deductions: payroll.deductions,

//       netSalary: payroll.netSalary,
// // audit: payroll.audit,
// // policyTimeline: payroll.audit.policies
// // , 
//       policyTimeline: enrichedPolicies, // ✅ استخدم الـ enriched version
//  audit: { source: payroll.audit.source },

//   generatedAt: new Date(),

//       // attendancePolicySnapshot:
//       //   payroll.policyBased
//       //     ? payroll.details?.attendancePolicySnapshot || null
//       //     : null,


// // attendancePolicySnapshot: payroll.audit?.policySnapshot || null
// // ,
//       generatedBy: req.user._id
//       // req.user.id
//     });

//     res.status(201).json({ payrollRun: run });

//   } catch (err) {
//     res.status(500).json({ message:
//       // err.message 
//       'Failed to generate payroll'
//       });
//   }
// };

// /**
//  * 🔒 Approve Payroll (LOCK)
//  */
// exports.approvePayroll = async (req, res) => {
//   try {
//     const run = await PayrollRun.findById(req.params.id);


//     if (!run) {
//       return res.status(404).json({ message: 'Payroll not found' });
//     }
// if (req.user.adminScope?.type === 'BRANCH') {
//   const allowedBranches = req.user.adminScope.branches.map(String);

//   await run.populate('user', 'branches');

//   const allowed = run.user?.branches?.some(b =>
//     allowedBranches.includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({
//       code: 'ADMIN_SCOPE_FORBIDDEN',
//       message: 'You are not allowed to approve payroll for this user'
//     });
//   }
// }
//     if (run.status === 'approved') {
//       return res.status(400).json({
//         message: 'Payroll already approved'
//       });
//     }

//     run.status = 'approved';
//     run.approvedBy = req.user._id;
//     // req.user.id;
//     run.approvedAt = new Date();

//     await run.save();

//     res.json({ payrollRun: run });

//   } catch (err) {
//     res.status(500).json({ message:
//       //  err.message 
//       'Failed to approve payroll'
//       });
//   }
// };

// /**
//  * 📋 List Payroll Runs
//  */
// exports.listPayrollRuns = async (req, res) => {
//   try {
//     const { page = 1, limit = 10, userId, year, month, status } = req.query;

//     const query = {};
//     if (userId) query.user = userId;
//     if (status) query.status = status;
//     if (year) query['period.year'] = Number(year);
//     if (month) query['period.month'] = Number(month);
// if (req.user.adminScope?.type === 'BRANCH') {
//   const allowedBranches = req.user.adminScope.branches.map(String);

//   const users = await User.find({
//     branches: { $in: allowedBranches }
//   }).select('_id').lean();

//   query.user = { $in: users.map(u => u._id) };
// }
//     const runs = await PayrollRun.find(query)
//       .populate('user', 'name email')
//       .sort({ createdAt: -1 })
//       .skip((page - 1) * limit)
//       .limit(Number(limit));

//     const total = await PayrollRun.countDocuments(query);

//     res.json({
//       data: runs,
//       pagination: {
//         page: Number(page),
//         pages: Math.ceil(total / limit),
//         total
//       }
//     });
//   } catch (err) {
//     res.status(500).json({ message:
      
//     //  err.message
//       'Failed to list payroll runs'
//      });
//   }
// };

// /**
//  * 👁️ Get Payroll Run By ID
//  */
// exports.getPayrollRunById = async (req, res) => {
//   try {
//     const run = await PayrollRun.findById(req.params.id)
//       .populate('user', 'name email')
// .populate('generatedBy', 'name')
//   .populate('regeneratedBy', 'name')
//   .populate('approvedBy', 'name');


//     if (!run) {
//       return res.status(404).json({ message: 'Payroll run not found' });
//     }
// if (req.user.adminScope?.type === 'BRANCH') {
//   const allowedBranches = req.user.adminScope.branches.map(String);

//   await run.populate('user', 'branches');

//   const allowed = run.user?.branches?.some(b =>
//     allowedBranches.includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({
//       code: 'ADMIN_SCOPE_FORBIDDEN',
//       message: 'You are not allowed to access this payroll'
//     });
//   }
// }

//     res.json({ payrollRun: run });
//   } catch (err) {
//     res.status(500).json({ message:
//       // err.message
//       'Failed to get payroll run details'
//        });
//   }
// };


//========================================

//security guard added
const PayrollRun = require('../models/PayrollRun');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const Branch = require('../models/Branch');
const User = require('../models/User');
const mongoose = require('mongoose');
const scopeGuard = require('../security/scopeGuard');

// ✅ Helper مشترك لإضافة أسماء الـ branches
async function enrichPoliciesWithBranchNames(policies = []) {
  const branchIds = policies
    .filter(p => p.scope === 'branch' && p.scopeId)
    .map(p => p.scopeId);

  if (!branchIds.length) return policies;

  const branches = await Branch.find({ _id: { $in: branchIds } })
    .select('_id name')
    .lean();

  const branchMap = new Map(branches.map(b => [b._id.toString(), b.name]));

  return policies.map(p => ({
    ...p,
    branchName: p.scope === 'branch' && p.scopeId
      ? branchMap.get(p.scopeId.toString())
      : null
  }));
}

exports.previewPayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.query;

    if (!userId || !year || !month) {
      return res.status(400).json({ message: 'Missing parameters' });
    }

    // ✅ ObjectId validation
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid userId' });
    }

    // ✅ Scope check via scopeGuard
    const allowed = await scopeGuard.canAccessUser(req.user, userId);
    if (!allowed) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const payroll = await calcPayrollForUser(userId, year, month);
    payroll.audit.policies = await enrichPoliciesWithBranchNames(payroll.audit.policies);

    res.json({ preview: true, payroll });

  } catch (err) {
    res.status(500).json({ message: 'Failed to calculate payroll preview' });
  }
};

// exports.generatePayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.body;

//     if (!userId || !year || !month) {
//       return res.status(400).json({ message: 'Missing parameters' });
//     }

//     // ✅ ObjectId validation
//     if (!mongoose.Types.ObjectId.isValid(userId)) {
//       return res.status(400).json({ message: 'Invalid userId' });
//     }

//     // ✅ Scope check
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const existing = await PayrollRun.findOne({
//       user: userId,
//       'period.year': year,
//       'period.month': month
//     });

//     if (existing && existing.status === 'approved') {
//       return res.status(400).json({ message: 'Payroll already approved and locked' });
//     }

//     const payroll = await calcPayrollForUser(userId, year, month);
//     const enrichedPolicies = await enrichPoliciesWithBranchNames(payroll.audit.policies);

//     if (existing) {
//       existing.set({
//         baseSalary: payroll.baseSalary,
//         dailySalary: payroll.dailySalary,
//         hourlySalary: payroll.hourlySalary,
//         expectedWorkingDays: payroll.expectedWorkingDays,
//         actualWorkingDays: payroll.actualWorkingDays,
//         deductions: payroll.deductions,
//         netSalary: payroll.netSalary,
//         policyTimeline: enrichedPolicies,
//         audit: { source: payroll.audit.source },
//         regeneratedAt: new Date(),
//         regeneratedBy: req.user._id
//       });
//       await existing.save();
//       return res.json({ payrollRun: existing });
//     }

//     const run = await PayrollRun.create({
//       user: userId,
//       period: { year, month },
//       baseSalary: payroll.baseSalary,
//       dailySalary: payroll.dailySalary,
//       hourlySalary: payroll.hourlySalary,
//       expectedWorkingDays: payroll.expectedWorkingDays,
//       actualWorkingDays: payroll.actualWorkingDays,
//       deductions: payroll.deductions,
//       netSalary: payroll.netSalary,
//       policyTimeline: enrichedPolicies,
//       audit: { source: payroll.audit.source },
//       generatedAt: new Date(),
//       generatedBy: req.user._id
//     });

//     res.status(201).json({ payrollRun: run });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to generate payroll' });
//   }
// };

exports.generatePayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.body;

    if (!userId || !year || !month) {
      return res.status(400).json({ message: 'Missing parameters' });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: 'Invalid userId' });
    }

    const allowed = await scopeGuard.canAccessUser(req.user, userId);
    if (!allowed) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const existing = await PayrollRun.findOne({
      user: userId,
      'period.year':  year,
      'period.month': month
    });

    if (existing?.status === 'approved') {
      return res.status(400).json({
        message: 'Payroll already approved and locked'
      });
    }

    const payroll          = await calcPayrollForUser(userId, year, month);
    const enrichedPolicies = await enrichPoliciesWithBranchNames(
      payroll.audit.policies
    );

    // ✅ الداتا المشتركة بين create و update
    const payrollData = {
      baseSalary:          payroll.baseSalary,
      dailySalary:         payroll.dailySalary,
      hourlySalary:        payroll.hourlySalary,
      expectedWorkingDays: payroll.expectedWorkingDays,
      actualWorkingDays:   payroll.actualWorkingDays,
      deductions:          payroll.deductions,

      // ✅ جديد: overtime و bonus
      overtime:            payroll.overtime,
      bonus:               payroll.bonus,

      netSalary:           payroll.netSalary,
      details:             payroll.details,
      policyTimeline:      enrichedPolicies,
      audit:               { source: payroll.audit.source }
    };

    if (existing) {
      existing.set({
        ...payrollData,
        regeneratedAt: new Date(),
        regeneratedBy: req.user._id
      });
      await existing.save();
      return res.json({ payrollRun: existing });
    }

    const run = await PayrollRun.create({
      user:        userId,
      period:      { year, month },
      ...payrollData,
      generatedAt: new Date(),
      generatedBy: req.user._id
    });

    res.status(201).json({ payrollRun: run });

  } catch (err) {
    console.error('[Payroll] generatePayroll error:', err);
    res.status(500).json({ message: 'Failed to generate payroll' });
  }
};
exports.approvePayroll = async (req, res) => {
  try {
    // ✅ ObjectId validation
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ جيب user مع branches في طلب واحد
    const run = await PayrollRun.findById(req.params.id)
      .populate('user', 'branches');

    if (!run) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    // ✅ Scope check
    const allowed = await scopeGuard.canAccessUser(req.user, run.user._id);
    if (!allowed) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    if (run.status === 'approved') {
      return res.status(400).json({ message: 'Payroll already approved' });
    }

    run.status = 'approved';
    run.approvedBy = req.user._id;
    run.approvedAt = new Date();
    await run.save();

    res.json({ payrollRun: run });

  } catch (err) {
    res.status(500).json({ message: 'Failed to approve payroll' });
  }
};

exports.listPayrollRuns = async (req, res) => {
  try {
    const { page = 1, limit = 10, userId, year, month, status } = req.query;

    // ✅ Pagination limits
    const pageNum = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit) || 10, 50);
    const skip = (pageNum - 1) * limitNum;

    const query = {};
    if (status) query.status = status;
    if (year) query['period.year'] = Number(year);
    if (month) query['period.month'] = Number(month);

    // ✅ Scope check via scopeGuard
    const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
    if (scopedUserIds) {
      query.user = { $in: scopedUserIds };
    }

    // ✅ لو userId محدد — تحقق إنه في الـ scope
    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(400).json({ message: 'Invalid userId' });
      }
      const allowed = await scopeGuard.canAccessUser(req.user, userId);
      if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
      query.user = userId;
    }

    const [runs, total] = await Promise.all([
      PayrollRun.find(query)
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      PayrollRun.countDocuments(query)
    ]);

    res.json({
      data: runs,
      pagination: {
        page: pageNum,
        pages: Math.ceil(total / limitNum),
        total
      }
    });

  } catch (err) {
    res.status(500).json({ message: 'Failed to list payroll runs' });
  }
};

exports.getPayrollRunById = async (req, res) => {
  try {
    // ✅ ObjectId validation
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ جيب branches مع الـ populate الأول مباشرة
    const run = await PayrollRun.findById(req.params.id)
      .populate('user', 'name email branches')
      .populate('generatedBy', 'name')
      .populate('regeneratedBy', 'name')
      .populate('user', 
  'name email phone role adminScope branches departments ' +
  'salary workStartTime workEndTime workingDaysNames workingHoursPerDay ' +
  'requiredWorkingDays isNightShift employmentHistory employmentStartDate'
)
      .populate('approvedBy', 'name');

    if (!run) {
      return res.status(404).json({ message: 'Payroll run not found' });
    }

    // ✅ Scope check
    const allowed = await scopeGuard.canAccessUser(req.user, run.user._id);
    if (!allowed) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    res.json({ payrollRun: run });

  } catch (err) {
    res.status(500).json({ message: 'Failed to get payroll run details' });
  }
};