
//=========================================================================================================================================================------------------------------------------
/* ============================================================
   controllers/userController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

   
const mongoose  = require('mongoose');
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const Branch = require('../models/Branch');
const Attendance             = require('../models/Attendance');
const User                   = require('../models/User');
const Feedback = require('../models/Feedback');
const Device = require('../models/Device');

const Log                    = require('../models/Log');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const UserLeaveYear          = require('../models/UserLeaveYear');
const Tenant = require('../models/Tenant');
const PayrollRun = require('../models/PayrollRun');

const SubscriptionService = require('../services/subscription/SubscriptionService');
const {
  buildSubscriptionWarning,
} = require('../helpers/subscription/subscriptionWarning.helper');

const SubscriptionChargeService = require('../services/subscription/SubscriptionChargeService');

const PlatformLog = require('../models/Platform/PlatformLog');

const { getBillingResource } = require('../helpers/subscription/billingCategory');

const { notifyDashboardChanged } = require('../services/notifications/dashboardRealtime.service');

const { sendAlert }                                       = require('../config/nodemailer');
const calcPayrollForUser                                  = require('../helpers/calcPayrollForUser');
const getWeekRange                                        = require('../helpers/getWeekRange');
const recalculateDayForUser                               = require('../helpers/recalculateDayForUser');
const { getEffectiveAttendancePolicy, clearPolicyCache }  = require('../helpers/getEffectiveAttendancePolicy');
const getEffectiveLeaveSettings                           = require('../helpers/getEffectiveLeaveSettings');


 const { normalizeDay, resolveTimezone ,isValidTimezone, localDateStringToUTC  } = require('../helpers/normalizeDay');

const { buildActivationEmail } = require('../helpers/emails/activationEmail');


const isPayrollLocked                                     = require('../helpers/isPayrollLocked');
const scopeGuard                                          = require('../security/scopeGuard');

const {buildFrontendUrl}=require('../helpers/urlBuilder');

const {
  withAvatar, withAvatars, buildAvatar, deleteStoredAvatar,
} = require('../services/profilePicture.service');

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
const isValidId   = (id) => mongoose.Types.ObjectId.isValid(id);
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const LIMIT_ACTION_MAP = {
  employees: 'employeeLimitReached',
  admins:    'adminLimitReached',
  branches:  'branchLimitReached',
};

// رفض الطلب لما الباقة مش مسموحة + log 
function rejectLimit(req, res, decision, resource) {
  PlatformLog.create({
    tenantId: req.tenantId,
    action:   LIMIT_ACTION_MAP[resource],
    status:   'warning',
    reason:   decision.message,
    metadata: decision,
  }).catch(() => {});

  return res.status(403).json({
    success: false,
    message: decision.message || 'You have reached your subscription limit.',
    code:    decision.reason,
    resource,
    policy:  decision.policy ?? null,
    limit:   decision.limit ?? null,
    usage:   decision.usageCount ?? null,
  });
}
/* ============================================================
   GET ALL USERS
   ============================================================ */
// exports.getAllUsers = async (req, res) => {
//   try {
    
//     // let { page = 1, limit = 10, name, branch, status, department } = req.query;
//     // page  = parseInt(page);
//     // limit = parseInt(limit);
//     // const skip = (page - 1) * limit;
// let {
//   page = 1,
//   limit = 10,
//   name,
//   branch,
//   status,
//   department,
//   autoCorrectPage,
// } = req.query;

// page = Math.max(1, parseInt(page) || 1);
// limit = Math.max(1, parseInt(limit) || 10);
//     // ✅ scopeFilter أول — tenantId آخر عشان مايتـoverwriteش أبداً
//     const query         = { ...req.scopeFilter, tenantId: req.tenantId };
//     const andConditions = [];

//     if (status && status !== 'all') {
//       switch (status) {
//         case 'active':    query.currentEmploymentStatus = 'active'; break;
//         case 'resigned':
//         case 'terminated':
//         case 'suspended': query.currentEmploymentStatus = status; break;
//         case 'former':    query.currentEmploymentStatus = { $in: ['resigned','terminated','suspended'] }; break;
//         case 'pending':   query.isActive = false; break;
//       }
//     }

//     if (branch)     query.branches    = branch;
//     if (department) query.departments = department;

//     if (name) {
//       name.trim().replace(/\s+/g,' ').split(' ').filter(Boolean).forEach(word =>
//         andConditions.push({ name: { $regex: escapeRegex(word), $options: 'i' } })
//       );
//     }
//     if (andConditions.length) query.$and = andConditions;

//     // const [users, totalUsers] = await Promise.all([
//     //   User.find(query)
//     //     .select('-password')
//     //     .populate('branches', 'name timezone')
//     //     .populate('departments', 'name')
//     //     .sort({ createdAt: -1 })
//     //     .skip(skip).limit(limit)
//     //     .lean(),
//     //   User.countDocuments(query),
//     // ]);

//     const totalUsers = await User.countDocuments(query);

// const totalPages = Math.max(1, Math.ceil(totalUsers / limit));

// const shouldAutoCorrect = autoCorrectPage === 'true';

// const currentPage = shouldAutoCorrect
//   ? Math.min(page, totalPages)
//   : page;
// // const currentPage =
// //   autoCorrectPage === 'true'
// //     ? Math.min(page, totalPages)
// //     : page;

// const skip = (currentPage - 1) * limit;

// const users = await User.find(query)
//   .select('-password')
//   .populate('branches', 'name timezone')
//   .populate('departments', 'name')
//   .sort({ createdAt: -1 })
//   .skip(skip)
//   .limit(limit)
//   .lean();

//   res.json({
//   totalUsers,
//   totalPages,
//   currentPage,
//   users,
// });
//     // res.json({ totalUsers, totalPages: Math.ceil(totalUsers / limit), currentPage: page, users });

//   } catch (err) {
//     console.error('getAllUsers error:', err);
//     res.status(500).json({ message: 'Failed to fetch users' });
//   }
// };

exports.getAllUsers = async (req, res) => {
  try {
    let {
      page = 1,
      limit = 10,
      name,
      branch,
      status,          // employment status
      accountStatus,   // activated | pending
      role,            // staff | admin
      department,
      workforceParticipation,
      autoCorrectPage,
    } = req.query;

    page  = Math.max(1, parseInt(page) || 1);
    limit = Math.max(1, parseInt(limit) || 10);

    const query         = { ...req.scopeFilter, tenantId: req.tenantId };
    const andConditions = [];

    // ── Employment status ──
    if (status && status !== 'all') {
      switch (status) {
        case 'active':
        case 'resigned':
        case 'terminated':
        case 'suspended':
          query.currentEmploymentStatus = status;
          break;
        case 'former':
          query.currentEmploymentStatus = { $in: ['resigned', 'terminated', 'suspended'] };
          break;
      }
    }

    // ── Account status ──
    if (accountStatus === 'pending')   query.isActive = false;
    if (accountStatus === 'activated') query.isActive = true;

    // ── Role ──
    if (role && ['staff', 'admin'].includes(role)) query.role = role;

    // ── Workforce participation ──
if (workforceParticipation === 'view_control') {
  query.workforceParticipation = 'VIEW_CONTROL';
} else if (workforceParticipation === 'included') {
  // $ne بدل ='INCLUDED' عشان تشمل الحسابات القديمة اللي ممكن مفيهاش الحقل
  query.workforceParticipation = { $ne: 'VIEW_CONTROL' };
}

    if (branch)     query.branches    = branch;
    if (department) query.departments = department;

    if (name) {
      name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean).forEach(word =>
        andConditions.push({ name: { $regex: escapeRegex(word), $options: 'i' } })
      );
    }
    if (andConditions.length) query.$and = andConditions;

    const totalUsers  = await User.countDocuments(query);
    const totalPages  = Math.max(1, Math.ceil(totalUsers / limit));
    const currentPage = autoCorrectPage === 'true' ? Math.min(page, totalPages) : page;
    const skip        = (currentPage - 1) * limit;

    const users = await User.find(query)
      .select('-password')
      .populate('branches', 'name timezone')
      .populate('departments', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({ totalUsers, totalPages, currentPage, users: withAvatars(users)});
  } catch (err) {
    console.error('getAllUsers error:', err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
};
/* ============================================================
   GET USER BY ID
   ============================================================ */
exports.getUserById = async (req, res) => {
  try {
    const requestedId = req.params.id === 'me' ? req.user._id : req.params.id;

    if (req.params.id !== 'me' && !isValidId(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    const user = await User.findOne({ _id: requestedId, tenantId: req.tenantId })
      .select('-password')
      .populate('branches')
      .populate('departments', 'name _id')
      .populate('adminScope.branches', 'name')  // ✅ ده اللي بيخلي الفروع تظهر بالاسم
.populate({
  path: 'employmentHistory.changedBy',
  select: 'name email',
})
      .lean();

    if (!user) return res.sendStatus(404);

    if (!(await scopeGuard.canAccessUser(req.user, user._id)))
      return res.sendStatus(404);

    // res.json({ user });
  // ✅ نفس منطق shiftTZ في recalculateDayForUser — مصدر حقيقة واحد
    // لو الموظف multi-branch، نفس الـ fallback لتوقيت التانينت (effectiveBranchDoc = null)
    const isMultiBranch = Array.isArray(user.branches) && user.branches.length > 1;
    const effectiveBranch = isMultiBranch ? null : (user.branches?.[0] || null);

    const tenant = await Tenant.findById(req.tenantId).select('timezone').lean();
    const effectiveWorkTimezone = user.workTimezone || resolveTimezone(effectiveBranch, tenant);

    // res.json({ user: { ...user, effectiveWorkTimezone } });
        res.json({ user: withAvatar({ ...user, effectiveWorkTimezone }, ['sm', 'lg']) });

  } catch (err) {
    console.error('getUserById error:', err);
    res.sendStatus(500);
  }
};


/* ============================================================
   SEARCH / LOOKUP USERS
   ============================================================ */
exports.searchUsers = async (req, res) => {
  try {
    const { q = '', branch,department, includeInactive = 'false',  } = req.query;
    const safe = escapeRegex(q.trim());

    // ✅ scopeFilter أول — tenantId آخر دايماً
    const query = {
      ...(req.scopeFilter || {}),
      tenantId: req.tenantId,
      ...(includeInactive !== 'true' && {
  currentEmploymentStatus: 'active',
}),

      // currentEmploymentStatus: 'active',
      $or: [
        { name:  { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } },
      ],
    };

    if (branch) query.branches = branch;

    const users = await User.find(query)
      .select('_id name email branches departments  workTimezone currentEmploymentStatus profilePicture ')
      .limit(20)
      .lean();

   const data = users.map(({ departments, profilePicture, ...user }) => ({
  ...user,
   avatar: buildAvatar(profilePicture),

  isAssignedToDepartment: department
    ? departments.some(d => String(d) === String(department))
    : false,
}));


res.json({ data });
    // res.json({ data: users });

  } catch (err) {
    console.error('searchUsers error:', err);
    res.status(500).json({ message: 'Failed to search users' });
  }
};

exports.lookupUsers = exports.searchUsers;


/* ============================================================
   ADD USER
   ============================================================ */
// exports.addUser = async (req, res) => {
//   const session = await mongoose.startSession();

//   try {
//         session.startTransaction();


//     const {
//       name, email, role, branches, adminScope ,departments, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime, workTimezone,
//       absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
//       allowRemoteAbsence, allowedTransitMinutes, requireBiometrics,
//       isNightShift,
//        isFullyRemote, 
//   workforceParticipation , employmentStartDate: employmentStartDateInput,
//   originalEmploymentStartDate: originalEmploymentStartDateInput,
//     } = req.body;

//       //✅ validation
//       if (workforceParticipation && !['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
//   await session.abortTransaction();
//   return res.status(400).json({ message: 'Invalid workforceParticipation value' });
// }

// if (workforceParticipation === 'VIEW_CONTROL' && !scopeGuard.isGlobalAdmin(req.user)) {
//   await session.abortTransaction();
//   return res.status(403).json({ message: 'Only Global Admin can create View & Control accounts' });
// }

// if (workforceParticipation === 'VIEW_CONTROL' && role !== 'admin') {
//   await session.abortTransaction();
//   return res.status(400).json({ message: 'View & Control status is only applicable to admin accounts' });
// }

// if (isFullyRemote !== undefined && typeof isFullyRemote !== 'boolean') {
//   await session.abortTransaction();
//   return res.status(400).json({ message: 'Invalid isFullyRemote value' });
// }

// if (isFullyRemote === true && !scopeGuard.isGlobalAdmin(req.user)) {
//   await session.abortTransaction();
//   return res.status(403).json({ message: 'Only Global Admin can set an employee as fully remote' });
// }

//      if (workTimezone && !isValidTimezone(workTimezone)){await session.abortTransaction();
//   return res.status(400).json({ message: 'Invalid workTimezone' });
//      }

//     const existingUser = await User.findOne({
//       email:    email.toLowerCase().trim(),
//       tenantId: req.tenantId,
//     }).session(session).lean();

//     if (existingUser){
//       await session.abortTransaction();
//       return res.status(400).json({ success: false, message: 'Email already in use within this company' });
//     }

// /* ==========================================
//    Validate Subscription Limits
// ========================================== */

// const decisions = {};

// const employeeDecision =
//   await SubscriptionService.validateResourceLimit(
//     req.tenantId,
//     'employees',
//     session
//   );

// if (!employeeDecision.allowed) {

//   await session.abortTransaction();

//   return res.status(403).json({
//     success: false,
//     message: employeeDecision.message,
//     code: employeeDecision.reason,
//   });

// }

// if (employeeDecision.overage) {
//   decisions.employees = employeeDecision;
// }

// if (role === 'admin') {

//   const adminDecision =
//     await SubscriptionService.validateResourceLimit(
//       req.tenantId,
//       'admins',
//       session
//     );

//   if (!adminDecision.allowed) {

//     await session.abortTransaction();

//     return res.status(403).json({
//       success: false,
//       message: adminDecision.message,
//       code: adminDecision.reason,
//     });

//   }

//   if (adminDecision.overage) {
//     decisions.admins = adminDecision;
//   }

// }




//     const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '7d' });
//     const now             = new Date();

//     // ✅ تاريخ بداية العمل — لو الأدمن حدده صراحة، بنستخدمه؛ وإلا النهارده
// // ✅ effective timezone — نفس سلسلة resolveTimezone المستخدمة بالظبط في
// // recalculateDayForUser.js و calcPayrollForUser.js:
// // user.workTimezone → Branch.timezone (لو فرع واحد) → Tenant.timezone
// let effectiveTZ = workTimezone;
// if (!effectiveTZ || !isValidTimezone(effectiveTZ)) {
//   const isSingleBranchForTZ = Array.isArray(branches) && branches.length === 1;
//   const branchDocForTZ = isSingleBranchForTZ
//     ? await Branch.findOne({ _id: branches[0], tenantId: req.tenantId }).select('timezone').session(session).lean()
//     : null;
//   const tenantDocForTZ = await Tenant.findById(req.tenantId).select('timezone').session(session).lean();
//   effectiveTZ = resolveTimezone(branchDocForTZ, tenantDocForTZ);
// }

// let employmentStartDate = now;
// if (employmentStartDateInput) {
//   const parsed = localDateStringToUTC(employmentStartDateInput, effectiveTZ);
//   if (!parsed || isNaN(parsed.getTime())) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'Invalid employmentStartDate' });
//   }
//   employmentStartDate = parsed;
// }


// // ✅ Original Employment Date — للشركات القديمة اللي بتهاجر لـ WorkGuard
// // لو مش متحدد → يتساوى مع employmentStartDate (موظف عادي، سلوك زي ما هو تمامًا)
// let originalEmploymentStartDate = employmentStartDate;
// if (originalEmploymentStartDateInput) {
//   const parsedOriginal = localDateStringToUTC(originalEmploymentStartDateInput, effectiveTZ);
//   if (!parsedOriginal || isNaN(parsedOriginal.getTime())) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'Invalid originalEmploymentStartDate' });
//   }
//   if (parsedOriginal.getTime() > employmentStartDate.getTime()) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'originalEmploymentStartDate cannot be after employmentStartDate (WorkGuard start date)' });
//   }
//   originalEmploymentStartDate = parsedOriginal;
// }

//     const user = new User({
//       tenantId: req.tenantId,
//       name, email, role, branches,
//       workTimezone: workTimezone || null,

//       departments:             departments || [],
//       phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
//       allowRemoteAbsence,
//        isFullyRemote: isFullyRemote === true, 
//       isNightShift,
//       allowedTransitMinutes:   Number(allowedTransitMinutes) || 0,
//       activationToken,
//       isActive:                false,
//       employmentStartDate:     employmentStartDate,
//       originalEmploymentStartDate: originalEmploymentStartDate,
// employmentHistory:       [{ startDate: employmentStartDate, endDate: null, status: 'active', startTimezoneSnapshot: effectiveTZ }],
//       currentEmploymentStatus: 'active',
//       workforceParticipation: workforceParticipation || 'INCLUDED',
//     });

//     if (typeof requireBiometrics === 'boolean') {
//       user.securitySettings                   = user.securitySettings || {};
//       user.securitySettings.requireBiometrics = requireBiometrics;
//     }



// if (role === 'admin') {

//   // ✅ validation
//   if (!adminScope?.type) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'adminScope type required' });
//   }

//   if (!['GLOBAL', 'BRANCH'].includes(adminScope.type)) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'Invalid adminScope type' });
// }


//   if (
//     adminScope.type === 'BRANCH' &&
//     (!adminScope.branches || adminScope.branches.length === 0)
//   ) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'Branches required for branch admin' });
//   }
// if (adminScope.type === 'BRANCH') {
//  const validBranches = await Branch.countDocuments({
//   _id: { $in: adminScope.branches },
//   tenantId: req.tenantId
// }).session(session);

 

//   if (validBranches !== adminScope.branches.length) {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'Invalid branches' });
//   }
// }
//   // ✅ assign
//   user.adminScope = {
//     type: adminScope.type,
//     branches: adminScope.type === 'BRANCH' ? adminScope.branches : []
//   };

// } else {
//   user.adminScope = {
//     type: null,
//     branches: []
//   };
// }



//     /* ==========================================
//    Require Overage Confirmation
// ========================================== */

// // if (req.subscriptionOverage) {

// //   const warnings = Object.values(
// //     req.subscriptionOverage
// //   ).map(buildSubscriptionWarning);

// //   if (req.body.confirmOverage !== true) {
// // await session.abortTransaction();
// //     return res.status(409).json({

// //       success: false,

// //       requiresConfirmation: true,

// //       warnings,

// //     });

// //   }
// if (Object.keys(decisions).length > 0) {

//   const warnings =
//     Object.values(decisions).map(buildSubscriptionWarning);

//   if (req.body.confirmOverage !== true) {

//     await session.abortTransaction();

//     return res.status(409).json({

//       success: false,

//       requiresConfirmation: true,

//       warnings,

//     });

//   }


// }

// await user.save({
//   session,
// });
// /* ==========================================
//    Create Pending Subscription Charges
// ========================================== */
// let subscription = null;
// if (Object.keys(decisions).length > 0) {

//    subscription =
//     await SubscriptionService.getCurrentSubscription(
//       req.tenantId,
//        session
//     );

//   for (const [resource, decision] of Object.entries(decisions)) {

//     await SubscriptionChargeService.createOverageCharge({

//       tenantId: req.tenantId,

//       subscriptionId: subscription._id,

//       resource,

//       unitPrice: decision.unitPrice,

//       quantity: decision.extraUnits || 1,

//       currency: decision.currency,

//       eventKey:
// `${resource}:create:${user.employmentHistory[0]._id.toString()}`,

//       metadata: {
//         userId: user._id,
//         userName: user.name,
//       },
// session,
//     });

//   }

// }

//     const year          = now.getFullYear();
//     const tenantTz = req.tenantTimezone;

// let tz = tenantTz;

// const isSingleBranch = user.branches?.length === 1;

// if (isSingleBranch) {
//   const branch = await Branch.findById(user.branches[0]).select('timezone').session(session).lean();
//   tz = resolveTimezone(branch, req.tenant);
// }

// // if (user.branches?.[0]) {
// //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //   tz = branch?.timezone || tenantTz;
// // }

// const branchId =
//   user.branches?.length === 1 ? user.branches[0] : null;


//   if (user.workforceParticipation !== 'VIEW_CONTROL') {

//     const leaveSettings = await getEffectiveLeaveSettings({
//       tenantId: req.tenantId,
//       userId:   user._id,
//       role:     user.role,
//       //branchId: user.branches?.[0] || null,
//       branchId:branchId,
//       date:     now,
//       timezone: tz  ,
//     });


 

//   //  const tz = req.tenantTimezone;

// await UserLeaveYear.create(
//   [{
//     tenantId: req.tenantId,
//     user: user._id,
//     year,
//     annual: { total: leaveSettings.annualDays, usedPaid: 0 },
//     sick: { total: leaveSettings.sickDays, usedPaid: 0 },
//     unpaid: { absentDays: 0, unpaidLeaveDays: 0 },

//     effectiveFrom: normalizeDay(new Date(year, 0, 1), tz),

//     policySnapshot: {
//       scope: leaveSettings._scope,
//       scopeId: leaveSettings._scopeId,
//       annualDays: leaveSettings.annualDays,
//       sickDays: leaveSettings.sickDays,
//       accrualPerYear: leaveSettings.accrualPerYear,
//       carryoverLimit: leaveSettings.carryoverLimit,
//       unpaidAllowed: leaveSettings.unpaidAllowed,
//       effectiveDate: now,
//       source: 'UserCreation',
//     },
//     generatedFrom: 'system',
//   }],
//   { session }
// )
// };
//      const tenant = await Tenant.findById(req.tenantId).session(session);

// const activationUrl = buildFrontendUrl(
//   tenant,
//   `/activate/${activationToken}`
// );
  

//   await Log.create(
//   [{
//     tenantId: req.tenantId,
//     userId: req.user._id,
//     action: 'createUser',
//     status: 'success',
//     reason: `Created employee ${name}`,
//     metadata: {
//       targetUserId: user._id,
//       email,
//     },
//   }],
//   { session }
// );

//       // const subscriptionWarnings = req.subscriptionOverage
//       // ? Object.values(req.subscriptionOverage)
//       // : [];
// // const subscriptionWarnings =
// //   req.subscriptionOverage
// //     ? Object.values(req.subscriptionOverage).map(
// //         buildSubscriptionWarning
// //       )
// //     : [];

// await session.commitTransaction();
// let emailSent = true;
// try {

//   const { subject, html } = buildActivationEmail({
//     name,
//     activationUrl,
//     companyName: tenant?.name,
//     validDays: 7,
//   });

//   await sendAlert(email, subject, html, true);

// } catch (err) {
// emailSent = false;
//   console.error('Activation email failed:', err);

// }

// // await session.commitTransaction();
// // let emailSent = true;
// // try {

// //   await sendAlert(
// //     email,
// //     'Activate Your WorkGuard Account',
// //     `Hello ${name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 7 days.`
// //   );

// // } catch (err) {
// // emailSent = false;
// //   console.error('Activation email failed:', err);

// // }
//   return  res.status(201).json({
//       success: true,
//       message: emailSent
//     ? 'Employee created successfully and activation email sent.'
//     : 'Employee created successfully. Activation email could not be sent.',
//       data:    user,
//       //  ...(subscriptionWarnings.length ? { subscriptionWarnings } : {}),
//     });

//   } catch (err) {
//     console.error('addUser error:', err);
//     if(session.inTransaction()){

//       await session.abortTransaction();

//    }
   
//    return res.status(500).json({ success: false, message: 'Failed to create employee' });
//   }finally{

// if (session) {
//   await session.endSession();
// }
// }
// };

exports.addUser = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const {
      name, email, role, branches, adminScope, departments, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime, workTimezone,
      absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
      allowRemoteAbsence, allowedTransitMinutes, requireBiometrics,
      isNightShift, isFullyRemote,
      workforceParticipation,
      employmentStartDate: employmentStartDateInput,
      originalEmploymentStartDate: originalEmploymentStartDateInput,
    } = req.body;

    /* ───────── 1) Sync validation (بدون DB) ───────── */
    if (!name || !email) {
      return res.status(400).json({ message: 'name and email are required' });
    }
    if (workforceParticipation && !['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
      return res.status(400).json({ message: 'Invalid workforceParticipation value' });
    }
    if (workforceParticipation === 'VIEW_CONTROL' && !scopeGuard.isGlobalAdmin(req.user)) {
      return res.status(403).json({ message: 'Only Global Admin can create View & Control accounts' });
    }
    if (workforceParticipation === 'VIEW_CONTROL' && role !== 'admin') {
      return res.status(400).json({ message: 'View & Control status is only applicable to admin accounts' });
    }
    if (isFullyRemote !== undefined && typeof isFullyRemote !== 'boolean') {
      return res.status(400).json({ message: 'Invalid isFullyRemote value' });
    }
    if (isFullyRemote === true && !scopeGuard.isGlobalAdmin(req.user)) {
      return res.status(403).json({ message: 'Only Global Admin can set an employee as fully remote' });
    }
    if (workTimezone && !isValidTimezone(workTimezone)) {
      return res.status(400).json({ message: 'Invalid workTimezone' });
    }
    if (role === 'admin') {
      if (!adminScope?.type) {
        return res.status(400).json({ message: 'adminScope type required' });
      }
      if (!['GLOBAL', 'BRANCH'].includes(adminScope.type)) {
        return res.status(400).json({ message: 'Invalid adminScope type' });
      }
      if (
        adminScope.type === 'BRANCH' &&
        (!Array.isArray(adminScope.branches) || adminScope.branches.length === 0)
      ) {
        return res.status(400).json({ message: 'Branches required for branch admin' });
      }
    }

    const emailNorm       = String(email).toLowerCase().trim();
    const billingResource = getBillingResource({
      role,
      workforceParticipation: workforceParticipation || 'INCLUDED',
    });
    const singleBranchId  = Array.isArray(branches) && branches.length === 1 ? branches[0] : null;
    const needsScopeCheck = role === 'admin' && adminScope.type === 'BRANCH';

    /* ───────── 2) كل القراءات بالتوازي (بره الـ transaction) ───────── */
    const [existingUser, billingDecision, tenantDoc, singleBranchDoc, validScopeBranches] =
      await Promise.all([
        User.exists({ tenantId: req.tenantId, email: emailNorm }),
        billingResource
          ? SubscriptionService.validateSingleSlot(req.tenantId, billingResource)
          : null,
        Tenant.findById(req.tenantId).lean(),
        singleBranchId
          ? Branch.findOne({ _id: singleBranchId, tenantId: req.tenantId }).select('timezone').lean()
          : null,
        needsScopeCheck
          ? Branch.countDocuments({ _id: { $in: adminScope.branches }, tenantId: req.tenantId })
          : null,
      ]);

    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already in use within this company' });
    }
    if (needsScopeCheck && validScopeBranches !== adminScope.branches.length) {
      return res.status(400).json({ message: 'Invalid branches' });
    }
    if (billingDecision && !billingDecision.allowed) {
      return rejectLimit(req, res, billingDecision, billingResource);
    }
    if (billingDecision?.overage && req.body.confirmOverage !== true) {
      return res.status(409).json({
        success: false,
        requiresConfirmation: true,
        warnings: [buildSubscriptionWarning(billingDecision)],
      });
    }

    /* ───────── 3) Dates / timezone ───────── */
    const now = new Date();

    let effectiveTZ = workTimezone;
    if (!effectiveTZ || !isValidTimezone(effectiveTZ)) {
      effectiveTZ = resolveTimezone(singleBranchDoc, tenantDoc);
    }

    let employmentStartDate = now;
    if (employmentStartDateInput) {
      const parsed = localDateStringToUTC(employmentStartDateInput, effectiveTZ);
      if (!parsed || isNaN(parsed.getTime())) {
        return res.status(400).json({ message: 'Invalid employmentStartDate' });
      }
      employmentStartDate = parsed;
    }

    let originalEmploymentStartDate = employmentStartDate;
    if (originalEmploymentStartDateInput) {
      const parsedOriginal = localDateStringToUTC(originalEmploymentStartDateInput, effectiveTZ);
      if (!parsedOriginal || isNaN(parsedOriginal.getTime())) {
        return res.status(400).json({ message: 'Invalid originalEmploymentStartDate' });
      }
      if (parsedOriginal.getTime() > employmentStartDate.getTime()) {
        return res.status(400).json({
          message: 'originalEmploymentStartDate cannot be after employmentStartDate (WorkGuard start date)',
        });
      }
      originalEmploymentStartDate = parsedOriginal;
    }

    /* ───────── 4) Build user ───────── */
    const activationToken = jwt.sign({ email: emailNorm }, process.env.JWT_SECRET, { expiresIn: '7d' });

    const user = new User({
      tenantId: req.tenantId,
      name, email: emailNorm, role, branches,
      workTimezone: workTimezone || null,
      departments: departments || [],
      phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
      allowRemoteAbsence,
      isFullyRemote: isFullyRemote === true,
      isNightShift,
      allowedTransitMinutes: Number(allowedTransitMinutes) || 0,
      activationToken,
      isActive: false,
      employmentStartDate,
      originalEmploymentStartDate,
      employmentHistory: [{
        startDate: employmentStartDate, endDate: null,
        status: 'active', startTimezoneSnapshot: effectiveTZ,
      }],
      currentEmploymentStatus: 'active',
      workforceParticipation: workforceParticipation || 'INCLUDED',
    });

    if (typeof requireBiometrics === 'boolean') {
      user.securitySettings = user.securitySettings || {};
      user.securitySettings.requireBiometrics = requireBiometrics;
    }

    user.adminScope = role === 'admin'
      ? { type: adminScope.type, branches: adminScope.type === 'BRANCH' ? adminScope.branches : [] }
      : { type: null, branches: [] };

    /* ───────── 5) Leave year (قبل الـ transaction) ───────── */
    let leaveYearDoc = null;
    if (user.workforceParticipation !== 'VIEW_CONTROL') {
      const leaveTz = resolveTimezone(singleBranchDoc, tenantDoc);
      const year    = now.getFullYear();

      const leaveSettings = await getEffectiveLeaveSettings({
        tenantId: req.tenantId,
        userId:   user._id,
        role:     user.role,
        branchId: singleBranchId,
        date:     now,
        timezone: leaveTz,
      });

      leaveYearDoc = {
        tenantId: req.tenantId,
        user: user._id,
        year,
        annual: { total: leaveSettings.annualDays, usedPaid: 0 },
        sick:   { total: leaveSettings.sickDays,   usedPaid: 0 },
        unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
        effectiveFrom: normalizeDay(new Date(year, 0, 1), leaveTz),
        policySnapshot: {
          scope: leaveSettings._scope,
          scopeId: leaveSettings._scopeId,
          annualDays: leaveSettings.annualDays,
          sickDays: leaveSettings.sickDays,
          accrualPerYear: leaveSettings.accrualPerYear,
          carryoverLimit: leaveSettings.carryoverLimit,
          unpaidAllowed: leaveSettings.unpaidAllowed,
          effectiveDate: now,
          source: 'UserCreation',
        },
        generatedFrom: 'system',
      };
    }

    /* ───────── 6) Transaction (كتابات فقط) ───────── */
    session.startTransaction();

    await user.save({ session });

    if (billingDecision?.overage) {
      const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId, session);
      if (!subscription?._id) throw new Error('Current subscription not found');

      await SubscriptionChargeService.createOverageCharge({
        tenantId: req.tenantId,
        subscriptionId: subscription._id,
        resource: billingResource,
        unitPrice: billingDecision.unitPrice,
        quantity: billingDecision.extraUnits || 1,
        currency: billingDecision.currency,
        eventKey: `${billingResource}:create:${user.employmentHistory[0]._id.toString()}`,
        metadata: { userId: user._id, userName: user.name },
        session,
      });
    }

    if (leaveYearDoc) {
      await UserLeaveYear.create([leaveYearDoc], { session });
    }

    await Log.create([{
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'createUser',
      status: 'success',
      reason: `Created employee ${name}`,
      metadata: { targetUserId: user._id, email: emailNorm },
    }], { session });

    await session.commitTransaction();

    notifyDashboardChanged(req.tenantId, user.branches);

    /* ───────── 7) Activation email ───────── */
    let emailSent = true;
    try {
      const activationUrl = buildFrontendUrl(tenantDoc, `/activate/${activationToken}`);
      const { subject, html } = buildActivationEmail({
        name,
        activationUrl,
        companyName: tenantDoc?.companyName,
        validDays: 7,
      });
      await sendAlert(emailNorm, subject, html, true);
    } catch (err) {
      emailSent = false;
      console.error('Activation email failed:', err);
    }

    return res.status(201).json({
      success: true,
      message: emailSent
        ? 'Employee created successfully and activation email sent.'
        : 'Employee created successfully. Activation email could not be sent.',
      data: user,
    });

  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    console.error('addUser error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Email already in use within this company' });
    }
    return res.status(500).json({ success: false, message: 'Failed to create employee' });
  } finally {
    await session.endSession();
  }
};
/* ============================================================
   UPDATE USER
   ============================================================ */

// exports.updateUser = async (req, res) => {
//     const session = await mongoose.startSession();

//   try {
//      session.startTransaction();

//     const { id } = req.params;

//     if (!isValidId(id)){
//         await session.abortTransaction();

//       return res.status(400).json({ message: 'Invalid id' });
//     }

// //    const existingUser = await User.findOne({
// //   _id: id,
// //   tenantId: req.tenantId
// // }).session(session).select('branches role email workforceParticipation employmentStartDate workTimezone').lean();
// const existingUser = await User.findOne({
//   _id: id,
//   tenantId: req.tenantId
// }).session(session).select('branches role email workforceParticipation employmentStartDate workTimezone employmentHistory isFullyRemote').lean();

//     if (!existingUser){
//         await session.abortTransaction();

//       return res.status(404).json({ message: 'User not found' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))){
//         await session.abortTransaction();

//       return res.status(403).json({ message: 'Cannot modify user outside your scope' });}

//     const {
//       name, email, branches, workTimezone, role, password,
//       departments, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       allowRemoteAbsence, allowedTransitMinutes,
//       requireBiometrics, isFullyRemote, isNightShift,  adminScope
// ,
//   workforceParticipation,
//   originalEmploymentStartDate: originalEmploymentStartDateInput,
      
//       // currentEmploymentStatus,
//       // employmentEndReason,
//     } = req.body;


//     // ✅ فحص حد الأدمن — فقط لو دي ترقية فعلية (staff → admin)
//     // مش لو المستخدم أدمن بالفعل (تحديث بيانات أدمن موجود مالوش تأثير على العدد)
//     // let adminUpgradeWarning = null;
//     let adminDecision = null;
//     if (role === 'admin' && existingUser.role !== 'admin') {
//        adminDecision =
//   await SubscriptionService.validateResourceLimit(
//     req.tenantId,
//     'admins'
//   );

//       if (!adminDecision.allowed) {
//           await session.abortTransaction();

//         return res.status(403).json({
//           success: false,
//           message: adminDecision.message || 'You have reached your plan\'s admin limit.',
//           code: adminDecision.reason,
//         });
//       }
//       if (adminDecision.overage) {

//   if (req.body.confirmOverage !== true) {
//   await session.abortTransaction();

//     return res.status(409).json({

//       success: false,

//       requiresConfirmation: true,

//       warning: buildSubscriptionWarning(
//         adminDecision
//       ),

//     });

//   }

// }
//     }

//     // ✅ timezone validation
//     if (workTimezone && !isValidTimezone(workTimezone)){
//         await session.abortTransaction();

//       return res.status(400).json({ message: 'Invalid workTimezone' });}


// // isFullyRemote validation
//       if (isFullyRemote !== undefined && typeof isFullyRemote !== 'boolean') {
//   await session.abortTransaction();
//   return res.status(400).json({ message: 'Invalid isFullyRemote value' });
// }

// // ✅ نقارن بالقيمة القديمة: لو الفرونت بعت نفس القيمة (فورم التعديل بيبعت كل الحقول)
// // أدمن الفرع مش هياخد 403 على تعديل عادي. الرفض بس لو بيغيّر القيمة فعلاً.
// if (
//   typeof isFullyRemote === 'boolean' &&
//   isFullyRemote !== (existingUser.isFullyRemote === true) &&
//   !scopeGuard.isGlobalAdmin(req.user)
// ) {
//   await session.abortTransaction();
//   return res.status(403).json({ message: 'Only Global Admin can change the fully remote setting' });
// }

// //workforce Participation validation
// if (workforceParticipation && !['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
//   await session.abortTransaction();
//   return res.status(400).json({ message: 'Invalid workforceParticipation value' });
// }


// if (workforceParticipation === 'VIEW_CONTROL' && !scopeGuard.isGlobalAdmin(req.user)) {
//   await session.abortTransaction();
//   return res.status(403).json({ message: 'Only Global Admin can set View & Control status' });
// }

// // ✅ منع تحويل INCLUDED → VIEW_CONTROL لو عنده historical workforce data
// if (
//   workforceParticipation === 'VIEW_CONTROL' &&
//   existingUser.workforceParticipation !== 'VIEW_CONTROL'
// ) {
//   const [hasPayroll, hasAttendance] = await Promise.all([
//     PayrollRun.exists({ tenantId: req.tenantId, user: id }).session(session),
//     Attendance.exists({ tenantId: req.tenantId, user: id }).session(session),
//   ]);

//   if (hasPayroll || hasAttendance) {
//     await session.abortTransaction();
//     return res.status(400).json({
//       message: 'Cannot change Workforce Status. This user has existing attendance or payroll records and cannot be changed to View & Control only. Historical workforce records must remain consistent.',
//       code: 'HAS_WORKFORCE_HISTORY',
//     });
//   }
// }

// if (workforceParticipation === 'VIEW_CONTROL') {
//   const effectiveRole = role || existingUser.role;
//   if (effectiveRole !== 'admin') {
//     await session.abortTransaction();
//     return res.status(400).json({ message: 'View & Control status is only applicable to admin accounts' });
//   }
// }

// // ✅ عند التحويل من VIEW_CONTROL → INCLUDED: تسجيل تاريخ الدخول الفعلي (audit فقط)
// // ملحوظة: مفيش أي تعديل مطلوب في منطق الحساب — الأيام قبل التحويل هترجع NO_DATA تلقائيًا
// // (صفر خصم) لأنه مفيش DailyAttendanceSummary لها أصلاً، لأن الموظف كان مستبعد من كل الـ cron jobs
// let workforceInclusionNotice = null;
//     const updateData = {};

// if (
//   workforceParticipation === 'INCLUDED' &&
//   existingUser.workforceParticipation === 'VIEW_CONTROL'
// ) {
//   updateData.workforceIncludedAt = new Date();
//   workforceInclusionNotice =
//     'This employee is now included in workforce calculations starting today. ' +
//     'Any days before this date in the current payroll period will show as "No Data" (no deduction), ' +
//     'since attendance was not tracked while in View & Control mode.';
// }

// // ✅ Original Employment Date — تعديل اختياري بعد الإنشاء
// if (originalEmploymentStartDateInput !== undefined) {
//   if (originalEmploymentStartDateInput) {
//     // let tzForValidation = existingUser.workTimezone;
//     // if (!tzForValidation || !isValidTimezone(tzForValidation)) {

// // ✅ نفس الـ snapshot الثابت المستخدم في الفرونت — يمنع drift بين القراءة والكتابة
//     let tzForValidation = existingUser.employmentHistory?.[0]?.startTimezoneSnapshot || existingUser.workTimezone;
//     if (!tzForValidation || !isValidTimezone(tzForValidation)) {
//       const isSingleBranchForTZ = Array.isArray(existingUser.branches) && existingUser.branches.length === 1;
//       const branchDocForTZ = isSingleBranchForTZ
//         ? await Branch.findOne({ _id: existingUser.branches[0], tenantId: req.tenantId }).select('timezone').session(session).lean()
//         : null;
//       const tenantDocForTZ = await Tenant.findById(req.tenantId).select('timezone').session(session).lean();
//       tzForValidation = resolveTimezone(branchDocForTZ, tenantDocForTZ);
//     }

//     const parsedOriginal = localDateStringToUTC(originalEmploymentStartDateInput, tzForValidation);
//     if (!parsedOriginal || isNaN(parsedOriginal.getTime())) {
//       await session.abortTransaction();
//       return res.status(400).json({ message: 'Invalid originalEmploymentStartDate' });
//     }
//     const refEmploymentStart = existingUser.employmentStartDate ? new Date(existingUser.employmentStartDate) : null;
//     if (refEmploymentStart && parsedOriginal.getTime() > refEmploymentStart.getTime()) {
//       await session.abortTransaction();
//       return res.status(400).json({ message: "originalEmploymentStartDate cannot be after the employee's WorkGuard start date" });
//     }
//     updateData.originalEmploymentStartDate = parsedOriginal;
//   } else {
//     // إعادة تعيينه لـ null → يرجع يتساوى مع employmentStartDate تلقائيًا
//     updateData.originalEmploymentStartDate = null;
//   }
// }
//     //role validation
//     if (role === 'admin') {
//   if (!adminScope?.type) {
//       await session.abortTransaction();

//     return res.status(400).json({ message: 'adminScope type required' });
//   }

//   if (!['GLOBAL', 'BRANCH'].includes(adminScope.type)) {
//       await session.abortTransaction();

//     return res.status(400).json({ message: 'Invalid adminScope type' });
//   }

//   if (
//     adminScope.type === 'BRANCH' &&
//     (!adminScope.branches || adminScope.branches.length === 0)
//   ) {
//      await session.abortTransaction();

//     return res.status(400).json({
//         message: 'Branches required for branch admin'
//     });
// }

// if (adminScope.type === 'BRANCH') {

//     const validBranches = await Branch.countDocuments({
//         _id: { $in: adminScope.branches },
//         tenantId: req.tenantId,
//     }).session(session);

//     if (validBranches !== adminScope.branches.length) {

//         await session.abortTransaction();

//         return res.status(400).json({
//             message: 'Invalid branches'
//         });

//     }

    
//   }
// }

// if (email && email !== existingUser.email) {

//   const emailExists = await User.findOne({
//     tenantId: req.tenantId,
//     email: email.toLowerCase().trim(),
//     _id: { $ne: id },
//   })
//     .session(session)
//     .lean();

//   if (emailExists) {

//     await session.abortTransaction();

//     return res.status(400).json({
//       message: 'Email already in use within this company',
//     });

//   }

// }


//     if (name) updateData.name = name;
//     if (email)
//     updateData.email = email.toLowerCase().trim();
//     if (role) updateData.role = role;
//     if (Array.isArray(branches)) updateData.branches = branches;
//     if (Array.isArray(departments)) updateData.departments = departments;
//     if (phone) updateData.phone = phone;
//     if (address) updateData.address = address;

//     if (typeof isNightShift === 'boolean')
//       updateData.isNightShift = isNightShift;

//     if (workforceParticipation !== undefined)
//   updateData.workforceParticipation = workforceParticipation;

//     if (salary !== undefined)
//       updateData.salary = Number(salary);

//     if (requiredWorkingDays !== undefined)
//       updateData.requiredWorkingDays = Number(requiredWorkingDays);

//     if (workingDaysNames !== undefined) {
//       updateData.workingDaysNames = Array.isArray(workingDaysNames)
//         ? workingDaysNames
//         : String(workingDaysNames).split(',').map(d => d.trim()).filter(Boolean);
//     }

//     if (workingHoursPerDay !== undefined)
//       updateData.workingHoursPerDay = Number(workingHoursPerDay);

//     if (workStartTime) updateData.workStartTime = workStartTime;
//     if (workEndTime) updateData.workEndTime = workEndTime;

//     if (workTimezone !== undefined)
//       updateData.workTimezone = workTimezone || null;

//     if (allowedTransitMinutes !== undefined)
//       updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

//        if (typeof isFullyRemote === 'boolean')          
//       updateData.isFullyRemote = isFullyRemote;

//     if (typeof allowRemoteAbsence === 'boolean')
//       updateData.allowRemoteAbsence = allowRemoteAbsence;

//     if (typeof requireBiometrics === 'boolean')
//       updateData.securitySettings = { requireBiometrics };

//     if (password)
//       updateData.password = await bcrypt.hash(password, 10);

// if (role === 'staff') {
//   updateData.adminScope = {
//     type: null,
//     branches: []
//   };
// }

// if (role === 'admin' && adminScope) {
//   updateData.adminScope = {
//     type: adminScope.type,
//     branches:
//       adminScope.type === 'BRANCH'
//         ? adminScope.branches || []
//         : []
//   };
// }

//     const user = await User.findOneAndUpdate(
//       { _id: id, tenantId: req.tenantId },
//       updateData,
//       { new: true, runValidators: true,session }
//     )
//       .select('-password')
//       .populate('branches')
//       .lean();

//     if (!user){
//         await session.abortTransaction();

//       return res.status(404).json({ message: 'User not found' });}


//     /* ==========================================
//    Create Pending Subscription Charge
// ========================================== */

// if (adminDecision?.overage) {

//   const subscription =
//     await SubscriptionService.getCurrentSubscription(
//       req.tenantId,
//       session
//     );

//   await SubscriptionChargeService.createOverageCharge({

//     tenantId: req.tenantId,

//     subscriptionId: subscription._id,

//     resource: 'admins',

//     unitPrice: adminDecision.unitPrice,

//     quantity: adminDecision.extraUnits || 1,

//     currency: adminDecision.currency,
// eventKey:
// `admin:upgrade:${user._id}`,
// //     eventKey:
// // `admin:upgrade:${user._id}:${Date.now()}`,

//     metadata: {
//       userId: user._id,
//       userName: user.name,
//     },
// session,
//   });

// }
//     // ✅ log
//     await Log.create(
// [
// {
//       tenantId: req.tenantId,
//       userId: req.user._id,
//       action: 'updateUser',
//       status: 'success',
//       reason: 'Updated employee',
//       metadata: { targetUserId: id, fields: Object.keys(updateData) },
//     }],{
//     session,
// });

   
// await session.commitTransaction();

//     return res.json({

//       message: 'User updated successfully.',
//       user,
//       ...(workforceInclusionNotice ? { workforceInclusionNotice } : {}),
//     });

//   } catch (err) {
//     if (session.inTransaction()) {
//         await session.abortTransaction();
//     }

//     console.error('updateUser error:', err);
      

//     return res.status(500).json({ message: 'Failed to update user' });
//   }
//   finally {

//     await session.endSession();

// }
// };

exports.updateUser = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    const existingUser = await User.findOne({ _id: id, tenantId: req.tenantId })
      .select('branches role email workforceParticipation currentEmploymentStatus employmentStartDate workTimezone employmentHistory isFullyRemote')
      .lean();

    if (!existingUser) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
      return res.status(403).json({ message: 'Cannot modify user outside your scope' });
    }

    const {
      name, email, branches, workTimezone, role, password,
      departments, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      allowRemoteAbsence, allowedTransitMinutes,
      requireBiometrics, isFullyRemote, isNightShift, adminScope,
      workforceParticipation,
      originalEmploymentStartDate: originalEmploymentStartDateInput,
    } = req.body;

    /* ───────── 1) Sync validation ───────── */
    if (workTimezone && !isValidTimezone(workTimezone)) {
      return res.status(400).json({ message: 'Invalid workTimezone' });
    }
    if (isFullyRemote !== undefined && typeof isFullyRemote !== 'boolean') {
      return res.status(400).json({ message: 'Invalid isFullyRemote value' });
    }
    if (
      typeof isFullyRemote === 'boolean' &&
      isFullyRemote !== (existingUser.isFullyRemote === true) &&
      !scopeGuard.isGlobalAdmin(req.user)
    ) {
      return res.status(403).json({ message: 'Only Global Admin can change the fully remote setting' });
    }
    if (workforceParticipation && !['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
      return res.status(400).json({ message: 'Invalid workforceParticipation value' });
    }
    if (workforceParticipation === 'VIEW_CONTROL' && !scopeGuard.isGlobalAdmin(req.user)) {
      return res.status(403).json({ message: 'Only Global Admin can set View & Control status' });
    }

    const effectiveRole = role || existingUser.role;

   

    const effectiveParticipation = workforceParticipation ?? existingUser.workforceParticipation;
if (effectiveParticipation === 'VIEW_CONTROL' && effectiveRole !== 'admin') {
  return res.status(400).json({
    message: 'View & Control status is only applicable to admin accounts. Set Workforce Participation to INCLUDED when changing the role to staff.',
  });
}

    if (role === 'admin') {
      if (!adminScope?.type) {
        return res.status(400).json({ message: 'adminScope type required' });
      }
      if (!['GLOBAL', 'BRANCH'].includes(adminScope.type)) {
        return res.status(400).json({ message: 'Invalid adminScope type' });
      }
      if (
        adminScope.type === 'BRANCH' &&
        (!Array.isArray(adminScope.branches) || adminScope.branches.length === 0)
      ) {
        return res.status(400).json({ message: 'Branches required for branch admin' });
      }
    }

    /* ───────── 2) Billing classification (قبل / بعد) ───────── */
    const emailNorm    = email ? String(email).toLowerCase().trim() : null;
    const emailChanged = !!emailNorm && emailNorm !== existingUser.email;

    const switchingToViewControl =
      workforceParticipation === 'VIEW_CONTROL' &&
      existingUser.workforceParticipation !== 'VIEW_CONTROL';

    const beforeRes = getBillingResource(existingUser);
    const afterRes  = getBillingResource({
      role: effectiveRole,
      workforceParticipation: workforceParticipation ?? existingUser.workforceParticipation,
    });

    const isCurrentlyActive = (existingUser.currentEmploymentStatus || 'active') === 'active';
    const needsBillingCheck = isCurrentlyActive && !!afterRes && afterRes !== beforeRes;
    const needsScopeCheck   = role === 'admin' && adminScope.type === 'BRANCH';

    /* ───────── 3) كل القراءات بالتوازي ───────── */
    const [billingDecision, emailExists, workforceHistory, validScopeBranches] = await Promise.all([
      needsBillingCheck
        ? SubscriptionService.validateSingleSlot(req.tenantId, afterRes)
        : null,
      emailChanged
        ? User.exists({ tenantId: req.tenantId, email: emailNorm, _id: { $ne: id } })
        : null,
      switchingToViewControl
        ? Promise.all([
            PayrollRun.exists({ tenantId: req.tenantId, user: id }),
            Attendance.exists({ tenantId: req.tenantId, user: id }),
          ])
        : null,
      needsScopeCheck
        ? Branch.countDocuments({ _id: { $in: adminScope.branches }, tenantId: req.tenantId })
        : null,
    ]);

    if (billingDecision && !billingDecision.allowed) {
      return rejectLimit(req, res, billingDecision, afterRes);
    }
    if (billingDecision?.overage && req.body.confirmOverage !== true) {
      return res.status(409).json({
        success: false,
        requiresConfirmation: true,
        warning: buildSubscriptionWarning(billingDecision),
      });
    }
    if (workforceHistory && (workforceHistory[0] || workforceHistory[1])) {
      return res.status(400).json({
        message: 'Cannot change Workforce Status. This user has existing attendance or payroll records and cannot be changed to View & Control only. Historical workforce records must remain consistent.',
        code: 'HAS_WORKFORCE_HISTORY',
      });
    }
    if (emailExists) {
      return res.status(400).json({ message: 'Email already in use within this company' });
    }
    if (needsScopeCheck && validScopeBranches !== adminScope.branches.length) {
      return res.status(400).json({ message: 'Invalid branches' });
    }

    /* ───────── 4) Build updateData ───────── */
    const updateData = {};
    let workforceInclusionNotice = null;

    if (workforceParticipation === 'INCLUDED' && existingUser.workforceParticipation === 'VIEW_CONTROL') {
      updateData.workforceIncludedAt = new Date();
      workforceInclusionNotice =
        'This employee is now included in workforce calculations starting today. ' +
        'Any days before this date in the current payroll period will show as "No Data" (no deduction), ' +
        'since attendance was not tracked while in View & Control mode.';
    }

    if (originalEmploymentStartDateInput !== undefined) {
      if (originalEmploymentStartDateInput) {
        let tzForValidation =
          existingUser.employmentHistory?.[0]?.startTimezoneSnapshot || existingUser.workTimezone;

        if (!tzForValidation || !isValidTimezone(tzForValidation)) {
          const isSingle = Array.isArray(existingUser.branches) && existingUser.branches.length === 1;
          const [branchDocForTZ, tenantDocForTZ] = await Promise.all([
            isSingle
              ? Branch.findOne({ _id: existingUser.branches[0], tenantId: req.tenantId }).select('timezone').lean()
              : null,
            Tenant.findById(req.tenantId).select('timezone').lean(),
          ]);
          tzForValidation = resolveTimezone(branchDocForTZ, tenantDocForTZ);
        }

        const parsedOriginal = localDateStringToUTC(originalEmploymentStartDateInput, tzForValidation);
        if (!parsedOriginal || isNaN(parsedOriginal.getTime())) {
          return res.status(400).json({ message: 'Invalid originalEmploymentStartDate' });
        }
        const refStart = existingUser.employmentStartDate ? new Date(existingUser.employmentStartDate) : null;
        if (refStart && parsedOriginal.getTime() > refStart.getTime()) {
          return res.status(400).json({ message: "originalEmploymentStartDate cannot be after the employee's WorkGuard start date" });
        }
        updateData.originalEmploymentStartDate = parsedOriginal;
      } else {
        updateData.originalEmploymentStartDate = null;
      }
    }

    if (name)  updateData.name  = name;
    if (emailNorm) updateData.email = emailNorm;
    if (role)  updateData.role  = role;
    if (Array.isArray(branches))    updateData.branches    = branches;
    if (Array.isArray(departments)) updateData.departments = departments;
    if (phone)   updateData.phone   = phone;
    if (address) updateData.address = address;

    if (typeof isNightShift === 'boolean') updateData.isNightShift = isNightShift;
    if (workforceParticipation !== undefined) updateData.workforceParticipation = workforceParticipation;
    if (salary !== undefined) updateData.salary = Number(salary);
    if (requiredWorkingDays !== undefined) updateData.requiredWorkingDays = Number(requiredWorkingDays);

    if (workingDaysNames !== undefined) {
      updateData.workingDaysNames = Array.isArray(workingDaysNames)
        ? workingDaysNames
        : String(workingDaysNames).split(',').map(d => d.trim()).filter(Boolean);
    }

    if (workingHoursPerDay !== undefined) updateData.workingHoursPerDay = Number(workingHoursPerDay);
    if (workStartTime) updateData.workStartTime = workStartTime;
    if (workEndTime)   updateData.workEndTime   = workEndTime;
    if (workTimezone !== undefined) updateData.workTimezone = workTimezone || null;
    if (allowedTransitMinutes !== undefined) updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;
    if (typeof isFullyRemote === 'boolean')      updateData.isFullyRemote = isFullyRemote;
    if (typeof allowRemoteAbsence === 'boolean') updateData.allowRemoteAbsence = allowRemoteAbsence;

    // ✅ dot-path: ما يمسحش باقي securitySettings
    if (typeof requireBiometrics === 'boolean') {
      updateData['securitySettings.requireBiometrics'] = requireBiometrics;
    }

    if (password) updateData.password = await bcrypt.hash(password, 10);

    if (role === 'staff') {
      updateData.adminScope = { type: null, branches: [] };
    }
    if (role === 'admin' && adminScope) {
      updateData.adminScope = {
        type: adminScope.type,
        branches: adminScope.type === 'BRANCH' ? adminScope.branches || [] : [],
      };
    }

    /* ───────── 5) Transaction (كتابات فقط) ───────── */
    session.startTransaction();

    const user = await User.findOneAndUpdate(
      { _id: id, tenantId: req.tenantId },
      updateData,
      { new: true, runValidators: true, session }
    )
      .select('-password')
      .populate('branches')
      .lean();

    if (!user) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'User not found' });
    }

    if (billingDecision?.overage) {
      const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId, session);
      if (!subscription?._id) throw new Error('Current subscription not found');

      await SubscriptionChargeService.createOverageCharge({
        tenantId: req.tenantId,
        subscriptionId: subscription._id,
        resource: afterRes,
        unitPrice: billingDecision.unitPrice,
        quantity: billingDecision.extraUnits || 1,
        currency: billingDecision.currency,
        eventKey: `${afterRes}:reclassify:${user._id}:${Date.now()}`,
        metadata: { userId: user._id, userName: user.name, from: beforeRes, to: afterRes },
        session,
      });
    }

    await Log.create([{
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'updateUser',
      status: 'success',
      reason: 'Updated employee',
      metadata: { targetUserId: id, fields: Object.keys(updateData) },
    }], { session });

    await session.commitTransaction();

    notifyDashboardChanged(req.tenantId, [
  ...(existingUser.branches || []),
  ...(user.branches || []).map(b => b._id),   // user هنا populated
]);

    return res.json({
      message: 'User updated successfully.',
      user: withAvatar(user),
      ...(workforceInclusionNotice ? { workforceInclusionNotice } : {}),
    });

  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    console.error('updateUser error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ message: 'Email already in use within this company' });
    }
    return res.status(500).json({ message: 'Failed to update user' });
  } finally {
    await session.endSession();
  }
};

/* ============================================================
   DELETE USER
   ============================================================ */
// exports.deleteUser = async (req, res) => {const session = await mongoose.startSession();

//   try {
//         session.startTransaction();
//     const { id } = req.params;
//     if (!isValidId(id)) {

//     await session.abortTransaction();

//     return res.status(400).json({
//         message: 'Invalid id',
//     });

// }

//     const existingUser = await User.findOne({
//     _id: id,
//     tenantId: req.tenantId,
// })
// .session(session)
// .select('_id name email')
// .lean();

//     if (!existingUser) return res.status(404).json({ message: 'User not found' });

//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))){
//       await session.abortTransaction();
//       return res.status(403).json({ message: 'Cannot delete user outside your scope' });
//     }



//     await User.deleteOne(
//     {
//         _id: id,
//         tenantId: req.tenantId,
//     },
//     {
//         session,
//     }
// );

//     await Log.create(
// [
// {
//       tenantId: req.tenantId,
//       userId:   req.user._id,
//       action:   'deleteUser',
//       status:   'success',
//       reason:   `Deleted employee ${existingUser.name}`,
//       metadata: { targetUserId: id, email: existingUser.email },
//     }
// ],
// {
//     session,
// });
// await session.commitTransaction();

//     res.json({ message: 'User deleted' });

//   } catch (err) {

//     if (session.inTransaction()) {
//         await session.abortTransaction();
//     }

//     console.error('deleteUser error:', err);

//     return res.status(500).json({
//         message: 'Failed to delete user',
//     });

// }finally {

//     await session.endSession();

// }
// };

exports.deleteUser = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const { id } = req.params;

    if (!isValidId(id)) {
      await session.abortTransaction();

      return res.status(400).json({
        message: 'Invalid id',
      });
    }

    const existingUser = await User.findOne({
      _id: id,
      tenantId: req.tenantId,
    })
      .session(session)
      .select('_id name email branches profilePicture')
      .lean();

    if (!existingUser) {
      await session.abortTransaction();

      return res.status(404).json({
        message: 'User not found',
      });
    }

    if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
      await session.abortTransaction();

      return res.status(403).json({
        message: 'Cannot delete user outside your scope',
      });
    }

    // Delete all devices belonging to this user
    await Device.deleteMany(
      {
        tenantId: req.tenantId,
        user: id,
      },
      {
        session,
      }
    );

    // Delete the user
    await User.deleteOne(
      {
        _id: id,
        tenantId: req.tenantId,
      },
      {
        session,
      }
    );

    await Log.create(
      [
        {
          tenantId: req.tenantId,
          userId: req.user._id,
          action: 'deleteUser',
          status: 'success',
          reason: `Deleted employee ${existingUser.name}`,
          metadata: {
            targetUserId: id,
            email: existingUser.email,
          },
        },
      ],
      {
        session,
      }
    );

    await session.commitTransaction();
    deleteStoredAvatar(existingUser.profilePicture?.publicId); // fire-and-forget

    notifyDashboardChanged(req.tenantId, existingUser.branches);

    return res.json({
      message: 'User deleted',
    });

  } catch (err) {

    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('deleteUser error:', err);

    return res.status(500).json({
      message: 'Failed to delete user',
    });

  } finally {
    await session.endSession();
  }
};


/* ============================================================
   MONTHLY REPORT
   ============================================================ */
exports.getMonthlyReport = async (req, res) => {
  try {
    const { userId, year, month } = req.params;
    if (!isValidId(userId)) return res.status(400).json({ message: 'Invalid userId' });

    if (!(await scopeGuard.canAccessUser(req.user, userId)))
      return res.status(403).json({ message: 'User outside your scope' });

    const userExists = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('_id').lean();
    if (!userExists) return res.status(404).json({ message: 'User not found' });

    const y = Number(year), m = Number(month);

    // ✅ tenantId ممرر للـ helper
    // const result = await calcPayrollForUser(userId, req.tenantId, y, m,req.tenantTimezone);
const user = await User.findById(userId)
  .select('workTimezone branches')
  .lean();

let tz = req.tenantTimezone;

if (user?.workTimezone) {
  tz = user.workTimezone;
}

const result = await calcPayrollForUser(
  userId,
  req.tenantId,
  y,
  m,
  tz
);

    res.json({
      period:              result.period,
      expectedWorkingDays: result.expectedWorkingDays,
      actualWorkingDays:   result.expectedWorkingDays - result.details.absencesFromAttendance,
      holidays:            0,
      absences:            result.payrollUnpaidDays,
      actualWorkingHours:  result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)),
      attendance: {
        workingDays:            result.expectedWorkingDays - result.details.absencesFromAttendance,
        totalLateMinutes:       result.details.totalLateMinutes,
        totalEarlyLeaveMinutes: result.details.totalEarlyMinutes,
        lateHours:              Math.round((result.details.totalLateMinutes  / 60) * 100) / 100,
        earlyLeaveHours:        Math.round((result.details.totalEarlyMinutes / 60) * 100) / 100,
      },
      salary:     { baseSalary: result.baseSalary, dailySalary: result.dailySalary, hourlySalary: result.hourlySalary },
      deductions: { absence: result.absenceDeduction, late: result.lateDeduction, early: result.earlyDeduction, total: result.totalDeductions },
      netSalary:  result.netSalary,
      records:    [],
    });

  } catch (err) {
    console.error('getMonthlyReport error:', err);
    res.status(500).json({ message: 'Failed to generate report' });
  }
};


/* ============================================================
   MY ATTENDANCE SUMMARY  (employee — own data only)
   ============================================================ */
exports.getMyAttendanceSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    let { page = 1, limit = 10, year, month } = req.query;
    page  = Number(page)  || 1;
    limit = Number(limit) || 10;
    const skip = (page - 1) * limit;

    const query = { tenantId: req.tenantId, user: userId };

    // if (year && month) {
    //   const y = Number(year), m = Number(month) - 1;
    //   query.date = {
    //     $gte: new Date(y, m, 1, 0, 0, 0, 0),
    //     $lte: new Date(y, m + 1, 0, 23, 59, 59, 999),
    //   };
    // }

    
// const tz = req.tenantTimezone;

// const start = normalizeDay(new Date(y, m, 1), tz);
// const end   = normalizeDay(new Date(y, m + 1, 0), tz);
// end.setUTCHours(23, 59, 59, 999);


if (year && month) {
  const y  = Number(year);
  const m  = Number(month) - 1;
  const tz = req.tenantTimezone;

  const start = normalizeDay(new Date(y, m, 1), tz);
  const end   = normalizeDay(new Date(y, m + 1, 0), tz);
  end.setUTCHours(23, 59, 59, 999);

  //query.date = { $gte: start, $lte: end };

  //const nextDay = new Date(end);
//nextDay.setUTCDate(nextDay.getUTCDate() + 1);

const nextDay = new Date(end.getTime() + 24 * 60 * 60 * 1000);

query.date = { $gte: start, $lt: nextDay };


}
    const [rows, total] = await Promise.all([
      DailyAttendanceSummary.find(query).sort({ date: -1 }).skip(skip).limit(limit).lean(),
      DailyAttendanceSummary.countDocuments(query),
    ]);

    res.json({ data: rows, page, pages: Math.ceil(total / limit), total });

  } catch (err) {
    console.error('getMyAttendanceSummary error:', err);
    res.status(500).json({ message: 'Failed to fetch attendance summary' });
  }
};


/* ============================================================
   WEEKLY ATTENDANCE  (employee — own data only)
   ============================================================ */
exports.getUserWeeklyAttendance = async (req, res) => {
  try {
    const userId                = req.user._id;
    const { year, month, week } = req.query;

    if (!year || !month || !week)
      return res.status(400).json({ message: 'year, month and week are required' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    let range;
    try   {
      const tz =req.tenantTimezone;
      range = getWeekRange(+year, +month, +week,tz); }
    catch (err) { return res.status(400).json({ message: err.message }); }

    // const today     = new Date(); today.setHours(0, 0, 0, 0);
    // const startDate = new Date(range.start);
    // const endDate   = new Date(range.end > today ? today : range.end);

    const tz        = req.tenantTimezone;
const today     = normalizeDay(new Date(), tz);
const startDate = normalizeDay(range.start, tz);
const rawEnd    = range.end > today ? today : range.end;
const endDate   = new Date(normalizeDay(rawEnd, tz));
endDate.setUTCHours(23, 59, 59, 999);


    if (startDate > today)
      return res.json({ period: { year, month, week, from: startDate, to: startDate }, days: [] });

    const employmentPeriods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
      ? user.employmentHistory.map(p => ({ start: new Date(p.startDate), end: p.endDate ? new Date(p.endDate) : null }))
      : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

    const isInsideEmployment = (date) =>
      employmentPeriods.some(p => date >= p.start && (!p.end || date <= p.end));

    const summaries = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user:     userId,
      date:     { $gte: startDate, $lte: endDate },
    }).lean();

    const summaryMap = new Map(summaries.map(s => [s.date.toISOString().slice(0, 10), s]));

    const allDays = [];
    // for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    //   const day = new Date(d); day.setHours(0, 0, 0, 0);
    //   if (isInsideEmployment(day)) allDays.push(day);
    // }

    for (let d = new Date(startDate); d <= endDate; ) {
  const day = normalizeDay(new Date(d), tz);
  if (isInsideEmployment(day)) allDays.push(day);

  d = new Date(d.getTime() + 24 * 60 * 60 * 1000);
}

// for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) { // ✅
//   const day = normalizeDay(d, tz); // ✅
//   if (isInsideEmployment(day)) allDays.push(day);
// }

    const missingDays   = allDays.filter(day => !summaryMap.has(day.toISOString().slice(0, 10)));

    // ✅ tenantId ممرر للـ helper
    const recalcResults = await Promise.all(
      missingDays.map(day => recalculateDayForUser(userId, req.tenantId, day ,tz))
    );

    missingDays.forEach((day, i) => {
      if (recalcResults[i]) summaryMap.set(day.toISOString().slice(0, 10), recalcResults[i]);
    });

    const days = allDays
      .map(day => {
        const summary = summaryMap.get(day.toISOString().slice(0, 10));
        if (!summary) return null;
        const { adminNote, allInvalid, ...rest } = summary;
        return rest;
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ period: { year: +year, month: +month, week: +week, from: startDate, to: endDate }, days });

  } catch (err) {
    console.error('getUserWeeklyAttendance error:', err);
    res.status(500).json({ message: 'Failed to load weekly attendance' });
  }
};


/* ============================================================
   TOGGLE BIOMETRICS REQUIREMENT
   ============================================================ */
exports.toggleUserBiometricsRequirement = async (req, res) => {
  try {
    const { id: userId }        = req.params;
    const { requireBiometrics } = req.body;

    if (typeof requireBiometrics !== 'boolean')
      return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

    const user = await User.findOneAndUpdate(
      { _id: userId, tenantId: req.tenantId },
      { $set: { 'securitySettings.requireBiometrics': requireBiometrics } },
      { new: true, runValidators: false }
    ).select('_id').lean();

    if (!user) return res.status(404).json({ message: 'User not found' });

    Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'toggleBiometrics',
      status:   'success',
      reason:   requireBiometrics ? 'Biometrics enabled' : 'Biometrics disabled',
      metadata: { targetUserId: userId, requireBiometrics },
    }).catch(() => {});

    res.json({
      message:          requireBiometrics ? 'Biometrics requirement enabled' : 'Biometrics requirement disabled',
      userId:           user._id,
      requireBiometrics,
    });

  } catch (err) {
    console.error('toggleUserBiometricsRequirement error:', err);
    res.status(500).json({ message: 'Failed to update biometrics settings' });
  }
};


/* ============================================================
   RESET BIOMETRICS
   ============================================================ */
exports.resetUserBiometrics = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

    const [user] = await Promise.all([
      User.findOneAndUpdate(
        { _id: userId, tenantId: req.tenantId },
        { $set: { biometricsTemplate: null, biometricsEnabled: false, biometricsRegisteredAt: null } },
        { new: false }
      ).select('_id').lean(),

      Log.create({
        tenantId: req.tenantId,
        userId:   req.user._id,
        action:   'biometricsRegistration',
        status:   'success',
        reason:   `Reset biometrics for user ${userId}`,
        metadata: { targetUserId: userId, reset: true },
      }).catch(() => {}),
    ]);

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });

  } catch (err) {
    console.error('resetUserBiometrics error:', err);
    res.status(500).json({ message: 'Failed to reset biometrics' });
  }
};


/* ============================================================
   UPDATE EMPLOYMENT STATUS
   ============================================================ */
// exports.updateEmploymentStatus = async (req, res) => {
//     const session = await mongoose.startSession();

//   try {
  
//  session.startTransaction();

//     const { id }             = req.params;
//     const { status, reason } = req.body;

//     if (!isValidId(id)){
//       await session.abortTransaction();
//       return res.status(400).json({ message: 'Invalid id' });
//     }
//     if (!(await scopeGuard.canAccessUser(req.user, id)))
//     {
//       await session.abortTransaction();
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const allowedStatuses = ['active', 'resigned', 'terminated', 'suspended'];
//     if (!allowedStatuses.includes(status)){
//       await session.abortTransaction();
//       return res.status(400).json({ message: 'Invalid employment status' });
//     }

//     const user = await User.findOne({ _id: id, tenantId: req.tenantId }).session(session);
//     if (!user) {

//   await session.abortTransaction();

//   return res.status(404).json({
//     message: 'User not found'
//   });

// }

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status === status){
//       await session.abortTransaction();
//       return res.status(400).json({ message: `Employee is already ${status}` });
//     }
//     // ✅ إعادة تفعيل موظف (Rehire) بتزوّد عدد الموظفين النشطين فعليًا —
//     // نفس أثر إنشاء موظف جديد بالظبط، فلازم تمر بنفس فحص الحد
//     // وإلا بقت ثغرة لتخطي الليمت (استقالة وهمية ثم رجوع بدل إنشاء جديد).
//     // let rehireWarning = null;
// // req.subscriptionWarnings =
// //   req.subscriptionWarnings || [];
//   let employeeDecision = null;
// let adminDecision = null;

//   if (status === 'active' && lastEmployment?.status !== 'active') {
//       // const employeeDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'employees');
//       employeeDecision =
//   await SubscriptionService.validateResourceLimit(
//     req.tenantId,
//     'employees'
//   );
//       if (!employeeDecision.allowed) {
//         await session.abortTransaction();
//         return res.status(403).json({
//           success: false,
//           message: employeeDecision.message || 'You have reached your plan\'s employee limit.',
//           code: employeeDecision.reason,
//         });
//       }
//       // if (employeeDecision.overage) rehireWarning = employeeDecision;
      
// // if (employeeDecision.overage) {
// //   req.subscriptionWarnings.push(
// //   buildSubscriptionWarning(employeeDecision)
// // );
// // }
// if (employeeDecision.overage) {

//   if (req.body.confirmOverage !== true) {
// await session.abortTransaction();
//     return res.status(409).json({

//       success: false,

//       requiresConfirmation: true,

//       warning:
//         buildSubscriptionWarning(employeeDecision),

//     });

//   }

// }
//       // ✅ لو الموظف ده أدمن، إعادة تفعيله بتزوّد خانة الأدمنز كمان
//       if (user.role === 'admin') {
//         // const adminDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'admins');
//         adminDecision =
//   await SubscriptionService.validateResourceLimit(
//     req.tenantId,
//     'admins'
//   );

//         if (!adminDecision.allowed) {
//           await session.abortTransaction();
//           return res.status(403).json({
//             success: false,
//             message: adminDecision.message || 'You have reached your plan\'s admin limit.',
//             code: adminDecision.reason,
//           });
//         } 
//         // if (adminDecision.overage) rehireWarning = rehireWarning
//         //   ? [rehireWarning, adminDecision]
//         //   : adminDecision;
// //         if (adminDecision.overage) {
// //   req.subscriptionWarnings.push(
// //   buildSubscriptionWarning(adminDecision)
// // );
// // }
// if (adminDecision.overage) {

//   if (req.body.confirmOverage !== true) {
//     await session.abortTransaction();
//     return res.status(409).json({

//       success: false,

//       requiresConfirmation: true,

//       warning:
//         buildSubscriptionWarning(adminDecision),

//     });

//   }

// }

//       }
//     }

//     const now = new Date();

// // ✅ effective timezone الحالي للموظف — نفس سلسلة resolveTimezone المتسقة
// // (workTimezone → Branch الحالي لو فرع واحد → Tenant)
// let effectiveTZ = user.workTimezone;
// if (!effectiveTZ || !isValidTimezone(effectiveTZ)) {
//   const isSingleBranchNow = Array.isArray(user.branches) && user.branches.length === 1;
//   const branchDocForTZ = isSingleBranchNow
//     ? await Branch.findOne({ _id: user.branches[0], tenantId: req.tenantId }).select('timezone').session(session).lean()
//     : null;
//   const tenantDocForTZ = await Tenant.findById(req.tenantId).select('timezone').session(session).lean();
//   effectiveTZ = resolveTimezone(branchDocForTZ, tenantDocForTZ);
// }

// if (
//   lastEmployment &&
//   !lastEmployment.endDate &&
//   lastEmployment.status !== status
// ) {
//   lastEmployment.endDate = now;
//   // ✅ snapshot منفصلة للحظة إغلاق الفترة — قد تختلف عن التايم زون وقت بدايتها
//   lastEmployment.endTimezoneSnapshot = effectiveTZ;
// }

// user.employmentHistory.push({
//   status,
//   startDate: now,
//   endDate: null,
//   reason: reason || null,
//   changedBy: req.user._id,
//   startTimezoneSnapshot: effectiveTZ,   
// });

// //     const now = new Date();
// //     if (
// //   lastEmployment &&
// //   !lastEmployment.endDate &&
// //   lastEmployment.status !== status
// // ) lastEmployment.endDate = now;

// //     user.employmentHistory.push({ status, startDate: now, endDate: null, reason: reason || null,
// //     changedBy: req.user._id,
// //      });



//     user.currentEmploymentStatus = status;
    
//     // terminated / resigned
// if (
//   ['terminated', 'resigned']
//     .includes(status)
// ) {

//   user.employmentEndedAt =
//     now;

//   user.employmentEndReason =
//     reason || '';
// }

// // rehire
// if (status === 'active') {

//   user.rehireDate =
//     now;

//   user.employmentEndedAt =
//     null;

//   user.employmentEndReason =
//     null;
// }
    
//     await user.save({
//   session,
// });

// /* =======================================
//    Create Pending Charges
// ======================================= */

// let employmentEvent = null;

// let subscription = null;

// if (
//   employeeDecision?.overage ||
//   adminDecision?.overage
// ) {

//     employmentEvent =
// user.employmentHistory.at(-1);


//   subscription =
//     await SubscriptionService.getCurrentSubscription(
//       req.tenantId,
//        session,
//     );
// }

// if (employeeDecision?.overage) {



//   await SubscriptionChargeService.createOverageCharge({

//     tenantId: req.tenantId,

//     subscriptionId: subscription._id,

//     resource: 'employees',

//     unitPrice: employeeDecision.unitPrice,

//     quantity: employeeDecision.extraUnits || 1,

//     currency: employeeDecision.currency,



// eventKey:
// `employee:rehire:${employmentEvent._id.toString()}`,

//     metadata: {
//       userId: user._id,
//       userName: user.name,
//     },
//  session,

//   });

// }
// if (adminDecision?.overage) {

  

//   await SubscriptionChargeService.createOverageCharge({

//     tenantId: req.tenantId,

//     subscriptionId: subscription._id,

//     resource: 'admins',

//     unitPrice: adminDecision.unitPrice,

//     quantity: adminDecision.extraUnits || 1,

//     currency: adminDecision.currency,

//     eventKey: `admin:rehire:${employmentEvent._id.toString()}`,

//     metadata: {
//       userId: user._id,
//       userName: user.name,
//     },
//  session,

//   });

// }
//     await Log.create([{
//       tenantId: req.tenantId,
//       userId:   req.user._id,
//       action:   'updateEmploymentStatus',
//       status:   'success',
//       reason:   `Status changed to ${status}`,
//       metadata: { targetUserId: id, newStatus: status, reason },
//     }], {
//   session,
// });
//     await session.commitTransaction();

//     // res.json({ message: 'Employment status updated', user,
//     //    ...(rehireWarning ? { subscriptionWarnings: [].concat(rehireWarning) } : {}),
//     //  });

// return res.json({

//   message: 'Employment status updated',

//   user,

// //  ...(req.subscriptionWarnings.length
// //   ? {
// //       subscriptionWarnings:
// //         req.subscriptionWarnings,
// //     }
// //   : {}),

// });



//   } catch (err) {

//   if (session.inTransaction()) {
//     await session.abortTransaction();
//   }

//   console.error('updateEmploymentStatus error:', err);

//   return res.status(500).json({
//     message: 'Server error',
//   });

// }finally {

// await session.endSession();
//   }

// };

exports.updateEmploymentStatus = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!isValidId(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }
    if (!(await scopeGuard.canAccessUser(req.user, id))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }
    if (!['active', 'resigned', 'terminated', 'suspended'].includes(status)) {
      return res.status(400).json({ message: 'Invalid employment status' });
    }

    const user = await User.findOne({ _id: id, tenantId: req.tenantId }).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const lastEmployment = user.employmentHistory?.at(-1);
    if (lastEmployment?.status === status) {
      return res.status(400).json({ message: `Employee is already ${status}` });
    }

    /* ───────── Billing: rehire = خانة واحدة حسب نوع الحساب ───────── */
    const isRehire        = status === 'active' && lastEmployment?.status !== 'active';
    const billingResource = isRehire ? getBillingResource(user) : null; // null لـ VIEW_CONTROL

    const needsTZLookup = !user.workTimezone || !isValidTimezone(user.workTimezone);
    const singleBranchId =
      Array.isArray(user.branches) && user.branches.length === 1 ? user.branches[0] : null;

    const [billingDecision, branchDocForTZ, tenantDocForTZ] = await Promise.all([
      billingResource
        ? SubscriptionService.validateSingleSlot(req.tenantId, billingResource)
        : null,
      needsTZLookup && singleBranchId
        ? Branch.findOne({ _id: singleBranchId, tenantId: req.tenantId }).select('timezone').lean()
        : null,
      needsTZLookup
        ? Tenant.findById(req.tenantId).select('timezone').lean()
        : null,
    ]);

    if (billingDecision && !billingDecision.allowed) {
      return rejectLimit(req, res, billingDecision, billingResource);
    }
    if (billingDecision?.overage && req.body.confirmOverage !== true) {
      return res.status(409).json({
        success: false,
        requiresConfirmation: true,
        warning: buildSubscriptionWarning(billingDecision),
      });
    }

    /* ───────── Employment history ───────── */
    const now = new Date();
    const effectiveTZ = needsTZLookup
      ? resolveTimezone(branchDocForTZ, tenantDocForTZ)
      : user.workTimezone;

    if (lastEmployment && !lastEmployment.endDate && lastEmployment.status !== status) {
      lastEmployment.endDate = now;
      lastEmployment.endTimezoneSnapshot = effectiveTZ;
    }

    user.employmentHistory.push({
      status,
      startDate: now,
      endDate: null,
      reason: reason || null,
      changedBy: req.user._id,
      startTimezoneSnapshot: effectiveTZ,
    });

    user.currentEmploymentStatus = status;

    if (['terminated', 'resigned'].includes(status)) {
      user.employmentEndedAt = now;
      user.employmentEndReason = reason || '';
    }
    if (status === 'active') {
      user.rehireDate = now;
      user.employmentEndedAt = null;
      user.employmentEndReason = null;
    }

    /* ───────── Transaction (كتابات فقط) ───────── */
    session.startTransaction();

    await user.save({ session });

    if (billingDecision?.overage) {
      const employmentEvent = user.employmentHistory.at(-1);
      const subscription = await SubscriptionService.getCurrentSubscription(req.tenantId, session);
      if (!subscription?._id) throw new Error('Current subscription not found');

      await SubscriptionChargeService.createOverageCharge({
        tenantId: req.tenantId,
        subscriptionId: subscription._id,
        resource: billingResource,
        unitPrice: billingDecision.unitPrice,
        quantity: billingDecision.extraUnits || 1,
        currency: billingDecision.currency,
        eventKey: `${billingResource}:rehire:${employmentEvent._id.toString()}`,
        metadata: { userId: user._id, userName: user.name },
        session,
      });
    }

    await Log.create([{
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'updateEmploymentStatus',
      status: 'success',
      reason: `Status changed to ${status}`,
      metadata: { targetUserId: id, newStatus: status, reason },
    }], { session });

    await session.commitTransaction();

notifyDashboardChanged(req.tenantId, user.branches);

    return res.json({ message: 'Employment status updated', user });

  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    console.error('updateEmploymentStatus error:', err);
    return res.status(500).json({ message: 'Server error' });
  } finally {
    await session.endSession();
  }
};

/* ============================================================
   GET PROFILE
  
   ============================================================ */



   

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.user._id,
      tenantId: req.tenantId
    })
      .select('-password')
      .populate('branches' ,'name timezone location radius allowedIPs')
      .populate('departments', 'name')
      .populate('adminScope.branches', 'name timezone')
  .populate({
  path: 'employmentHistory.changedBy',
  select: 'name email',
})
      .lean(); 


    if (!user)
      return res.status(404).json({ message: 'User not found' });

    const currentEmployment = user.employmentHistory?.at(-1);
    const employmentStatus  = currentEmployment?.status || null;

    // 🔥 هات آخر feedbacks (مثلاً آخر 5)
    const feedback = await Feedback.find({
      tenantId: req.tenantId,
      user: user._id,
      visibleToEmployee: true,
      isDeleted: { $ne: true }
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();


      
//       // تحديد الـ Timezone المستخدم للشيفت (الأولوية الصحيحة)
//     const workTimezone = user.workTimezone || 
//                         (user.branches && user.branches[0]?.timezone) || 
//                         req.tenant?.timezone || 
//                         'UTC';

//                         let timezoneSource = 'tenant';

// if (user.workTimezone) {
//   timezoneSource = 'user';
// }
// else if (user.branches?.[0]?.timezone) {
//   timezoneSource = 'branch';
// }

// ✅ نفس منطق shiftTZ في recalculateDayForUser — مصدر حقيقة واحد
const isMultiBranch = Array.isArray(user.branches) && user.branches.length > 1;
const effectiveBranch = isMultiBranch ? null : (user.branches?.[0] || null);

const tenant = await Tenant.findById(req.tenantId).select('timezone').lean();
const workTimezone = user.workTimezone || resolveTimezone(effectiveBranch, tenant);

let timezoneSource = 'tenant';
if (user.workTimezone) {
  timezoneSource = 'user';
} else if (isValidTimezone(effectiveBranch?.timezone)) {
  timezoneSource = 'branch';
}

    res.json({
      _id:                user._id,
      name:               user.name,
      avatar: buildAvatar(user.profilePicture, ['sm', 'lg']),
      email:              user.email,
      phone: user.phone,
      address: user.address,
      departments: user.departments,
      role:               user.role,
      adminScope:         user.adminScope,
      isActive:           user.isActive,
      isFullyRemote:      user.isFullyRemote === true, 
      employmentStatus,
      employmentStartDate:user.employmentStartDate,
      originalEmploymentStartDate:user.originalEmploymentStartDate,
      workingDaysNames:   user.workingDaysNames,
      
      timezoneSource,
      workTimezone,
      effectiveWorkTimezone: workTimezone,
      isNightShift:       user.isNightShift || false,
      workStartTime:      user.workStartTime,
      workEndTime:        user.workEndTime,
      
      workingHoursPerDay: user.workingHoursPerDay || 8,
      requiredWorkingDays:user.requiredWorkingDays || 5,
      branches:           user.branches,
      salary:             req.user.role === 'admin' ? user.salary : undefined,

      currentEmploymentStatus:
  user.currentEmploymentStatus,

employmentHistory:
  user.employmentHistory || [],

 securitySettings:        user.securitySettings,
  biometricsLastVerifiedAt: user.biometricsLastVerifiedAt,
  biometricsRegisteredAt:  user.biometricsRegisteredAt,
  biometricsEnabled:       user.biometricsEnabled,

      feedback,
    });

  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
};



//updateLanguage
exports.updateLanguage = async (req, res) => {
  try {
    const { language } = req.body;
    if (!['en', 'ar'].includes(language)) {
      return res.status(400).json({ message: 'Invalid language' });
    }

    await User.findOneAndUpdate(
      { _id: req.user._id, tenantId: req.tenantId },
      { $set: { language } }
    );

    res.json({ message: 'Language updated', language });
  } catch (err) {
    console.error('updateLanguage error:', err);
    res.status(500).json({ message: 'Failed to update language' });
  }
};