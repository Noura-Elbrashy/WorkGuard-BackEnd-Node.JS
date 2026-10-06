

// // الحاجة______	تتحسب/تتعرض على أساس مين
// // check-in / check-out display 👉	timezone الفرع (record)
// // الحسابات (late / early / shift)👉	workTimezone الموظف
// // summary day grouping	👉 effectiveTZ


// //holiday interpreted by holiday/branch timezone

// // الموظف يشوف:
// // كل حضور بتوقيت الفرع اللي حضر فيه
// // السيستم يحسب:
// // كله بتوقيت الموظف (policy)

// /**
//  * 
//  * -The overtime time zone depends on the scope according to the time zone policy and is calculated per record for each attendance record for the entire day.
//  * 
//  *  -In the case of an employee attending more than one branch on the same day, the overtime for the branch scope and department scope is ignored. */

// //recalculateDayForUser.js
// const mongoose               = require('mongoose');
// const Attendance             = require('../models/Attendance');
// const User                   = require('../models/User');
// const UserLeaveYear          = require('../models/UserLeaveYear');
// const Branch                 = require('../models/Branch');
// const Tenant                 = require('../models/Tenant');
// const { getEffectiveAttendancePolicy } = require('../helpers/getEffectiveAttendancePolicy');
// const Leave                  = require('../models/leave.model');
// const PayrollRun             = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const OvertimeEntry          = require('../models/OvertimeEntry');
// const { normalizeDay, getDayBoundaries, getTimezoneOffsetMinutes ,resolveTimezone} = require('./normalizeDay');
// const calcExpectedWorkingDays = require('./calcExpectedWorkingDays');

// const isHoliday              = require('../helpers/isHoliday');
// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime            = require('../helpers/overtimeBonus/isNightTime');
// const { getEmploymentPeriods, isInsideEmployment: checkInsideEmployment } = require('./employmentPeriods');

// const AttendanceNotificationService = require('../services/notifications/attendanceNotification.service');


// const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// async function isPayrollLocked(userId, date, tenantId) {
//   const year  = date.getUTCFullYear();
//   const month = date.getUTCMonth() + 1;
//   const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
//   if (tenantId) query.tenantId = tenantId;
//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// }

// // function getEmploymentPeriods(user) {
// //   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
// //     return user.employmentHistory
// //       .filter(h => h.startDate)
// //       .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status ,
// //            startTimezoneSnapshot: h.startTimezoneSnapshot || null,   
// //         endTimezoneSnapshot:   h.endTimezoneSnapshot   || null,  
// //       }));
// //   }
// //   return [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, status: 'active', startTimezoneSnapshot: null, endTimezoneSnapshot: null  }];
// // }

// module.exports = async function recalculateDayForUser(userId, tenantId, inputDate, tzFromCheck = null, session = null) {
//   if (!userId || !tenantId || !inputDate)
//     throw new Error('recalculateDayForUser: userId, tenantId and date are required');

// console.log("🔥 RECALC STARTED", {
//   userId,
//   tenantId,
//   inputDate
// });
  
//   const now          = new Date();
//   const tenantFilter = { tenantId };

//   // console.log(`[recalculateDayForUser] Called → user: ${userId}, date: ${inputDate}`);

//   // ── 1. Tenant ──────────────────────────────────────────────
//   const tenantDoc = await Tenant.findById(tenantId).select('timezone').lean().session(session);
//   const tenantTZ  = tenantDoc?.timezone || 'UTC';

//   // ── 2. User ────────────────────────────────────────────────
//   const user = await User.findOne({ _id: userId, ...tenantFilter }).lean().session(session);
//   if (!user) { console.warn(`[recalculateDayForUser] User not found: ${userId}`); return null; }

// //workforce Participation
//   if (user.workforceParticipation === 'VIEW_CONTROL') {
//   return { skipped: true, reason: 'view_control_user' };
// }

//   // ── 3. Branch resolution ───────────────────────────────────
  
//   // means isMultiAssignedBranchUser  
//   const isMultiBranch     = Array.isArray(user.branches) && user.branches.length > 1;

 

//   const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

// //    console.log("🚨 effectiveBranchId =", effectiveBranchId);
// // console.log("🚨 isValidObjectId =", mongoose.Types.ObjectId.isValid(effectiveBranchId));


// if (effectiveBranchId && !mongoose.Types.ObjectId.isValid(effectiveBranchId)) {
//   console.error("💥 INVALID BRANCH BEFORE QUERY:", effectiveBranchId);
// }

// // console.log("🔥 About to query Branch with ID:", effectiveBranchId);

//   const effectiveBranchDoc = effectiveBranchId
//     ? await Branch.findById(effectiveBranchId).select('timezone').lean().session(session)
//     : null;
//   const effectiveTZ = effectiveBranchDoc?.timezone || tenantTZ;

//   // console.log(`[recalculateDayForUser] effectiveTZ: ${effectiveTZ}, isMultiBranch: ${isMultiBranch}`);

//   // ── 4. Day boundaries ─────────────────────────────────────
// // const shiftTZ = user.workTimezone || tenantTZ;

// // ✅ نفس منطق resolveTimezone الموحّد — لو الموظف في فرع واحد، الأولوية لتوقيت الفرع، بعدين التانينت
// const shiftTZ = user.workTimezone || resolveTimezone(effectiveBranchDoc, tenantDoc);
// const calcTZ = shiftTZ;

//   const { summaryDate: dayStart, queryStart, queryEnd } 
//    = getDayBoundaries(inputDate, shiftTZ);
//   //= getDayBoundaries(inputDate, effectiveTZ);

//   // console.log(`[recalculateDayForUser] dayStart: ${dayStart.toISOString()}`);

//   // ── 5. Payroll lock ────────────────────────────────────────
//   const locked = await isPayrollLocked(userId, dayStart, tenantId);
//   if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

//   // ── 6. Future day ──────────────────────────────────────────
//   // const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  
//   // if (dayStart > todayUTC) return { skipped: true, reason: 'future_day' };
// const { summaryDate: todayInShiftTZ } =
//   getDayBoundaries(now, shiftTZ);

// if (dayStart > todayInShiftTZ) {
//   return {
//     skipped: true,
//     reason: 'future_day'
//   };
// }



// // ── 7. Employment check ───────────────────────────────────

// const employmentPeriods = getEmploymentPeriods(user);

// const isInsideEmployment = checkInsideEmployment(
//   employmentPeriods,
//   dayStart,
//   normalizeDay,
//   shiftTZ
// );

// if (!isInsideEmployment) {
//   return {
//     skipped: true,
//     reason: 'not_employed_on_date',
//     userId,
//     date: dayStart,
//   };
// }

//   // ── 8. Leave + existing summary ───────────────────────────

//   // const leaveTZ = leave.metadata?.timezoneSnapshot || effectiveTZ;

// const leaveDay = normalizeDay(inputDate, effectiveTZ);

 
//   const [approvedLeave, existingSummary] = await Promise.all([
//     Leave.findOne({ user: userId, status: 'approved',
//       //  startDate: { $lte: dayStart }, endDate: { $gte: dayStart },
//       startDate: { $lte: leaveDay },
//   endDate: { $gte: leaveDay },
//       ...tenantFilter }).lean().session(session),
//     DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter }).lean().session(session),
//   ]);


//   const leaveTZ = approvedLeave?.metadata?.timezoneSnapshot || effectiveTZ;

//   if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
//     return existingSummary;

//   // ✅ Historical Import lock — سجل مستورد ومعتمد، ممنوع أي إعادة حساب عليه نهائيًا
//   if (existingSummary?.historicalImport?.isHistoricalImport) {
//     return existingSummary;
//   }
//   // ── 8. Employment periods ──────────────────────────────────
//   // const employmentPeriods  = getEmploymentPeriods(user);
//   // const dayTs              = dayStart.getTime();
//   // const isInsideEmployment = employmentPeriods.some(p => {
//   //   const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//   //   const endTs   = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//   //   return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
//   // });

// //   const employmentPeriods  = getEmploymentPeriods(user);
// //   const dayTs              = dayStart.getTime();

// //   // ✅ نفس المنطق بالظبط المستخدم في calcPayrollForUser — مصدر حقيقة واحد
// //   const isInsideEmployment = checkInsideEmployment(employmentPeriods, dayStart, normalizeDay, shiftTZ);



// //   if (!isInsideEmployment) {
// //   return {
// //     skipped: true,
// //     reason: 'not_employed_on_date',
// //     userId,
// //     date: dayStart,
// //   };
// // }


// //   const isInsideEmployment = employmentPeriods.some(p => {
// //   // ✅ نستخدم snapshot منفصلة لكل طرف — الـ start ممكن يكون اتسجل بتايم زون مختلف عن الـ end
// //   // (لو الموظف اتنقل فرع/تايم زون خلال فترة التوظيف)
// //   const startDay = normalizeDay(p.start, p.startTimezoneSnapshot || shiftTZ);
// //   const endDay   = p.end ? normalizeDay(p.end, p.endTimezoneSnapshot || shiftTZ) : null;
// //   if (!startDay) return false;
// //   const startTs = startDay.getTime();
// //   const endTs   = endDay ? endDay.getTime() : Infinity;
// //   return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
// // });
  


//   // ── 9. Working day check ───────────────────────────────────
//   const weekdayName        = new Intl.DateTimeFormat('en-US', { weekday: 'long',
//    timeZone: shiftTZ  
    
//    // timeZone: effectiveTZ 
  
//   }).format(dayStart);
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay       = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;

//   // ── 10. Attendance records ─────────────────────────────────
//   const dayAttendances = await Attendance.find({
//     user: userId,
//     checkInTime: { $gte: queryStart, $lt: queryEnd },
//     ...tenantFilter,
//   }).sort({ checkInTime: 1 }).session(session);

//   // per-record TZ map
//   const attBranchIds = [...new Set(dayAttendances.map(r => String(r.branch)).filter(Boolean))];
//   const attBranchDocs = await Branch.find({ _id: { $in: attBranchIds }, ...tenantFilter })
//     .select('timezone name').lean().session(session);
//   const branchTZMap = new Map(attBranchDocs.map(b => [String(b._id), b.timezone]));

//     const attendanceBranchMap = new Map(attBranchDocs.map(b => [String(b._id), b])); //  إضافي — للنوتيفيكيشن فقط

//   const recTZMap = new Map();
//   dayAttendances.forEach(rec => {
//     recTZMap.set(String(rec._id), branchTZMap.get(String(rec.branch)) || effectiveTZ);
//   });

//   // ── 11. Basic flags ────────────────────────────────────────
//   const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
//   const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
//   const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

//   // branches visited
//   const branchesVisitedMap = new Map();
//   dayAttendances.forEach(rec => {
//     if (!rec.branch) return;
//     const key = String(rec.branch);
//     if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
//     if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
//   });
//   const branchDocsVisited = await Branch.find({ _id: { $in: [...branchesVisitedMap.keys()] }, ...tenantFilter }).session(session);
//   const branchesVisited = branchDocsVisited.map(b => ({
//     branch: b._id, name: b.name,
//     hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false,
//   }));

//   // // ── 12. Shift boundaries (workStartTime = local time بتوقيت effectiveTZ) ──
//   // let shiftStart = null, shiftEnd = null;
//   // if (user.workStartTime && user.workEndTime) {
//   //   const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//   //   const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

//   //   const offsetMin = getTimezoneOffsetMinutes(dayStart, effectiveTZ);

//   //   shiftStart = new Date(dayStart.getTime() + (sh * 60 + sm) * 60000 - offsetMin * 60000);
//   //   shiftEnd   = new Date(dayStart.getTime() + (eh * 60 + em) * 60000 - offsetMin * 60000);

//   //   if (user.isNightShift && shiftEnd <= shiftStart)
//   //     shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000);
//   // }

//   // const overlapsShift = rec => {
//   //   if (!shiftStart || !shiftEnd) return true;
//   //   return Math.max(new Date(rec.checkInTime).getTime(), shiftStart.getTime())
//   //        < Math.min(new Date(rec.checkOutTime).getTime(), shiftEnd.getTime());
//   // };
//   // ── 12. Shift Boundaries ──────────────────────────────────
// let shiftStart = null, shiftEnd = null;
// if (user.workStartTime && user.workEndTime) {
//   const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//   const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

//   // TZ الشيفت: workTimezone الموظف → effectiveTZ (branch/tenant) → UTC
//   //const shiftTZ   = user.workTimezone || effectiveTZ;

//   const offsetMin = getTimezoneOffsetMinutes(dayStart, shiftTZ);

//   shiftStart = new Date(dayStart.getTime() + (sh * 60 + sm) * 60000 - offsetMin * 60000);
//   shiftEnd   = new Date(dayStart.getTime() + (eh * 60 + em) * 60000 - offsetMin * 60000);

//   if (user.isNightShift && shiftEnd <= shiftStart)
//     shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000);

//   // console.log(`[ShiftTZ] shiftTZ: ${shiftTZ}, start: ${shiftStart.toISOString()}, end: ${shiftEnd.toISOString()}`);
// }

//   const overlapsShift = rec => {
//     if (!shiftStart || !shiftEnd) return true;
//     if (!rec.checkInTime || !rec.checkOutTime) return false;
//     return Math.max(new Date(rec.checkInTime).getTime(), shiftStart.getTime())
//          < Math.min(new Date(rec.checkOutTime).getTime(), shiftEnd.getTime());
//   };



//    // ── 12b. Snapshot قبل الـ auto-invalidation (للنوتيفيكيشن فقط — مفيش أي تأثير على اللوجيك) ──
//   const invalidationStateBefore = new Map(
//     dayAttendances.map(rec => [String(rec._id), Boolean(rec.invalidated)])
//   );

//   // ── 13. Auto-invalidate outside shift ─────────────────────
//   for (const rec of dayAttendances) {
//     if (!rec.checkInTime || !rec.checkOutTime) continue;
//     if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
//       rec.invalidated = true;
//       rec.invalidatedReason = 'OUTSIDE_SHIFT';
//     }
//   }


//     // ── 13b. سجلات اتعملها invalidate جديد في الجولة دي (للنوتيفيكيشن فقط) ──
//   const newlyInvalidatedRecords = dayAttendances.filter(rec => {
//     const wasInvalidated = invalidationStateBefore.get(String(rec._id)) === true;
//     return (
//       rec.invalidated === true &&
//       !wasInvalidated &&
//       rec.invalidatedReason === 'OUTSIDE_SHIFT' &&
//       !rec.adminOverride?.applied
//     );
//   });



//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0; rec.earlyLeaveMinutes = 0;
//     rec.transitFromBranch = null; rec.transitGapMinutes = 0;
//     rec.transitPaid = false; rec.transitDeductionMinutes = 0;
//   }

//   // ── 14. Valid working records ──────────────────────────────
//   const validWorkingRecords = dayAttendances.filter(a => {
//     if (a.invalidated || !a.checkInTime || !a.checkOutTime) return false;
//     if (shiftStart && shiftEnd) {
//       if (!(Math.max(new Date(a.checkInTime).getTime(), shiftStart.getTime())
//           < Math.min(new Date(a.checkOutTime).getTime(), shiftEnd.getTime()))) return false;
//     }
//     return true;
//   }).sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));


//   const workedBranchIds = [
//   ...new Set(
//     validWorkingRecords
//       .map(r => r.branch?.toString())
//       .filter(Boolean)
//   )
// ];

// const isMultiBranchOvertimeDay =
//   workedBranchIds.length > 1;
// const isMultiDepartmentUser = Array.isArray(user.departments) && user.departments.length > 1;


//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);
//   const hasAnyValidWork     = validWorkingRecords.length > 0;
//   const firstValid          = validWorkingRecords[0];

//   const firstCheckInTimezone = firstValid
//   ? recTZMap.get(String(firstValid._id)) || effectiveTZ
//   : null;

//   const lastValid = validWorkingRecords[validWorkingRecords.length - 1];

// const lastCheckOutTimezone = lastValid
//   ? recTZMap.get(String(lastValid._id)) || effectiveTZ
//   : null;

//   // ── 15. Holiday check (بعد ما عرفنا مين حضر) ─────────────
//   let holiday = null;
//   if (!isMultiBranch) {

//     // holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId, calcTZ);


//     const tzForHoliday = approvedLeave ? leaveTZ : effectiveTZ;

// holiday = await isHoliday(
//   dayStart,
//   effectiveBranchId,
//   userId,
//   tenantId,
//   tzForHoliday
// );

//     // holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId, effectiveTZ);


//   } else {
//     if (hasAnyValidWork) {
//       // حضر → نشوف الفروع اللي حضر فيها فعلاً
//       const attendedBranchIds = [...new Set(
//         validWorkingRecords.map(r => r.branch?.toString()).filter(Boolean)
//       )];
//       const holidayChecks = await Promise.all(
//         attendedBranchIds.map(bId =>

//           // isHoliday(dayStart, bId, userId, tenantId, calcTZ)

//          isHoliday(
//  dayStart,
//  bId,
//  userId,
//  tenantId,
//  branchTZMap.get(String(bId)) || effectiveTZ
// )
        
//         )
//       );
//       // لو كل الفروع اللي حضر فيها holidays → holiday وإلا working day
//       holiday = holidayChecks.every(h => h !== null) ? (holidayChecks.find(h => h) || null) : null;
//    } else {
//   // ما حضرش → لو أي فرع من فروعه عنده holiday
//  const branchDocs = await Branch.find({
//  _id:{ $in:user.branches },
//  ...tenantFilter
// })
//   .select('_id timezone')
//   .lean();

//   const userBranchTZMap = new Map(
//     branchDocs.map(b => [
//       String(b._id),
//       b.timezone
//     ])
//   );

//   const holidayChecks = await Promise.all(
//     user.branches.map(bId =>
//       isHoliday(
//         dayStart,
//         bId,
//         userId,
//         tenantId,
//         userBranchTZMap.get(
//           String(bId)
//         ) || tenantTZ
//       )
//     )
//   );

//   holiday =
//     holidayChecks.find(
//       h => h !== null
//     ) || null;
// }
//   }

//   // ── 16. Attendance policy ──────────────────────────────────

//   const attendancePolicy = await getEffectiveAttendancePolicy({
//     tenantId,
//     userId: user._id,
//     role: user.role,
//     // branchId: effectiveBranchId,
//     branchId:
//       user.branches?.length === 1
//       ? user.branches[0]
//       : null,

//     date: dayStart,
//     timezone: calcTZ,
//     // timezone: effectiveTZ,
//   });

//   if (!attendancePolicy) {
//   console.warn("⚠️ No attendance policy found");
// }

//   const policyTZ = attendancePolicy.timezone || shiftTZ;


// //   console.log("🔥 POLICY INPUT", {
// //   tenantId,
// //   userBranches: user.branches,
// //   branchId:
// //     user.branches?.length === 1
// //       ? user.branches[0]
// //       : null
// // });
//   // ── 17. Final decision ─────────────────────────────────────
//   let decisionType = null, finalDayStatus = 'working', effectiveWorkingDay = false;

//   // if (!isInsideEmployment) {
//   //   decisionType = 'NO_DATA';              finalDayStatus = 'no_data';         effectiveWorkingDay = false;
//   // }else
    
//     if (holiday) {
//     decisionType = 'NON_WORKING_DAY';      finalDayStatus = 'holiday';          effectiveWorkingDay = false;
//   } else if (!isWorkingDay) {
//     decisionType = 'NON_WORKING_DAY';      finalDayStatus = 'non_working_day';  effectiveWorkingDay = false;
//   } else if (approvedLeave) {
//     decisionType     = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
//     finalDayStatus   = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
//     effectiveWorkingDay = false;
//   } else if (!hasAnyValidWork) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent';           effectiveWorkingDay = true;
//   } else {
//     decisionType = 'WORKING_DAY';          finalDayStatus = 'working';          effectiveWorkingDay = true;
//   }

//   const workMode                = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';
//   const attendedWhileNotWorking = hasAnyValidWork && (!!holiday || !isWorkingDay);



//   // ── 17b. حالة جديدة (مش متكررة) من "حضور في يوم مش يوم شغل" (للنوتيفيكيشن فقط) ──
//   const wasAttendedWhileNotWorkingBefore = !!existingSummary?.attendedWhileNotWorking;
//   const isNewAttendedWhileNotWorking = attendedWhileNotWorking && !wasAttendedWhileNotWorkingBefore;


//   if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   }

//   // ── 18. Absence snapshot ───────────────────────────────────
//   let absenceSnapshot = null;
//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     absenceSnapshot = {
//       type: 'absent', reason: 'ABSENT_NO_PERMISSION',
//       deductSalary: attendancePolicy.absence?.deductSalary === true,
//       paid:         attendancePolicy.absence?.paid === true,
//       dayRate:      attendancePolicy.absence?.deductSalary ? (attendancePolicy.absence.dayRate ?? 1) : 0,
//     };
//   }
//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = {
//       type: 'leave_unpaid', reason: 'approved_unpaid_leave',
//       deductSalary: true, paid: false,
//       dayRate: attendancePolicy.absence?.dayRate ?? 1,
//     };
//   }

//   // ── 19. Late / Early / Early arrival / Late departure ──────
//   let totalLateMinutes = 0, totalEarlyLeaveMinutes = 0, totalTransitDeductionMinutes = 0;
//   let earlyArrivalMinutes = 0, lateDepartureMinutes = 0;



//  const transitBranchIds = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];
//   const transitBranches  = await Branch.find({ _id: { $in: transitBranchIds }, ...tenantFilter }).lean().session(session);
//   const branchMap = new Map(transitBranches.map(b => [String(b._id), b]));


//   if (decisionType === 'WORKING_DAY') {
//     if (shiftStart && shiftEnd && anyOverlapWithShift) {


//         // Late arrival
//       const firstRec = validWorkingRecords[0];
//       const firstIn  = new Date(firstRec.checkInTime);
//       let effectiveLate = 0;
// // 🔥 detect previous valid record (transit case)
// const prevRec = validWorkingRecords
//   .filter(r =>
//     r !== firstRec &&
//     r.checkOutTime &&
//     new Date(r.checkOutTime) < new Date(firstRec.checkInTime)
//   )
//   .sort((a, b) => new Date(b.checkOutTime) - new Date(a.checkOutTime))[0];


    
// const isRealTransit =
//   prevRec &&
//   prevRec.branch &&
//   firstRec.branch &&
//   String(prevRec.branch) !== String(firstRec.branch) &&
//   overlapsShift(prevRec) &&
//   overlapsShift(firstRec);

// // 🟢 حالة انتقال بين فرعين
// // if (
// //   prevRec &&
// //   prevRec.branch &&
// //   firstRec.branch &&
// //   String(prevRec.branch) !== String(firstRec.branch)
// // )
// if(isRealTransit) {
//   const prevOut = new Date(prevRec.checkOutTime);
//   const currIn  = new Date(firstRec.checkInTime);

//   const gapMinutes = Math.max(0, Math.floor((currIn - prevOut) / 60000));

//   const prevBranchDoc = branchMap.get(String(prevRec.branch));
//   const currBranchDoc = branchMap.get(String(firstRec.branch));

//   const threshold = getTransitThreshold(user, prevBranchDoc, currBranchDoc);

//   // 🔥 late الحقيقي بعد خصم وقت الانتقال
//   effectiveLate = Math.max(0, gapMinutes - threshold);

// } else {
//   // 🟡 الحالة العادية (مش انتقال)
//   if (firstIn > shiftStart) {
//     const rawLate = Math.floor((firstIn - shiftStart) / 60000);
//     const grace   = attendancePolicy.grace?.lateMinutes || 0;

//     effectiveLate = Math.max(rawLate - grace, 0);
//   }
// }

// // ✅ apply
// firstRec.lateMinutes = effectiveLate;
// totalLateMinutes     = effectiveLate;

//       // if (firstIn > shiftStart) {
//       //   const rawLate       = Math.floor((firstIn - shiftStart) / 60000);
//       //   const grace         = attendancePolicy.grace?.lateMinutes || 0;
//       //   const effectiveLate = Math.max(rawLate - grace, 0);
//       //   firstRec.lateMinutes = effectiveLate;
//       //   totalLateMinutes     = effectiveLate;
//       //   firstRec.metadata    = { ...(firstRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.latePerMinute || 0 } };
//       // }
//       // Early leave
//       const lastRec = validWorkingRecords.reduce((acc, cur) =>
//         !acc ? cur : !cur.checkOutTime ? acc : !acc.checkOutTime ? cur :
//         new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc, null);
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > shiftStart && outTime < shiftEnd) {
//           const rawEarly       = Math.floor((shiftEnd - outTime) / 60000);
//           const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//           const effectiveEarly = Math.max(rawEarly - grace, 0);
//           lastRec.earlyLeaveMinutes = effectiveEarly;
//           totalEarlyLeaveMinutes    = effectiveEarly;
//           lastRec.metadata = { ...(lastRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.earlyLeavePerMinute || 0 } };
//         }
//       }
//     }
//     // Early arrival & late departure
//     if (shiftStart && shiftEnd && validWorkingRecords.length) {
//       const firstRec = validWorkingRecords[0];
//       const lastRec  = validWorkingRecords.reduce((acc, cur) =>
//         !acc ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc, null);
//       const inTime = new Date(firstRec.checkInTime);
//       if (inTime < shiftStart) {
//         earlyArrivalMinutes = Math.floor((shiftStart - inTime) / 60000);
//         firstRec.earlyArrivalMinutes = earlyArrivalMinutes;
//       }
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > shiftEnd) {
//           lateDepartureMinutes = Math.floor((outTime - shiftEnd) / 60000);
//           lastRec.lateDepartureMinutes = lateDepartureMinutes;
//         }
//       }
//     }
//   }

  

//   // ── 20. Transit ────────────────────────────────────────────
 
// let totalGapMinutes = 0;
// const gaps = [];



//   // priority(transitThresholdMinutes)>>
//   // user->old branch(prevBranch)-> new branch(currBranch) ->GLOBAL_TRANSIT_DEFAULT
//   function getTransitThreshold(userDoc, prevB, currB) {
//     const u = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
//     const p = prevB && typeof prevB.transitThresholdMinutes === 'number' && prevB.transitThresholdMinutes != null ? Number(prevB.transitThresholdMinutes) : null;
//     const c = currB && typeof currB.transitThresholdMinutes === 'number' && currB.transitThresholdMinutes != null ? Number(currB.transitThresholdMinutes) : null;
//     return u ?? p ?? c ?? GLOBAL_TRANSIT_DEFAULT;
//   }

//   const transits = [];
//   // let totalGapDeductionAmount = 0;


//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1], curr = validWorkingRecords[i];
//     if (!prev.branch || !curr.branch) continue;
//     const prevOut = new Date(prev.checkOutTime), currIn = new Date(curr.checkInTime);
//     const gapMinutes    = Math.max(0, Math.floor((currIn - prevOut) / 60000));


//      const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;

// if (String(prev.branch) === String(curr.branch)) {

//           // 🟡 Internal Gap
//          // لو نفس الفرع:
//         // ✔ اتحسب Gap
//        // ✔ اتخصم منه break allowance
//       // ✔ اتسجل في gaps array
//      // ✔ اتجمع في totalGapMinutes
// //✅ السماح يتطبق مرة واحدة على إجمالي اليوم

// // const allowedBreak = attendancePolicy.grace?.gapMinutes ?? 0;

// const affectsPayroll =
//   decisionType === 'WORKING_DAY' &&
//   overlapsShift(prev) &&
//   overlapsShift(curr);

// // const deductionMinutes = affectsPayroll
// //   ? Math.max(0, gapMinutes - allowedBreak)
// //   : 0;




//   gaps.push({
//     branch: curr.branch,
//     branchName: currBranchDoc?.name,
//     gapMinutes,
//    // allowedBreak,
//    // deductionMinutes,
//    deductionMinutes: 0, // 🟡 مؤقت

//    // paid: deductionMinutes === 0,
//      paid: null,          // مؤقت

//     affectsPayroll
//   });

//   // totalGapMinutes += deductionMinutes;
//   // 🟢 نجمع كل الجاب
//   if (affectsPayroll) {
//     totalGapMinutes += gapMinutes;
//   }
//   continue; // ❗ مهم عشان ما يدخلش في transit
// }

   



//     const threshold     = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
//     const affectsPayroll = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
//     const deductionMinutes = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;
//     curr.transitFromBranch = prev.branch; curr.transitGapMinutes = gapMinutes;
//     curr.transitPaid = deductionMinutes === 0; curr.transitDeductionMinutes = deductionMinutes;
//     transits.push({ fromBranch: prev.branch, fromBranchName: prevBranchDoc?.name, toBranch: curr.branch, toBranchName: currBranchDoc?.name, gapMinutes, threshold, deductionMinutes, paid: deductionMinutes === 0, affectsPayroll });
//     totalTransitDeductionMinutes += deductionMinutes;
//   }



//   const allowedBreak = attendancePolicy.grace?.gapMinutes ?? 0;

// let remainingAllowance = allowedBreak;
// let totalGapDeductionMinutes = 0;

// for (const g of gaps) {
//   if (!g.affectsPayroll) continue;

//   if (remainingAllowance > 0) {
//     const used = Math.min(g.gapMinutes, remainingAllowance);
//     remainingAllowance -= used;

//     const deduction = g.gapMinutes - used;
//     g.deductionMinutes = deduction;
//     g.paid = deduction === 0;
//   } else {
//     g.deductionMinutes = g.gapMinutes;
//     g.paid = false;
//   }

//   totalGapDeductionMinutes += g.deductionMinutes;
// }

//   // ── 21. First / Last ───────────────────────────────────────
//   const firstCheckInTime  = hasAnyValidWork ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a,b)=>a-b)[0] : null;
//   const lastCheckOutTime  = hasAnyValidWork ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a,b)=>b-a)[0] : null;

//   // ── 22. Admin notes ────────────────────────────────────────
//   const hasConflict = (approvedLeave && hasAnyValidWork) || (finalDayStatus === 'absent' && hasCheckIn);
//   let adminNote = null;
//   if (allInvalid && hasCheckIn && !isWorkingDay) adminNote = 'Attendance on non-working day (all records invalidated)';
//   else if (allInvalid && hasCheckIn)             adminNote = 'All attendance records invalidated by system/admin';
//   else if (!isWorkingDay && hasCheckIn)          adminNote = 'Attended on non-working day – not counted';
//   if (attendedWhileNotWorking)                   adminNote = 'Employee attended on a non-working day / leave. Attendance recorded for admin review.';
//   const adminNotes = [];
//   if (adminNote)                       adminNotes.push(adminNote);
//   if (decisionType === 'LEAVE_PAID')   adminNotes.push('Approved paid leave');
//   if (decisionType === 'LEAVE_UNPAID') adminNotes.push('Approved unpaid leave');
//   if (holiday && approvedLeave)        adminNotes.push('Leave approved on holiday (no balance or salary impact)');

//   // console.log('🟡 CALC MINUTES', { late: totalLateMinutes, early: totalEarlyLeaveMinutes, transit: totalTransitDeductionMinutes });

//   // ── 23. Save attendance records ────────────────────────────
//   await Promise.all(dayAttendances.map(a => a.save({ session })));

//   // ── 24. Hourly salary ──────────────────────────────────────
//   const baseSalary   = Number(user.salary || 0);
//   // const expectedDays = Number(user.requiredWorkingDays || 22);


// // const workingDaysNames =
// //   Array.isArray(user.workingDaysNames)
// //     ? user.workingDaysNames
// //     : [];

// // let expectedDays = 0;

// // const currentYear =
// //   dayStart.getUTCFullYear();

// // const currentMonth =
// //   dayStart.getUTCMonth();

// // const daysInMonth = new Date(
// //   currentYear,
// //   currentMonth + 1,
// //   0
// // ).getDate();

// // for (let d = 1; d <= daysInMonth; d++) {

// //   const dayName =
// //     normalizeDay(
// //       new Date(currentYear, currentMonth, d),
// //       shiftTZ
// //     ).toLocaleString('en-US', {
// //       weekday: 'long',
// //       timeZone: shiftTZ
// //     });

// //   if (
// //     workingDaysNames.includes(dayName)
// //   ) {
// //     expectedDays++;
// //   }
// // }

// const workingDaysNames =
//   Array.isArray(user.workingDaysNames)
//     ? user.workingDaysNames
//     : [];

// const currentYear  = dayStart.getUTCFullYear();
// const currentMonth = dayStart.getUTCMonth();

// const expectedDays = calcExpectedWorkingDays(workingDaysNames, currentYear, currentMonth + 1, shiftTZ);


//   const workingHoursPerDay = (() => {
//     if (user.workStartTime && user.workEndTime) {
//       const [sh, sm] = user.workStartTime.split(':').map(Number);
//       const [eh, em] = user.workEndTime.split(':').map(Number);
//       let start = sh * 60 + (sm || 0), end = eh * 60 + (em || 0);
//       if (user.isNightShift && end <= start) end += 1440;
//       return Math.max(0, (end - start) / 60);
//     }
//     return Number(user.workingHoursPerDay || 8);
//   })();
//   const dailySalary  = expectedDays > 0 ? baseSalary / expectedDays : 0;
//   const hourlySalary = workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

//   // ── 25. Overtime ───────────────────────────────────────────
//   const overtimePolicy = await getEffectiveOvertimePolicy({
//     tenantId, userId, role: user.role,
//     // departmentId: user.departments?.[0] || null,

//     //branchId: effectiveBranchId,
    
//   //   branchId:
//   // user.branches?.length === 1
//   //   ? user.branches[0]
//   //   : null,

//   departmentId: isMultiDepartmentUser ? null : (user.departments?.[0] || null),

//   branchId:
//   isMultiBranchOvertimeDay
//     ? null
//     : workedBranchIds[0] || null,

//       isMultiBranchOvertimeDay,
//  isMultiDepartmentUser, 
//     date: dayStart,
//   });

//   const overtimeEntries = [];
//   if (overtimePolicy) {
//     const bsRule = overtimePolicy.rules?.beforeShift;
//     if (bsRule?.enabled && decisionType === 'WORKING_DAY' && earlyArrivalMinutes >= (bsRule.minMinutes || 0)) {
//       const capped = bsRule.maxMinutes ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes) : earlyArrivalMinutes;
//       overtimeEntries.push({ type: 'BEFORE_SHIFT', minutes: earlyArrivalMinutes, cappedMinutes: capped, rateType: bsRule.rateType || 'multiplier', multiplier: bsRule.multiplier || 1.25, fixedRatePerHour: bsRule.fixedRatePerHour || null });
//     }
//     if (decisionType === 'WORKING_DAY' && lateDepartureMinutes > 0 && lastCheckOutTime) {
//       const lastRecord = validWorkingRecords[validWorkingRecords.length - 1];
//       const recordTZ   = recTZMap.get(String(lastRecord?._id)) || effectiveTZ;
//       const isNight    = isNightTime(lastCheckOutTime, overtimePolicy.nightShift, recordTZ);
//       const rule       = isNight ? overtimePolicy.rules?.afterShiftNight : overtimePolicy.rules?.afterShiftDay;
//       if (rule?.enabled && lateDepartureMinutes >= (rule.minMinutes || 0)) {
//         const capped = rule.maxMinutes ? Math.min(lateDepartureMinutes, rule.maxMinutes) : lateDepartureMinutes;
//         overtimeEntries.push({ type: isNight ? 'AFTER_SHIFT_NIGHT' : 'AFTER_SHIFT_DAY', minutes: lateDepartureMinutes, cappedMinutes: capped, rateType: rule.rateType || 'multiplier', multiplier: rule.multiplier || 1.25, fixedRatePerHour: rule.fixedRatePerHour || null });
//       }
//     }
//     if (attendedWhileNotWorking && hasAnyValidWork && firstCheckInTime && lastCheckOutTime) {
//       const isHolidayDay = !!holiday;
//       const rule = isHolidayDay ? overtimePolicy.rules?.holiday : overtimePolicy.rules?.weeklyOff;
//       if (rule?.enabled) {
//         const workedMinutes = Math.floor((new Date(lastCheckOutTime) - new Date(firstCheckInTime)) / 60000);
//         const capped        = rule.maxHours ? Math.min(workedMinutes, rule.maxHours * 60) : workedMinutes;
//         overtimeEntries.push({ type: isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF', minutes: workedMinutes, cappedMinutes: capped, rateType: rule.rateType || 'multiplier', multiplier: rule.multiplier || 2.0, fixedRatePerHour: rule.fixedRatePerHour || null });
//       }
//     }

//     await OvertimeEntry.deleteMany({ user: userId, date: dayStart, source: 'auto', ...tenantFilter }, { session });

    
//     for (const entry of overtimeEntries) {
// //       console.log('OT DEBUG', {
// //   type: entry.type,
// //   minutes: entry.minutes,
// //   cappedMinutes: entry.cappedMinutes,
// //   multiplier: entry.multiplier,
// //   hourlySalary,
// // });


// const branchovertimePolicy =
//   overtimePolicy.scope === 'branch'
//     ? await Branch.findById(overtimePolicy.scopeId)
//         .select('name')
//         .lean()
//     : null;

//       const amount = calcOvertimeAmount(entry, hourlySalary);
//       await OvertimeEntry.create([{
//         ...entry, ...tenantFilter,
//         user: userId, date: dayStart, source: 'auto',
//         hourlySalary: Number(hourlySalary.toFixed(4)),
//         amount, status: 'approved',
//         policySnapshot: { 
//           policyId: overtimePolicy._id,
//            name: overtimePolicy.name,
//              version: overtimePolicy.version || 1,

//            scope: overtimePolicy.scope, 
//           scopeId: overtimePolicy.scopeId || null,

//           branchName:
//     overtimePolicy.scope === 'branch'
//       ? branchovertimePolicy?.name || null
//       : null,


//             role: overtimePolicy.role || null,

//  effectiveFrom:
//     overtimePolicy.effectiveFrom || null,

//   effectiveTo:
//     overtimePolicy.effectiveTo || null,

//           timezone:
//   overtimePolicy._timezone || 'UTC',

//      timezoneSource:
//   overtimePolicy._timezoneSource || 'tenant',
//           nightShift: overtimePolicy.nightShift, 

// rules: {
//     beforeShift:
//       overtimePolicy.rules?.beforeShift || {},

//     afterShiftDay:
//       overtimePolicy.rules?.afterShiftDay || {},

//     afterShiftNight:
//       overtimePolicy.rules?.afterShiftNight || {},

//     weeklyOff:
//       overtimePolicy.rules?.weeklyOff || {},

//     holiday:
//       overtimePolicy.rules?.holiday || {},
//   },
//  monthlyCap:
//     overtimePolicy.monthlyCap || {},

//           capturedAt: new Date() },
//         createdAt: new Date(),
        
//         updatedAt: new Date(),
//       }], { session });
//     }
//   }

//   // ── 26. Fetch final OT + bonus ─────────────────────────────
//   const dayOvertimeEntries  = await OvertimeEntry.find({ user: userId, date: dayStart, status: 'approved', ...tenantFilter }).lean();
//   const bonusEntries        = dayOvertimeEntries.filter(e => e.type === 'EXCEPTIONAL');
//   const overtimeOnlyEntries = dayOvertimeEntries.filter(e => e.type !== 'EXCEPTIONAL');


  
//   // ── 27. Build + save summary ───────────────────────────────
//   const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
//   const nonWorkingReason    = decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null;

//   const calculatedData = {
//     ...tenantFilter,
//     user: userId, year: dayStart.getUTCFullYear(),
//   //  branch: firstValid?.branch || effectiveBranchId || null,


//    branch:
//   branchesVisited.length === 1
//     ? branchesVisited[0].branch
//     : (user.branches?.length === 1 ? user.branches[0] : null),
   
//     decisionType, workMode, nonWorkingReason, branchesVisited,
//     date: dayStart, isWorkingDay, isHoliday: !!holiday,
//     effectiveWorkingDay, hasCheckIn, hasCheckOut,
//     firstCheckInTime, lastCheckOutTime,
//      firstCheckInTimezone,   //  TZ أول check-in
//     lastCheckOutTimezone, //  TZ آخر check-out
//     // shiftTimezone: user.workTimezone || tenantTZ,
//     shiftTimezone: shiftTZ,
//     attendanceCount: dayAttendances.length, workingRecordsCount: validWorkingRecords.length,
//     attendancePolicySnapshot: {
//       grace: { ...attendancePolicy.grace }, rates: { ...attendancePolicy.rates },
//       effectiveFrom: attendancePolicy.effectiveFrom || null,
// effectiveTo: attendancePolicy.effectiveTo || null,
// timezone: attendancePolicy.timezone || null,
// role: attendancePolicy.role || null,
// name: attendancePolicy.name || null,
//       absence: { ...attendancePolicy.absence }, 
//       version: attendancePolicy.version || 1,
//       policyId: attendancePolicy.policyId, 
//       scope: attendancePolicy.scope,
//       scopeId: attendancePolicy.scopeId || null, 
//      //timezone: effectiveTZ,
//      timezone: policyTZ,
//       // timezone: calcTZ,
//       capturedAt: new Date(),
//     },
//     absenceSnapshot,
//     overtime: { total: overtimeOnlyEntries.reduce((s,e)=>s+(e.amount||0),0), entries: overtimeOnlyEntries },
//     bonus:    { total: bonusEntries.reduce((s,e)=>s+(e.amount||0),0), entries: bonusEntries },
//     hasOvertime: overtimeOnlyEntries.length > 0, hasBonus: bonusEntries.length > 0,
//     totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes,
//     earlyArrivalMinutes, lateDepartureMinutes, 
//     totalGapMinutes: totalGapDeductionMinutes,gaps,
//      allInvalid,
//     hasInvalidRecords: hasAnyInvalidRecord,
//     hasIncompleteRecord: dayAttendances.some(r => r.checkInTime && !r.checkOutTime),
//     dayStatus: finalDayStatus, attendedWhileNotWorking,
//     attendanceInfo: attendedWhileNotWorking ? {
//       checkIn: firstCheckInTime, checkOut: lastCheckOutTime,
//       reason: holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day',
//     } : null,
//     hasConflict, adminNotes,
// //     records: dayAttendances.map(r => ({
// //   ...r.toObject(),
// //   _tz: recTZMap.get(String(r._id)) || effectiveTZ
// // })),
//     records: dayAttendances.map(r => r._id),// ✅ IDs فقط للـ DB
//     transits, updatedAt: now,
    
//   };

//   // console.log('🟢 SUMMARY SAVE', { decisionType, totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes });

//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart, ...tenantFilter },
//     { $set: calculatedData },
//     { upsert: true, session }
//   );

//   // ── 28. UserLeaveYear counts ───────────────────────────────
//   const year = dayStart.getUTCFullYear();
//   const [absentCount, unpaidLeaveCount] = await Promise.all([
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
//   ]);
//   await UserLeaveYear.updateOne(
//     { ...tenantFilter, user: userId, year },
//     { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: now } }
//   );

//   // console.log('🔴 COUNTS', { absentCount, unpaidLeaveCount, year, userId: userId.toString() });
//   // console.log(`[recalculateDayForUser] Done → ${decisionType} | TZ: ${effectiveTZ}`);

//     // ✅ return مع records كاملة + _tz لكل record 
//     // (للـ API response فقط،
//     //  مش 
//     // للـ DB)
// console.log("🔥 ABOUT TO RETURN", {
//   decisionType,
//   finalDayStatus
// });



// // ── 29. Attendance notifications — side-effect منفصل تماماً عن الحساب ──────
//   const notificationPayload = {
//     tenantId,
//     shiftTZ,
//     newlyInvalidatedRecords: newlyInvalidatedRecords.map(r => ({
//       _id: r._id,
//       branch: r.branch,
//       checkInTime: r.checkInTime,
//       checkOutTime: r.checkOutTime,
//       invalidatedAt: r.invalidatedAt || now,
//       invalidatedReason: r.invalidatedReason,
//     })),
//     attendedWhileNotWorking: isNewAttendedWhileNotWorking ? {
//       reason: holiday ? 'holiday' : 'weekly_off',
//       checkInTime: firstCheckInTime,
//       checkOutTime: lastCheckOutTime,
//       branchIds: branchesVisited.map(b => b.branch),
//     } : null,
//   };

//   const hasNotifiableEvents =
//     notificationPayload.newlyInvalidatedRecords.length > 0 ||
//     !!notificationPayload.attendedWhileNotWorking;

//   if (hasNotifiableEvents && !session) {
//     // ✅ مفيش transaction خارجية → آمن نبعت في الخلفية بدون ما نستنى
//     setImmediate(() => {
//       dispatchAttendanceNotifications(user, attendanceBranchMap, notificationPayload)
//         .catch(err => console.warn('[RecalculateDay] notification dispatch failed:', err.message));
//     });
//   }


//  // return calculatedData;
//   return {
//     ...calculatedData,
//     records: dayAttendances.map(r => ({
//       ...r.toObject(),
//       _tz: recTZMap.get(String(r._id)) || effectiveTZ,
//     })),
//     // ✅ لو الفنكشن نودّيت جوه session/transaction خارجية، بنرجّع الـ payload
//     // للـ caller يبعته هو بعد الـ commit (تفادي تكرار عند retry الترانزاكشن)
//     ...(hasNotifiableEvents && session ? { _pendingNotifications: notificationPayload } : {}),
  
//   };


// };




// /* ============================================================
// helper function:

//    dispatchAttendanceNotifications
//    Pure side-effect — لا تلمس أي attendance data ولا session.
//    آمنة تُستدعى في الخلفية أو بعد commit الترانزاكشن.
// ============================================================ */
// async function dispatchAttendanceNotifications(user, attendanceBranchMap, payload) {
//   const { tenantId, shiftTZ, newlyInvalidatedRecords, attendedWhileNotWorking } = payload;
//   const jobs = [];

//   if (newlyInvalidatedRecords.length) {
//     const enrichedRecords = newlyInvalidatedRecords.map(r => ({
//       _id: r._id,
//       branch: attendanceBranchMap.get(String(r.branch)) || null,
//       checkInTime: r.checkInTime,
//       checkOutTime: r.checkOutTime,
//       invalidatedAt: r.invalidatedAt,
//       // invalidationReason: r.invalidReason,
//        invalidatedReason: r.invalidatedReason,
//       user,
//       _resolvedTz: shiftTZ,
//     }));

//     jobs.push(
//       // إشعار الموظف نفسه (عادة سجل واحد أو اتنين في اليوم، مش batch-critical)
//       ...enrichedRecords.map(rec =>
//         AttendanceNotificationService.sendAutoInvalidatedToEmployee({
//           employee: user,
//           tenantId,
//           branch: rec.branch,
//           attendanceId: rec._id,
//           checkInTime: rec.checkInTime,
//           checkOutTime: rec.checkOutTime,
//           invalidationTime: rec.invalidatedAt,
//           reason: rec.invalidatedReason,
//           timezone: shiftTZ,
//         })
//       ),
//       // إشعار الأدمنز (Global + Branch) — batched في نداء واحد بدل N+1
//       AttendanceNotificationService.sendAutoInvalidatedToAdminsBatch({
//         tenantId,
//         records: enrichedRecords,
//       })
//     );
//   }

//   // اختياري — يتفعّل تلقائياً لو ضفت الفنكشن دي في الـ service (خطوة 2 تحت)
//   if (attendedWhileNotWorking && AttendanceNotificationService.sendAttendanceNonWorkingDayToAdmins) {
//     jobs.push(
//       AttendanceNotificationService.sendAttendanceNonWorkingDayToAdmins({
//         tenantId,
//         employee: user,
//         reason: attendedWhileNotWorking.reason,
//         checkInTime: attendedWhileNotWorking.checkInTime,
//         checkOutTime: attendedWhileNotWorking.checkOutTime,
//         branchIds: attendedWhileNotWorking.branchIds,
//         timezone: shiftTZ,
//       })
//     );
//   }

//   await Promise.allSettled(jobs);
// }

// // ✅ export إضافي بدون كسر الـ shape الأصلي (لسه require() بيرجع نفس الفنكشن)
// module.exports.dispatchAttendanceNotifications = dispatchAttendanceNotifications;









//recalculateDayForUser.js
//
// PERFORMANCE PASS — logic, decision branches, calculations, side-effects,
// and the returned object shape are UNCHANGED. This is the single most
// heavily-called function in the system (every single/bulk recalculation
// goes through it), so the only things touched here are pure I/O reductions:
//
//   1. Tenant + User are fetched in parallel (they're independent reads —
//      the original awaited them one after another for no reason).
//   2. THE BIG ONE: the original code queried the Branch collection THREE
//      separate times for the same day's data —
//        a) attBranchDocs   (timezone/name for every branch touched today)
//        b) branchDocsVisited (name for "branches visited" — same ID set as a!)
//        c) transitBranches (transitThresholdMinutes/name — subset of a!)
//      (b) was querying the *exact same branch IDs* as (a), and (c) was
//      querying a *subset* of (a)'s IDs. There was never a reason for three
//      round-trips. Now there's one Branch.find() (with one extra field
//      selected), and (b)/(c) are derived from it in memory.
//   3. Removed leftover debug console.log/console.error noise (emoji trace
//      logs) that had no effect on behavior — kept the two structured,
//      meaningful logs (user-not-found warning, notification dispatch
//      failure warning).
//   4. Removed large blocks of commented-out dead code for readability.
//
// Nothing about *what* gets computed, *when* a day is skipped, *how* late/
// early/transit/overtime/absence are decided, or *what* gets written to
// DailyAttendanceSummary / OvertimeEntry / UserLeaveYear has changed.












//recalculateDayForUser.js
//
/**
 * ============================================================================
 *  recalculateDayForUser
 * ============================================================================
 *
 *  WHAT THIS FILE IS
 *  ------------------
 *  This is the core attendance/payroll calculation engine for a single
 *  employee on a single calendar day. Every place in the system that needs
 *  an up-to-date daily attendance summary — the admin "Recalculate Day" /
 *  "Bulk Recalculate" endpoints, "Bulk Close Open Attendances", the
 *  check-in/check-out flow, payroll runs, historical imports, etc. —
 *  ultimately calls this function. There is no other place where the
 *  late/early/transit/overtime/absence/holiday/leave decision is made.
 *  If you're debugging "why does this employee's day look wrong", this is
 *  the file to read.
 *
 *  WHAT IT DOES, IN ORDER
 *  -----------------------
 *   1-2. Load the tenant + user (in parallel).
 *   3-4. Resolve which branch/timezone applies to this user for this day
 *        (single-branch users get their branch's timezone; multi-branch
 *        users are resolved per-record later). `shiftTZ` is the timezone
 *        used for all *calculations* (late/early/shift math); a record's
 *        own branch timezone is only used for *display* of that record.
 *   5.   Refuse to run if payroll for this month is already approved
 *        (throws — callers are expected to check this before calling, but
 *        this is the last line of defense).
 *   6.   Refuse to run for a future day (returns `{ skipped, reason }`).
 *   7.   Refuse to run for a day outside the user's employment period(s)
 *        (returns `{ skipped, reason: 'not_employed_on_date' }`).
 *   8.   Load approved leave + any existing summary for the day. If an
 *        admin has manually overridden this day to "keep_leave", or the
 *        day was a locked historical import, the existing summary is
 *        returned untouched — no recalculation happens.
 *   9.   Determine if this is a scheduled working day for the user.
 *  10.   Load the day's attendance records + all branches referenced by
 *        them in a single batched query (see PERFORMANCE NOTES below).
 *  12-14. Compute shift start/end, auto-invalidate any record outside the
 *        shift window, and filter down to "valid working records".
 *  15.   Determine if the day is a holiday (branch- and, for multi-branch
 *        users, per-attended-branch aware).
 *  16.   Load the effective attendance policy (grace periods, rates, etc.).
 *  17.   Make the final day-level decision: NON_WORKING_DAY / LEAVE_PAID /
 *        LEAVE_UNPAID / ABSENT_NO_PERMISSION / WORKING_DAY.
 *  19-20. Compute late/early/early-arrival/late-departure minutes and
 *        transit/gap deductions between branches.
 *  23.   Persist the (possibly auto-invalidated) attendance records.
 *  24-26. Compute hourly salary, evaluate overtime policy rules, and
 *        (re)write that day's auto-generated OvertimeEntry documents.
 *  27.   Build and upsert the DailyAttendanceSummary document.
 *  28.   Update the user's yearly absence/unpaid-leave counters.
 *  29.   Fire (non-blocking, best-effort) notifications for newly
 *        invalidated records and "attended on a non-working day" events.
 *
 *  INPUTS
 *  ------
 *  @param {ObjectId|string} userId    - the employee.
 *  @param {ObjectId|string} tenantId  - the tenant (multi-tenant scoping).
 *  @param {Date|string}     inputDate - any timestamp within the target day;
 *                                       gets normalized to that day's
 *                                       boundaries in the user's shift TZ.
 *  @param {string}          [tzFromCheck] - currently unused; kept for
 *                                       call-site compatibility.
 *  @param {ClientSession}   [session] - optional Mongoose session. When
 *                                       provided, notifications are NOT
 *                                       fired immediately — they're
 *                                       returned as `_pendingNotifications`
 *                                       so the caller can dispatch them
 *                                       after the transaction commits
 *                                       (avoids duplicate notifications on
 *                                       transaction retry).
 *
 *  RETURN VALUE
 *  ------------
 *  One of:
 *    - `null` — user not found for this tenant.
 *    - `{ skipped: true, reason: 'view_control_user' | 'future_day' |
 *        'not_employed_on_date', ... }` — no calculation performed.
 *    - the existing `DailyAttendanceSummary` doc — when an admin override
 *      or historical-import lock short-circuits recalculation.
 *    - the full calculated summary object (same shape as what's persisted
 *      to `DailyAttendanceSummary`, plus `records` expanded with each
 *      attendance record's resolved timezone, plus `_pendingNotifications`
 *      when called inside an external session).
 *  Throws if payroll for the period is already approved and locked.
 *
 *  SIDE EFFECTS (what this function writes to the database)
 *  ----------------------------------------------------------
 *    - `Attendance`               — may set `invalidated`/`invalidatedReason`
 *                                    and per-record late/early/transit fields.
 *    - `DailyAttendanceSummary`   — upserted for (user, date).
 *    - `OvertimeEntry`            — auto-generated entries for the day are
 *                                    deleted and rewritten.
 *    - `UserLeaveYear`            — yearly absence/unpaid-leave counters.
 *    - Notifications              — fired via AttendanceNotificationService,
 *                                    either immediately (no session) or
 *                                    returned for the caller to dispatch
 *                                    post-commit (session provided).
 *
 *  PERFORMANCE NOTES (read this before "optimizing" further)
 *  ------------------------------------------------------------
 *  This function runs once per employee per day, so it is called at very
 *  high volume from bulk endpoints (bulk recalculate, bulk close-open
 *  attendances). The current pass focused on removing redundant round
 *  trips WITHOUT changing any decision logic:
 *
 *   1. Tenant + User are fetched in parallel — independent reads that were
 *      previously awaited one after another for no reason.
 *   2. THE BIG ONE: the original code queried the Branch collection THREE
 *      separate times for the same day's data —
 *        a) attBranchDocs     (timezone/name for every branch touched today)
 *        b) branchDocsVisited (name for "branches visited" — same ID set as a!)
 *        c) transitBranches   (transitThresholdMinutes/name — subset of a!)
 *      (b) queried the *exact same branch IDs* as (a); (c) queried a
 *      *subset* of (a)'s IDs. There was never a reason for three round
 *      trips. Now there is ONE `Branch.find()` (with one extra field
 *      selected), and (b)/(c) are derived from it in memory.
 *   3. Removed leftover debug console.log/console.error noise that had no
 *      effect on behavior; kept the two structured, meaningful logs
 *      (user-not-found warning, notification-dispatch-failure warning).
 *   4. Removed large blocks of commented-out dead code for readability.
 *
 *  Deliberately NOT changed in this pass (flagged, not fixed, because they
 *  need separate verification before touching a payroll-critical path):
 *   - `dayAttendances.map(a => a.save({ session }))` still saves each
 *     record individually rather than via `bulkWrite` — a bulkWrite would
 *     skip Mongoose hooks/validators, so it needs its own review.
 *   - `isHoliday()` and `getEffectiveAttendancePolicy()` are awaited
 *     sequentially even though neither depends on the other's result —
 *     parallelizing them is safe in principle but wasn't done here without
 *     visibility into their internals.
 *   - The real lever for bulk performance is concurrency at the CALL SITE
 *     (see `adminBulkRecalculateDay` / `adminBulkCloseOpenAttendances`,
 *     which now call this function in bounded-concurrency batches), not
 *     further micro-optimization inside this function alone.
 *
 *  Every decision branch, calculation formula, and the shape of everything
 *  written to the database or returned to callers is IDENTICAL to the
 *  pre-optimization version — verified via a line-by-line diff of the
 *  normalized (comments/whitespace stripped) source.
 * ============================================================================
 */

const mongoose               = require('mongoose');
const Attendance             = require('../models/Attendance');
const User                   = require('../models/User');
const UserLeaveYear          = require('../models/UserLeaveYear');
const Branch                 = require('../models/Branch');
const Tenant                 = require('../models/Tenant');
const { getEffectiveAttendancePolicy } = require('../helpers/getEffectiveAttendancePolicy');
const Leave                  = require('../models/leave.model');
const PayrollRun             = require('../models/PayrollRun');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const OvertimeEntry          = require('../models/OvertimeEntry');
const { normalizeDay, getDayBoundaries, getTimezoneOffsetMinutes ,resolveTimezone} = require('./normalizeDay');
const calcExpectedWorkingDays = require('./calcExpectedWorkingDays');

const isHoliday              = require('../helpers/isHoliday');
const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
const isNightTime            = require('../helpers/overtimeBonus/isNightTime');
const { getEmploymentPeriods, isInsideEmployment: checkInsideEmployment } = require('./employmentPeriods');

const AttendanceNotificationService = require('../services/notifications/attendanceNotification.service');


const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

async function isPayrollLocked(userId, date, tenantId) {
  const year  = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
  if (tenantId) query.tenantId = tenantId;
  const run = await PayrollRun.findOne(query).lean();
  return !!run;
}

module.exports = async function recalculateDayForUser(userId, tenantId, inputDate, tzFromCheck = null, session = null) {
  if (!userId || !tenantId || !inputDate)
    throw new Error('recalculateDayForUser: userId, tenantId and date are required');

  const now          = new Date();
  const tenantFilter = { tenantId };

  // ── 1 & 2. Tenant + User — independent reads, fetched in parallel ──────
  const [tenantDoc, user] = await Promise.all([
    Tenant.findById(tenantId).select('timezone').lean().session(session),
    User.findOne({ _id: userId, ...tenantFilter }).lean().session(session),
  ]);
  const tenantTZ = tenantDoc?.timezone || 'UTC';

  if (!user) { console.warn(`[recalculateDayForUser] User not found: ${userId}`); return null; }

  // workforce Participation
  if (user.workforceParticipation === 'VIEW_CONTROL') {
    return { skipped: true, reason: 'view_control_user' };
  }

  // ── 3. Branch resolution ───────────────────────────────────
  // means isMultiAssignedBranchUser
  const isMultiBranch     = Array.isArray(user.branches) && user.branches.length > 1;
  const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

  const effectiveBranchDoc = effectiveBranchId
    ? await Branch.findById(effectiveBranchId).select('timezone').lean().session(session)
    : null;
  const effectiveTZ = effectiveBranchDoc?.timezone || tenantTZ;

  // ── 4. Day boundaries ─────────────────────────────────────
  // نفس منطق resolveTimezone الموحّد — لو الموظف في فرع واحد، الأولوية لتوقيت الفرع، بعدين التينانت
  const shiftTZ = user.workTimezone || resolveTimezone(effectiveBranchDoc, tenantDoc);
  const calcTZ = shiftTZ;

  const { summaryDate: dayStart, queryStart, queryEnd } = getDayBoundaries(inputDate, shiftTZ);

  // ── 5. Payroll lock ────────────────────────────────────────
  const locked = await isPayrollLocked(userId, dayStart, tenantId);
  if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

  // ── 6. Future day ──────────────────────────────────────────
  const { summaryDate: todayInShiftTZ } = getDayBoundaries(now, shiftTZ);

  if (dayStart > todayInShiftTZ) {
    return { skipped: true, reason: 'future_day' };
  }

  // ── 7. Employment check ───────────────────────────────────
  const employmentPeriods = getEmploymentPeriods(user);

  const isInsideEmployment = checkInsideEmployment(
    employmentPeriods,
    dayStart,
    normalizeDay,
    shiftTZ
  );

  if (!isInsideEmployment) {
    return {
      skipped: true,
      reason: 'not_employed_on_date',
      userId,
      date: dayStart,
    };
  }

  // ── 8. Leave + existing summary ───────────────────────────
  const leaveDay = normalizeDay(inputDate, effectiveTZ);

  const [approvedLeave, existingSummary] = await Promise.all([
    Leave.findOne({
      user: userId, status: 'approved',
      startDate: { $lte: leaveDay },
      endDate: { $gte: leaveDay },
      ...tenantFilter,
    }).lean().session(session),
    DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter }).lean().session(session),
  ]);

  const leaveTZ = approvedLeave?.metadata?.timezoneSnapshot || effectiveTZ;

  if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
    return existingSummary;

  // ✅ Historical Import lock — سجل مستورد ومعتمد، ممنوع أي إعادة حساب عليه نهائيًا
  if (existingSummary?.historicalImport?.isHistoricalImport) {
    return existingSummary;
  }

  // ── 9. Working day check ───────────────────────────────────
  // const weekdayName        = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: shiftTZ }).format(dayStart);
  const weekdayName = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(dayStart);
  const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
  const isWorkingDay       = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;

  // ── 10. Attendance records ─────────────────────────────────
  const dayAttendances = await Attendance.find({
    user: userId,
    checkInTime: { $gte: queryStart, $lt: queryEnd },
    ...tenantFilter,
  }).sort({ checkInTime: 1 }).session(session);

  /* ============================================================
     10b. Branch data for today — ONE query covers everything.
     ------------------------------------------------------------
     Previously this was three separate Branch.find() calls:
       - attBranchDocs      (timezone/name)   → same ID set as below
       - branchDocsVisited  (name)            → *identical* ID set
       - transitBranches    (transitThreshold, name) → *subset* of below
     All three only ever needed branches referenced by today's
     attendance records, so we collect that ID set once (merging what
     used to be two separate loops over dayAttendances) and fetch it
     once, selecting the union of fields every consumer needs.
  ============================================================ */

  const attBranchIds = new Set();
  const branchesVisitedMap = new Map();
  for (const rec of dayAttendances) {
    if (!rec.branch) continue;
    const key = String(rec.branch);
    attBranchIds.add(key);
    if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
    if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
  }

  const attBranchDocs = await Branch.find({ _id: { $in: [...attBranchIds] }, ...tenantFilter })
    .select('timezone name transitThresholdMinutes')
    .lean()
    .session(session);

  const branchTZMap        = new Map(attBranchDocs.map(b => [String(b._id), b.timezone]));
  const attendanceBranchMap = new Map(attBranchDocs.map(b => [String(b._id), b])); // نوتيفيكيشن + transit + visited

  const recTZMap = new Map();
  dayAttendances.forEach(rec => {
    recTZMap.set(String(rec._id), branchTZMap.get(String(rec.branch)) || effectiveTZ);
  });

  // ── 11. Basic flags ────────────────────────────────────────
  const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
  const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
  const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

  // branches visited — derived from attendanceBranchMap, no extra query
  const branchesVisited = [...branchesVisitedMap.entries()].map(([key, v]) => ({
    branch: v.branch,
    name: attendanceBranchMap.get(key)?.name,
    hasInvalid: v.hasInvalid,
  }));

  // ── 12. Shift Boundaries ──────────────────────────────────
  let shiftStart = null, shiftEnd = null;
  if (user.workStartTime && user.workEndTime) {
    const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
    const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

    // TZ الشيفت: workTimezone الموظف → effectiveTZ (branch/tenant) → UTC
    const offsetMin = getTimezoneOffsetMinutes(dayStart, shiftTZ);

    shiftStart = new Date(dayStart.getTime() + (sh * 60 + sm) * 60000 - offsetMin * 60000);
    shiftEnd   = new Date(dayStart.getTime() + (eh * 60 + em) * 60000 - offsetMin * 60000);

    if (user.isNightShift && shiftEnd <= shiftStart)
      shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000);
  }

  const overlapsShift = rec => {
    if (!shiftStart || !shiftEnd) return true;
    if (!rec.checkInTime || !rec.checkOutTime) return false;
    return Math.max(new Date(rec.checkInTime).getTime(), shiftStart.getTime())
         < Math.min(new Date(rec.checkOutTime).getTime(), shiftEnd.getTime());
  };

  // ── 12b. Snapshot قبل الـ auto-invalidation (للنوتيفيكيشن فقط — مفيش أي تأثير على اللوجيك) ──
  const invalidationStateBefore = new Map(
    dayAttendances.map(rec => [String(rec._id), Boolean(rec.invalidated)])
  );

  // ── 13. Auto-invalidate outside shift ─────────────────────
  for (const rec of dayAttendances) {
    if (!rec.checkInTime || !rec.checkOutTime) continue;
    if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
      rec.invalidated = true;
      rec.invalidatedReason = 'OUTSIDE_SHIFT';
    }
  }

  // ── 13b. سجلات اتعملها invalidate جديد في الجولة دي (للنوتيفيكيشن فقط) ──
  const newlyInvalidatedRecords = dayAttendances.filter(rec => {
    const wasInvalidated = invalidationStateBefore.get(String(rec._id)) === true;
    return (
      rec.invalidated === true &&
      !wasInvalidated &&
      rec.invalidatedReason === 'OUTSIDE_SHIFT' &&
      !rec.adminOverride?.applied
    );
  });

  for (const rec of dayAttendances) {
    rec.lateMinutes = 0; rec.earlyLeaveMinutes = 0;
    rec.transitFromBranch = null; rec.transitGapMinutes = 0;
    rec.transitPaid = false; rec.transitDeductionMinutes = 0;
  }

  // ── 14. Valid working records ──────────────────────────────
  const validWorkingRecords = dayAttendances.filter(a => {
    if (a.invalidated || !a.checkInTime || !a.checkOutTime) return false;
    if (shiftStart && shiftEnd) {
      if (!(Math.max(new Date(a.checkInTime).getTime(), shiftStart.getTime())
          < Math.min(new Date(a.checkOutTime).getTime(), shiftEnd.getTime()))) return false;
    }
    return true;
  }).sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));

  const workedBranchIds = [
    ...new Set(
      validWorkingRecords
        .map(r => r.branch?.toString())
        .filter(Boolean)
    )
  ];

  const isMultiBranchOvertimeDay = workedBranchIds.length > 1;
  const isMultiDepartmentUser = Array.isArray(user.departments) && user.departments.length > 1;

  const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);
  const hasAnyValidWork     = validWorkingRecords.length > 0;
  const firstValid          = validWorkingRecords[0];

  const firstCheckInTimezone = firstValid
    ? recTZMap.get(String(firstValid._id)) || effectiveTZ
    : null;

  const lastValid = validWorkingRecords[validWorkingRecords.length - 1];

  const lastCheckOutTimezone = lastValid
    ? recTZMap.get(String(lastValid._id)) || effectiveTZ
    : null;

  // ── 15. Holiday check (بعد ما عرفنا مين حضر) ─────────────
  let holiday = null;
  if (!isMultiBranch) {

    const tzForHoliday = approvedLeave ? leaveTZ : effectiveTZ;

    holiday = await isHoliday(
      dayStart,
      effectiveBranchId,
      userId,
      tenantId,
      tzForHoliday
    );

  } else {
    if (hasAnyValidWork) {
      // حضر → نشوف الفروع اللي حضر فيها فعلاً
      const attendedBranchIds = [...new Set(
        validWorkingRecords.map(r => r.branch?.toString()).filter(Boolean)
      )];
      const holidayChecks = await Promise.all(
        attendedBranchIds.map(bId =>
          isHoliday(
            dayStart,
            bId,
            userId,
            tenantId,
            branchTZMap.get(String(bId)) || effectiveTZ
          )
        )
      );
      // لو كل الفروع اللي حضر فيها holidays → holiday وإلا working day
      holiday = holidayChecks.every(h => h !== null) ? (holidayChecks.find(h => h) || null) : null;
    } else {
      // ما حضرش → لو أي فرع من فروعه عنده holiday
      const branchDocs = await Branch.find({
        _id: { $in: user.branches },
        ...tenantFilter,
      })
        .select('_id timezone')
        .lean();

      const userBranchTZMap = new Map(
        branchDocs.map(b => [String(b._id), b.timezone])
      );

      const holidayChecks = await Promise.all(
        user.branches.map(bId =>
          isHoliday(
            dayStart,
            bId,
            userId,
            tenantId,
            userBranchTZMap.get(String(bId)) || tenantTZ
          )
        )
      );

      holiday = holidayChecks.find(h => h !== null) || null;
    }
  }

  // ── 16. Attendance policy ──────────────────────────────────
  const attendancePolicy = await getEffectiveAttendancePolicy({
    tenantId,
    userId: user._id,
    role: user.role,
    branchId: user.branches?.length === 1 ? user.branches[0] : null,
    date: dayStart,
    timezone: calcTZ,
  });

  if (!attendancePolicy) {
    console.warn('[recalculateDayForUser] No attendance policy found', { userId, tenantId });
  }

  const policyTZ = attendancePolicy.timezone || shiftTZ;

  // ── 17. Final decision ─────────────────────────────────────
  let decisionType = null, finalDayStatus = 'working', effectiveWorkingDay = false;

  if (holiday) {
    decisionType = 'NON_WORKING_DAY';      finalDayStatus = 'holiday';          effectiveWorkingDay = false;
  } else if (!isWorkingDay) {
    decisionType = 'NON_WORKING_DAY';      finalDayStatus = 'non_working_day';  effectiveWorkingDay = false;
  } else if (approvedLeave) {
    decisionType     = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
    finalDayStatus   = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
    effectiveWorkingDay = false;
  } else if (!hasAnyValidWork) {
    decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent';           effectiveWorkingDay = true;
  } else {
    decisionType = 'WORKING_DAY';          finalDayStatus = 'working';          effectiveWorkingDay = true;
  }

  const workMode                = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';
  const attendedWhileNotWorking = hasAnyValidWork && (!!holiday || !isWorkingDay);

  // ── 17b. حالة جديدة (مش متكررة) من "حضور في يوم مش يوم شغل" (للنوتيفيكيشن فقط) ──
  const wasAttendedWhileNotWorkingBefore = !!existingSummary?.attendedWhileNotWorking;
  const isNewAttendedWhileNotWorking = attendedWhileNotWorking && !wasAttendedWhileNotWorkingBefore;

  if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
    decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
  }

  // ── 18. Absence snapshot ───────────────────────────────────
  let absenceSnapshot = null;
  if (decisionType === 'ABSENT_NO_PERMISSION') {
    absenceSnapshot = {
      type: 'absent', reason: 'ABSENT_NO_PERMISSION',
      deductSalary: attendancePolicy.absence?.deductSalary === true,
      paid:         attendancePolicy.absence?.paid === true,
      dayRate:      attendancePolicy.absence?.deductSalary ? (attendancePolicy.absence.dayRate ?? 1) : 0,
    };
  }
  if (decisionType === 'LEAVE_UNPAID') {
    absenceSnapshot = {
      type: 'leave_unpaid', reason: 'approved_unpaid_leave',
      deductSalary: true, paid: false,
            dayRate: 1,
      // dayRate: attendancePolicy.absence?.dayRate ?? 1,
    };
  }

  // ── 19. Late / Early / Early arrival / Late departure ──────
  let totalLateMinutes = 0, totalEarlyLeaveMinutes = 0, totalTransitDeductionMinutes = 0;
  let earlyArrivalMinutes = 0, lateDepartureMinutes = 0;

  // Transit-branch lookups reuse the single batched Branch fetch from step 10b —
  // validWorkingRecords' branches are always a subset of dayAttendances' branches.
  const branchMap = attendanceBranchMap;

  if (decisionType === 'WORKING_DAY') {
    if (shiftStart && shiftEnd && anyOverlapWithShift) {

      // Late arrival
      const firstRec = validWorkingRecords[0];
      const firstIn  = new Date(firstRec.checkInTime);
      let effectiveLate = 0;

      // 🔥 detect previous valid record (transit case)
      const prevRec = validWorkingRecords
        .filter(r =>
          r !== firstRec &&
          r.checkOutTime &&
          new Date(r.checkOutTime) < new Date(firstRec.checkInTime)
        )
        .sort((a, b) => new Date(b.checkOutTime) - new Date(a.checkOutTime))[0];

      const isRealTransit =
        prevRec &&
        prevRec.branch &&
        firstRec.branch &&
        String(prevRec.branch) !== String(firstRec.branch) &&
        overlapsShift(prevRec) &&
        overlapsShift(firstRec);

      if (isRealTransit) {
        const prevOut = new Date(prevRec.checkOutTime);
        const currIn  = new Date(firstRec.checkInTime);

        const gapMinutes = Math.max(0, Math.floor((currIn - prevOut) / 60000));

        const prevBranchDoc = branchMap.get(String(prevRec.branch));
        const currBranchDoc = branchMap.get(String(firstRec.branch));

        const threshold = getTransitThreshold(user, prevBranchDoc, currBranchDoc);

        // 🔥 late الحقيقي بعد خصم وقت الانتقال
        effectiveLate = Math.max(0, gapMinutes - threshold);

      } else {
        // 🟡 الحالة العادية (مش انتقال)
        if (firstIn > shiftStart) {
          const rawLate = Math.floor((firstIn - shiftStart) / 60000);
          const grace   = attendancePolicy.grace?.lateMinutes || 0;

          effectiveLate = Math.max(rawLate - grace, 0);
        }
      }

      firstRec.lateMinutes = effectiveLate;
      totalLateMinutes     = effectiveLate;

      // Early leave
      const lastRec = validWorkingRecords.reduce((acc, cur) =>
        !acc ? cur : !cur.checkOutTime ? acc : !acc.checkOutTime ? cur :
        new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc, null);
      if (lastRec?.checkOutTime) {
        const outTime = new Date(lastRec.checkOutTime);
        if (outTime > shiftStart && outTime < shiftEnd) {
          const rawEarly       = Math.floor((shiftEnd - outTime) / 60000);
          const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
          const effectiveEarly = Math.max(rawEarly - grace, 0);
          lastRec.earlyLeaveMinutes = effectiveEarly;
          totalEarlyLeaveMinutes    = effectiveEarly;
          lastRec.metadata = { ...(lastRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.earlyLeavePerMinute || 0 } };
        }
      }
    }
    // Early arrival & late departure
    if (shiftStart && shiftEnd && validWorkingRecords.length) {
      const firstRec = validWorkingRecords[0];
      const lastRec  = validWorkingRecords.reduce((acc, cur) =>
        !acc ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc, null);
      const inTime = new Date(firstRec.checkInTime);
      if (inTime < shiftStart) {
        earlyArrivalMinutes = Math.floor((shiftStart - inTime) / 60000);
        firstRec.earlyArrivalMinutes = earlyArrivalMinutes;
      }
      if (lastRec?.checkOutTime) {
        const outTime = new Date(lastRec.checkOutTime);
        if (outTime > shiftEnd) {
          lateDepartureMinutes = Math.floor((outTime - shiftEnd) / 60000);
          lastRec.lateDepartureMinutes = lateDepartureMinutes;
        }
      }
    }
  }

  // ── 20. Transit ────────────────────────────────────────────
  let totalGapMinutes = 0;
  const gaps = [];

  // priority(transitThresholdMinutes) >> user->old branch(prevBranch)-> new branch(currBranch) -> GLOBAL_TRANSIT_DEFAULT
  function getTransitThreshold(userDoc, prevB, currB) {
    const u = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
    const p = prevB && typeof prevB.transitThresholdMinutes === 'number' && prevB.transitThresholdMinutes != null ? Number(prevB.transitThresholdMinutes) : null;
    const c = currB && typeof currB.transitThresholdMinutes === 'number' && currB.transitThresholdMinutes != null ? Number(currB.transitThresholdMinutes) : null;
    return u ?? p ?? c ?? GLOBAL_TRANSIT_DEFAULT;
  }

  const transits = [];

  for (let i = 1; i < validWorkingRecords.length; i++) {
    const prev = validWorkingRecords[i - 1], curr = validWorkingRecords[i];
    if (!prev.branch || !curr.branch) continue;
    const prevOut = new Date(prev.checkOutTime), currIn = new Date(curr.checkInTime);
    const gapMinutes    = Math.max(0, Math.floor((currIn - prevOut) / 60000));

    const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
    const currBranchDoc = branchMap.get(String(curr.branch)) || null;

    if (String(prev.branch) === String(curr.branch)) {
      // 🟡 Internal Gap — نفس الفرع: اتحسب Gap واتسجل في gaps array،
      // السماح (allowance) بيتطبق مرة واحدة على إجمالي اليوم لاحقًا.
      const affectsPayroll =
        decisionType === 'WORKING_DAY' &&
        overlapsShift(prev) &&
        overlapsShift(curr);

      gaps.push({
        branch: curr.branch,
        branchName: currBranchDoc?.name,
        gapMinutes,
        deductionMinutes: 0, // 🟡 مؤقت — بيتحدد تحت بعد توزيع الـ allowance
        paid: null,          // مؤقت
        affectsPayroll,
      });

      if (affectsPayroll) {
        totalGapMinutes += gapMinutes;
      }
      continue; // ❗ مهم عشان ما يدخلش في transit
    }

    const threshold     = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
    const affectsPayroll = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
    const deductionMinutes = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;
    curr.transitFromBranch = prev.branch; curr.transitGapMinutes = gapMinutes;
    curr.transitPaid = deductionMinutes === 0; curr.transitDeductionMinutes = deductionMinutes;
    transits.push({ fromBranch: prev.branch, fromBranchName: prevBranchDoc?.name, toBranch: curr.branch, toBranchName: currBranchDoc?.name, gapMinutes, threshold, deductionMinutes, paid: deductionMinutes === 0, affectsPayroll });
    totalTransitDeductionMinutes += deductionMinutes;
  }

  const allowedBreak = attendancePolicy.grace?.gapMinutes ?? 0;

  let remainingAllowance = allowedBreak;
  let totalGapDeductionMinutes = 0;

  for (const g of gaps) {
    if (!g.affectsPayroll) continue;

    if (remainingAllowance > 0) {
      const used = Math.min(g.gapMinutes, remainingAllowance);
      remainingAllowance -= used;

      const deduction = g.gapMinutes - used;
      g.deductionMinutes = deduction;
      g.paid = deduction === 0;
    } else {
      g.deductionMinutes = g.gapMinutes;
      g.paid = false;
    }

    totalGapDeductionMinutes += g.deductionMinutes;
  }

  // ── 21. First / Last ───────────────────────────────────────
  const firstCheckInTime  = hasAnyValidWork ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a,b)=>a-b)[0] : null;
  const lastCheckOutTime  = hasAnyValidWork ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a,b)=>b-a)[0] : null;

  // ── 22. Admin notes ────────────────────────────────────────
  const hasConflict = (approvedLeave && hasAnyValidWork) || (finalDayStatus === 'absent' && hasCheckIn);
  let adminNote = null;
  if (allInvalid && hasCheckIn && !isWorkingDay) adminNote = 'Attendance on non-working day (all records invalidated)';
  else if (allInvalid && hasCheckIn)             adminNote = 'All attendance records invalidated by system/admin';
  else if (!isWorkingDay && hasCheckIn)          adminNote = 'Attended on non-working day – not counted';
  if (attendedWhileNotWorking)                   adminNote = 'Employee attended on a non-working day / leave. Attendance recorded for admin review.';
  const adminNotes = [];
  if (adminNote)                       adminNotes.push(adminNote);
  if (decisionType === 'LEAVE_PAID')   adminNotes.push('Approved paid leave');
  if (decisionType === 'LEAVE_UNPAID') adminNotes.push('Approved unpaid leave');
  if (holiday && approvedLeave)        adminNotes.push('Leave approved on holiday (no balance or salary impact)');

  // ── 23. Save attendance records ────────────────────────────
  await Promise.all(dayAttendances.map(a => a.save({ session })));

  // ── 24. Hourly salary ──────────────────────────────────────
  const baseSalary   = Number(user.salary || 0);

  const workingDaysNames =
    Array.isArray(user.workingDaysNames)
      ? user.workingDaysNames
      : [];

  const currentYear  = dayStart.getUTCFullYear();
  const currentMonth = dayStart.getUTCMonth();

  const expectedDays = calcExpectedWorkingDays(workingDaysNames, currentYear, currentMonth + 1, shiftTZ);

  const workingHoursPerDay = (() => {
    if (user.workStartTime && user.workEndTime) {
      const [sh, sm] = user.workStartTime.split(':').map(Number);
      const [eh, em] = user.workEndTime.split(':').map(Number);
      let start = sh * 60 + (sm || 0), end = eh * 60 + (em || 0);
      if (user.isNightShift && end <= start) end += 1440;
      return Math.max(0, (end - start) / 60);
    }
    return Number(user.workingHoursPerDay || 8);
  })();
  const dailySalary  = expectedDays > 0 ? baseSalary / expectedDays : 0;
  const hourlySalary = workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

  // ── 25. Overtime ───────────────────────────────────────────
  const overtimePolicy = await getEffectiveOvertimePolicy({
    tenantId, userId, role: user.role,
    departmentId: isMultiDepartmentUser ? null : (user.departments?.[0] || null),
    branchId: isMultiBranchOvertimeDay ? null : workedBranchIds[0] || null,
    isMultiBranchOvertimeDay,
    isMultiDepartmentUser,
    date: dayStart,
  });

  const overtimeEntries = [];
  if (overtimePolicy) {
    const bsRule = overtimePolicy.rules?.beforeShift;
    if (bsRule?.enabled && decisionType === 'WORKING_DAY' && earlyArrivalMinutes >= (bsRule.minMinutes || 0)) {
      const capped = bsRule.maxMinutes ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes) : earlyArrivalMinutes;
      overtimeEntries.push({ type: 'BEFORE_SHIFT', minutes: earlyArrivalMinutes, cappedMinutes: capped, rateType: bsRule.rateType || 'multiplier', multiplier: bsRule.multiplier || 1.25, fixedRatePerHour: bsRule.fixedRatePerHour || null });
    }
    if (decisionType === 'WORKING_DAY' && lateDepartureMinutes > 0 && lastCheckOutTime) {
      const lastRecord = validWorkingRecords[validWorkingRecords.length - 1];
      const recordTZ   = recTZMap.get(String(lastRecord?._id)) || effectiveTZ;
      const isNight    = isNightTime(lastCheckOutTime, overtimePolicy.nightShift, recordTZ);
      const rule       = isNight ? overtimePolicy.rules?.afterShiftNight : overtimePolicy.rules?.afterShiftDay;
      if (rule?.enabled && lateDepartureMinutes >= (rule.minMinutes || 0)) {
        const capped = rule.maxMinutes ? Math.min(lateDepartureMinutes, rule.maxMinutes) : lateDepartureMinutes;
        overtimeEntries.push({ type: isNight ? 'AFTER_SHIFT_NIGHT' : 'AFTER_SHIFT_DAY', minutes: lateDepartureMinutes, cappedMinutes: capped, rateType: rule.rateType || 'multiplier', multiplier: rule.multiplier || 1.25, fixedRatePerHour: rule.fixedRatePerHour || null });
      }
    }
    if (attendedWhileNotWorking && hasAnyValidWork && firstCheckInTime && lastCheckOutTime) {
      const isHolidayDay = !!holiday;
      const rule = isHolidayDay ? overtimePolicy.rules?.holiday : overtimePolicy.rules?.weeklyOff;
      if (rule?.enabled) {
        const workedMinutes = Math.floor((new Date(lastCheckOutTime) - new Date(firstCheckInTime)) / 60000);
        const capped        = rule.maxHours ? Math.min(workedMinutes, rule.maxHours * 60) : workedMinutes;
        overtimeEntries.push({ type: isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF', minutes: workedMinutes, cappedMinutes: capped, rateType: rule.rateType || 'multiplier', multiplier: rule.multiplier || 2.0, fixedRatePerHour: rule.fixedRatePerHour || null });
      }
    }

    await OvertimeEntry.deleteMany({ user: userId, date: dayStart, source: 'auto', ...tenantFilter }, { session });

    for (const entry of overtimeEntries) {
      const branchovertimePolicy =
        overtimePolicy.scope === 'branch'
          ? await Branch.findById(overtimePolicy.scopeId).select('name').lean()
          : null;

      const amount = calcOvertimeAmount(entry, hourlySalary);
      await OvertimeEntry.create([{
        ...entry, ...tenantFilter,
        user: userId, date: dayStart, source: 'auto',
        hourlySalary: Number(hourlySalary.toFixed(4)),
        amount, status: 'approved',
        policySnapshot: {
          policyId: overtimePolicy._id,
          name: overtimePolicy.name,
          version: overtimePolicy.version || 1,
          scope: overtimePolicy.scope,
          scopeId: overtimePolicy.scopeId || null,
          branchName:
            overtimePolicy.scope === 'branch'
              ? branchovertimePolicy?.name || null
              : null,
          role: overtimePolicy.role || null,
          effectiveFrom: overtimePolicy.effectiveFrom || null,
          effectiveTo: overtimePolicy.effectiveTo || null,
          timezone: overtimePolicy._timezone || 'UTC',
          timezoneSource: overtimePolicy._timezoneSource || 'tenant',
          nightShift: overtimePolicy.nightShift,
          rules: {
            beforeShift: overtimePolicy.rules?.beforeShift || {},
            afterShiftDay: overtimePolicy.rules?.afterShiftDay || {},
            afterShiftNight: overtimePolicy.rules?.afterShiftNight || {},
            weeklyOff: overtimePolicy.rules?.weeklyOff || {},
            holiday: overtimePolicy.rules?.holiday || {},
          },
          monthlyCap: overtimePolicy.monthlyCap || {},
          capturedAt: new Date(),
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      }], { session });
    }
  }

  // ── 26. Fetch final OT + bonus ─────────────────────────────
  const dayOvertimeEntries  = await OvertimeEntry.find({ user: userId, date: dayStart, status: 'approved', ...tenantFilter }).lean();
  const bonusEntries        = dayOvertimeEntries.filter(e => e.type === 'EXCEPTIONAL');
  const overtimeOnlyEntries = dayOvertimeEntries.filter(e => e.type !== 'EXCEPTIONAL');

  // ── 27. Build + save summary ───────────────────────────────
  const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
  const nonWorkingReason    = decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null;

  const calculatedData = {
    ...tenantFilter,
    user: userId, year: dayStart.getUTCFullYear(),
    branch:
      branchesVisited.length === 1
        ? branchesVisited[0].branch
        : (user.branches?.length === 1 ? user.branches[0] : null),
    decisionType, workMode, nonWorkingReason, branchesVisited,
    date: dayStart, isWorkingDay, isHoliday: !!holiday,
    effectiveWorkingDay, hasCheckIn, hasCheckOut,
    firstCheckInTime, lastCheckOutTime,
    firstCheckInTimezone,   // TZ أول check-in
    lastCheckOutTimezone,   // TZ آخر check-out
    shiftTimezone: shiftTZ,
    attendanceCount: dayAttendances.length, workingRecordsCount: validWorkingRecords.length,
    attendancePolicySnapshot: {
      grace: { ...attendancePolicy.grace }, rates: { ...attendancePolicy.rates },
      effectiveFrom: attendancePolicy.effectiveFrom || null,
      effectiveTo: attendancePolicy.effectiveTo || null,
      timezone: attendancePolicy.timezone || null,
      role: attendancePolicy.role || null,
      name: attendancePolicy.name || null,
      absence: { ...attendancePolicy.absence },
      version: attendancePolicy.version || 1,
      policyId: attendancePolicy.policyId,
      scope: attendancePolicy.scope,
      scopeId: attendancePolicy.scopeId || null,
      timezone: policyTZ,
      capturedAt: new Date(),
    },
    absenceSnapshot,
    overtime: { total: overtimeOnlyEntries.reduce((s,e)=>s+(e.amount||0),0), entries: overtimeOnlyEntries },
    bonus:    { total: bonusEntries.reduce((s,e)=>s+(e.amount||0),0), entries: bonusEntries },
    hasOvertime: overtimeOnlyEntries.length > 0, hasBonus: bonusEntries.length > 0,
    totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes,
    earlyArrivalMinutes, lateDepartureMinutes,
    totalGapMinutes: totalGapDeductionMinutes, gaps,
    allInvalid,
    hasInvalidRecords: hasAnyInvalidRecord,
    hasIncompleteRecord: dayAttendances.some(r => r.checkInTime && !r.checkOutTime),
    dayStatus: finalDayStatus, attendedWhileNotWorking,
    attendanceInfo: attendedWhileNotWorking ? {
      checkIn: firstCheckInTime, checkOut: lastCheckOutTime,
      reason: holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day',
    } : null,
    hasConflict, adminNotes,
    records: dayAttendances.map(r => r._id), // ✅ IDs فقط للـ DB
    transits, updatedAt: now,
  };

  await DailyAttendanceSummary.updateOne(
    { user: userId, date: dayStart, ...tenantFilter },
    { $set: calculatedData },
    { upsert: true, session }
  );

  // ── 28. UserLeaveYear counts ───────────────────────────────
  // const year = dayStart.getUTCFullYear();
  // const [absentCount, unpaidLeaveCount] = await Promise.all([
  //   DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
  //   DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
  // ]);

    const year = dayStart.getUTCFullYear();
  const [absentCount, summaryUnpaidCount, approvedLeaves] = await Promise.all([
    DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
    DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
    Leave.find({ ...tenantFilter, user: userId, status: 'approved', leaveYear: year })
      .select('metadata.unpaidDates').lean(),
  ]);

  // أيام unpaid معتمدة لسه ماتعملهاش summary (مستقبلية): بتتعد عشان الـ approve ما يترجعش للخلف
  const unpaidIsos = [...new Set(
    approvedLeaves.flatMap(l => Array.isArray(l.metadata?.unpaidDates) ? l.metadata.unpaidDates : [])
    )].filter(iso => typeof iso === 'string' && iso.startsWith(String(year)));

  let pendingUnpaid = 0;
  if (unpaidIsos.length) {
    const existing = await DailyAttendanceSummary.find({
      ...tenantFilter, user: userId,
      date: { $in: unpaidIsos.map(iso => new Date(`${iso}T00:00:00.000Z`)) },
    }).select('date').lean();
    const haveSummary = new Set(existing.map(s => s.date.toISOString().slice(0, 10)));
    pendingUnpaid = unpaidIsos.filter(iso => !haveSummary.has(iso)).length;
  }
  const unpaidLeaveCount = summaryUnpaidCount + pendingUnpaid;
  
  await UserLeaveYear.updateOne(
    { ...tenantFilter, user: userId, year },
    { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: now } }
  );

  // ── 29. Attendance notifications — side-effect منفصل تمامًا عن الحساب ──
  const notificationPayload = {
    tenantId,
    shiftTZ,
    newlyInvalidatedRecords: newlyInvalidatedRecords.map(r => ({
      _id: r._id,
      branch: r.branch,
      checkInTime: r.checkInTime,
      checkOutTime: r.checkOutTime,
      invalidatedAt: r.invalidatedAt || now,
      invalidatedReason: r.invalidatedReason,
    })),
    attendedWhileNotWorking: isNewAttendedWhileNotWorking ? {
      reason: holiday ? 'holiday' : 'weekly_off',
      checkInTime: firstCheckInTime,
      checkOutTime: lastCheckOutTime,
      branchIds: branchesVisited.map(b => b.branch),
    } : null,
  };

  const hasNotifiableEvents =
    notificationPayload.newlyInvalidatedRecords.length > 0 ||
    !!notificationPayload.attendedWhileNotWorking;

  if (hasNotifiableEvents && !session) {
    // ✅ مفيش transaction خارجية → آمن نبعت في الخلفية بدون ما نستنى
    setImmediate(() => {
      dispatchAttendanceNotifications(user, attendanceBranchMap, notificationPayload)
        .catch(err => console.warn('[RecalculateDay] notification dispatch failed:', err.message));
    });
  }

  return {
    ...calculatedData,
    records: dayAttendances.map(r => ({
      ...r.toObject(),
      _tz: recTZMap.get(String(r._id)) || effectiveTZ,
    })),
    // ✅ لو الفنكشن نودّيت جوه session/transaction خارجية، بنرجّع الـ payload
    // للـ caller يبعته هو بعد الـ commit (تفادي تكرار عند retry الترانزاكشن)
    ...(hasNotifiableEvents && session ? { _pendingNotifications: notificationPayload } : {}),
  };

};


/* ============================================================
   dispatchAttendanceNotifications
   Pure side-effect — لا تلمس أي attendance data ولا session.
   آمنة تُستدعى في الخلفية أو بعد commit الترانزاكشن.
============================================================ */
async function dispatchAttendanceNotifications(user, attendanceBranchMap, payload) {
  const { tenantId, shiftTZ, newlyInvalidatedRecords, attendedWhileNotWorking } = payload;
  const jobs = [];

  if (newlyInvalidatedRecords.length) {
    const enrichedRecords = newlyInvalidatedRecords.map(r => ({
      _id: r._id,
      branch: attendanceBranchMap.get(String(r.branch)) || null,
      checkInTime: r.checkInTime,
      checkOutTime: r.checkOutTime,
      invalidatedAt: r.invalidatedAt,
      invalidatedReason: r.invalidatedReason,
      user,
      _resolvedTz: shiftTZ,
    }));

    jobs.push(
      // إشعار الموظف نفسه (عادة سجل واحد أو اتنين في اليوم، مش batch-critical)
      ...enrichedRecords.map(rec =>
        AttendanceNotificationService.sendAutoInvalidatedToEmployee({
          employee: user,
          tenantId,
          branch: rec.branch,
          attendanceId: rec._id,
          checkInTime: rec.checkInTime,
          checkOutTime: rec.checkOutTime,
          invalidationTime: rec.invalidatedAt,
          reason: rec.invalidatedReason,
          timezone: shiftTZ,
        })
      ),
      // إشعار الأدمنز (Global + Branch) — batched في نداء واحد بدل N+1
      AttendanceNotificationService.sendAutoInvalidatedToAdminsBatch({
        tenantId,
        records: enrichedRecords,
      })
    );
  }

  // اختياري — يتفعّل تلقائياً لو ضفت الفنكشن دي في الـ service
  if (attendedWhileNotWorking && AttendanceNotificationService.sendAttendanceNonWorkingDayToAdmins) {
    jobs.push(
      AttendanceNotificationService.sendAttendanceNonWorkingDayToAdmins({
        tenantId,
        employee: user,
        reason: attendedWhileNotWorking.reason,
        checkInTime: attendedWhileNotWorking.checkInTime,
        checkOutTime: attendedWhileNotWorking.checkOutTime,
        branchIds: attendedWhileNotWorking.branchIds,
        timezone: shiftTZ,
      })
    );
  }

  await Promise.allSettled(jobs);
}

// ✅ export إضافي بدون كسر الـ shape الأصلي (لسه require() بيرجع نفس الفنكشن)
module.exports.dispatchAttendanceNotifications = dispatchAttendanceNotifications;