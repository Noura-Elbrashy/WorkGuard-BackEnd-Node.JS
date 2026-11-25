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

const { attachUserAvatars } = require('../services/profilePicture.service');



const {
  refreshDraftRunAdvances, findAdvanceMismatches, applyAdvancesForRuns,
  refreshCarryTargets, REFRESH_SELECT,
} = require('../helpers/payroll/salaryAdvanceCore');

const AdvanceNotification = require('../helpers/../services/notifications/advances/salaryAdvanceNotification.service');

const { buildPayrollRunDoc } = require('../helpers/payroll/buildPayrollRunDoc');

const { loadAllowanceContext } = require('../helpers/allowances/allowanceContext');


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

   /*============================================================ */

// أي قسط ما اتثبّتش بعد approve = لازم مراجعة (بيتسجل بـ requiresAttention)
const logAdvanceIssues = (req, issues, ctx) => {
  if (!issues?.length) return;
  console.error('[Payroll] advance installments not fully recorded:', ctx, issues);
  Log.create({
    tenantId: req.tenantId,
    userId:   req.user._id,
    action:   'salaryAdvanceApplyIssue',
    status:   'error',
    requiresAttention: true,
    reason:   'Payroll approved but some advance installments were not recorded',
    metadata: { ...ctx, issues },
  }).catch(() => {});
};




/* ============================================================
   راتب معتمد → نعرض الـ run المحفوظ بنفس شكل ناتج calcPayrollForUser
   (الفرونت اللي بيقرا `payroll` يفضل شغال من غير تغيير)
============================================================ */
const payrollShapeFromRun = (run) => ({
  period:       run.period,
  userId:       run.user,
  baseSalary:   run.baseSalary,
  dailySalary:  run.dailySalary,
  hourlySalary: run.hourlySalary,
  expectedWorkingDays: run.expectedWorkingDays,
  actualWorkingDays:   run.actualWorkingDays,
  deductions: run.deductions,
  overtime:   run.overtime,
  bonus:      run.bonus,
  advances:   run.advances || { total: 0, breakdown: [] },
  allowances: run.allowances || { total: 0, breakdown: [] },

  netSalary:  run.netSalary, // النهائي (شامل أي Manual Adjustment)
  netSalaryBeforeAdjustment: run.netSalaryBeforeAdjustment ?? run.netSalary,
  manualAdjustment: run.manualAdjustment || null,
  details: run.details,
  audit: {
    daily: run.audit?.daily || [],
    // runs اللي بيعملها الكونترولر بتخزّن السياسات في policyTimeline (متعوّضة بأسماء الفروع)
    policies: (run.audit?.policies?.length ? run.audit.policies : run.policyTimeline) || [],
    source: run.audit?.source || null,
  },
  status:      run.status,
  approvedAt:  run.approvedAt  || null,
  generatedAt: run.generatedAt || null,
});



class ApplyAbort extends Error {
  constructor(issues) {
    super('Advance installments could not be recorded');
    this.issues = issues;
  }
}

/* ============================================================
   approve run واحد داخل transaction
   بيرجّع واحد من:
     { status: 'approved',     run, carryTargets }
     { status: 'not_found' }
     { status: 'not_draft' }
     { status: 'mismatch',     run }        ← السلف اتغيرت؛ مفيش كتابة اتعملت
     { status: 'apply_failed', issues }     ← الـ transaction اتلغت؛ الـ run لسه draft
============================================================ */
async function approveRunInTransaction({ tenantId, runId, actorId }) {
  const session = await mongoose.startSession();
  let outcome = null;

  try {
    await session.withTransaction(async () => {
      outcome = null; // withTransaction ممكن يعيد الـ callback

      const run = await PayrollRun.findOne({ _id: runId, tenantId })
        .select(REFRESH_SELECT)
        .session(session)
        .lean();

      if (!run)                  { outcome = { status: 'not_found' }; return; }
      if (run.status !== 'draft'){ outcome = { status: 'not_draft' }; return; }

      const mismatched = await findAdvanceMismatches({ tenantId, runs: [run], session });
      if (mismatched.size)       { outcome = { status: 'mismatch', run }; return; }

      const updated = await PayrollRun.findOneAndUpdate(
        { _id: runId, tenantId, status: 'draft' },
        { $set: { status: 'approved', approvedBy: actorId, approvedAt: new Date() } },
        { new: true, session }
      ).lean();

      if (!updated) { outcome = { status: 'not_draft' }; return; }

      const applied = await applyAdvancesForRuns({ tenantId, runs: [updated], session });
      if (applied.issues.length) throw new ApplyAbort(applied.issues);

      outcome = { status: 'approved', run: updated, carryTargets: applied.carryTargets };
    });

    return outcome;
  } catch (err) {
    if (err instanceof ApplyAbort) return { status: 'apply_failed', issues: err.issues };
    throw err;
  } finally {
    await session.endSession();
  }
}

/* ============================================================
   PREVIEW PAYROLL
============================================================ */
// exports.previewPayroll = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;
// //     const user = await User.findById(userId).select('branches').lean();

// // const branchId = user?.branches?.[0];

//     if (!userId || !year || !month) return res.status(400).json({ message: 'Missing parameters' });
//     if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });

//     const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
//     if (!userExists) return res.status(404).json({ message: 'User not found' });

// //workforce Participation
// const targetUser = await User.findOne({ _id: userId, tenantId: req.tenantId })
//   .select('workforceParticipation').lean();
// if (targetUser?.workforceParticipation === 'VIEW_CONTROL') {
//   return res.status(400).json({ message: 'This user does not participate in payroll calculations' });
// }

//     if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

// // //     const payroll = await calcPayrollForUser(userId, req.tenantId, year, month);
// // //     const [tenant, branchDoc] = await Promise.all([
// // //   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,

  
// // //   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// // // ]);

// // // const tz = resolveTimezone(branchDoc, tenant);

// // // const tenantTz = req.tenantTimezone;

// // const user = await User.findById(userId).select('branches').lean();

// // const isSingleBranch = user?.branches?.length === 1;
// // const branchId = isSingleBranch ? user.branches[0] : null;



// // // let tz = tenantTz;


// // if (branchId) {
// //   const branch = await Branch.findById(branchId).select('timezone').lean();
// //   //tz = branch?.timezone || tenantTz;
// //   tz = resolveTimezone(branch, req.tenant);

// // }

//   let tz = req.tenantTimezone;

//   const payroll = await calcPayrollForUser(
//     userId,
//     req.tenantId,
//     year,
//     month,
//     tz // display only
// );

//   payroll.meta = {
//   generatedAt: new Date(),
//   preview: true
//   };

//     payroll.audit.policies = await enrichPoliciesWithBranchNames(payroll.audit.policies, req.tenantId);

//     res.json({ preview: true, payroll ,
//         meta: {
//     timezone: req.tenantTimezone
//   }
//     });
    
//   } catch (err) {
//     console.error('[Payroll] previewPayroll error:', err);
//     res.status(500).json({ message: 'Failed to calculate payroll preview' });
//   }
// };


exports.previewPayroll = async (req, res) => {
  try {
    const { userId, year, month } = req.query;

    if (!userId || !year || !month) return res.status(400).json({ message: 'Missing parameters' });
    if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid userId' });

    const y = Number(year), m = Number(month);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12)
      return res.status(400).json({ message: 'Invalid year or month' });

    const targetUser = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('workforceParticipation').lean();
    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    if (targetUser.workforceParticipation === 'VIEW_CONTROL') {
      return res.status(400).json({ message: 'This user does not participate in payroll calculations' });
    }

    if (!await scopeGuard.canAccessUser(req.user, userId)) return res.status(403).json({ message: 'User outside your scope' });

    const approvedRun = await PayrollRun.findOne({
      tenantId: req.tenantId, user: userId,
      'period.year': y, 'period.month': m, status: 'approved',
    }).lean();

    if (approvedRun) {
      return res.json({
        preview: false,
        locked: true,
        payrollRunId: approvedRun._id,
        approvedAt: approvedRun.approvedAt || null,
        payroll: payrollShapeFromRun(approvedRun),
        meta: { timezone: approvedRun.timezone || req.tenantTimezone },
      });
    }

    const tz = req.tenantTimezone;

    const payroll = await calcPayrollForUser(userId, req.tenantId, y, m, tz /* display only */);

    payroll.meta = { generatedAt: new Date(), preview: true };

    payroll.audit.policies = await enrichPoliciesWithBranchNames(payroll.audit.policies, req.tenantId);

    res.json({ preview: true, locked: false, payroll, meta: { timezone: req.tenantTimezone } });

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
//     const userSnap = await User.findById(userId)
      
//       .select('name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift workTimezone allowedTransitMinutes employmentStartDate employmentHistory branches departments adminScope')
//       .populate('branches',    'name')
//       .populate('departments', 'name')
//       .lean();

//     const employeeSnapshot = userSnap ? {
//       name:               userSnap.name,
//       email:              userSnap.email,
//       phone:              userSnap.phone,
//       role:               userSnap.role,
//       salary:             payroll.baseSalary,
//       workStartTime:      userSnap.workStartTime,
//       workEndTime:        userSnap.workEndTime,
//       workingDaysNames:   userSnap.workingDaysNames,
//       workingHoursPerDay: userSnap.workingHoursPerDay,
//       requiredWorkingDays:userSnap.requiredWorkingDays,
//       isNightShift:       userSnap.isNightShift,
//        workTimezone:        userSnap.workTimezone || null,
//       allowedTransitMinutes: userSnap.allowedTransitMinutes ?? null,
//       employmentStartDate:userSnap.employmentStartDate,
//       employmentHistory:  userSnap.employmentHistory,
//       branches:           (userSnap.branches || []).map(b => ({ _id: b._id, name: b.name })),
//       departments:        (userSnap.departments || []).map(d => ({ _id: d._id, name: d.name })),
//       adminScope:         userSnap.adminScope,
//     } : null;

   

//     const payrollData = {
//       baseSalary: payroll.baseSalary, dailySalary: payroll.dailySalary, hourlySalary: payroll.hourlySalary,
//       expectedWorkingDays: payroll.expectedWorkingDays, actualWorkingDays: payroll.actualWorkingDays,
//       deductions: payroll.deductions, overtime: payroll.overtime,
//        bonus: payroll.bonus,
//        advances: payroll.advances,
//       netSalary: payroll.netSalary,
//       // ✅ عند كل generate/regenerate: الرقم بيتصفر ويترجع لناتج النظام الخام،
//       // والأدمن لازم يطبّق الـ Manual Adjustment تاني لو حابب (لأن بيانات الحضور ممكن تكون اتغيرت)
//       netSalaryBeforeAdjustment: payroll.netSalary,
//       manualAdjustment: { amount: 0, reason: null, appliedBy: null, appliedAt: null },
//       details: payroll.details,
//       policyTimeline: enrichedPolicies,
//        audit: { 
//         source: payroll.audit.source,
//           daily: payroll.audit.daily,

//         },
//       employeeSnapshot,
//     };

//     if (existing) {
//     //   existing.set({ ...payrollData,
//     //     timezone: tenantTz, regeneratedAt: normalizeDay(new Date(), tz),
//     //  regeneratedBy: req.user._id });
//     existing.set({
//   ...payrollData,

//   timezone: tenantTz,

//   // آخر generate فعلية
//   generatedAt: normalizeDay(new Date(), tz),
//   generatedBy: req.user._id,

//   // optional audit
//   regeneratedAt: normalizeDay(new Date(), tz),
//   regeneratedBy: req.user._id
// });

//       await existing.save();
//       return res.json({ payrollRun: existing });
//     }

//     const run = await PayrollRun.create({
//       tenantId: req.tenantId, user: userId, period: { year, month },
//       ...payrollData, 

//       timezone: tenantTz,

//       generatedAt: normalizeDay(new Date(), tz),
//        generatedBy: req.user._id,
//     });

//     res.status(201).json({ payrollRun: run });
    

const userSnap = await User.findById(userId)
  .select('name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift workTimezone allowedTransitMinutes employmentStartDate employmentHistory branches departments adminScope')
  .populate('branches', 'name').populate('departments', 'name').lean();

const doc = buildPayrollRunDoc({
  tenantId: req.tenantId, userId, year, month,
  payroll, user: userSnap, policies: enrichedPolicies,
  timezone: tenantTz, generatedAt: new Date(), generatedBy: req.user._id,
});

if (existing) {
  existing.set({ ...doc, regeneratedAt: new Date(), regeneratedBy: req.user._id });
  await existing.save();
  return res.json({ payrollRun: existing });
}
const run = await PayrollRun.create(doc);
return res.status(201).json({ payrollRun: run });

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
exports.bulkGeneratePayroll = async (req, res) => {
  try {
    const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

    if (!year || !month)
      return res.status(400).json({ message: 'year and month are required' });

    const y = Number(year), m = Number(month);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12)
      return res.status(400).json({ message: 'Invalid year or month' });

    const pageNum  = Math.max(Number(page) || 1, 1);
    const limitNum = Math.min(Number(limit) || 50, 200);
    const skip     = (pageNum - 1) * limitNum;

    // ✅ tenant + branch/dept + workforce + scope
    const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });

    // ✅ استثني اللي عندهم run (draft أو approved) في الـ query نفسها
    // → pagination.total = عدد الموظفين اللي لسه محتاجين generate فعلًا
    const existingRunUsers = await PayrollRun.find({
      tenantId: req.tenantId,
      'period.year': y,
      'period.month': m,
    }).select('user').lean();

    if (existingRunUsers.length) {
      userQuery._id = {
        ...(userQuery._id || {}),               // يحافظ على $in بتاع الـ scope لو موجود
        $nin: existingRunUsers.map(r => r.user),
      };
    }

    const [users, totalUsers] = await Promise.all([
      User.find(userQuery)
        .select('_id tenantId name email phone role salary workStartTime workEndTime workingDaysNames workingHoursPerDay requiredWorkingDays isNightShift workTimezone allowedTransitMinutes employmentStartDate employmentHistory branches departments adminScope')
        .populate('branches', 'name')
        .populate('departments', 'name')
        .sort({ _id: 1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      User.countDocuments(userQuery),
    ]);

    const pagination = {
      page: pageNum, limit: limitNum, total: totalUsers,
      pages: Math.ceil(totalUsers / limitNum),
    };

    if (!users.length) {
      return res.json({
        year: y, month: m, pagination,
        summary: { total: 0, generated: 0, skipped: 0, errors: 0 },
        results: [],
      });
    }

    // ✅ حماية من race: run اتعمل بين الاستعلام الأول وهنا
    const existingRuns = await PayrollRun.find({
      tenantId: req.tenantId,
      user: { $in: users.map(u => u._id) },
      'period.year': y,
      'period.month': m,
    }).select('_id user status').lean();

    const existingMap = new Map(existingRuns.map(r => [r.user.toString(), r]));

    const results   = [];
    const toProcess = [];

    for (const user of users) {
      const uid      = user._id.toString();
      const existing = existingMap.get(uid);
      if (existing) {
        results.push({
          userId: uid, userName: user.name || '—', status: 'skipped',
          reason: existing.status === 'approved' ? 'approved' : 'draft_exists',
          payrollRunId: String(existing._id),
        });
      } else {
        toProcess.push(user);
      }
    }

    // display only — الحسابات بتستخدم workTimezone جوه calcPayrollForUser
    const tenantTz = req.tenantTimezone;

    const allowanceCtx = toProcess.length
  ? await loadAllowanceContext({ tenantId: req.tenantId, year: y, month: m })
  : null;


  let calcCtx = {};
if (toProcess.length) {
  const [tenantDoc, branchRows] = await Promise.all([
    Tenant.findById(req.tenantId).select('timezone').lean(),
    Branch.find({ tenantId: req.tenantId }).select('_id name timezone').lean(),
  ]);
  calcCtx = { tenant: tenantDoc, branchesById: new Map(branchRows.map(b => [String(b._id), b])) };
}

    // ── process in parallel batches ──
    for (let i = 0; i < toProcess.length; i += BULK_BATCH_SIZE) {
      const batch = toProcess.slice(i, i + BULK_BATCH_SIZE);

      const settled = await Promise.allSettled(batch.map(async (user) => {
        // const payroll = await calcPayrollForUser(user._id, req.tenantId, y, m, tenantTz);
        // const enrichedPolicies = await enrichPoliciesWithBranchNames(
        //   payroll.audit?.policies || [], req.tenantId
        // );

        const payroll = await calcPayrollForUser(user._id, req.tenantId, y, m, tenantTz, { allowanceCtx, ...calcCtx });
const enrichedPolicies = await enrichPoliciesWithBranchNames(payroll.audit?.policies || [], req.tenantId);
const run = await PayrollRun.create(buildPayrollRunDoc({
  tenantId: req.tenantId, userId: user._id, year: y, month: m,
  payroll, user, policies: enrichedPolicies,
  timezone: tenantTz, generatedBy: req.user._id,
}));

        // const employeeSnapshot = {
        //   name: user.name,
        //   email: user.email,
        //   phone: user.phone,
        //   role: user.role,
        //   salary: payroll.baseSalary,
        //   workStartTime: user.workStartTime,
        //   workEndTime: user.workEndTime,
        //   workingDaysNames: user.workingDaysNames,
        //   workingHoursPerDay: user.workingHoursPerDay,
        //   requiredWorkingDays: user.requiredWorkingDays,
        //   isNightShift: user.isNightShift,
        //   workTimezone: user.workTimezone || null,
        //   allowedTransitMinutes: user.allowedTransitMinutes ?? null,
        //   employmentStartDate: user.employmentStartDate,
        //   employmentHistory: user.employmentHistory,
        //   branches: (user.branches || []).map(b => ({
        //     _id: b._id || b,
        //     name: b.name || null,
        //   })),
        //   departments: (user.departments || []).map(d => ({
        //     _id: d._id || d,
        //     name: d.name || null,
        //   })),
        //   adminScope: user.adminScope,
        // };

        // const run = await PayrollRun.create({
        //   tenantId:            req.tenantId,
        //   user:                user._id,
        //   period:              { year: y, month: m },
        //   baseSalary:          payroll.baseSalary,
        //   dailySalary:         payroll.dailySalary,
        //   hourlySalary:        payroll.hourlySalary,
        //   expectedWorkingDays: payroll.expectedWorkingDays,
        //   actualWorkingDays:   payroll.actualWorkingDays,
        //   deductions:          payroll.deductions,
        //   overtime:            payroll.overtime,
        //   bonus:               payroll.bonus,
        //   advances: payroll.advances,
        //   netSalary:           payroll.netSalary,
        //   netSalaryBeforeAdjustment: payroll.netSalary,
        //   manualAdjustment:    { amount: 0, reason: null, appliedBy: null, appliedAt: null },
        //   details:             payroll.details,
        //   policyTimeline:      enrichedPolicies,
        //   audit: {
        //     source: payroll.audit?.source,
        //     daily:  payroll.audit?.daily || [],
        //   },
        //   employeeSnapshot,
        //   timezone:    tenantTz,
        //   generatedAt: new Date(),
        //   generatedBy: req.user._id,
        // });

        return {
          userId: user._id.toString(),
          userName: user.name || '—',
          status: 'generated',
          payrollRunId: String(run._id),
          netSalary: run.netSalary,
        };
      }));

      settled.forEach((result, idx) => {
        const currentUser = batch[idx];
        const uid = currentUser?._id?.toString();

        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          results.push({
            userId: uid,
            userName: currentUser?.name || '—',
            status: 'error',
            reason: result.reason?.message || 'Unknown error',
          });
          Log.create({
            tenantId: req.tenantId, userId: req.user._id,
            action: 'bulkGeneratePayroll', status: 'error',
            reason: result.reason?.message,
            metadata: { targetUserId: uid, year: y, month: m },
          }).catch(() => {});
        }
      });
    }

    const summary = {
      total:     users.length,
      generated: results.filter(r => r.status === 'generated').length,
      skipped:   results.filter(r => r.status === 'skipped').length,
      errors:    results.filter(r => r.status === 'error').length,
    };

    Log.create({
      tenantId: req.tenantId, userId: req.user._id,
      action: 'bulkGeneratePayroll', status: 'success',
      metadata: { year: y, month: m, ...summary },
    }).catch(() => {});

    return res.json({ year: y, month: m, pagination, summary, results });

  } catch (err) {
    console.error('[Payroll] bulkGeneratePayroll error:', err);
    res.status(500).json({ message: 'Failed to bulk generate payroll' });
  }
};




/* ============================================================
   BULK APPROVE PAYROLL
   ✅ فلتر: year, month, branchId, departmentId + scope (قبل الـ pagination)
   ✅ بيعتمد draft فقط
   ✅ run سلفه اتغيرت → بيتحدّث تلقائيًا (السلف بس) ويتعمل له skipped بسبب advances_refreshed.
      الأدمن يشوف الرقم الجديد، وأي Continue/استدعاء تاني بيعتمده.
   ✅ بعد القلب: بنقرأ الـ runs اللي اتعتمدت في الاستدعاء ده بالظبط ونثبّت أقساطها
============================================================ */

/* ============================================================
   BULK APPROVE PAYROLL
   ✅ فلتر: year, month, branchId, departmentId + scope (قبل الـ pagination)
   ✅ كل run في transaction مستقل (فشل run واحد ما بيعطّلش الباقي)
   ✅ run سلفه اتغيرت → بيتحدّث (السلف بس) ويتعمل له skipped: advances_refreshed
   ✅ run فشل تثبيت قسطه → skipped: advance_apply_failed (لسه draft، مفيش حاجة اتغيرت)
============================================================ */
const BULK_APPROVE_CONCURRENCY = 5;

exports.bulkApprovePayroll = async (req, res) => {
  try {
    const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

    if (!year || !month)
      return res.status(400).json({ message: 'year and month are required' });

    const y = Number(year), m = Number(month);
    if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12)
      return res.status(400).json({ message: 'Invalid year or month' });

    const pageNum  = Math.max(Number(page) || 1, 1);
    const limitNum = Math.min(Number(limit) || 50, 200);
    const skip     = (pageNum - 1) * limitNum;

    const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });
    const eligibleUsers = await User.find(userQuery).select('_id').lean();
    const eligibleIds   = eligibleUsers.map(u => u._id);

    const baseQuery = {
      tenantId: req.tenantId,
      user: { $in: eligibleIds },
      'period.year': y,
      'period.month': m,
      status: 'draft',
    };

    const [runs, totalRuns] = await Promise.all([
      PayrollRun.find(baseQuery)
        .select('_id user')
        .populate('user', 'name')
        .sort({ _id: 1 })
        .skip(skip).limit(limitNum)
        .lean(),
      PayrollRun.countDocuments(baseQuery),
    ]);

    const pagination = {
      page: pageNum, limit: limitNum, total: totalRuns,
      pages: Math.ceil(totalRuns / limitNum),
    };

    if (!runs.length) {
      return res.json({
        year: y, month: m, pagination,
        summary: { total: 0, approved: 0, skipped: 0 },
        results: [],
      });
    }

    const results = [];
    const allIssues = [];
    const carryTargets = [];

    const processRun = async (run) => {
      const base = {
        userId: run.user?._id?.toString(),
        userName: run.user?.name || '—',
        payrollRunId: String(run._id),
      };

      if (!run.user) return { ...base, status: 'skipped', reason: 'user_missing' };

      try {
        const out = await approveRunInTransaction({
          tenantId: req.tenantId, runId: run._id, actorId: req.user._id,
        });

        if (out.status === 'approved') {
          carryTargets.push(...out.carryTargets);
          approvedRuns.push(out.run);

          return { ...base, status: 'approved' };
        }

        if (out.status === 'mismatch') {
          const refreshed = await refreshDraftRunAdvances({ tenantId: req.tenantId, run: out.run });
          return {
            ...base, status: 'skipped',
            reason: refreshed === 'refreshed' ? 'advances_refreshed' : 'advances_changed',
          };
        }

        if (out.status === 'apply_failed') {
          allIssues.push(...out.issues);
          return { ...base, status: 'skipped', reason: 'advance_apply_failed' };
        }

        return { ...base, status: 'skipped', reason: out.status }; // not_found / not_draft
      } catch (err) {
        console.error('[Payroll] bulk approve run failed:', run._id, err.message);
        return { ...base, status: 'error', reason: err.message };
      }
    };


    const approvedRuns = [];


    for (let i = 0; i < runs.length; i += BULK_APPROVE_CONCURRENCY) {
      const chunk = runs.slice(i, i + BULK_APPROVE_CONCURRENCY);
      results.push(...await Promise.all(chunk.map(processRun)));
    }

    logAdvanceIssues(req, allIssues, { year: y, month: m, bulk: true });
    refreshCarryTargets({ tenantId: req.tenantId, targets: carryTargets }); // fire-and-forget

    //Advance Notification
    Promise.resolve()
  .then(() => AdvanceNotification.sendInstallmentsDeducted({ tenantId: req.tenantId, runs: approvedRuns }))
  .catch(err => console.error('[Payroll] advance notification failed:', err.message));


    const approved = results.filter(r => r.status === 'approved').length;
    const summary = {
      total: runs.length,
      approved,
      skipped: results.filter(r => r.status === 'skipped').length,
      errors:  results.filter(r => r.status === 'error').length,
    };

    Log.create({
      tenantId: req.tenantId, userId: req.user._id,
      action: 'bulkApprovePayroll', status: 'success',
      metadata: { year: y, month: m, branchId, departmentId, ...summary },
    }).catch(() => {});

    return res.json({ year: y, month: m, pagination, summary, results });

  } catch (err) {
    console.error('[Payroll] bulkApprovePayroll error:', err);
    res.status(500).json({ message: 'Failed to bulk approve payroll' });
  }
};

// exports.bulkApprovePayroll = async (req, res) => {
//   try {
//     const { year, month, branchId, departmentId, page = 1, limit = 50 } = req.body;

//     if (!year || !month)
//       return res.status(400).json({ message: 'year and month are required' });

//     const y = Number(year), m = Number(month);
//     if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12)
//       return res.status(400).json({ message: 'Invalid year or month' });

//     const pageNum  = Math.max(Number(page) || 1, 1);
//     const limitNum = Math.min(Number(limit) || 50, 200);
//     const skip     = (pageNum - 1) * limitNum;

//     const userQuery = await buildUserQuery(req, { branchId, departmentId, year: y, month: m });
//     const eligibleUsers = await User.find(userQuery).select('_id').lean();
//     const eligibleIds   = eligibleUsers.map(u => u._id);

//     const baseQuery = {
//       tenantId: req.tenantId,
//       user: { $in: eligibleIds },
//       'period.year': y,
//       'period.month': m,
//       status: 'draft',
//     };

//     const [runs, totalRuns] = await Promise.all([
//       PayrollRun.find(baseQuery)
//         .select('_id user period advances')
//         .populate('user', 'name')
//         .sort({ _id: 1 })
//         .skip(skip).limit(limitNum)
//         .lean(),
//       PayrollRun.countDocuments(baseQuery),
//     ]);

//     const pagination = {
//       page: pageNum, limit: limitNum, total: totalRuns,
//       pages: Math.ceil(totalRuns / limitNum),
//     };

//     if (!runs.length) {
//       return res.json({
//         year: y, month: m, pagination,
//         summary: { total: 0, approved: 0, skipped: 0 },
//         results: [],
//       });
//     }

//     // 1) فحص السلف
//     const mismatched = await findAdvanceMismatches({
//       tenantId: req.tenantId,
//       runs: runs
//         .filter(r => r.user)
//         .map(r => ({ _id: r._id, user: r.user._id, period: r.period, advances: r.advances })),
//     });

//     const approvable = runs.filter(r => r.user && !mismatched.has(String(r._id)));

//     // 2) قلب الحالة (status: 'draft' → مفيش إعادة اعتماد)
//     const now = new Date();
//     let modifiedCount = 0;
//     let issues = [];

//     if (approvable.length) {
//       const approvableIds = approvable.map(r => r._id);

//       const updateResult = await PayrollRun.updateMany(
//         { _id: { $in: approvableIds }, tenantId: req.tenantId, status: 'draft' },
//         { $set: { status: 'approved', approvedBy: req.user._id, approvedAt: now } }
//       );
//       modifiedCount = updateResult.modifiedCount;

//       // 3) تثبيت الأقساط للـ runs اللي اتعتمدت في الاستدعاء ده بالظبط (approvedAt = now)
//       const approvedRuns = await PayrollRun.find({
//         _id: { $in: approvableIds }, tenantId: req.tenantId, status: 'approved', approvedAt: now,
//       }).select('_id user advances').lean();

//       ({ issues } = await applyAdvancesForRuns({ tenantId: req.tenantId, runs: approvedRuns }));
//       logAdvanceIssues(req, issues, { year: y, month: m, bulk: true });
//     }

//     const summary = {
//       total: runs.length,
//       approved: modifiedCount,
//       skipped: runs.length - modifiedCount,
//     };

//     const results = runs.map(run => {
//       const isMismatch = mismatched.has(String(run._id));
//       return {
//         userId: run.user?._id?.toString(),
//         userName: run.user?.name || '—',
//         status: isMismatch ? 'skipped' : 'approved',
//         ...(isMismatch && { reason: 'advances_changed' }),
//         payrollRunId: String(run._id),
//       };
//     });

//     Log.create({
//       tenantId: req.tenantId, userId: req.user._id,
//       action: 'bulkApprovePayroll', status: 'success',
//       metadata: { year: y, month: m, branchId, departmentId, ...summary },
//     }).catch(() => {});

//     return res.json({
//       year: y, month: m, pagination, summary, results,
//       ...(issues.length && {
//         warnings: { advances: 'Some advance installments could not be recorded. Please review.' },
//       }),
//     });

//   } catch (err) {
//     console.error('[Payroll] bulkApprovePayroll error:', err);
//     res.status(500).json({ message: 'Failed to bulk approve payroll' });
//   }
// };

/* ============================================================
   APPROVE PAYROLL (single)
============================================================ */



exports.approvePayroll = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // scope check قبل ما نفتح transaction
    const light = await PayrollRun.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .select('user status').lean();

    if (!light) return res.status(404).json({ message: 'Payroll not found' });

    if (!await scopeGuard.canAccessUser(req.user, light.user)) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const out = await approveRunInTransaction({
      tenantId: req.tenantId, runId: req.params.id, actorId: req.user._id,
    });

    switch (out.status) {
      case 'not_found':
        return res.status(404).json({ message: 'Payroll not found' });

      case 'not_draft':
        return res.status(400).json({ message: 'Payroll already approved' });

      case 'mismatch': {
        // السلف اتغيرت بعد الـ generate → نحدّثها في الـ draft والأدمن يراجع الرقم الجديد
        const refreshed = await refreshDraftRunAdvances({ tenantId: req.tenantId, run: out.run });
        return res.status(409).json({
          code: refreshed === 'refreshed' ? 'ADVANCES_REFRESHED' : 'ADVANCES_CHANGED',
          message: refreshed === 'refreshed'
            ? 'Advance deductions changed and were refreshed in this payroll. Please review the new net salary and approve again.'
            : 'Advance deductions changed. Please reload the payroll and try again.',
        });
      }

      case 'apply_failed':
        logAdvanceIssues(req, out.issues, { payrollRunId: req.params.id });
        return res.status(409).json({
          code: 'ADVANCES_APPLY_FAILED',
          message: 'Payroll was NOT approved because an advance installment could not be recorded. Nothing was changed. Please review the advances and try again.',
        });

      default: // approved
        refreshCarryTargets({ tenantId: req.tenantId, targets: out.carryTargets }); // fire-and-forget
       
        //Advance Notification
// AdvanceNotification.sendInstallmentsDeducted({ tenantId: req.tenantId, runs: [out.run] });


Promise.resolve()
  .then(() => AdvanceNotification.sendInstallmentsDeducted({ tenantId: req.tenantId, runs: [out.run]}))
  .catch(err => console.error('[Payroll] advance notification failed:', err.message));

        return res.json({ payrollRun: out.run });
    }

  } catch (err) {
    console.error('[Payroll] approvePayroll error:', err);
    res.status(500).json({ message: 'Failed to approve payroll' });
  }
};


// exports.approvePayroll = async (req, res) => {
//   try {
//     if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const run = await PayrollRun.findOne({ _id: req.params.id, tenantId: req.tenantId })
//       .select('user status period advances')
//       .lean();

//     if (!run) return res.status(404).json({ message: 'Payroll not found' });

//     if (!await scopeGuard.canAccessUser(req.user, run.user)) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     if (run.status !== 'draft') {
//       return res.status(400).json({ message: 'Payroll already approved' });
//     }

//     const mismatched = await findAdvanceMismatches({ tenantId: req.tenantId, runs: [run] });
//     if (mismatched.size) {
//       return res.status(409).json({
//         code: 'ADVANCES_CHANGED',
//         message: 'Advance deductions changed since this payroll was generated. Regenerate the payroll before approving.',
//       });
//     }

//     // ✅ approve atomic — الوقت الفعلي (instant)، الفرونت يعرضه بالتايم زون
//     const updated = await PayrollRun.findOneAndUpdate(
//       { _id: req.params.id, tenantId: req.tenantId, status: 'draft' },
//       { $set: { status: 'approved', approvedBy: req.user._id, approvedAt: new Date() } },
//       { new: true }
//     ).lean();

//     if (!updated) {
//       return res.status(400).json({ message: 'Payroll already approved' });
//     }

//     const { issues } = await applyAdvancesForRuns({ tenantId: req.tenantId, runs: [updated] });
//     logAdvanceIssues(req, issues, { payrollRunId: String(updated._id) });

//     return res.json({
//       payrollRun: updated,
//       ...(issues.length && {
//         warnings: { advances: 'Some advance installments could not be recorded. Please review.' },
//       }),
//     });

//   } catch (err) {
//     console.error('[Payroll] approvePayroll error:', err);
//     res.status(500).json({ message: 'Failed to approve payroll' });
//   }
// };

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
        .select('user period status baseSalary deductions.total overtime.total bonus.total advances.total allowances.total netSalary manualAdjustment.amount manualAdjustment.reason policyTimeline.policyId policyTimeline.version approvedAt generatedAt timezone')

        .populate({ path: 'user', select: 'name email branches departments',
          populate: [
            { path: 'branches',    select: 'name' },
            { path: 'departments', select: 'name' },
          ]
        })
        .sort({ createdAt: -1 }).skip(skip).limit(limitNum)
        .lean(),
      PayrollRun.countDocuments(query),
    ]);

    const data = await attachUserAvatars(runs, { tenantId: req.tenantId });
 

    res.json({ data, pagination: { page: pageNum, pages: Math.ceil(total / limitNum), total } });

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
       const response = run.toObject();
    response.timezone = run.timezone || req.tenantTimezone;

    const [payrollRun] = await attachUserAvatars([response], {
      tenantId: req.tenantId,
      sizes: ['lg'],            // صفحة التفاصيل بتعرض صورة واحدة كبيرة بس
    });

    res.json({ payrollRun });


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
    // const totalUsers = await User.countDocuments(userQuery);
    // const userIds    = await User.find(userQuery).select('_id').lean().then(u => u.map(x => x._id));
const userIds = await User.find(userQuery).select('_id').lean().then(u => u.map(x => x._id));
const totalUsers = userIds.length;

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
