// /**
//  * helpers/reports/buildUserReportData.js
//  * ─────────────────────────────────────────────────────────────
//  * يبني بيانات تقرير موظف واحد — شهري كامل
//  *
//  * يرجع:
//  * {
//  *   userBasic        — بيانات الموظف
//  *   period           — { type:'month', year, month }
//  *   payrollStatus    — 'approved' | 'draft' | 'not_generated'
//  *   payrollRun       — PayrollRun doc (أو null)
//  *   attendanceStats  — ملخص إحصائي للشهر
//  *   days             — DailyAttendanceSummary[] مرتبة بالتاريخ
//  *   leaves           — Leave[] approved للشهر ده
//  *   overtime         — OvertimeEntry[] approved للشهر
//  *   leaveBalance     — UserLeaveYear للسنة دي
//  * }
//  *
//  * RULES:
//  *  • الموظف لازم يكون currentEmploymentStatus = 'active'
//  *  • requireApprovedPayroll=true (default): لازم PayrollRun approved
//  *    لو false: بيرجع البيانات حتى لو draft أو مفيش payroll خالص
//  *  • mode='readonly' → مفيش recalc
//  */



// /* ============================================================
//    helpers/reports/buildUserReportData.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const mongoose               = require('mongoose');
// const User                   = require('../../../models/User');
// const PayrollRun             = require('../../../models/PayrollRun');
// const Leave                  = require('../../../models/leave.model');
// const OvertimeEntry          = require('../../../models/OvertimeEntry');
// const UserLeaveYear          = require('../../../models/UserLeaveYear');
// const DailyAttendanceSummary = require('../../../models/DailyAttendanceSummary');
// const Feedback               = require('../../../models/Feedback');

// const normaliseDays = require('../shared/normaliseDays');

// const enrichPoliciesWithBranchNames =
//   require('../../payroll/enrichPoliciesWithBranchNames');

// const Tenant = require('../../../models/Tenant');


// const {normalizeDay,resolveTimezone,isValidTimezone} = require('../../normalizeDay');
// const { emptyAttendanceStats, accumulateDayIntoStats, roundObject } = require('../shared/reportHelpers');

// /* ============================================================
//    DATE HELPERS
// ============================================================ */
// // ✅ بعد
// function monthStart(y, m) { return new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0)); }
// function monthEnd(y, m)   { return new Date(Date.UTC(y, m,     1, 0, 0, 0, 0)); }

// /* ============================================================
//    NORMALISERS — pure functions، مش محتاجين تغيير
// ============================================================ */
// function normalisePayrollRun(run) {
//   if (!run) return null;
//   return {
//     id: String(run._id), status: run.status || 'draft',
//     baseSalary: run.baseSalary ?? 0, dailySalary: run.dailySalary ?? 0,
//     hourlySalary: run.hourlySalary ?? 0, netSalary: run.netSalary ?? 0,
//     // ✅ audit trail — الرقم الخام قبل أي تعديل يدوي
//     netSalaryBeforeAdjustment: run.netSalaryBeforeAdjustment ?? run.netSalary ?? 0,
//     manualAdjustment: run.manualAdjustment?.amount
//       ? {
//           amount: run.manualAdjustment.amount,
//           reason: run.manualAdjustment.reason || null,
//           appliedBy: run.manualAdjustment.appliedBy?.name || null,
//           appliedAt: run.manualAdjustment.appliedAt || null,
//         }
//       : null,
//     expectedWorkingDays: run.expectedWorkingDays ?? 0, actualWorkingDays: run.actualWorkingDays ?? 0,
//     deductions: { absence: run.deductions?.absence ?? 0, late: run.deductions?.late ?? 0, earlyLeave: run.deductions?.earlyLeave ?? 0, transit: run.deductions?.transit ?? 0, gap: run.deductions?.gap ?? 0, notEmployed: run.deductions?.notEmployed ?? 0, historical: run.deductions?.historical ?? 0, total: run.deductions?.total ?? 0 },

//     // deductions: { absence: run.deductions?.absence ?? 0, late: run.deductions?.late ?? 0, earlyLeave: run.deductions?.earlyLeave ?? 0, transit: run.deductions?.transit ?? 0, gap: run.deductions?.gap ?? 0, notEmployed: run.deductions?.notEmployed ?? 0, total: run.deductions?.total ?? 0 },
//     // historical: run.deductions?.historical ?? 0,
//     overtime: { total: run.overtime?.total ?? 0, breakdown: run.overtime?.breakdown ?? [] },
//     bonus:    { total: run.bonus?.total    ?? 0, breakdown: run.bonus?.breakdown    ?? [] },
//     details: { paidLeaveDays: run.details?.paidLeaveDays ?? 0, approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0, absences: run.details?.absences ?? 0, lateDeductionDays: run.details?.lateDeductionDays ?? 0 },
//     policyTimeline: run.policyTimeline ?? [],
//     audit: {
//       daily: run.audit?.daily ?? [],
//       policies: run.audit?.policies ?? [],
//       source: run.audit?.source ?? null,
//     },
//     generatedAt: run.generatedAt || null, generatedBy: run.generatedBy || null,
//     regeneratedAt: run.regeneratedAt || null, approvedAt: run.approvedAt || null,
//     approvedBy: run.approvedBy || null, notes: run.notes || null,
//   };
// }

// function normaliseLeaves(leaves) {
//   return (leaves || []).map(l => ({
//     id: String(l._id),
//     leaveType: l.leaveType,
//     startDate: l.startDate,
//     endDate: l.endDate,
//     totalDays: l.totalDays,
//     isPaid: l.isPaid,
//     status: l.status,
//     reason: l.reason || null,
//     decidedBy: l.decidedBy?.name || null,
//     decidedAt: l.decidedAt || null,
//     timezone:
//       l.metadata?.timezoneSnapshot?.timezone || null,
//   }));
// }

// // function normaliseLeaves(leaves) {
// //   return (leaves || []).map(l => ({
// //     id: String(l._id), leaveType: l.leaveType, startDate: l.startDate,
// //     endDate: l.endDate, totalDays: l.totalDays, isPaid: l.isPaid,
// //     status: l.status, reason: l.reason || null, decidedBy: l.decidedBy?.name || null,decidedAt: l.decidedAt || null,
// //   }));
// // }

// function normaliseOvertime(entries) {
//   return (entries || []).map(e => ({
//     id: String(e._id), date: e.date, policyName: e.policyName || null,
// policyVersion: e.policyVersion || null,type: e.type, source: e.source, status: e.status,
//     minutes: e.minutes, cappedMinutes: e.cappedMinutes, amount: e.amount,
//     rateType: e.rateType, multiplier: e.multiplier, fixedRatePerHour: e.fixedRatePerHour || null,
//     hourlySalary: e.hourlySalary, 
//     notes: e.notes || null,
//       // ✅ policy snapshot للعرض حتى لو السياسة اتحذفت
//     // policySnapshot: e.policySnapshot ? {
//     //   policyId:   e.policySnapshot.policyId  || null,
//     //   name:       e.policySnapshot.name      || null,
//     //   scope:      e.policySnapshot.scope     || null,
//     //   timezone:   e.policySnapshot.timezone  || null,
//     //   capturedAt: e.policySnapshot.capturedAt || null,
//     // } : null,
// policySnapshot: e.policySnapshot || null,
//   }));
// }

// function normaliseLeaveBalance(lyDoc) {
//   if (!lyDoc) return null;
//   return {
//     year: lyDoc.year,
//     annual: { total: lyDoc.annual?.total ?? 0, usedPaid: lyDoc.annual?.usedPaid ?? 0, remaining: (lyDoc.annual?.total ?? 0) - (lyDoc.annual?.usedPaid ?? 0) },
//     sick:   { total: lyDoc.sick?.total   ?? 0, usedPaid: lyDoc.sick?.usedPaid   ?? 0, remaining: (lyDoc.sick?.total   ?? 0) - (lyDoc.sick?.usedPaid   ?? 0) },
//     unpaid: { absentDays: lyDoc.unpaid?.absentDays ?? 0, unpaidLeaveDays: lyDoc.unpaid?.unpaidLeaveDays ?? 0 },
//     policySnapshot: lyDoc.policySnapshot || null, effectiveFrom: lyDoc.effectiveFrom || null, effectiveTo: lyDoc.effectiveTo || null,
//   };
// }

// // const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];


// function normaliseFeedback(entries) {
//   return (entries || []).map(f => ({
//     id:                String(f._id),
//     message:           f.message,
//     isWarning:         f.isWarning         || false,
//     visibleToEmployee: f.visibleToEmployee || false,
//     createdBy:         f.createdBy         || null,
//     createdAt:         f.createdAt         || null,
//     isEdited:          f.isEdited          || false,
//     editedAt:          f.editedAt          || null,
//   }));
// };


// /* ============================================================
//    MAIN
//    ✅ tenantId في الـ options
// ============================================================ */
// async function buildUserReportData(userId, year, month, options = {}) {
//   const {
//     tenantId,                        // ✅ مطلوب دايماً
//     requireApprovedPayroll = true,
//     includeLeaves          = true,
//     includeOvertime        = true,
//     includeLeaveBalance    = true,
//      includeFeedback        = true, 
//      timezone ,
//      allowInactiveEmployee = false,
//   } = options;

//       let tz = timezone;

// if (!tz || !isValidTimezone(tz)) {
//   const tenant = tenantId
//     ? await Tenant.findById(tenantId).select('timezone').lean()
//     : null;

//   tz = resolveTimezone(null, tenant);
// }

//   const y   = Number(year), m = Number(month);
//   const uid = new mongoose.Types.ObjectId(String(userId));

//   if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12)
//     throw Object.assign(new Error('Invalid year or month'), { statusCode: 400 });

//   // ✅ tenantId في الـ User query
//   const userQuery = { _id: uid };
//   if (tenantId) userQuery.tenantId = tenantId;

//   const user = await User.findOne(userQuery)
//     .populate('branches', 'name').populate('departments', 'name').populate('adminScope.branches', 'name').lean();

//   if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });



//   const empStatus = user.currentEmploymentStatus || 'active';
//   if (!allowInactiveEmployee && empStatus !== 'active')
//     throw Object.assign(new Error(`Employee is not active (status: ${empStatus})`), { statusCode: 403, employmentStatus: empStatus });

//   const start = monthStart(y, m), end = monthEnd(y, m);

//   // ✅ tenantId في كل الـ queries
//   const tenantFilter = tenantId ? { tenantId } : {};

//   const queries = [
//     // [0] PayrollRun
//    PayrollRun.findOne({ user: uid, 'period.year': y, 'period.month': m, ...tenantFilter }).sort({ createdAt: -1 }).populate('generatedBy', 'name email')
// .populate('regeneratedBy', 'name email')
// .populate('approvedBy', 'name email')
// .populate('manualAdjustment.appliedBy', 'name email')
// .sort({ createdAt: -1 }).lean(),

//     // [1] DailyAttendanceSummary
//     DailyAttendanceSummary.find({ user: uid, date: { $gte: start, $lt: end }, ...tenantFilter }).sort({ date: 1 }).lean(),
//   ];

//   if (includeLeaves) {
//     queries.push(
//       // [2] Leaves
//       Leave.find({
//         user: uid,
//         status: { $in: ['approved', 'pending'] },
//         $or: [
//           { startDate: { $gte: start, $lt: end } },
//           { endDate:   { $gte: start, $lt: end } },
//           { startDate: { $lt: start }, endDate: { $gte: end } },
//         ],
//         ...tenantFilter,
//       }).populate('decidedBy', 'name email').sort({ startDate: 1 }).lean()
//     );
//   }

//   if (includeOvertime) {
//     queries.push(
//       // [3] OvertimeEntries
//       OvertimeEntry.find({ user: uid, date: { $gte: start, $lt: end }, status: 'approved', ...tenantFilter }).sort({ date: 1 }).lean()
//     );
//   }

//   if (includeLeaveBalance) {
//     queries.push(
//       // [4] UserLeaveYear
//       UserLeaveYear.findOne({ user: uid, year: y, ...tenantFilter }).lean()
//     );
//   }

//     if (includeFeedback) {
//     queries.push(
//       // ✅ بنجيب الـ feedback اللي مش محذوف فقط
//       Feedback.find({
//         user: uid, isDeleted: { $ne: true }, ...tenantFilter,
//       }).sort({ createdAt: -1 }).lean()
//     );
//   }

//   const results = await Promise.all(queries);

//   let qi = 0;
//   const payrollRunRaw = results[qi++];
//   const daysRaw       = results[qi++];
//   const leavesRaw     = includeLeaves       ? results[qi++] : [];
//   const overtimeRaw   = includeOvertime     ? results[qi++] : [];

// //   const overtimePolicies = [
// //   ...new Map(
// //     (overtimeRaw || [])
// //       .filter(e => e.policySnapshot)
// //       .map(e => {
// //         const p = e.policySnapshot;

// //         return [
// //           `${p.policyId}-${p.version}`,
// //           {
// //             ...p,

// //             effectiveFrom:
// //               p.effectiveFrom || null,

// //             effectiveTo:
// //               p.effectiveTo || null,

// //             rules:
// //               p.rules || [],

// //             monthlyCapMinutes:
// //               p.monthlyCapMinutes || null,
// //           }
// //         ];
// //       })
// //   ).values()
// // ];

//   const leaveYearRaw  = includeLeaveBalance ? results[qi++] : null;
// const feedbackRaw   = includeFeedback     ? results[qi++] : [];  

//   let payrollStatus = 'not_generated';
//   if (payrollRunRaw) payrollStatus = payrollRunRaw.status;

//   // const attStats = emptyAttendanceStats();
//   // for (const d of daysRaw) accumulateDayIntoStats(attStats, d);
//   // ✅ بعد — normalise الأول، وبعدين accumulate
// // const normalisedDays = normaliseDays(daysRaw, tz);

// const sourceDays =
//   payrollRunRaw?.audit?.daily?.length
//     ? payrollRunRaw.audit.daily
//     : daysRaw;

    
// const normalisedDays = normaliseDays(
//   sourceDays,
//   tz
// );
// const attStats = emptyAttendanceStats();
// for (const d of normalisedDays) accumulateDayIntoStats(attStats, d);


//   // attStats.remoteWorkDays = daysRaw.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
//   // attStats.onsiteWorkDays = daysRaw.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
//   // ✅ في الـ attStats
// attStats.remoteWorkDays = normalisedDays.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
// attStats.onsiteWorkDays = normalisedDays.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
//   roundObject(attStats);

//   const userBasic = {
//     id: String(user._id), name: user.name, email: user.email, role: user.role,
//     salary: user.salary, workStartTime: user.workStartTime, workEndTime: user.workEndTime,
//         workTimezone:     user.workTimezone || null,  

//     workingDaysNames: user.workingDaysNames || [], workingHoursPerDay: user.workingHoursPerDay || 8,
//     isNightShift: user.isNightShift || false,
//     branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
//     departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),
//     currentStatus: empStatus, employmentStartDate: user.employmentStartDate || null,
//     originalEmploymentStartDate: user.originalEmploymentStartDate || null,
//     employmentHistory: user.employmentHistory || [],
//     adminScope: user.adminScope ? { type: user.adminScope.type, branches: (user.adminScope.branches || []).map(b => ({ id: b._id, name: b.name })) } : null,
//   };
//  // ── Feedback summary ─────────────────────────────────────
//   const allFeedback = normaliseFeedback(feedbackRaw);
//   const feedbackSummary = {
//     total:    allFeedback.length,
//     warnings: allFeedback.filter(f => f.isWarning).length,
//     notes:    allFeedback.filter(f => !f.isWarning).length,
//     entries:  allFeedback,
//   };






// // console.log(
// //   'OT policies:',
// //   payrollRunRaw?.overtime?.policyTimeline
// // );

// // console.log(
// //   'Bonus policies:',
// //   payrollRunRaw?.bonus?.policyTimeline
// // );

//   return {
//     userBasic,
//     period:         { type: 'month', year: y, month: m },
//     payrollStatus,
//     payrollRun:     normalisePayrollRun(payrollRunRaw),
//     attendanceStats: attStats,
//     // days:  normaliseDays(daysRaw,tz),
//     // ✅ في الـ return
// days: normalisedDays,  // ← بدل normaliseDays(daysRaw, tz)
//     leaves:         normaliseLeaves(leavesRaw),
//     overtime:       normaliseOvertime(overtimeRaw),
//     leaveBalance:   normaliseLeaveBalance(leaveYearRaw),
//      feedback:        feedbackSummary, 
// attendancePolicies:
//   await enrichPoliciesWithBranchNames(
//     payrollRunRaw?.policyTimeline || [],
//     tenantId
//   ),
//   // overtimePolicies,
//   // overtimePolicies:
//   // payrollRunRaw?.overtime?.policyTimeline || [],
// overtimePolicies:
//   await enrichPoliciesWithBranchNames(
//     payrollRunRaw?.overtime?.policyTimeline || [],
//     tenantId
//   ),
// // bonusPolicies:
// //   payrollRunRaw?.bonus?.policyTimeline || [],

// bonusPolicies:
//   await enrichPoliciesWithBranchNames(
//     payrollRunRaw?.bonus?.policyTimeline || [],
//     tenantId
//   ),
  
//   allowedTransitMinutes:
//   user.allowedTransitMinutes ?? null,
//      timezone: tz,
//   };
// }

// module.exports = buildUserReportData;



/**
 * helpers/reports/buildUserReportData.js
 * ─────────────────────────────────────────────────────────────
 * يبني بيانات تقرير موظف واحد — شهري كامل
 *
 * يرجع:
 * {
 *   userBasic        — بيانات الموظف
 *   period           — { type:'month', year, month }
 *   payrollStatus    — 'approved' | 'draft' | 'not_generated'
 *   payrollRun       — PayrollRun doc (أو null)
 *   attendanceStats  — ملخص إحصائي للشهر
 *   days             — DailyAttendanceSummary[] مرتبة بالتاريخ
 *   leaves           — Leave[] approved للشهر ده
 *   overtime         — OvertimeEntry[] approved للشهر
 *   leaveBalance     — UserLeaveYear للسنة دي
 * }
 *
 * RULES:
 *  • الموظف لازم يكون currentEmploymentStatus = 'active'
 *  • requireApprovedPayroll=true (default): لازم PayrollRun approved
 *    لو false: بيرجع البيانات حتى لو draft أو مفيش payroll خالص
 *  • mode='readonly' → مفيش recalc
 */



/* ============================================================
   helpers/reports/buildUserReportData.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ✅ days بترجع كل أيام الشهر كامل (زي الفرونت) — مش بس الأيام
      اللي ليها DailyAttendanceSummary فعلي في الداتابيز
   ============================================================ */

const mongoose               = require('mongoose');
const User                   = require('../../../models/User');
const PayrollRun             = require('../../../models/PayrollRun');
const Leave                  = require('../../../models/leave.model');
const OvertimeEntry          = require('../../../models/OvertimeEntry');
const UserLeaveYear          = require('../../../models/UserLeaveYear');
const DailyAttendanceSummary = require('../../../models/DailyAttendanceSummary');
const Feedback               = require('../../../models/Feedback');

const normaliseDays = require('../shared/normaliseDays');

const enrichPoliciesWithBranchNames =
  require('../../payroll/enrichPoliciesWithBranchNames');

const Tenant = require('../../../models/Tenant');

// ✅ نفس المحرك اللي بيستخدمه previewPayroll في الفرونت
// عشان نجيب شهر كامل (PRE_WORKGUARD / NOT_EMPLOYED / NO_DATA) حتى لو مفيش PayrollRun
const calcPayrollForUser = require('../../calcPayrollForUser');

const {normalizeDay,resolveTimezone,isValidTimezone} = require('../../normalizeDay');
const { emptyAttendanceStats, accumulateDayIntoStats, roundObject } = require('../shared/reportHelpers');
const SalaryAdvance = require('../../../models/SalaryAdvance');


/* ============================================================
   DATE HELPERS
============================================================ */
// ✅ بعد
function monthStart(y, m) { return new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0)); }
function monthEnd(y, m)   { return new Date(Date.UTC(y, m,     1, 0, 0, 0, 0)); }

/* ============================================================
   NORMALISERS — pure functions، مش محتاجين تغيير
============================================================ */
function normalisePayrollRun(run) {
  if (!run) return null;
  return {
    id: String(run._id), status: run.status || 'draft',
    baseSalary: run.baseSalary ?? 0, dailySalary: run.dailySalary ?? 0,
    hourlySalary: run.hourlySalary ?? 0, netSalary: run.netSalary ?? 0,
    // ✅ audit trail — الرقم الخام قبل أي تعديل يدوي
    netSalaryBeforeAdjustment: run.netSalaryBeforeAdjustment ?? run.netSalary ?? 0,
    manualAdjustment: run.manualAdjustment?.amount
      ? {
          amount: run.manualAdjustment.amount,
          reason: run.manualAdjustment.reason || null,
          appliedBy: run.manualAdjustment.appliedBy?.name || null,
          appliedAt: run.manualAdjustment.appliedAt || null,
        }
      : null,
    expectedWorkingDays: run.expectedWorkingDays ?? 0, actualWorkingDays: run.actualWorkingDays ?? 0,
    deductions: { absence: run.deductions?.absence ?? 0, late: run.deductions?.late ?? 0, earlyLeave: run.deductions?.earlyLeave ?? 0, transit: run.deductions?.transit ?? 0, gap: run.deductions?.gap ?? 0, notEmployed: run.deductions?.notEmployed ?? 0, historical: run.deductions?.historical ?? 0, total: run.deductions?.total ?? 0 },

    // deductions: { absence: run.deductions?.absence ?? 0, late: run.deductions?.late ?? 0, earlyLeave: run.deductions?.earlyLeave ?? 0, transit: run.deductions?.transit ?? 0, gap: run.deductions?.gap ?? 0, notEmployed: run.deductions?.notEmployed ?? 0, total: run.deductions?.total ?? 0 },
    // historical: run.deductions?.historical ?? 0,
    overtime: { total: run.overtime?.total ?? 0, breakdown: run.overtime?.breakdown ?? [] },
    bonus:    { total: run.bonus?.total    ?? 0, breakdown: run.bonus?.breakdown    ?? [] },

    advances: { total: run.advances?.total ?? 0, breakdown: run.advances?.breakdown ?? [] },
    details: { paidLeaveDays: run.details?.paidLeaveDays ?? 0, approvedUnpaidDays: run.details?.approvedUnpaidDays ?? 0, absences: run.details?.absences ?? 0, lateDeductionDays: run.details?.lateDeductionDays ?? 0 },
    policyTimeline: run.policyTimeline ?? [],
    audit: {
      daily: run.audit?.daily ?? [],
      policies: run.audit?.policies ?? [],
      source: run.audit?.source ?? null,
    },
    generatedAt: run.generatedAt || null, generatedBy: run.generatedBy || null,
    regeneratedAt: run.regeneratedAt || null, approvedAt: run.approvedAt || null,
    approvedBy: run.approvedBy || null, notes: run.notes || null,
  };
}

function normaliseLeaves(leaves) {
  return (leaves || []).map(l => ({
    id: String(l._id),
    leaveType: l.leaveType,
    startDate: l.startDate,
    endDate: l.endDate,
    // totalDays: l.totalDays,
        totalDays: l.workingDays ?? l.totalDays,   // ✅ أيام العمل الفعلية بعد الكنسل الجزئي

    isPaid: l.isPaid,
    status: l.status,
        partialCancel: !!l.metadata?.partialCancel, // ✅ جديد

    reason: l.reason || null,
    decidedBy: l.decidedBy?.name || null,
    decidedAt: l.decidedAt || null,
    timezone:
      l.metadata?.timezoneSnapshot?.timezone || null,
  }));
}

// function normaliseLeaves(leaves) {
//   return (leaves || []).map(l => ({
//     id: String(l._id), leaveType: l.leaveType, startDate: l.startDate,
//     endDate: l.endDate, totalDays: l.totalDays, isPaid: l.isPaid,
//     status: l.status, reason: l.reason || null, decidedBy: l.decidedBy?.name || null,decidedAt: l.decidedAt || null,
//   }));
// }

function normaliseOvertime(entries) {
  return (entries || []).map(e => ({
    id: String(e._id), date: e.date, policyName: e.policyName || null,
policyVersion: e.policyVersion || null,type: e.type, source: e.source, status: e.status,
    minutes: e.minutes, cappedMinutes: e.cappedMinutes, amount: e.amount,
    rateType: e.rateType, multiplier: e.multiplier, fixedRatePerHour: e.fixedRatePerHour || null,
    hourlySalary: e.hourlySalary, 
    notes: e.notes || null,
      // ✅ policy snapshot للعرض حتى لو السياسة اتحذفت
    // policySnapshot: e.policySnapshot ? {
    //   policyId:   e.policySnapshot.policyId  || null,
    //   name:       e.policySnapshot.name      || null,
    //   scope:      e.policySnapshot.scope     || null,
    //   timezone:   e.policySnapshot.timezone  || null,
    //   capturedAt: e.policySnapshot.capturedAt || null,
    // } : null,
policySnapshot: e.policySnapshot || null,
  }));
}

function normaliseLeaveBalance(lyDoc) {
  if (!lyDoc) return null;
  return {
    year: lyDoc.year,
    annual: { total: lyDoc.annual?.total ?? 0, usedPaid: lyDoc.annual?.usedPaid ?? 0, remaining: (lyDoc.annual?.total ?? 0) - (lyDoc.annual?.usedPaid ?? 0) },
    sick:   { total: lyDoc.sick?.total   ?? 0, usedPaid: lyDoc.sick?.usedPaid   ?? 0, remaining: (lyDoc.sick?.total   ?? 0) - (lyDoc.sick?.usedPaid   ?? 0) },
    unpaid: { absentDays: lyDoc.unpaid?.absentDays ?? 0, unpaidLeaveDays: lyDoc.unpaid?.unpaidLeaveDays ?? 0 },
    policySnapshot: lyDoc.policySnapshot || null, effectiveFrom: lyDoc.effectiveFrom || null, effectiveTo: lyDoc.effectiveTo || null,
  };
}

// const WEEKDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];


function normaliseFeedback(entries) {
  return (entries || []).map(f => ({
    id:                String(f._id),
    message:           f.message,
    isWarning:         f.isWarning         || false,
    visibleToEmployee: f.visibleToEmployee || false,
    createdBy:         f.createdBy         || null,
    createdAt:         f.createdAt         || null,
    isEdited:          f.isEdited          || false,
    editedAt:          f.editedAt          || null,
  }));
};

function normaliseAdvances(advances, y, m) {
  const c = (list, status, field) =>
    (list || []).reduce(
      (s, i) => (!status || i.status === status ? s + Math.round((i[field] || 0) * 100) : s), 0);

  const items = (advances || []).map(a => {
    const p = (a.installments || []).find(i => i.year === y && i.month === m) || null;
    return {
      id: String(a._id),
      status: a.status,
      amount: a.amount,
      installmentsCount: a.installmentsCount,
      reason: a.reason,
      approvedAt: a.approvedAt || null,
      disbursedAt: a.disbursedAt || null,
      disbursedBy: a.disbursedBy?.name || null,
      deductedAmount: c(a.installments, 'deducted', 'deductedAmount') / 100,
      remainingAmount: a.status === 'cancelled'
        ? (a.cancellation?.remainingAmount ?? 0)
        : c(a.installments, 'scheduled', 'amount') / 100,
      cancellation: a.status === 'cancelled' ? {
        reason: a.cancellation?.reason || null,
        settlementMethod: a.cancellation?.settlementMethod || null,
        remainingAmount: a.cancellation?.remainingAmount ?? 0,
        at: a.cancellation?.at || null,
      } : null,
     
      thisPeriod: p ? {
        year: p.year, month: p.month, amount: p.amount,
        deductedAmount: p.deductedAmount || 0, carriedAmount: p.carriedAmount || 0, status: p.status,
      } : null,
      installments: (a.installments || []).map(i => ({
        year: i.year, month: i.month, amount: i.amount,
        deductedAmount: i.deductedAmount || 0, carriedAmount: i.carriedAmount || 0, status: i.status,
      })),
    };
  });

  const outstandingTotal = items
    .filter(a => a.status === 'disbursed')
    .reduce((s, a) => s + Math.round(a.remainingAmount * 100), 0) / 100;

  return { items, outstandingTotal };
}

/* ============================================================
   MAIN
   ✅ tenantId في الـ options
============================================================ */
async function buildUserReportData(userId, year, month, options = {}) {
  const {
    tenantId,                        // ✅ مطلوب دايماً
    requireApprovedPayroll = true,
    includeLeaves          = true,
    includeOvertime        = true,
    includeLeaveBalance    = true,
     includeFeedback        = true, 
     timezone ,
     allowInactiveEmployee = false,
     includeAdvances = true,

  } = options;

      let tz = timezone;

if (!tz || !isValidTimezone(tz)) {
  const tenant = tenantId
    ? await Tenant.findById(tenantId).select('timezone').lean()
    : null;

  tz = resolveTimezone(null, tenant);
}

  const y   = Number(year), m = Number(month);
  const uid = new mongoose.Types.ObjectId(String(userId));

  if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12)
    throw Object.assign(new Error('Invalid year or month'), { statusCode: 400 });

  // ✅ tenantId في الـ User query
  const userQuery = { _id: uid };
  if (tenantId) userQuery.tenantId = tenantId;

  const user = await User.findOne(userQuery)
    .populate('branches', 'name').populate('departments', 'name').populate('adminScope.branches', 'name').lean();

  if (!user) throw Object.assign(new Error('User not found'), { statusCode: 404 });



  const empStatus = user.currentEmploymentStatus || 'active';
  if (!allowInactiveEmployee && empStatus !== 'active')
    throw Object.assign(new Error(`Employee is not active (status: ${empStatus})`), { statusCode: 403, employmentStatus: empStatus });

  const start = monthStart(y, m), end = monthEnd(y, m);

  // ✅ tenantId في كل الـ queries
  const tenantFilter = tenantId ? { tenantId } : {};

  const queries = [
    // [0] PayrollRun
   PayrollRun.findOne({ user: uid, 'period.year': y, 'period.month': m, ...tenantFilter }).sort({ createdAt: -1 }).populate('generatedBy', 'name email')
.populate('regeneratedBy', 'name email')
.populate('approvedBy', 'name email')
.populate('manualAdjustment.appliedBy', 'name email')
.sort({ createdAt: -1 }).lean(),

    // [1] DailyAttendanceSummary
    DailyAttendanceSummary.find({ user: uid, date: { $gte: start, $lt: end }, ...tenantFilter }).sort({ date: 1 }).lean(),
  ];

  if (includeLeaves) {
    queries.push(
      // [2] Leaves
      Leave.find({
        user: uid,
        status: { $in: ['approved', 'pending'] },
        $or: [
          { startDate: { $gte: start, $lt: end } },
          { endDate:   { $gte: start, $lt: end } },
          { startDate: { $lt: start }, endDate: { $gte: end } },
        ],
        ...tenantFilter,
      }).populate('decidedBy', 'name email').sort({ startDate: 1 }).lean()
    );
  }

  if (includeOvertime) {
    queries.push(
      // [3] OvertimeEntries
      OvertimeEntry.find({ user: uid, date: { $gte: start, $lt: end }, status: 'approved', ...tenantFilter }).sort({ date: 1 }).lean()
    );
  }

  if (includeLeaveBalance) {
    queries.push(
      // [4] UserLeaveYear
      UserLeaveYear.findOne({ user: uid, year: y, ...tenantFilter }).lean()
    );
  }

    if (includeFeedback) {
    queries.push(
      // ✅ بنجيب الـ feedback اللي مش محذوف فقط
      Feedback.find({
        user: uid, isDeleted: { $ne: true }, ...tenantFilter,
      }).sort({ createdAt: -1 }).lean()
    );
  }

if (includeAdvances) {
  queries.push(
    SalaryAdvance.find({
      user: uid, ...tenantFilter,
      $or: [
        { status: { $in: ['approved', 'disbursed'] } },
        { installments: { $elemMatch: { year: y, month: m } } },
      ],
    }).populate('disbursedBy', 'name').sort({ createdAt: -1 }).lean()
  );
}
  
  const results = await Promise.all(queries);

  let qi = 0;
  const payrollRunRaw = results[qi++];
  const daysRaw       = results[qi++];
  const leavesRaw     = includeLeaves       ? results[qi++] : [];
  const overtimeRaw   = includeOvertime     ? results[qi++] : [];

//   const overtimePolicies = [
//   ...new Map(
//     (overtimeRaw || [])
//       .filter(e => e.policySnapshot)
//       .map(e => {
//         const p = e.policySnapshot;

//         return [
//           `${p.policyId}-${p.version}`,
//           {
//             ...p,

//             effectiveFrom:
//               p.effectiveFrom || null,

//             effectiveTo:
//               p.effectiveTo || null,

//             rules:
//               p.rules || [],

//             monthlyCapMinutes:
//               p.monthlyCapMinutes || null,
//           }
//         ];
//       })
//   ).values()
// ];

  const leaveYearRaw  = includeLeaveBalance ? results[qi++] : null;
const feedbackRaw   = includeFeedback     ? results[qi++] : [];  

const advancesRaw = includeAdvances ? results[qi++] : [];

const reportOvertime =
  payrollRunRaw?.overtime?.breakdown?.length
    ? payrollRunRaw.overtime.breakdown
    : overtimeRaw;

  let payrollStatus = 'not_generated';
  if (payrollRunRaw) payrollStatus = payrollRunRaw.status;

  // const attStats = emptyAttendanceStats();
  // for (const d of daysRaw) accumulateDayIntoStats(attStats, d);
  // ✅ بعد — normalise الأول، وبعدين accumulate
// const normalisedDays = normaliseDays(daysRaw, tz);

  /* ──────────────────────────────────────────────────────────
     ✅ NEW: مصدر أيام الشهر — بنفس منطق الفرونت
     الفرونت (PayrollRunDetailsPage) بينادي previewPayroll دايمًا
     (سواء فيه run أو مفيش) عشان يجيب الشهر كامل من محرك الحساب،
     مش بس الأيام اللي ليها DailyAttendanceSummary فعلي.

     الأولوية:
       1) payrollRunRaw.audit.daily لو موجود (شهر كامل بالفعل،
          اتخزن وقت الـ generate — مفيش داعي نعيد حسابه)
       2) لو مفيش run محفوظ → ننادي calcPayrollForUser بنفس طريقة
          previewPayroll عشان نجيب شهر كامل (PRE_WORKGUARD /
          NOT_EMPLOYED / NO_DATA / إلخ)
       3) لو الحساب فشل لأي سبب (مثلاً workforceParticipation
          مانع، أو أي خطأ تاني) → fallback لـ daysRaw الخام
          زي السلوك القديم بالظبط (zero breakage)
  ────────────────────────────────────────────────────────── */
  let sourceDays;

  if (payrollRunRaw?.audit?.daily?.length) {
    sourceDays = payrollRunRaw.audit.daily;
  } else {
    try {
      const preview = await calcPayrollForUser(
        userId,
        tenantId,
        y,
        m,
        tz // display only
      );

      sourceDays = preview?.audit?.daily?.length
        ? preview.audit.daily
        : daysRaw;
    } catch (err) {
      // ✅ أي فشل في الحساب اللحظي — نرجع للسلوك القديم زي ما هو
      sourceDays = daysRaw;
    }
  }

const normalisedDays = normaliseDays(
  sourceDays,
  tz
);
const attStats = emptyAttendanceStats();
for (const d of normalisedDays) accumulateDayIntoStats(attStats, d);


  // attStats.remoteWorkDays = daysRaw.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
  // attStats.onsiteWorkDays = daysRaw.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
  // ✅ في الـ attStats
attStats.remoteWorkDays = normalisedDays.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode === 'REMOTE').length;
attStats.onsiteWorkDays = normalisedDays.filter(d => d.decisionType === 'WORKING_DAY' && d.workMode !== 'REMOTE').length;
  roundObject(attStats);


    // ✅ لو فيه PayrollRun اتعمل للشهر ده، استخدمي الـ snapshot المحفوظ
  // وقت الـ generate بدل البيانات الحية — عشان تقارير الشهور القديمة
  // متتأثرش لو الموظف اتغيّر مرتبه/ساعاته/فروعه بعد كده.
  // نفس المنطق اللي PayrollRunDetailsPage.jsx بيستخدمه في الفرونت.
  const snap = payrollRunRaw?.employeeSnapshot || null;


  const userBasic = {
    id: String(user._id), name: user.name, email: user.email,
     phone: user.phone || null,
  address: user.address || null,
  role: snap?.role ?? user.role,
    // salary: user.salary, workStartTime: user.workStartTime, workEndTime: user.workEndTime,

     salary: snap?.salary ?? user.salary,
    workStartTime: snap?.workStartTime ?? user.workStartTime,
    workEndTime: snap?.workEndTime ?? user.workEndTime,
       workTimezone:     snap?.workTimezone || user.workTimezone || null,  

    // workingDaysNames: user.workingDaysNames || [], workingHoursPerDay: user.workingHoursPerDay || 8,
    // isNightShift: user.isNightShift || false,
    // branches:    (user.branches    || []).map(b => ({ id: b._id, name: b.name })),
    // departments: (user.departments || []).map(d => ({ id: d._id, name: d.name })),

      workingDaysNames: snap?.workingDaysNames || user.workingDaysNames || [],
    workingHoursPerDay: snap?.workingHoursPerDay ?? user.workingHoursPerDay ?? 8,
    isNightShift: snap?.isNightShift ?? user.isNightShift ?? false,
    branches:    (snap?.branches    || user.branches    || []).map(b => ({ id: b._id, name: b.name })),
    departments: (snap?.departments || user.departments || []).map(d => ({ id: d._id, name: d.name })),
    isSnapshotData: !!snap,   // ✅ يفيد الفرونت في عرض ملاحظة "بيانات كما كانت وقت التقرير"

    currentStatus: empStatus, 
    currentEmploymentStatus: user.currentEmploymentStatus,
    employmentEndedAt: user.employmentEndedAt || null,
employmentEndReason: user.employmentEndReason || null,
    employmentStartDate: user.employmentStartDate || null,
    originalEmploymentStartDate: user.originalEmploymentStartDate || null,
    employmentHistory: user.employmentHistory || [],
        adminScope: (snap?.adminScope ?? user.adminScope)
      ? {
          type: (snap?.adminScope ?? user.adminScope).type,
          branches: ((snap?.adminScope ?? user.adminScope).branches || []).map(b => ({ id: b._id, name: b.name })),
        }
      : null,
    requiredWorkingDays: snap?.requiredWorkingDays ?? user.requiredWorkingDays ?? null,

    // adminScope: user.adminScope ? { type: user.adminScope.type, branches: (user.adminScope.branches || []).map(b => ({ id: b._id, name: b.name })) } : null,
  };
 // ── Feedback summary ─────────────────────────────────────
  const allFeedback = normaliseFeedback(feedbackRaw);
  const feedbackSummary = {
    total:    allFeedback.length,
    warnings: allFeedback.filter(f => f.isWarning).length,
    notes:    allFeedback.filter(f => !f.isWarning).length,
    entries:  allFeedback,
  };






// console.log(
//   'OT policies:',
//   payrollRunRaw?.overtime?.policyTimeline
// );

// console.log(
//   'Bonus policies:',
//   payrollRunRaw?.bonus?.policyTimeline
// );

function normaliseAttendancePolicyTimeline(policies = []) {
  return policies.map(p => ({
    ...p,

    effectiveFrom:
      p.effectiveFrom ??
      p.from ??
      null,

    effectiveTo:
      p.effectiveTo ??
      p.to ??
      null,
  }));
}

const attendancePolicySource =
  payrollRunRaw?.audit?.policies?.length
    ? payrollRunRaw.audit.policies
    : payrollRunRaw?.policyTimeline || [];

  return {
    userBasic,
    timezone: tz,
    period:         { type: 'month', year: y, month: m },
    payrollStatus,
    payrollRun:     normalisePayrollRun(payrollRunRaw),
    attendanceStats: attStats,
    // days:  normaliseDays(daysRaw,tz),
    // ✅ في الـ return
days: normalisedDays,  // ← بدل normaliseDays(daysRaw, tz)
    leaves:         normaliseLeaves(leavesRaw),
    // overtime:       normaliseOvertime(overtimeRaw),
    overtime:       normaliseOvertime(reportOvertime),

    leaveBalance:   normaliseLeaveBalance(leaveYearRaw),

    salaryAdvances: normaliseAdvances(advancesRaw, y, m),

     feedback:        feedbackSummary, 
// attendancePolicies:
//   await enrichPoliciesWithBranchNames(
//     payrollRunRaw?.policyTimeline || [],
//     tenantId
//   ),

attendancePolicies:
  await enrichPoliciesWithBranchNames(
    normaliseAttendancePolicyTimeline(
      attendancePolicySource
    ),
    tenantId
  ),
  // overtimePolicies,
  // overtimePolicies:
  // payrollRunRaw?.overtime?.policyTimeline || [],
overtimePolicies:
  await enrichPoliciesWithBranchNames(
    payrollRunRaw?.overtime?.policyTimeline || [],
    tenantId
  ),
// bonusPolicies:
//   payrollRunRaw?.bonus?.policyTimeline || [],

bonusPolicies:
  await enrichPoliciesWithBranchNames(
    payrollRunRaw?.bonus?.policyTimeline || [],
    tenantId
  ),
  
  allowedTransitMinutes:
  snap?.allowedTransitMinutes ?? user.allowedTransitMinutes ?? null,
  // user.allowedTransitMinutes ?? null,
  //    timezone: tz,
  };
}

module.exports = buildUserReportData;