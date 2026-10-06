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

// // security guard added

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

// exports.previewPayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month) {
//       return res.status(400).json({ message: 'Missing parameters' });
//     }

//     // ✅ ObjectId validation
//     if (!mongoose.Types.ObjectId.isValid(userId)) {
//       return res.status(400).json({ message: 'Invalid userId' });
//     }

//     // ✅ Scope check via scopeGuard
//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const payroll = await calcPayrollForUser(userId, year, month);
//     payroll.audit.policies = await enrichPoliciesWithBranchNames(payroll.audit.policies);

//     res.json({ preview: true, payroll });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to calculate payroll preview' });
//   }
// };

// exports.generatePayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.body;

//     if (!userId || !year || !month) {
//       return res.status(400).json({ message: 'Missing parameters' });
//     }

//     if (!mongoose.Types.ObjectId.isValid(userId)) {
//       return res.status(400).json({ message: 'Invalid userId' });
//     }

//     const allowed = await scopeGuard.canAccessUser(req.user, userId);
//     if (!allowed) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const existing = await PayrollRun.findOne({
//       user: userId,
//       'period.year':  year,
//       'period.month': month
//     });

//     if (existing?.status === 'approved') {
//       return res.status(400).json({
//         message: 'Payroll already approved and locked'
//       });
//     }

//     const payroll          = await calcPayrollForUser(userId, year, month);
//     const enrichedPolicies = await enrichPoliciesWithBranchNames(
//       payroll.audit.policies
//     );

//     // ✅ الداتا المشتركة بين create و update
//     const payrollData = {
//       baseSalary:          payroll.baseSalary,
//       dailySalary:         payroll.dailySalary,
//       hourlySalary:        payroll.hourlySalary,
//       expectedWorkingDays: payroll.expectedWorkingDays,
//       actualWorkingDays:   payroll.actualWorkingDays,
//       deductions:          payroll.deductions,

//       // ✅ جديد: overtime و bonus
//       overtime:            payroll.overtime,
//       bonus:               payroll.bonus,

//       netSalary:           payroll.netSalary,
//       details:             payroll.details,
//       policyTimeline:      enrichedPolicies,
//       audit:               { source: payroll.audit.source }
//     };

//     if (existing) {
//       existing.set({
//         ...payrollData,
//         regeneratedAt: new Date(),
//         regeneratedBy: req.user._id
//       });
//       await existing.save();
//       return res.json({ payrollRun: existing });
//     }

//     const run = await PayrollRun.create({
//       user:        userId,
//       period:      { year, month },
//       ...payrollData,
//       generatedAt: new Date(),
//       generatedBy: req.user._id
//     });

//     res.status(201).json({ payrollRun: run });

//   } catch (err) {
//     console.error('[Payroll] generatePayroll error:', err);
//     res.status(500).json({ message: 'Failed to generate payroll' });
//   }
// };
// exports.approvePayroll = async (req, res) => {
//   try {
//     // ✅ ObjectId validation
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ✅ جيب user مع branches في طلب واحد
//     const run = await PayrollRun.findById(req.params.id)
//       .populate('user', 'branches');

//     if (!run) {
//       return res.status(404).json({ message: 'Payroll not found' });
//     }

//     // ✅ Scope check
//     const allowed = await scopeGuard.canAccessUser(req.user, run.user._id);
//     if (!allowed) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     if (run.status === 'approved') {
//       return res.status(400).json({ message: 'Payroll already approved' });
//     }

//     run.status = 'approved';
//     run.approvedBy = req.user._id;
//     run.approvedAt = new Date();
//     await run.save();

//     res.json({ payrollRun: run });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to approve payroll' });
//   }
// };

// exports.listPayrollRuns = async (req, res) => {
//   try {
//     const { page = 1, limit = 10, userId, year, month, status } = req.query;

//     // ✅ Pagination limits
//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit) || 10, 50);
//     const skip = (pageNum - 1) * limitNum;

//     const query = {};
//     if (status) query.status = status;
//     if (year) query['period.year'] = Number(year);
//     if (month) query['period.month'] = Number(month);

//     // ✅ Scope check via scopeGuard
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       query.user = { $in: scopedUserIds };
//     }

//     // ✅ لو userId محدد — تحقق إنه في الـ scope
//     if (userId) {
//       if (!mongoose.Types.ObjectId.isValid(userId)) {
//         return res.status(400).json({ message: 'Invalid userId' });
//       }
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//       query.user = userId;
//     }

//     const [runs, total] = await Promise.all([
//       PayrollRun.find(query)
//         .populate('user', 'name email')
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limitNum),
//       PayrollRun.countDocuments(query)
//     ]);

//     res.json({
//       data: runs,
//       pagination: {
//         page: pageNum,
//         pages: Math.ceil(total / limitNum),
//         total
//       }
//     });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to list payroll runs' });
//   }
// };

// exports.getPayrollRunById = async (req, res) => {
//   try {
//     // ✅ ObjectId validation
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ✅ جيب branches مع الـ populate الأول مباشرة
//     const run = await PayrollRun.findById(req.params.id)
//       .populate('user', 'name email branches')
//       .populate('generatedBy', 'name')
//       .populate('regeneratedBy', 'name')
//       .populate('user', 
//   'name email phone role adminScope branches departments ' +
//   'salary workStartTime workEndTime workingDaysNames workingHoursPerDay ' +
//   'requiredWorkingDays isNightShift employmentHistory employmentStartDate'
// )
//       .populate('approvedBy', 'name');

//     if (!run) {
//       return res.status(404).json({ message: 'Payroll run not found' });
//     }

//     // ✅ Scope check
//     const allowed = await scopeGuard.canAccessUser(req.user, run.user._id);
//     if (!allowed) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     res.json({ payrollRun: run });

//   } catch (err) {
//     res.status(500).json({ message: 'Failed to get payroll run details' });
//   }
// };

//---------------------------------------------------------------------------------------------------------------------



/* ============================================================
   controllers/payrollController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

// const mongoose       = require('mongoose');
// const PayrollRun     = require('../models/PayrollRun');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const Branch         = require('../models/Branch');
// const User           = require('../models/User');
// const scopeGuard     = require('../security/scopeGuard');

// // ─────────────────────────────────────────────────────────────
// // Helper — enrich policies بأسماء الـ branches
// // ✅ tenantId ممرر عشان البحث يتفلتر داخل الشركة بس
// // ─────────────────────────────────────────────────────────────
// async function enrichPoliciesWithBranchNames(policies = [], tenantId) {
//   const branchIds = policies
//     .filter(p => p.scope === 'branch' && p.scopeId)
//     .map(p => p.scopeId);

//   if (!branchIds.length) return policies;

//   // ✅ tenantId في الـ Branch.find
//   const branches = await Branch.find({
//     _id:      { $in: branchIds },
//     tenantId,
//   }).select('_id name').lean();

//   const branchMap = new Map(branches.map(b => [b._id.toString(), b.name]));

//   return policies.map(p => ({
//     ...p,
//     branchName: p.scope === 'branch' && p.scopeId
//       ? branchMap.get(p.scopeId.toString())
//       : null,
//   }));
// }


// /* ============================================================
//    PREVIEW PAYROLL
//    ============================================================ */
// exports.previewPayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'Missing parameters' });

//     if (!mongoose.Types.ObjectId.isValid(userId))
//       return res.status(400).json({ message: 'Invalid userId' });

//     // ✅ تأكد إن الـ user من نفس الشركة
//     const userExists = await User.exists({ _id: userId, tenantId: req.tenantId })
//       .select('_id').lean();
//     if (!userExists)
//       return res.status(404).json({ message: 'User not found' });

//     if (!await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     // ✅ tenantId ممرر للـ helper
//     const payroll = await calcPayrollForUser(userId, req.tenantId, year, month);
//     payroll.audit.policies = await enrichPoliciesWithBranchNames(
//       payroll.audit.policies,
//       req.tenantId
//     );

//     res.json({ preview: true, payroll });

//   } catch (err) {
//     console.error('[Payroll] previewPayroll error:', err);
//     res.status(500).json({ message: 'Failed to calculate payroll preview' });
//   }
// };


// /* ============================================================
//    GENERATE PAYROLL
//    ============================================================ */
// exports.generatePayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.body;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'Missing parameters' });

//     if (!mongoose.Types.ObjectId.isValid(userId))
//       return res.status(400).json({ message: 'Invalid userId' });

//     // ✅ تأكد إن الـ user من نفس الشركة
//     const userExists = await User.exists({ _id: userId, tenantId: req.tenantId })
//       .select('_id').lean();
//     if (!userExists)
//       return res.status(404).json({ message: 'User not found' });

//     if (!await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     // ✅ tenantId في الـ PayrollRun.findOne
//     const existing = await PayrollRun.findOne({
//       tenantId:       req.tenantId,
//       user:           userId,
//       'period.year':  year,
//       'period.month': month,
//     });

//     if (existing?.status === 'approved')
//       return res.status(400).json({ message: 'Payroll already approved and locked' });

//     // ✅ tenantId ممرر للـ helper
//     const payroll          = await calcPayrollForUser(userId, req.tenantId, year, month);
//     const enrichedPolicies = await enrichPoliciesWithBranchNames(
//       payroll.audit.policies,
//       req.tenantId
//     );

//     const payrollData = {
//       baseSalary:          payroll.baseSalary,
//       dailySalary:         payroll.dailySalary,
//       hourlySalary:        payroll.hourlySalary,
//       expectedWorkingDays: payroll.expectedWorkingDays,
//       actualWorkingDays:   payroll.actualWorkingDays,
//       deductions:          payroll.deductions,
//       overtime:            payroll.overtime,
//       bonus:               payroll.bonus,
//       netSalary:           payroll.netSalary,
//       details:             payroll.details,
//       policyTimeline:      enrichedPolicies,
//       audit:               { source: payroll.audit.source },
//     };

//     if (existing) {
//       existing.set({
//         ...payrollData,
//         regeneratedAt: new Date(),
//         regeneratedBy: req.user._id,
//       });
//       await existing.save();
//       return res.json({ payrollRun: existing });
//     }

//     // ✅ tenantId في الـ PayrollRun.create
//     const run = await PayrollRun.create({
//       tenantId:    req.tenantId,
//       user:        userId,
//       period:      { year, month },
//       ...payrollData,
//       generatedAt: new Date(),
//       generatedBy: req.user._id,
//     });

//     res.status(201).json({ payrollRun: run });

//   } catch (err) {
//     console.error('[Payroll] generatePayroll error:', err);
//     res.status(500).json({ message: 'Failed to generate payroll' });
//   }
// };


// /* ============================================================
//    APPROVE PAYROLL
//    ============================================================ */
// exports.approvePayroll = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id))
//       return res.status(400).json({ message: 'Invalid id' });

//     // ✅ tenantId في الـ PayrollRun.findOne
//     const run = await PayrollRun.findOne({
//       _id:      req.params.id,
//       tenantId: req.tenantId,
//     }).populate('user', 'branches');

//     if (!run)
//       return res.status(404).json({ message: 'Payroll not found' });

//     if (!await scopeGuard.canAccessUser(req.user, run.user._id))
//       return res.status(403).json({ message: 'User outside your scope' });

//     if (run.status === 'approved')
//       return res.status(400).json({ message: 'Payroll already approved' });

//     run.status     = 'approved';
//     run.approvedBy = req.user._id;
//     run.approvedAt = new Date();
//     await run.save();

//     res.json({ payrollRun: run });

//   } catch (err) {
//     console.error('[Payroll] approvePayroll error:', err);
//     res.status(500).json({ message: 'Failed to approve payroll' });
//   }
// };


// /* ============================================================
//    LIST PAYROLL RUNS
//    ============================================================ */
// exports.listPayrollRuns = async (req, res) => {
//   try {
//     const { page = 1, limit = 10, userId, year, month, status } = req.query;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit) || 10, 50);
//     const skip     = (pageNum - 1) * limitNum;

//     // ✅ tenantId أول حاجة دايماً
//     const query = { tenantId: req.tenantId };

//     if (status)  query.status          = status;
//     if (year)    query['period.year']  = Number(year);
//     if (month)   query['period.month'] = Number(month);

//     // ✅ scope داخل الشركة بس
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) query.user = { $in: scopedUserIds };

//     if (userId) {
//       if (!mongoose.Types.ObjectId.isValid(userId))
//         return res.status(400).json({ message: 'Invalid userId' });

//       // ✅ تأكد إن الـ user من نفس الشركة
//       const userExists = await User.exists({ _id: userId, tenantId: req.tenantId })
//         .select('_id').lean();
//       if (!userExists)
//         return res.status(404).json({ message: 'User not found' });

//       if (!await scopeGuard.canAccessUser(req.user, userId))
//         return res.status(403).json({ message: 'User outside your scope' });

//       query.user = userId;
//     }

//     const [runs, total] = await Promise.all([
//       PayrollRun.find(query)
//         .populate('user', 'name email')
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limitNum),
//       PayrollRun.countDocuments(query),
//     ]);

//     res.json({
//       data: runs,
//       pagination: { page: pageNum, pages: Math.ceil(total / limitNum), total },
//     });

//   } catch (err) {
//     console.error('[Payroll] listPayrollRuns error:', err);
//     res.status(500).json({ message: 'Failed to list payroll runs' });
//   }
// };


// /* ============================================================
//    GET PAYROLL RUN BY ID
//    ============================================================ */
// exports.getPayrollRunById = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id))
//       return res.status(400).json({ message: 'Invalid id' });

//     // ✅ tenantId في الـ PayrollRun.findOne
//     const run = await PayrollRun.findOne({
//       _id:      req.params.id,
//       tenantId: req.tenantId,
//     })
//       .populate('generatedBy',  'name')
//       .populate('regeneratedBy','name')
//       .populate('approvedBy',   'name')
//       .populate('user',
//         'name email phone role adminScope branches departments ' +
//         'salary workStartTime workEndTime workingDaysNames workingHoursPerDay ' +
//         'requiredWorkingDays isNightShift employmentHistory employmentStartDate'
//       );

//     if (!run)
//       return res.status(404).json({ message: 'Payroll run not found' });

//     if (!await scopeGuard.canAccessUser(req.user, run.user._id))
//       return res.status(403).json({ message: 'User outside your scope' });

//     res.json({ payrollRun: run });

//   } catch (err) {
//     console.error('[Payroll] getPayrollRunById error:', err);
//     res.status(500).json({ message: 'Failed to get payroll run details' });
//   }
// };


//----------------------------------------------------------------------------------------------













/* ============================================================
   controllers/payroll.controller.js
   ✅ Multi-tenant + Bulk Generate + Bulk Approve
   ============================================================ */

// const mongoose           = require('mongoose');
// const PayrollRun         = require('../models/PayrollRun');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const Branch             = require('../models/Branch');
// const User               = require('../models/User');
// const Log                = require('../models/Log');
// const scopeGuard         = require('../security/scopeGuard');

// const BULK_BATCH_SIZE = 10; // parallel workers في الـ bulk generate

// // ─────────────────────────────────────────────────────────────
// // Helper — enrich policies بأسماء الـ branches
// // ─────────────────────────────────────────────────────────────
// async function enrichPoliciesWithBranchNames(policies = [], tenantId) {
//   const branchIds = policies
//     .filter(p => p.scope === 'branch' && p.scopeId)
//     .map(p => p.scopeId);

//   if (!branchIds.length) return policies;

//   const branches = await Branch.find({ _id: { $in: branchIds }, tenantId })
//     .select('_id name').lean();

//   const branchMap = new Map(branches.map(b => [b._id.toString(), b.name]));

//   return policies.map(p => ({
//     ...p,
//     branchName: p.scope === 'branch' && p.scopeId
//       ? branchMap.get(p.scopeId.toString()) : null,
//   }));
// }

// // ─────────────────────────────────────────────────────────────
// // Helper — build scoped user query
// // ✅ بيجيب: active اللي بدأوا قبل/في نفس الشهر + اللي اتفصلوا في نفس الشهر
// // ✅ مش بيجيب: اللي بدأوا بعد الشهر المطلوب أو اتفصلوا قبله
// // ─────────────────────────────────────────────────────────────
// async function buildUserQuery(req, { branchId, departmentId, year, month } = {}) {
//   const baseFilter = { tenantId: req.tenantId };
//   if (branchId)     baseFilter.branches    = new mongoose.Types.ObjectId(branchId);
//   if (departmentId) baseFilter.departments = new mongoose.Types.ObjectId(departmentId);

//   let statusCondition;
//   if (year && month) {
//     const monthStart = new Date(Number(year), Number(month) - 1, 1, 0, 0, 0, 0);
//     const monthEnd   = new Date(Number(year), Number(month),     0, 23, 59, 59, 999);

//     statusCondition = {
//       $or: [
//         // ✅ موظف فعال حالياً + بدأ قبل أو في نفس الشهر
//         {
//           currentEmploymentStatus: 'active',
//           isActive: true,
//           $or: [
//             { employmentStartDate: { $lte: monthEnd } },
//             { employmentStartDate: { $exists: false } },
//             { employmentStartDate: null },
//           ],
//         },
//         // ✅ موظف اتفصل في نفس الشهر فقط
//         {
//           currentEmploymentStatus: { $in: ['terminated', 'resigned', 'suspended'] },
//           employmentHistory: {
//             $elemMatch: {
//               status:  { $ne: 'active' },
//               endDate: { $gte: monthStart, $lte: monthEnd },
//             },
//           },
//         },
//       ],
//     };
//   } else {
//     statusCondition = { currentEmploymentStatus: 'active', isActive: true };
//   }

//   const query = { ...baseFilter, ...statusCondition };

//   const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//   if (scopedUserIds) query._id = { $in: scopedUserIds };

//   return query;
// }


// /* ============================================================
//    PREVIEW PAYROLL
// ============================================================ */
// exports.previewPayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;
//     if (!userId || !year || !month) return res.status(400).json({ message: 'Missing parameters' });
//     if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });

//     const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
//     if (!userExists) return res.status(404).json({ message: 'User not found' });
//     if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

//     const payroll = await calcPayrollForUser(userId, req.tenantId, year, month);
//     payroll.audit.policies = await enrichPoliciesWithBranchNames(payroll.audit.policies, req.tenantId);

//     res.json({ preview: true, payroll });
//   } catch (err) {
//     console.error('[Payroll] previewPayroll error:', err);
//     res.status(500).json({ message: 'Failed to calculate payroll preview' });
//   }
// };


// /* ============================================================
//    GENERATE PAYROLL (single)
// ============================================================ */
// exports.generatePayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.body;
//     if (!userId || !year || !month) return res.status(400).json({ message: 'Missing parameters' });
//     if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });

//     const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
//     if (!userExists) return res.status(404).json({ message: 'User not found' });
//     if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

//     const existing = await PayrollRun.findOne({
//       tenantId: req.tenantId, user: userId,
//       'period.year': year, 'period.month': month,
//     });

//     if (existing?.status === 'approved')
//       return res.status(400).json({ message: 'Payroll already approved and locked' });

//     const payroll          = await calcPayrollForUser(userId, req.tenantId, year, month);
//     const enrichedPolicies = await enrichPoliciesWithBranchNames(payroll.audit.policies, req.tenantId);

//     const payrollData = {
//       baseSalary: payroll.baseSalary, dailySalary: payroll.dailySalary, hourlySalary: payroll.hourlySalary,
//       expectedWorkingDays: payroll.expectedWorkingDays, actualWorkingDays: payroll.actualWorkingDays,
//       deductions: payroll.deductions, overtime: payroll.overtime, bonus: payroll.bonus,
//       netSalary: payroll.netSalary, details: payroll.details,
//       policyTimeline: enrichedPolicies, audit: { source: payroll.audit.source },
//     };

//     if (existing) {
//       existing.set({ ...payrollData, regeneratedAt: new Date(), regeneratedBy: req.user._id });
//       await existing.save();
//       return res.json({ payrollRun: existing });
//     }

//     const run = await PayrollRun.create({
//       tenantId: req.tenantId, user: userId, period: { year, month },
//       ...payrollData, generatedAt: new Date(), generatedBy: req.user._id,
//     });

//     res.status(201).json({ payrollRun: run });
//   } catch (err) {
//     console.error('[Payroll] generatePayroll error:', err);
//     res.status(500).json({ message: 'Failed to generate payroll' });
//   }
// };


// /* ============================================================
//    BULK GENERATE PAYROLL
//    ✅ فلتر: year, month, branchId, departmentId
//    ✅ pagination من الباك — page + limit
//    ✅ skip الموظفين اللي عندهم run موجود (draft أو approved)
//    ✅ بيشتغل بـ BULK_BATCH_SIZE parallel
// ============================================================ */
// exports.bulkGeneratePayroll = async (req, res) => {
//   try {
//     const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

//     if (!year || !month) return res.status(400).json({ message: 'year and month are required' });

//     const y = Number(year), m = Number(month);
//     if (m < 1 || m > 12) return res.status(400).json({ message: 'Invalid month' });

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit) || 50, 200);
//     const skip     = (pageNum - 1) * limitNum;

//     // ✅ بنجيب الـ users المناسبين مع pagination
//     const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });

//     const [users, totalUsers] = await Promise.all([
//       User.find(userQuery).select('_id tenantId name').skip(skip).limit(limitNum).lean(),
//       User.countDocuments(userQuery),
//     ]);

//     if (!users.length) {
//       return res.json({
//         year: y, month: m,
//         pagination: { page: pageNum, limit: limitNum, total: totalUsers, pages: Math.ceil(totalUsers / limitNum) },
//         summary: { total: 0, generated: 0, skipped: 0, errors: 0 },
//         results: [],
//       });
//     }

//     // ✅ نجيب الـ existing runs للـ batch ده في query واحدة بدل n queries
//     const userIds    = users.map(u => u._id);
//     const existingRuns = await PayrollRun.find({
//       tenantId:       req.tenantId,
//       user:           { $in: userIds },
//       'period.year':  y,
//       'period.month': m,
//     }).select('user status').lean();

//     const existingMap = new Map(existingRuns.map(r => [r.user.toString(), r]));

//     const results   = [];
//     const toProcess = [];

//     // ── classify: skip vs process ──
//     for (const user of users) {
//       const uid     = user._id.toString();
//       const existing = existingMap.get(uid);
//       if (existing) {
//         results.push({ userId: uid, userName: user.name || '—', status: 'skipped', reason: existing.status === 'approved' ? 'approved' : 'draft_exists', payrollRunId: String(existing._id) });
//       } else {
//         toProcess.push(user);
//       }
//     }

//     // ── process in parallel batches ──
//     for (let i = 0; i < toProcess.length; i += BULK_BATCH_SIZE) {
//       const batch = toProcess.slice(i, i + BULK_BATCH_SIZE);

//       const settled = await Promise.allSettled(batch.map(async (user) => {
//         const payroll = await calcPayrollForUser(user._id, req.tenantId, y, m);
//         const enrichedPolicies = await enrichPoliciesWithBranchNames(payroll.audit?.policies || [], req.tenantId);

//         const run = await PayrollRun.create({
//           tenantId:            req.tenantId,
//           user:                user._id,
//           period:              { year: y, month: m },
//           baseSalary:          payroll.baseSalary,
//           dailySalary:         payroll.dailySalary,
//           hourlySalary:        payroll.hourlySalary,
//           expectedWorkingDays: payroll.expectedWorkingDays,
//           actualWorkingDays:   payroll.actualWorkingDays,
//           deductions:          payroll.deductions,
//           overtime:            payroll.overtime,
//           bonus:               payroll.bonus,
//           netSalary:           payroll.netSalary,
//           details:             payroll.details,
//           policyTimeline:      enrichedPolicies,
//           audit:               { source: payroll.audit?.source },
//           generatedAt:         new Date(),
//           generatedBy:         req.user._id,
//         });

//         return { userId: user._id.toString(), userName: user.name || '—', status: 'generated', payrollRunId: String(run._id), netSalary: run.netSalary };
//       }));

//       settled.forEach((result, idx) => {
//         const uid = toProcess[i + idx]._id.toString();
//         if (result.status === 'fulfilled') {
//           results.push(result.value);
//         } else {
//           results.push({ userId: uid, userName: toProcess[i + idx]?.name || '—', status: 'error', reason: result.reason?.message || 'Unknown error' });
//           Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'bulkGeneratePayroll', status: 'error', reason: result.reason?.message, metadata: { targetUserId: uid, year: y, month: m } }).catch(() => {});
//         }
//       });
//     }

//     const summary = {
//       total:     users.length,
//       generated: results.filter(r => r.status === 'generated').length,
//       skipped:   results.filter(r => r.status === 'skipped').length,
//       errors:    results.filter(r => r.status === 'error').length,
//     };

//     // ✅ Log للعملية
//     Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'bulkGeneratePayroll', status: 'success', metadata: { year: y, month: m, ...summary } }).catch(() => {});

//     return res.json({
//       year: y, month: m,
//       pagination: { page: pageNum, limit: limitNum, total: totalUsers, pages: Math.ceil(totalUsers / limitNum) },
//       summary,
//       results,
//     });

//   } catch (err) {
//     console.error('[Payroll] bulkGeneratePayroll error:', err);
//     res.status(500).json({ message: 'Failed to bulk generate payroll' });
//   }
// };


// /* ============================================================
//    BULK APPROVE PAYROLL
//    ✅ فلتر: year, month, branchId, departmentId
//    ✅ pagination من الباك
//    ✅ بيـ approve draft runs بس — approved بيتـ skip
//    ✅ scope-aware
// ============================================================ */
// exports.bulkApprovePayroll = async (req, res) => {
//   try {
//     const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

//     if (!year || !month) return res.status(400).json({ message: 'year and month are required' });

//     const y = Number(year), m = Number(month);
//     if (m < 1 || m > 12) return res.status(400).json({ message: 'Invalid month' });

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit) || 50, 200);
//     const skip     = (pageNum - 1) * limitNum;

//     // ✅ بنجيب الـ users المناسبين
//     const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });
//     const [users, totalUsers] = await Promise.all([
//       User.find(userQuery).select('_id name').skip(skip).limit(limitNum).lean(),
//       User.countDocuments(userQuery),
//     ]);

//     if (!users.length) {
//       return res.json({
//         year: y, month: m,
//         pagination: { page: pageNum, limit: limitNum, total: totalUsers, pages: Math.ceil(totalUsers / limitNum) },
//         summary: { total: 0, approved: 0, skipped: 0, notFound: 0 },
//         results: [],
//       });
//     }

//     const userIds = users.map(u => u._id);

//     // ✅ نجيب الـ draft runs في query واحدة
//     const draftRuns = await PayrollRun.find({
//       tenantId:       req.tenantId,
//       user:           { $in: userIds },
//       'period.year':  y,
//       'period.month': m,
//       status:         'draft',
//     }).select('_id user status').lean();

//     const draftMap  = new Map(draftRuns.map(r => [r.user.toString(), r._id]));
//     const draftIds  = draftRuns.map(r => r._id);

//     // ✅ bulk update في operation واحدة بدل n saves
//     const now = new Date();
//     const updateResult = await PayrollRun.updateMany(
//       { _id: { $in: draftIds }, tenantId: req.tenantId },
//       { $set: { status: 'approved', approvedBy: req.user._id, approvedAt: now } }
//     );

//     // ✅ build results
//     const results = users.map(user => {
//       const uid      = user._id.toString();
//       const runId    = draftMap.get(uid);
//       if (runId)   return { userId: uid, userName: user.name || '—', status: 'approved', payrollRunId: String(runId) };
//       return         { userId: uid, userName: user.name || '—', status: 'skipped', reason: 'no_draft_payroll' };
//     });

//     const summary = {
//       total:    users.length,
//       approved: updateResult.modifiedCount,
//       skipped:  results.filter(r => r.status === 'skipped').length,
//       notFound: 0,
//     };

//     // ✅ Log
//     Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'bulkApprovePayroll', status: 'success', metadata: { year: y, month: m, branchId, departmentId, ...summary } }).catch(() => {});

//     return res.json({
//       year: y, month: m,
//       pagination: { page: pageNum, limit: limitNum, total: totalUsers, pages: Math.ceil(totalUsers / limitNum) },
//       summary,
//       results,
//     });

//   } catch (err) {
//     console.error('[Payroll] bulkApprovePayroll error:', err);
//     res.status(500).json({ message: 'Failed to bulk approve payroll' });
//   }
// };


// /* ============================================================
//    APPROVE PAYROLL (single)
// ============================================================ */
// exports.approvePayroll = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

//     const run = await PayrollRun.findOne({ _id: req.params.id, tenantId: req.tenantId }).populate('user', 'branches');
//     if (!run)                                        return res.status(404).json({ message: 'Payroll not found' });
//     if (!await scopeGuard.canAccessUser(req.user, run.user._id)) return res.status(403).json({ message: 'User outside your scope' });
//     if (run.status === 'approved')                   return res.status(400).json({ message: 'Payroll already approved' });

//     run.status     = 'approved';
//     run.approvedBy = req.user._id;
//     run.approvedAt = new Date();
//     await run.save();

//     res.json({ payrollRun: run });
//   } catch (err) {
//     console.error('[Payroll] approvePayroll error:', err);
//     res.status(500).json({ message: 'Failed to approve payroll' });
//   }
// };


// /* ============================================================
//    LIST PAYROLL RUNS
// ============================================================ */
// exports.listPayrollRuns = async (req, res) => {
//   try {
//     const { page = 1, limit = 10, userId, year, month, status, branchId, departmentId } = req.query;
//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit) || 10, 50);
//     const skip     = (pageNum - 1) * limitNum;

//     const query = { tenantId: req.tenantId };
//     if (status) query.status          = status;
//     if (year)   query['period.year']  = Number(year);
//     if (month)  query['period.month'] = Number(month);

//     // ✅ لو في branchId أو departmentId — نجيب الـ userIds المناسبين
//     if (branchId || departmentId) {
//       const userQuery = await buildUserQuery(req, {
//         branchId:     branchId     || undefined,
//         departmentId: departmentId || undefined,
//         year:  year  ? Number(year)  : undefined,
//         month: month ? Number(month) : undefined,
//       });
//       const filteredUsers = await User.find(userQuery).select('_id').lean();
//       const filteredIds   = filteredUsers.map(u => u._id);
//       query.user = { $in: filteredIds };
//     } else {
//       // ✅ scope فقط بدون branch/dept filter
//       const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//       if (scopedUserIds) query.user = { $in: scopedUserIds };
//     }

//     // ✅ لو في userId محدد يـ override كل حاجة
//     if (userId) {
//       if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });
//       const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
//       if (!userExists) return res.status(404).json({ message: 'User not found' });
//       if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });
//       query.user = userId;
//     }

//     const [runs, total] = await Promise.all([
//       PayrollRun.find(query)
//         .populate({ path: 'user', select: 'name email branches departments',
//           populate: [
//             { path: 'branches',    select: 'name' },
//             { path: 'departments', select: 'name' },
//           ]
//         })
//         .sort({ createdAt: -1 }).skip(skip).limit(limitNum),
//       PayrollRun.countDocuments(query),
//     ]);

//     res.json({ data: runs, pagination: { page: pageNum, pages: Math.ceil(total / limitNum), total } });
//   } catch (err) {
//     console.error('[Payroll] listPayrollRuns error:', err);
//     res.status(500).json({ message: 'Failed to list payroll runs' });
//   }
// };


// /* ============================================================
//    GET PAYROLL RUN BY ID
// ============================================================ */
// exports.getPayrollRunById = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

//     const run = await PayrollRun.findOne({ _id: req.params.id, tenantId: req.tenantId })
//       .populate('generatedBy', 'name').populate('regeneratedBy', 'name').populate('approvedBy', 'name')
//       .populate('user', 'name email phone role adminScope branches departments salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift employmentHistory employmentStartDate');

//     if (!run) return res.status(404).json({ message: 'Payroll run not found' });
//     if (!await scopeGuard.canAccessUser(req.user, run.user._id)) return res.status(403).json({ message: 'User outside your scope' });

//     res.json({ payrollRun: run });
//   } catch (err) {
//     console.error('[Payroll] getPayrollRunById error:', err);
//     res.status(500).json({ message: 'Failed to get payroll run details' });
//   }
// };


// /* ============================================================
//    PAYROLL STATS (للـ dashboard)
//    ✅ عدد draft / approved لشهر معين مع filter
// ============================================================ */
// exports.getPayrollStats = async (req, res) => {
//   try {
//     const { year, month, branchId, departmentId } = req.query;
//     if (!year || !month) return res.status(400).json({ message: 'year and month are required' });

//     const y = Number(year), m = Number(month);
//     const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });
//     const totalUsers = await User.countDocuments(userQuery);
//     const userIds    = await User.find(userQuery).select('_id').lean().then(u => u.map(x => x._id));

//     const [draft, approved, notGenerated] = await Promise.all([
//       PayrollRun.countDocuments({ tenantId: req.tenantId, user: { $in: userIds }, 'period.year': y, 'period.month': m, status: 'draft' }),
//       PayrollRun.countDocuments({ tenantId: req.tenantId, user: { $in: userIds }, 'period.year': y, 'period.month': m, status: 'approved' }),
//       Promise.resolve(0), // placeholder — نحسبه بعدين
//     ]);

//     const generated    = draft + approved;
//     const notGenerated_ = totalUsers - generated;

//     res.json({
//       year: y, month: m,
//       totalUsers,
//       draft, approved,
//       generated,
//       notGenerated: Math.max(0, notGenerated_),
//       completionRate: totalUsers > 0 ? Math.round((approved / totalUsers) * 100) : 0,
//     });
//   } catch (err) {
//     console.error('[Payroll] getPayrollStats error:', err);
//     res.status(500).json({ message: 'Failed to get payroll stats' });
//   }
// };



/* ============================================================
   controllers/payroll.controller.js
   ✅ Multi-tenant + Bulk Generate + Bulk Approve


   | المكان                        | timezone         |
| ----------------------------- | ---------------- |
| calcPayrollForUser            | ✅ workTimezone   |
| controller (preview/generate) | ❌ لا يتحكم       |
| controller (display فقط)      | ✅ tenantTimezone |


   ============================================================ */

const mongoose           = require('mongoose');
const PayrollRun         = require('../models/PayrollRun');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const Branch             = require('../models/Branch');
const User               = require('../models/User');
const Log                = require('../models/Log');
const scopeGuard         = require('../security/scopeGuard');
const Tenant              = require('../models/Tenant');
const {resolveTimezone, normalizeDay } = require('../helpers/normalizeDay');
const enrichPoliciesWithBranchNames = require('../helpers/payroll/enrichPoliciesWithBranchNames');

const { workforceFilter } = require('../helpers/workforce');


const BULK_BATCH_SIZE = 10; // parallel workers في الـ bulk generate



// ─────────────────────────────────────────────────────────────
// Helper — build scoped user query
// ✅ بيجيب: active اللي بدأوا قبل/في نفس الشهر + اللي اتفصلوا في نفس الشهر
// ✅ مش بيجيب: اللي بدأوا بعد الشهر المطلوب أو اتفصلوا قبله
// ─────────────────────────────────────────────────────────────
async function buildUserQuery(req, { branchId, departmentId, year, month } = {}) {
  const baseFilter = { tenantId: req.tenantId };
  if (branchId)     baseFilter.branches    = new mongoose.Types.ObjectId(branchId);
  if (departmentId) baseFilter.departments = new mongoose.Types.ObjectId(departmentId);

  let statusCondition;
  if (year && month) {
    // const monthStart = new Date(Number(year), Number(month) - 1, 1, 0, 0, 0, 0);
    // const monthEnd   = new Date(Number(year), Number(month),     0, 23, 59, 59, 999);

// const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// ]);

// const tz = resolveTimezone(branchDoc, tenant);

const tz = req.tenantTimezone;
const monthStart = normalizeDay(
  new Date(year, month - 1, 1),
  tz
);

const monthEnd = new Date(
  normalizeDay(new Date(year, month, 0), tz)
);
monthEnd.setUTCDate(monthEnd.getUTCDate() + 1); // exclusive

    statusCondition = {
      $or: [
        // ✅ موظف فعال حالياً + بدأ قبل أو في نفس الشهر
        {
          currentEmploymentStatus: 'active',
          // isActive: true,
          $or: [
            { employmentStartDate: { $lte: monthEnd } },
            { employmentStartDate: { $exists: false } },
            { employmentStartDate: null },
          ],
        },
        // ✅ موظف اتفصل في نفس الشهر فقط
        {
          currentEmploymentStatus: { $in: ['terminated', 'resigned', 'suspended'] },
          employmentHistory: {
            $elemMatch: {
              status:  { $ne: 'active' },
              endDate: {
  $gte: monthStart,
  $lt: monthEnd
},
              // endDate: { $gte: monthStart, $lte: monthEnd },
            },
          },
        },
      ],
    };
  } else {
    statusCondition = { currentEmploymentStatus: 'active',
       //isActive: true
       };
  }

  const query = { ...baseFilter, ...statusCondition, ...workforceFilter() };

  const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
  if (scopedUserIds) query._id = { $in: scopedUserIds };

  return query;
}


/* ============================================================
   PREVIEW PAYROLL
============================================================ */
exports.previewPayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.query;
//     const user = await User.findById(userId).select('branches').lean();

// const branchId = user?.branches?.[0];

    if (!userId || !year || !month) return res.status(400).json({ message: 'Missing parameters' });
    if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });

    const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
    if (!userExists) return res.status(404).json({ message: 'User not found' });

//workforce Participation
const targetUser = await User.findOne({ _id: userId, tenantId: req.tenantId })
  .select('workforceParticipation').lean();
if (targetUser?.workforceParticipation === 'VIEW_CONTROL') {
  return res.status(400).json({ message: 'This user does not participate in payroll calculations' });
}

    if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

// //     const payroll = await calcPayrollForUser(userId, req.tenantId, year, month);
// //     const [tenant, branchDoc] = await Promise.all([
// //   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,

  
// //   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// // ]);

// // const tz = resolveTimezone(branchDoc, tenant);

// // const tenantTz = req.tenantTimezone;

// const user = await User.findById(userId).select('branches').lean();

// const isSingleBranch = user?.branches?.length === 1;
// const branchId = isSingleBranch ? user.branches[0] : null;



// // let tz = tenantTz;


// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   //tz = branch?.timezone || tenantTz;
//   tz = resolveTimezone(branch, req.tenant);

// }

  let tz = req.tenantTimezone;

  const payroll = await calcPayrollForUser(
    userId,
    req.tenantId,
    year,
    month,
    tz // display only
);

  payroll.meta = {
  generatedAt: new Date(),
  preview: true
  };

    payroll.audit.policies = await enrichPoliciesWithBranchNames(payroll.audit.policies, req.tenantId);

    res.json({ preview: true, payroll ,
        meta: {
    timezone: req.tenantTimezone
  }
    });
    
  } catch (err) {
    console.error('[Payroll] previewPayroll error:', err);
    res.status(500).json({ message: 'Failed to calculate payroll preview' });
  }
};


/* ============================================================
   GENERATE PAYROLL (single)
============================================================ */
exports.generatePayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.body;
    if (!userId || !year || !month) return res.status(400).json({ message: 'Missing parameters' });
    if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });

    const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
    if (!userExists) return res.status(404).json({ message: 'User not found' });

//workforceParticipation
    const targetUser = await User.findOne({ _id: userId, tenantId: req.tenantId })
  .select('workforceParticipation').lean();
if (targetUser?.workforceParticipation === 'VIEW_CONTROL') {
  return res.status(400).json({ message: 'This user does not participate in payroll calculations' });
}



    if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

    const existing = await PayrollRun.findOne({
      tenantId: req.tenantId, user: userId,
      'period.year': year, 'period.month': month,
    });

    if (existing?.status === 'approved') {
      const msg = existing.dataSource === 'historical_import'
        ? 'This payroll was imported as historical data and is permanently locked. It cannot be regenerated by WorkGuard.'
        : 'Payroll already approved and locked';
      return res.status(400).json({ message: msg, dataSource: existing.dataSource });
    }


//     const user = await User.findById(userId).select('branches').lean();

// const branchId = user?.branches?.[0];
// const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// ]);

// const tz = resolveTimezone(branchDoc, tenant);


const tenantTz = req.tenantTimezone;

// const user = await User.findById(userId).select('branches').lean();
// // const branchId = user?.branches?.[0];
//  const isSingleBranch = user?.branches?.length === 1;
//  const branchId = isSingleBranch ? user.branches[0] : null;



// // let tz = tenantTz;
 let tz = req.tenantTimezone;



// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   // tz = branch?.timezone || tenantTz;
//   tz = resolveTimezone(branch, req.tenant);

// }

    const payroll  = await calcPayrollForUser(
      userId,
      req.tenantId, 
      year,
      month,
      tz 
      // display only
);


    const enrichedPolicies = await enrichPoliciesWithBranchNames(payroll.audit.policies, req.tenantId);

    // ✅ snapshot للموظف وقت الجنريت — مش بيتغير لو بيانات الموظف اتغيرت
    const userSnap = await User.findById(userId)
      
      .select('name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift workTimezone allowedTransitMinutes employmentStartDate employmentHistory branches departments adminScope')
      .populate('branches',    'name')
      .populate('departments', 'name')
      .lean();

    const employeeSnapshot = userSnap ? {
      name:               userSnap.name,
      email:              userSnap.email,
      phone:              userSnap.phone,
      role:               userSnap.role,
      salary:             payroll.baseSalary,
      workStartTime:      userSnap.workStartTime,
      workEndTime:        userSnap.workEndTime,
      workingDaysNames:   userSnap.workingDaysNames,
      workingHoursPerDay: userSnap.workingHoursPerDay,
      requiredWorkingDays:userSnap.requiredWorkingDays,
      isNightShift:       userSnap.isNightShift,
       workTimezone:        userSnap.workTimezone || null,
      allowedTransitMinutes: userSnap.allowedTransitMinutes ?? null,
      employmentStartDate:userSnap.employmentStartDate,
      employmentHistory:  userSnap.employmentHistory,
      branches:           (userSnap.branches || []).map(b => ({ _id: b._id, name: b.name })),
      departments:        (userSnap.departments || []).map(d => ({ _id: d._id, name: d.name })),
      adminScope:         userSnap.adminScope,
    } : null;

    // const payrollData = {
    //   baseSalary: payroll.baseSalary, dailySalary: payroll.dailySalary, hourlySalary: payroll.hourlySalary,
    //   expectedWorkingDays: payroll.expectedWorkingDays, actualWorkingDays: payroll.actualWorkingDays,
    //   deductions: payroll.deductions, overtime: payroll.overtime, bonus: payroll.bonus,
    //   netSalary: payroll.netSalary, details: payroll.details,
    //   policyTimeline: enrichedPolicies, audit: { source: payroll.audit.source },
    //   employeeSnapshot,
    // };

    const payrollData = {
      baseSalary: payroll.baseSalary, dailySalary: payroll.dailySalary, hourlySalary: payroll.hourlySalary,
      expectedWorkingDays: payroll.expectedWorkingDays, actualWorkingDays: payroll.actualWorkingDays,
      deductions: payroll.deductions, overtime: payroll.overtime, bonus: payroll.bonus,
      netSalary: payroll.netSalary,
      // ✅ عند كل generate/regenerate: الرقم بيتصفر ويترجع لناتج النظام الخام،
      // والأدمن لازم يطبّق الـ Manual Adjustment تاني لو حابب (لأن بيانات الحضور ممكن تكون اتغيرت)
      netSalaryBeforeAdjustment: payroll.netSalary,
      manualAdjustment: { amount: 0, reason: null, appliedBy: null, appliedAt: null },
      details: payroll.details,
      policyTimeline: enrichedPolicies,
       audit: { 
        source: payroll.audit.source,
          daily: payroll.audit.daily,

        },
      employeeSnapshot,
    };

    if (existing) {
    //   existing.set({ ...payrollData,
    //     timezone: tenantTz, regeneratedAt: normalizeDay(new Date(), tz),
    //  regeneratedBy: req.user._id });
    existing.set({
  ...payrollData,

  timezone: tenantTz,

  // آخر generate فعلية
  generatedAt: normalizeDay(new Date(), tz),
  generatedBy: req.user._id,

  // optional audit
  regeneratedAt: normalizeDay(new Date(), tz),
  regeneratedBy: req.user._id
});

      await existing.save();
      return res.json({ payrollRun: existing });
    }

    const run = await PayrollRun.create({
      tenantId: req.tenantId, user: userId, period: { year, month },
      ...payrollData, 

      timezone: tenantTz,

      generatedAt: normalizeDay(new Date(), tz),
       generatedBy: req.user._id,
    });

    res.status(201).json({ payrollRun: run });
  } catch (err) {
    console.error('[Payroll] generatePayroll error:', err);
    res.status(500).json({ message: 'Failed to generate payroll' });
  }
};


/* ============================================================
   BULK GENERATE PAYROLL
   ✅ فلتر: year, month, branchId, departmentId
   ✅ pagination من الباك — page + limit
   ✅ skip الموظفين اللي عندهم run موجود (draft أو approved)
   ✅ بيشتغل بـ BULK_BATCH_SIZE parallel
============================================================ */
exports.bulkGeneratePayroll = async    (req, res) => {
     try {
    const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

    if (!year || !month) return res.status(400).json({ message: 'year and month are required' });

    const y = Number(year), m = Number(month);
    if (m < 1 || m > 12) return res.status(400).json({ message: 'Invalid month' });

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit) || 50, 200);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ بنجيب الـ users المناسبين مع pagination
    const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });

    const [users, totalUsers] = await Promise.all([
      User.find(userQuery).select('_id tenantId name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift workTimezone allowedTransitMinutes employmentStartDate employmentHistory branches departments adminScope')
      .populate('branches', 'name')
       .populate('departments', 'name').skip(skip).limit(limitNum).lean(),
      User.countDocuments(userQuery),
       ]);

    if (!users.length) {
      return res.json({
        year: y, month: m,
        pagination: { page: pageNum, limit: limitNum, total: totalUsers, pages: Math.ceil(totalUsers / limitNum) },
        summary: { total: 0, generated: 0, skipped: 0, errors: 0 },
        results: [],
      });
    }

    // ✅ نجيب الـ existing runs للـ batch ده في query واحدة بدل n queries
    const userIds    = users.map(u => u._id);
    const existingRuns = await PayrollRun.find({
      tenantId:       req.tenantId,
      user:           { $in: userIds },
      'period.year':  y,
      'period.month': m,
    }).select('_id user status').lean();

    const existingMap = new Map(existingRuns.map(r => [r.user.toString(), r]));

    const results   = [];
    const toProcess = [];

    // ── classify: skip vs process ──
    for (const user of users) {
      const uid     = user._id.toString();
      const existing = existingMap.get(uid);
      if (existing) {
        results.push({ userId: uid, userName: user.name || '—', status: 'skipped', reason: existing.status === 'approved' ? 'approved' : 'draft_exists', payrollRunId: String(existing._id) });
      } else {
        toProcess.push(user);
      }
    }

// const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// ]);


const tenantTz = req.tenantTimezone;

// 🧠 هات كل الـ branchIds مرة واحدة
// const branchIds = [
//   ...new Set(users.map(u => u.branches?.[0]?.toString()).filter(Boolean))
// ];


const branchIds = [
  ...new Set(
    users
      .map(
        u =>
          (u.branches?.[0]?._id ||
           u.branches?.[0])?.toString()
      )
      .filter(Boolean)
  )
];


const branchDocs = await Branch.find({
  _id: { $in: branchIds }
}).select('timezone').lean();

// const branchTzMap = new Map(
//   branchDocs.map(b => [b._id.toString(), b.timezone])
// );

//const tz = resolveTimezone(branchDoc, tenant);


//const now = normalizeDay(new Date(), tz);

    // ── process in parallel batches ──
    for (let i = 0; i < toProcess.length; i += BULK_BATCH_SIZE) {
      const batch = toProcess.slice(i, i + BULK_BATCH_SIZE);

      const settled = await Promise.allSettled(batch.map(async (user) => {


        //const userBranchId = user.branches?.[0];

// const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   userBranchId ? Branch.findById(userBranchId).select('timezone').lean() : null,
// ]);

//const tz = resolveTimezone(branchDoc, tenant);

const isSingleBranch = user.branches?.length === 1;

// const userBranchId = isSingleBranch
//   ? user.branches[0]?.toString()
//   : null;

  const userBranchId = isSingleBranch
  ? (user.branches[0]?._id || user.branches[0])?.toString()
  : null;

// const tz = userBranchId
//   ? branchTzMap.get(userBranchId) || tenantTz
//   : tenantTz;

// // const userBranchId = user.branches?.[0]?.toString();

// // const tz = branchTzMap.get(userBranchId) || tenantTz;


        const payroll = await calcPayrollForUser(user._id, req.tenantId, y, m,tenantTz 
          //display only
        );
        const enrichedPolicies = await enrichPoliciesWithBranchNames(payroll.audit?.policies || [], req.tenantId);

        const employeeSnapshot = {
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  salary: payroll.baseSalary,
  workStartTime: user.workStartTime,
  workEndTime: user.workEndTime,
  workingDaysNames: user.workingDaysNames,
  workingHoursPerDay: user.workingHoursPerDay,
  requiredWorkingDays: user.requiredWorkingDays,
  isNightShift: user.isNightShift,
  workTimezone: user.workTimezone || null,
  allowedTransitMinutes: user.allowedTransitMinutes ?? null,
  employmentStartDate: user.employmentStartDate,
  employmentHistory: user.employmentHistory,
  branches: (user.branches || []).map(b => ({
    _id: b._id || b,
    name: b.name || null
  })),
 departments: (user.departments || []).map(d => ({
  _id: d._id || d,
  name: d.name || null
})),
  adminScope: user.adminScope,
};

const run = await PayrollRun.create({
          tenantId:            req.tenantId,
          user:                user._id,
          period:              { year: y, month: m },
          baseSalary:          payroll.baseSalary,
          dailySalary:         payroll.dailySalary,
          hourlySalary:        payroll.hourlySalary,
          expectedWorkingDays: payroll.expectedWorkingDays,
          actualWorkingDays:   payroll.actualWorkingDays,
          deductions:          payroll.deductions,
          overtime:            payroll.overtime,
          bonus:               payroll.bonus,
          netSalary:           payroll.netSalary,
          // ✅ نفس منطق generatePayroll تمامًا
          netSalaryBeforeAdjustment: payroll.netSalary,
          manualAdjustment:    { amount: 0, reason: null, appliedBy: null, appliedAt: null },
          details:             payroll.details,
          policyTimeline:      enrichedPolicies,
          audit:               { source: payroll.audit?.source,
           daily: payroll.audit?.daily || [],

           },
            employeeSnapshot,
     timezone: tenantTz,
       generatedAt: normalizeDay(new Date(), tenantTz),
          generatedBy:         req.user._id,
        });

//         const run = await PayrollRun.create({
//           tenantId:            req.tenantId,
//           user:                user._id,
//           period:              { year: y, month: m },
//           baseSalary:          payroll.baseSalary,
//           dailySalary:         payroll.dailySalary,
//           hourlySalary:        payroll.hourlySalary,
//           expectedWorkingDays: payroll.expectedWorkingDays,
//           actualWorkingDays:   payroll.actualWorkingDays,
//           deductions:          payroll.deductions,
//           overtime:            payroll.overtime,
//           bonus:               payroll.bonus,
//           netSalary:           payroll.netSalary,
//           details:             payroll.details,
//           policyTimeline:      enrichedPolicies,
//           audit:               { source: payroll.audit?.source },
//             employeeSnapshot,
//      timezone: tenantTz,
// // generatedAt: normalizeDay(new   Date(), tz),
//        generatedAt: normalizeDay(new Date(), tenantTz),
//          // generatedAt:         now,
//           generatedBy:         req.user._id,
//         });

        return { userId: user._id.toString(), userName: user.name || '—', status: 'generated', payrollRunId: String(run._id), netSalary: run.netSalary };
      }));

      settled.forEach((result, idx) => {
        const currentUser = batch[idx];
const uid = currentUser?._id?.toString();
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({ userId: uid, userName: toProcess[i + idx]?.name || '—', status: 'error', reason: result.reason?.message || 'Unknown error' });
          Log.create({ tenantId: req.tenantId, userId: req.user._id, action: 'bulkGeneratePayroll', status: 'error', reason: result.reason?.message, metadata: { targetUserId: uid, year: y, month: m } }).catch(() => {});
        }
      });
    }

    const summary = {
      total:     users.length,
      generated: results.filter(r => r.status === 'generated').length,
      skipped:   results.filter(r => r.status === 'skipped').length,
      errors:    results.filter(r => r.status === 'error').length,
    };

    // ✅ Log للعملية
    Log.create({ tenantId: req.tenantId, userId: req.user._id,
       action: 'bulkGeneratePayroll', status: 'success', metadata: { year: y, month: m, ...summary } }).catch(() => {});

    return res.json({
      year: y, month: m,
      pagination: { page: pageNum, limit: limitNum, total: totalUsers, pages: Math.ceil(totalUsers / limitNum) },
      summary,
      results,
    });

  } catch (err) {
    console.error('[Payroll] bulkGeneratePayroll error:', err);
    res.status(500).json({ message: 'Failed to bulk generate payroll' });
  }
};


/* ============================================================
   BULK APPROVE PAYROLL
   ✅ فلتر: year, month, branchId, departmentId
   ✅ pagination من الباك
   ✅ بيـ approve draft runs بس — approved بيتـ skip
   ✅ scope-aware
============================================================ */

exports.bulkApprovePayroll = async (req, res) => {
  try {
    const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

    if (!year || !month) {
      return res.status(400).json({ message: 'year and month are required' });
    }

    const y = Number(year), m = Number(month);
    if (m < 1 || m > 12) {
      return res.status(400).json({ message: 'Invalid month' });
    }

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit) || 50, 200);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ نجيب draft payroll runs (generated فقط)
    const baseQuery = {
      tenantId: req.tenantId,
      'period.year': y,
      'period.month': m,
      status: 'draft',
    };

    const [runs, totalRuns] = await Promise.all([
      PayrollRun.find(baseQuery)
        .populate({
          path: 'user',
          select: 'name branches departments',
          populate: [
            { path: 'branches', select: 'name' },
            { path: 'departments', select: 'name' },
          ],
        })
        .skip(skip)
        .limit(limitNum)
        .lean(),

      PayrollRun.countDocuments(baseQuery),
    ]);

    if (!runs.length) {
      return res.json({
        year: y,
        month: m,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalRuns,
          pages: Math.ceil(totalRuns / limitNum),
        },
        summary: { total: 0, approved: 0, skipped: 0 },
        results: [],
      });
    }

    // ✅ فلترة بالـ branch / department (لو موجودين)
    const filteredRuns = runs.filter(run => {
      if (!run.user) return false;

      if (branchId) {
        return run.user.branches?.some(b => String(b._id) === String(branchId));
      }

      if (departmentId) {
        return run.user.departments?.some(d => String(d._id) === String(departmentId));
      }

      return true;
    });

    const runIds = filteredRuns.map(r => r._id);

//     const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// ]);

// const tz = resolveTimezone(branchDoc, tenant);

const tenantTz = req.tenantTimezone;


 let tz = tenantTz;

// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   // tz = branch?.timezone || tenantTz;
//   tz = resolveTimezone(branch, req.tenant);

// }

const now = normalizeDay(new Date(), tz);


    // ✅ approve مرة واحدة
    const updateResult = await PayrollRun.updateMany(
      { _id: { $in: runIds }, tenantId: req.tenantId },
      {
        $set: {
          status: 'approved',
          approvedBy: req.user._id,
          approvedAt: now,
        },
      }
    );

    // ✅ build results
    const results = filteredRuns.map(run => ({
      userId: run.user?._id?.toString(),
      userName: run.user?.name || '—',
      status: 'approved',
      payrollRunId: String(run._id),
    }));

    const summary = {
      // total: runs.length,
      total: filteredRuns.length,
      approved: updateResult.modifiedCount,
      skipped: runs.length - updateResult.modifiedCount,
    };

    // ✅ Log
    Log.create({
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'bulkApprovePayroll',
      status: 'success',
      metadata: { year: y, month: m, branchId, departmentId, ...summary },
    }).catch(() => {});

    return res.json({
      year: y,
      month: m,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalRuns,
        pages: Math.ceil(totalRuns / limitNum),
      },
      summary,
      results,
    });

  } catch (err) {
    console.error('[Payroll] bulkApprovePayroll error:', err);
    res.status(500).json({ message: 'Failed to bulk approve payroll' });
  }
};
/* ============================================================
   APPROVE PAYROLL (single)
============================================================ */

exports.approvePayroll = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ نجيب run خفيف بس للـ scope check
    const run = await PayrollRun.findOne({
      _id: req.params.id,
      tenantId: req.tenantId,
    }).select('user status');

    if (!run) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    if (!await scopeGuard.canAccessUser(req.user, run.user)) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

 const user = await User.findById(run.user).select('branches').lean();

const branchId = user?.branches?.[0];

// const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// ]);

const tenantTz = req.tenantTimezone;

let tz = tenantTz;

// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   // tz = branch?.timezone || tenantTz;
//   tz = resolveTimezone(branch, req.tenant);

// }

//const tz = resolveTimezone(branchDoc, tenant);

    // ✅ approve atomic
    const updated = await PayrollRun.findOneAndUpdate(
      {
        _id: req.params.id,
        tenantId: req.tenantId,
        status: 'draft',
      },
      {
        $set: {
          status: 'approved',
          approvedBy: req.user._id,
approvedAt: normalizeDay(new Date(), tz),
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ message: 'Payroll already approved' });
    }

    return res.json({ payrollRun: updated });

  } catch (err) {
    console.error('[Payroll] approvePayroll error:', err);
    res.status(500).json({ message: 'Failed to approve payroll' });
  }
};

/* ============================================================
   LIST PAYROLL RUNS
============================================================ */
exports.listPayrollRuns = async (req, res) => {
  try {
    const { page = 1, limit = 10, userId, year, month, status, branchId, departmentId } = req.query;
    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit) || 10, 50);
    const skip     = (pageNum - 1) * limitNum;

    const query = { tenantId: req.tenantId };
    if (status) query.status          = status;
    if (year)   query['period.year']  = Number(year);
    if (month)  query['period.month'] = Number(month);

    // ✅ لو في branchId أو departmentId — نجيب الـ userIds المناسبين
    if (branchId || departmentId) {
      const userQuery = await buildUserQuery(req, {
        branchId:     branchId     || undefined,
        departmentId: departmentId || undefined,
        year:  year  ? Number(year)  : undefined,
        month: month ? Number(month) : undefined,
      });
      const filteredUsers = await User.find(userQuery).select('_id').lean();
      const filteredIds   = filteredUsers.map(u => u._id);
      query.user = { $in: filteredIds };
    } else {
      // ✅ scope فقط بدون branch/dept filter
      const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
      if (scopedUserIds) query.user = { $in: scopedUserIds };
    }

    // ✅ لو في userId محدد يـ override كل حاجة
    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });
      const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
      if (!userExists) return res.status(404).json({ message: 'User not found' });
      if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });
      query.user = userId;
    }

    const [runs, total] = await Promise.all([
      PayrollRun.find(query)
        .populate({ path: 'user', select: 'name email branches departments',
          populate: [
            { path: 'branches',    select: 'name' },
            { path: 'departments', select: 'name' },
          ]
        })
        .sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      PayrollRun.countDocuments(query),
    ]);

    res.json({ data: runs, pagination: { page: pageNum, pages: Math.ceil(total / limitNum), total } });
  } catch (err) {
    console.error('[Payroll] listPayrollRuns error:', err);
    res.status(500).json({ message: 'Failed to list payroll runs' });
  }
};


/* ============================================================
   GET PAYROLL RUN BY ID
============================================================ */
exports.getPayrollRunById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

    const run = await PayrollRun.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('generatedBy', 'name email').populate('regeneratedBy', 'name email').populate('approvedBy', 'name email')
      .populate('manualAdjustment.appliedBy', 'name email')
      .populate('user', 'name email phone role adminScope branches departments salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift employmentHistory employmentStartDate');

    if (!run) return res.status(404).json({ message: 'Payroll run not found' });
    if (!await scopeGuard.canAccessUser(req.user, run.user._id)) return res.status(403).json({ message: 'User outside your scope' });

    // ده display فقط للفرونت
    run.timezone = run.timezone || req.tenantTimezone;

    const response = run.toObject();

response.timezone = run.timezone || req.tenantTimezone;

res.json({ payrollRun: response });


    // res.json({ payrollRun: run });
    // console.log(run)
  } catch (err) {
    console.error('[Payroll] getPayrollRunById error:', err);
    res.status(500).json({ message: 'Failed to get payroll run details' });
  }
};


/* ============================================================
   PAYROLL STATS (للـ dashboard)
   ✅ عدد draft / approved لشهر معين مع filter
============================================================ */
exports.getPayrollStats = async (req, res) => {
  try {
    const { year, month, branchId, departmentId } = req.query;
    if (!year || !month) return res.status(400).json({ message: 'year and month are required' });

    const y = Number(year), m = Number(month);
    const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });
    const totalUsers = await User.countDocuments(userQuery);
    const userIds    = await User.find(userQuery).select('_id').lean().then(u => u.map(x => x._id));

    const [draft, approved, notGenerated] = await Promise.all([
      PayrollRun.countDocuments({ tenantId: req.tenantId, user: { $in: userIds }, 'period.year': y, 'period.month': m, status: 'draft' }),
      PayrollRun.countDocuments({ tenantId: req.tenantId, user: { $in: userIds }, 'period.year': y, 'period.month': m, status: 'approved' }),
      Promise.resolve(0), // placeholder — نحسبه بعدين
    ]);

    const generated    = draft + approved;
    const notGenerated_ = totalUsers - generated;

    res.json({
      year: y, month: m,
      totalUsers,
      draft, approved,
      generated,
      notGenerated: Math.max(0, notGenerated_),
      completionRate: totalUsers > 0 ? Math.round((approved / totalUsers) * 100) : 0,
    });
  } catch (err) {
    console.error('[Payroll] getPayrollStats error:', err);
    res.status(500).json({ message: 'Failed to get payroll stats' });
  }
};


/* ============================================================
   UPDATE MANUAL ADJUSTMENT (draft فقط — قبل approve)
   ✅ الأدمن ممنوع يلمس netSalary مباشرة — بس عن طريق الدالة دي
============================================================ */
exports.updateManualAdjustment = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const { amount, reason } = req.body;
    const numericAmount = Number(amount) || 0;

    if (!Number.isFinite(numericAmount)) {
      return res.status(400).json({ message: 'Invalid adjustment amount' });
    }

    if (numericAmount !== 0 && (!reason || !reason.trim())) {
      return res.status(400).json({ message: 'Reason is required for a manual adjustment' });
    }

    const run = await PayrollRun.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!run) return res.status(404).json({ message: 'Payroll not found' });

    if (!await scopeGuard.canAccessUser(req.user, run.user)) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    if (run.status === 'approved') {
      return res.status(400).json({ message: 'Payroll already approved and locked. Adjustments are not allowed.' });
    }

    if (run.netSalaryBeforeAdjustment == null) {
      run.netSalaryBeforeAdjustment = run.netSalary;
    }

    run.manualAdjustment = numericAmount !== 0
      ? { amount: numericAmount, reason: reason.trim(), appliedBy: req.user._id, appliedAt: new Date() }
      : { amount: 0, reason: null, appliedBy: null, appliedAt: null };

    // ✅ الصيغة الوحيدة المسموحة لحساب netSalary النهائي
    run.netSalary = run.netSalaryBeforeAdjustment + numericAmount;

    await run.save();

    // ✅ عشان الفرونت يعرض اسم اللي عمل التعديل فورًا من غير ما يعمل reload
    await run.populate('manualAdjustment.appliedBy', 'name email');

    Log.create({
      tenantId: req.tenantId, userId: req.user._id, action: 'payrollManualAdjustment', status: 'success',
      reason: numericAmount !== 0 ? reason.trim() : 'Adjustment cleared',
      metadata: {
        targetUserId: run.user, payrollRunId: run._id, amount: numericAmount,
        netSalaryBeforeAdjustment: run.netSalaryBeforeAdjustment, finalNetSalary: run.netSalary,
      },
    }).catch(() => {});

    res.json({ payrollRun: run });

  } catch (err) {
    console.error('[Payroll] updateManualAdjustment error:', err);
    res.status(500).json({ message: 'Failed to update manual adjustment' });
  }
};
