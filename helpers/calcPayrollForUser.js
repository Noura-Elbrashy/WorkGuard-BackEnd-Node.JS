
// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const getHolidaysMap = require('../helpers/getHolidaysMap');
// const normalizeDay = require('./normalizeDay');

// /* =========================
//    🔁 Decision Resolver
// ========================= */
// // function resolveDecision(summary) {
// //   // القرار الجديد (المعتمد)
// //   if (summary?.adminOverride?.decisionType) {
// //     return summary.adminOverride.decisionType;
// //   }

// //   // fallback للبيانات القديمة
// //   switch (summary?.dayStatus) {
// //     case 'working':
// //       return 'WORKING_DAY';
// //     case 'absent':
// //       return 'ABSENT_NO_PERMISSION';
// //     case 'leave_paid':
// //       return 'LEAVE_PAID';
// //     case 'leave_unpaid':
// //       return 'LEAVE_UNPAID';
// //     case 'holiday':
// //       return 'NON_WORKING_DAY';
// //     default:
// //       return 'NO_DATA';
// //   }
// // }

// function resolveDecision(summary) {
//   // ✅ القرار الأساسي (SOURCE OF TRUTH)
//   if (summary?.decisionType) {
//     return summary.decisionType;
//   }

//   // 🔁 قرار أدمن (override)
//   if (summary?.adminOverride?.decisionType) {
//     return summary.adminOverride.decisionType;
//   }

//   // 🔙 fallback للبيانات القديمة جدًا
//   switch (summary?.dayStatus) {
//     case 'working':
//       return 'WORKING_DAY';
//     case 'absent':
//       return 'ABSENT_NO_PERMISSION';
//     case 'leave_paid':
//       return 'LEAVE_PAID';
//     case 'leave_unpaid':
//       return 'LEAVE_UNPAID';
//     case 'holiday':
//       return 'NON_WORKING_DAY';
//     default:
//       return 'NO_DATA';
//   }
// }

// /* =========================
//    🧾 calcPayrollForUser
// ========================= */
// async function calcPayrollForUser(userId, year, month) {
//   if (!userId) throw new Error('userId is required');

//   year = Number(year);
//   month = Number(month);

//   if (
//     !Number.isInteger(year) || year < 1970 ||
//     !Number.isInteger(month) || month < 1 || month > 12
//   ) {
//     throw new Error('Invalid year or month');
//   }

//   const user = await User.findById(userId).lean();
//   if (!user) throw new Error('User not found');

//   /* =========================
//      📆 Period
//   ========================= */
//   const startDate = new Date(year, month - 1, 1);
//   const endDate = new Date(year, month, 0, 23, 59, 59, 999);
//   const daysInMonth = endDate.getDate();

//   /* =========================
//      🗓️ Holidays
//   ========================= */
//   const holidaysMap = await getHolidaysMap({
//     startDate,
//     endDate,
//     branchId: user.branch
//   });

//   /* =========================
//      📊 Expected Working Days
//   ========================= */
//   let expectedWorkingDays = 0;

//   if (Array.isArray(user.workingDaysNames) && user.workingDaysNames.length) {
//     for (let d = 1; d <= daysInMonth; d++) {
//       const dt = new Date(year, month - 1, d);
//       const dayName = dt.toLocaleString('en-US', { weekday: 'long' });
//       if (user.workingDaysNames.includes(dayName)) {
//         expectedWorkingDays++;
//       }
//     }
//   }

//   if (expectedWorkingDays === 0) {
//     expectedWorkingDays = Number(user.requiredWorkingDays) || 22;
//   }

//   /* =========================
//      ⏱️ Working Hours
//   ========================= */
//   const workingHoursPerDay = (() => {
//     if (user.workStartTime && user.workEndTime) {
//       const [sh, sm] = user.workStartTime.split(':').map(Number);
//       const [eh, em] = user.workEndTime.split(':').map(Number);

//       let startMin = sh * 60 + (sm || 0);
//       let endMin = eh * 60 + (em || 0);

//       if (user.isNightShift && endMin <= startMin) {
//         endMin += 24 * 60;
//       }

//       return Math.max(0, (endMin - startMin) / 60);
//     }
//     return Number(user.workingHoursPerDay) || 8;
//   })();

//   /* =========================
//      💰 Salaries
//   ========================= */
//   const baseSalary = Number(user.salary || 0);
//   const dailySalary =
//     expectedWorkingDays > 0 ? baseSalary / expectedWorkingDays : 0;
//   const hourlySalary =
//     workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

//   /* =========================
//      📑 Daily Summaries
//   ========================= */
//   const summaries = await DailyAttendanceSummary.find({
//     user: userId,
//     date: { $gte: startDate, $lte: endDate }
//   }).lean();

//   // const summaryMap = new Map();
//   // for (const s of summaries) {
//   //   const d = new Date(s.date);
//   //   // d.setHours(0, 0, 0, 0);
//   //   const currentDate = normalizeDay(new Date(year, month - 1, d));

//   //   summaryMap.set(d.getTime(), s);
//   // }

//   const summaryMap = new Map();

// summaries
//   .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
//   .forEach(s => {
//     const d = normalizeDay(s.date);
//     if (!summaryMap.has(d.getTime())) {
//       summaryMap.set(d.getTime(), s);
//     }
//   });

// // const summaryMap = new Map();
// // for (const s of summaries) {
// //   const d = normalizeDay(s.date);
// //   summaryMap.set(d.getTime(), s);
// // }

//   /* =========================
//      📊 Counters
//   ========================= */
//   let actualWorkingDays = 0;
//   let paidLeaveDays = 0;
//   let approvedUnpaidDays = 0;
//   let absences = 0;

//   let totalLateMinutes = 0;
//   let totalEarlyMinutes = 0;
//   let totalTransitMinutes = 0;

//   let absenceDeduction = 0;
//   let lateDeduction = 0;
//   let earlyDeduction = 0;
//   let transitDeduction = 0;

//   const dailyBreakdown = [];
// const policyTimelineMap = new Map();

//   /* =========================
//      🔁 Monthly Loop
//   ========================= */
//   for (let d = 1; d <= daysInMonth; d++) {
//     const currentDate = new Date(year, month - 1, d);
//     currentDate.setHours(0, 0, 0, 0);

//     if (holidaysMap.has(currentDate.getTime())) continue;

// //     const summary = summaryMap.get(currentDate.getTime());

// // const snap = summary?.attendancePolicySnapshot;
// const summary = summaryMap.get(currentDate.getTime());
// if (!summary) continue;

// const snap = summary.attendancePolicySnapshot;

// // if (snap?.policyId) {
// //   // const key = snap.policyId.toString();
// //   const key = `${snap.policyId}_${snap.version}`;


// //   if (!policyTimelineMap.has(key)) {
// //     policyTimelineMap.set(key, {
// //       policyId: snap.policyId,
// //       version: snap.version || 1,
// //       from: currentDate,
// //       to: currentDate,
// //       grace: snap.grace,
// //       rates: snap.rates,
// //       absence: snap.absence
// //     });
// //   } else {
// //     policyTimelineMap.get(key).to = currentDate;
// //   }
// // }
// if (snap?.version != null) {
//   // const key = `v_${snap.version}`;
//  const key = JSON.stringify({
//   policyId: snap.policyId,
//   scope: snap.scope,
//   version: snap.version,
//   grace: snap.grace,
//   rates: snap.rates,
//   absence: {
//     deductSalary: snap.absence?.deductSalary,
//     dayRate: snap.absence?.dayRate,
//     paid: snap.absence?.paid
//   }
// });



//   if (!policyTimelineMap.has(key)) {
//     policyTimelineMap.set(key, {
//         policyId: snap.policyId,
//             scope: snap.scope,
//       version: snap.version,
//       from: currentDate,
//       to: currentDate,
//       grace: snap.grace,
//       rates: snap.rates,
//       absence: snap.absence
//     });
//   } else {
//     policyTimelineMap.get(key).to = currentDate;
//   }
// }

// console.log(
//   'DATE:',
//   currentDate.toISOString().slice(0, 10),
//   'SNAP:',
//   summary?.attendancePolicySnapshot
// );


//     const decision = resolveDecision(summary);

//     const row = {
//       date: currentDate,
//       status: decision,
//         policyVersion:
//     summary?.attendancePolicySnapshot?.version || 1,
//     policyId: summary?.attendancePolicySnapshot?.policyId || null,
// policyScope: summary?.attendancePolicySnapshot?.scope || null,
// policyCapturedAt:
//   summary?.attendancePolicySnapshot?.capturedAt || null,
//       deductions: {
//         late: 0,
//         early: 0,
//         transit: 0,
//         absence: 0
//       },
//       total: 0
//     };
// // console.log(
// //   summary ? summary.decisionType : 'NO_SUMMARY',
// //   decision
// // );


//     /* =========================
//        ❌ Absence / Unpaid Leave
//     ========================= */

//     // ABSENT_NO_PERMISSION & LEAVE_UNPAID
// // both deduct full day salary
// // difference is reporting only

//     if (
//       decision === 'ABSENT_NO_PERMISSION' ||
//       decision === 'LEAVE_UNPAID'
//     ) {

// // const absencePolicy =
// //   summary.attendancePolicySnapshot?.absence;

// // let a = 0;

// // // 1️⃣ Admin override له أعلى أولوية
// // if (summary.absenceSnapshot?.rule) {
// //   const rule = summary.absenceSnapshot.rule;

// //   if (rule.type === 'percentage') {
// //     a = dailySalary * ((rule.value ?? 100) / 100);
// //   } else {
// //     a = dailySalary * (rule.value ?? 1);
// //   }

// // // 2️⃣ Policy-based deduction
// // } else if (absencePolicy?.deductSalary) {
// //   if (absencePolicy.deductionType === 'percentage') {
// //     a =
// //       dailySalary *
// //       ((absencePolicy.percentage ?? 100) / 100);
// //   } else {
// //     a =
// //       dailySalary *
// //       (absencePolicy.dayRate ?? 1);
// //   }
// // }
// const absencePolicy =
//   summary.attendancePolicySnapshot?.absence;

// let a = 0;
// console.log('🧮 SALARY DEBUG', {
//   baseSalary,
//   expectedWorkingDays,
//   dailySalary,
//   dayRate: absencePolicy?.dayRate
// });

// // 1️⃣ Admin override
// // if (summary.absenceSnapshot) {
// //   if (summary.absenceSnapshot.deductSalary === false) {
// //     a = 0;
// //   } else {
// //     a =
// //       dailySalary *
// //       (summary.absenceSnapshot.dayRate ?? 1);
// //   }

// // // 2️⃣ Policy snapshot (fallback)
// // } else if (absencePolicy?.deductSalary) {
// //   a =
// //     dailySalary *
// //     (absencePolicy.dayRate ?? 1);
// // }

// if (
//   (decision === 'ABSENT_NO_PERMISSION' ||
//    decision === 'LEAVE_UNPAID') &&
//   absencePolicy?.deductSalary
// ) {
//   a = dailySalary * (absencePolicy.dayRate ?? 1);
// }

// // else → no deduction


// // 3️⃣ else → a = 0 (no deduction)

//       absenceDeduction += a;
//       row.deductions.absence = Number(a.toFixed(2));
//       row.total = row.deductions.absence;

//       // absences++;
//       // approvedUnpaidDays++;
// if (decision === 'ABSENT_NO_PERMISSION') {
//   absences++;
// }

// if (decision === 'LEAVE_UNPAID') {
//   approvedUnpaidDays++;
// }

//       dailyBreakdown.push(row);
//       continue;
//     }

//     /* =========================
//        ⛔ Paid Leave / Holiday
//     ========================= */
//     if (decision !== 'WORKING_DAY') {
//       if (decision === 'LEAVE_PAID') paidLeaveDays++;
//       dailyBreakdown.push(row);
//       continue;
//     }

//     /* =========================
//        ✅ Working Day
//     ========================= */
//     actualWorkingDays++;

//     totalLateMinutes += summary.totalLateMinutes || 0;
//     totalEarlyMinutes += summary.totalEarlyLeaveMinutes || 0;
//     totalTransitMinutes += summary.totalTransitDeductionMinutes || 0;

//     const rates = summary.attendancePolicySnapshot?.rates || {};


// // if (!rates || Object.values(rates).every(v => v === 0)) {
// //   // snapshot ناقص → لا تحسب
// //   continue;
// // }
// const lateRate = rates.latePerMinute || 0;
// const earlyRate = rates.earlyLeavePerMinute || 0;
// const transitRate = rates.transitPerMinute || 0;
// const safe = n => Number.isFinite(n) ? n : 0;

// const late =
//  (safe(summary.totalLateMinutes) / 60) * hourlySalary * lateRate;

// const early =
//   (safe(summary.totalEarlyLeaveMinutes) / 60) * hourlySalary * earlyRate;

// const transit =
//   (safe(summary.totalTransitDeductionMinutes )/ 60) * hourlySalary * transitRate;

//     // const late =
//     //   (summary.totalLateMinutes / 60) *
//     //   hourlySalary *
//     //   (rates.latePerMinute || 0);

//     // const early =
//     //   (summary.totalEarlyLeaveMinutes / 60) *
//     //   hourlySalary *
//     //   (rates.earlyLeavePerMinute || 0);

//     // const transit =
//     //   (summary.totalTransitDeductionMinutes / 60) *
//     //   hourlySalary *
//     //   (rates.transitPerMinute || 0);

//     lateDeduction += late;
//     earlyDeduction += early;
//     transitDeduction += transit;

//     row.deductions.late = Number(late.toFixed(2));
//     row.deductions.early = Number(early.toFixed(2));
//     row.deductions.transit = Number(transit.toFixed(2));

//   row.total = Number(
//   (row.deductions.late +
//    row.deductions.early +
//    row.deductions.transit).toFixed(2)
// );


//     dailyBreakdown.push(row);
//   }

//   /* =========================
//      🧮 Final Salary
//   ========================= */
//   const totalDeductions =
//     absenceDeduction +
//     lateDeduction +
//     earlyDeduction +
//     transitDeduction;

//   const netSalary = Math.max(0, baseSalary - totalDeductions);

//   /* =========================
//      📤 Result
//   ========================= */
//   return {
//     period: { year, month },
//     userId,

//       baseSalary: Number(baseSalary.toFixed(2)),
//   dailySalary: Number(dailySalary.toFixed(2)),
//   hourlySalary: Number(hourlySalary.toFixed(2)),

//     expectedWorkingDays,
//     actualWorkingDays,

//    deductions: {
//     absence: Number(absenceDeduction.toFixed(2)),
//     late: Number(lateDeduction.toFixed(2)),
//     early: Number(earlyDeduction.toFixed(2)),
//     transit: Number(transitDeduction.toFixed(2)),
//     total: Number(totalDeductions.toFixed(2))
//   },

//   // 🔁 دعم الفرونت القديم (مهم جدًا)
//   absenceDeduction: Number(absenceDeduction.toFixed(2)),
//   lateDeduction: Number(lateDeduction.toFixed(2)),
//   earlyDeduction: Number(earlyDeduction.toFixed(2)),
//   transitDeduction: Number(transitDeduction.toFixed(2)),
//   totalDeductions: Number(totalDeductions.toFixed(2)),

//   netSalary: Number(netSalary.toFixed(2)),

//     details: {
//       paidLeaveDays,
//       approvedUnpaidDays,
//       absences,
//       totalLateMinutes,
//       totalEarlyMinutes,
//       totalTransitMinutes
//     },

//     audit: {
//       daily: dailyBreakdown,
//         policies: Array.from(policyTimelineMap.values()).sort((a, b) => new Date(a.from) - new Date(b.from)),


//     source: 'DailyAttendanceSummary'
//     },

//     policySource: 'DailyAttendanceSummary',
//     generatedAt: new Date()
//   };
// }

// module.exports = calcPayrollForUser;



//=============================================================================================================


// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const getHolidaysMap = require('../helpers/getHolidaysMap');
// const normalizeDay = require('./normalizeDay');
// const holidaysCache = require('../helpers/holidaysCache');
// const OvertimeEntry = require('../models/OvertimeEntry');
// const getEffectiveBonusPolicy = require('../helpers/overtimeBonus/getEffectiveBonusPolicy');
// const getEffectiveOvertimePolicy =
// require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');

// /* =========================
//    🔁 Decision Resolver
//    SOURCE OF TRUTH
// ========================= */
// // function resolveDecision(summary) {
// //   if (summary?.decisionType) return summary.decisionType;
// //   if (summary?.adminOverride?.decisionType)
// //     return summary.adminOverride.decisionType;

// //   switch (summary?.dayStatus) {
// //     case 'working':
// //       return 'WORKING_DAY';
// //     case 'absent':
// //       return 'ABSENT_NO_PERMISSION';
// //     case 'leave_paid':
// //       return 'LEAVE_PAID';
// //     case 'leave_unpaid':
// //       return 'LEAVE_UNPAID';
// //     case 'holiday':
// //       return 'NON_WORKING_DAY';
// //     default:
// //       return 'NO_DATA';
// //   }
// // }
// // function resolveDecision(summary) {
// //   if (!summary) return 'NO_DATA';

// //   if (summary.decisionType)
// //     return summary.decisionType;


// //   if (summary.adminOverride?.decisionType)
// //     return summary.adminOverride.decisionType;

// //   return 'NO_DATA';
// // }
// function resolveDecision(summary) {
//   if (!summary) return 'NO_DATA';

//   // 1️⃣ Priority: Use decisionType if exists
//   if (summary.decisionType) {
//     return summary.decisionType;
//   }

//   // 2️⃣ Admin override
//   if (summary.adminOverride?.decisionType) {
//     return summary.adminOverride.decisionType;
//   }

//   // 3️⃣ Fallback: Derive from dayStatus (backward compatibility)
//   switch (summary.dayStatus) {
//     case 'working':
//       return 'WORKING_DAY';
//     case 'absent':
//       return 'ABSENT_NO_PERMISSION';
//     case 'leave_paid':
//       return 'LEAVE_PAID';
//     case 'leave_unpaid':
//       return 'LEAVE_UNPAID';
//     case 'holiday':
//     case 'non_working_day':
//       return 'NON_WORKING_DAY';
//     default:
//       return 'NO_DATA';
//   }
// }

// /* =========================
//    🧾 calcPayrollForUser
// ========================= */
// async function calcPayrollForUser(userId, year, month) {
//   if (!userId) throw new Error('userId is required');

//   year = Number(year);
//   month = Number(month);
//   if (
//     !Number.isInteger(year) ||
//     !Number.isInteger(month) ||
//     month < 1 ||
//     month > 12
//   ) {
//     throw new Error('Invalid year or month');
//   }

//   const user = await User.findById(userId).lean();
//   if (!user) throw new Error('User not found');

//   /* =========================
//      📆 Period
//   ========================= */
//   const startDate = new Date(year, month - 1, 1);
//   const endDate = new Date(year, month, 0, 23, 59, 59, 999);
//   const daysInMonth = endDate.getDate();

//   /* =========================
//      🗓️ Holidays
//   ========================= */
//   // const holidaysMap = await getHolidaysMap({
//   //   startDate,
//   //   endDate,
//   //   branchId: user.branch,
//   //     userId: user._id  

//   // });
// const isMultiBranch = 
//   Array.isArray(user.branches) && user.branches.length > 1;

// const effectiveBranchId = isMultiBranch 
//   ? null 
//   : (user.branches?.[0] || user.branch);


// // Caching holidays per user+branch+period
//   const cacheKey = holidaysCache.makeKey({
//   startDate,
//   endDate,
//   branchId: effectiveBranchId,
//   userId: user._id
// });

// let holidaysMap = holidaysCache.get(cacheKey);

// if (!holidaysMap) {
//   holidaysMap = await getHolidaysMap({
//     startDate,
//     endDate,
//     branchId: effectiveBranchId,
//     userId: user._id
//   });

//   holidaysCache.set(cacheKey, holidaysMap);
// }

// // const holidaysMap = await getHolidaysMap({
// //   startDate,
// //   endDate,
// //   branchId: effectiveBranchId,
// //   userId: user._id  
// // });





//   /* =========================
//      📊 Expected Working Days
//   ========================= */
//   let expectedWorkingDays = 0;

//   if (Array.isArray(user.workingDaysNames) && user.workingDaysNames.length) {
//     for (let d = 1; d <= daysInMonth; d++) {
//       const dayName = new Date(year, month - 1, d).toLocaleString('en-US', {
//         weekday: 'long'
//       });
//       if (user.workingDaysNames.includes(dayName)) {
//         expectedWorkingDays++;
//       }
//     }
//   }

//   if (!expectedWorkingDays) {
//     expectedWorkingDays = Number(user.requiredWorkingDays) || 22;
//   }

//   /* =========================
//      ⏱️ Working Hours
//   ========================= */
//   const workingHoursPerDay = (() => {
//     if (user.workStartTime && user.workEndTime) {
//       const [sh, sm] = user.workStartTime.split(':').map(Number);
//       const [eh, em] = user.workEndTime.split(':').map(Number);

//       let start = sh * 60 + (sm || 0);
//       let end = eh * 60 + (em || 0);

//       if (user.isNightShift && end <= start) end += 1440;
//       return Math.max(0, (end - start) / 60);
//     }
//     return Number(user.workingHoursPerDay) || 8;
//   })();

//   /* =========================
//      💰 Salaries
//   ========================= */
//   const baseSalary = Number(user.salary || 0);
//   const dailySalary =
//     expectedWorkingDays > 0 ? baseSalary / expectedWorkingDays : 0;
//   const hourlySalary =
//     workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

//   /* =========================
//      📑 Daily Summaries
//   ========================= */
//   const summaries = await DailyAttendanceSummary.find({
//     user: userId,
//     date: { $gte: startDate, $lte: endDate }
//   }).lean();

//   const summaryMap = new Map();
//   summaries
//     .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
//     .forEach(s => {
//       const d = normalizeDay(s.date).getTime();
//       if (!summaryMap.has(d)) summaryMap.set(d, s);
//     });

//   /* =========================
//      📊 Counters
//   ========================= */
//   let actualWorkingDays = 0;
//   let paidLeaveDays = 0;
//   let approvedUnpaidDays = 0;
//   let absences = 0;

//   let absenceDeduction = 0;
//   let lateDeduction = 0;
//   let earlyDeduction = 0;
//   let transitDeduction = 0;
// let lateDeductionDays = 0; // عدد الأيام التي حدث فيها تأخير  للـ bonus condition
// let totalLateMinutes = 0;

//   const dailyBreakdown = [];
//   const policyTimelineMap = new Map();
// // Payroll relies ONLY on decisionType

//   /* =========================
//      🔁 Monthly Loop
//   ========================= */
//   for (let d = 1; d <= daysInMonth; d++) {
//     const currentDate = normalizeDay(new Date(year, month - 1, d));



    
// // ❌ مفيش continue على holiday
// // القرار يطلع من summary نفسه

// //     if (holidaysMap.has(currentDate.getTime())) {
// //   dailyBreakdown.push({
// //     date: currentDate,
// //     status: 'NON_WORKING_DAY',
// //     deductions: { late: 0, early: 0, transit: 0, absence: 0 },
// //     total: 0
// //   });
// //   continue;
// // }


//     // const summary = summaryMap.get(currentDate.getTime());


//     // if (!summary) continue;
// //     if (!summary

// //     ) {
// //   dailyBreakdown.push({
// //     date: currentDate,
// //     decisionType: 'NO_DATA',
// //     deductions: { late: 0, early: 0, transit: 0, absence: 0 },
// //     total: 0
// //   });
// //   continue;
// // }

// const dayTs = currentDate.getTime();

// const summary = summaryMap.get(dayTs);

// if (!summary && holidaysMap.has(dayTs)) {

//     const holiday = holidaysMap.get(dayTs);

//   dailyBreakdown.push({
//     date: currentDate,
//     decisionType: 'NON_WORKING_DAY',
//     nonWorkingReason: 'HOLIDAY',
//     holiday: {
//       id: holiday._id,
//       name: holiday.name,
//       scope: holiday.scope
//     },
//     deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 },
//     total: 0
//   });
//   continue;
// }
// // ✅ No summary & not holiday → NO_DATA
// if (!summary) {
//   dailyBreakdown.push({
//     date: currentDate,
//     decisionType: 'NO_DATA',
//     deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 },
//     total: 0
//   });
//   continue;
// }

//     const snap = summary.attendancePolicySnapshot;
//     const decision = resolveDecision(summary);

//     /* ===== Policy Timeline (ONE policy per version) ===== */
//     if (snap?.policyId && snap?.version != null) {
//       const key = `${snap.policyId}_${snap.version}`;

//       if (!policyTimelineMap.has(key)) {
//         policyTimelineMap.set(key, {
//           policyId: snap.policyId,
//           version: snap.version,
//           scope: snap.scope,
//           scopeId: snap.scopeId,
//           role: snap.role,  
//           from: currentDate,
//           to: currentDate,
//           grace: snap.grace,
//           rates: snap.rates,
//           absence: snap.absence
//         });
//       } else {
//         policyTimelineMap.get(key).to = currentDate;
        
//       }
//     }

//     const row = {
//       date: currentDate,
//       decisionType: decision,
//       deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 },

//       total: 0
//     };

// row.workMode =
//   summary.workMode === 'REMOTE'
//     ? 'REMOTE'
//     : 'ONSITE';


// row.nonWorkingReason =
//   decision === 'NON_WORKING_DAY'
//     ? summary.nonWorkingReason || 'WEEKLY_OFF'
//     : null;


  
//     /* =========================
//    ❌ Absence / Unpaid Leave
// ========================= */
// if (decision === 'ABSENT_NO_PERMISSION' || decision === 'LEAVE_UNPAID') {
//    // 🛡️ GUARD: لو اليوم holiday أو weekly off → مش بنخصم
//   // ✅ GUARD: لو اليوم holiday أو غير يوم عمل → مش بنخصم
//   const isHolidayDay = holidaysMap.has(dayTs);
//   const weekdayName = currentDate.toLocaleString('en-US', { weekday: 'long' });
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isDayOff = hasWorkingDaysList && !user.workingDaysNames.includes(weekdayName);

//   if (isHolidayDay || isDayOff) {
//     // نعامله كـ NON_WORKING_DAY - مفيش خصم
//     row.decisionType = 'NON_WORKING_DAY';
//     row.nonWorkingReason = isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF';
//     dailyBreakdown.push(row);
//     continue;
//   }

//   const dayRate = snap?.absence?.deductSalary === true
//     ? snap.absence.dayRate ?? 1
//     : 0;

//   const a = dailySalary * dayRate;
//   absenceDeduction += a;
//   row.deductions.absence = Number(a.toFixed(2));
//   row.total = row.deductions.absence;

//   if (decision === 'ABSENT_NO_PERMISSION') absences++;
//   if (decision === 'LEAVE_UNPAID') approvedUnpaidDays++;

//   dailyBreakdown.push(row);
//   continue;
// }
//     // if (decision === 'ABSENT_NO_PERMISSION' || decision === 'LEAVE_UNPAID') {
//     //   const dayRate =
//     //     snap?.absence?.deductSalary === true
//     //       ? snap.absence.dayRate ?? 1
//     //       : 0;

//     //   const a = dailySalary * dayRate;

//     //   absenceDeduction += a;
//     //   row.deductions.absence = Number(a.toFixed(2));
//     //   row.total = row.deductions.absence;

//     //   if (decision === 'ABSENT_NO_PERMISSION') absences++;
//     //   if (decision === 'LEAVE_UNPAID') approvedUnpaidDays++;

//     //   dailyBreakdown.push(row);
//     //   continue;
//     // }

//     /* =========================
//        ⛔ Paid Leave / Holiday
//     ========================= */
//     // if (decision !== 'WORKING_DAY') {
//     //   if (decision === 'LEAVE_PAID') paidLeaveDays++;
//     //   dailyBreakdown.push(row);
//     //   continue;
//     // }
// if (decision === 'NON_WORKING_DAY') {
//   dailyBreakdown.push(row);
//   continue;
// }

// if (decision === 'LEAVE_PAID') {
//   paidLeaveDays++;
//   dailyBreakdown.push(row);
//   continue;
// }

//     /* =========================
//        ✅ Working Day
//     ========================= */
//     actualWorkingDays++;

//     const rates = snap?.rates || {};
//     const late =
//       ((summary.totalLateMinutes || 0) / 60) *
//       hourlySalary *
//       (rates.latePerMinute || 0);

//       totalLateMinutes += summary.totalLateMinutes || 0;

//     const early =
//       ((summary.totalEarlyLeaveMinutes || 0) / 60) *
//       hourlySalary *
//       (rates.earlyLeavePerMinute || 0);

//     const transit =
//       ((summary.totalTransitDeductionMinutes || 0) / 60) *
//       hourlySalary *
//       (rates.transitPerMinute || 0);

//       // if (late > 0) lateDeductionDays++;// للـ bonus condition
// if ((summary.totalLateMinutes || 0) > 0) lateDeductionDays++;



//     lateDeduction += late;
//     earlyDeduction += early;
//     transitDeduction += transit;

//     row.deductions.late = Number(late.toFixed(2));
//     row.deductions.earlyLeave = Number(early.toFixed(2));

//     row.deductions.transit = Number(transit.toFixed(2));
//     row.total = Number(
//       (row.deductions.late +
//         row.deductions.earlyLeave +
//         row.deductions.transit).toFixed(2)
//     );

//     dailyBreakdown.push(row);
//   }

//   /* =========================
//      🧮 Final Salary
//       /Total Deductions
//   ========================= */
//   const totalDeductions =
//     absenceDeduction + lateDeduction + earlyDeduction + transitDeduction;

//   // const netSalary = Math.max(0, baseSalary - totalDeductions);

 


//   /* =========================
//      ⏱️ OVERTIME
//   ========================= */
// const overtimeEntries = await OvertimeEntry.find({
//   user:   userId,
//   date:   { $gte: startDate, $lte: endDate },
//   status: 'approved'
// }).lean();
// //

// let totalOvertimeMinutes = 0;

// for (const entry of overtimeEntries) {

//   if (entry.type === 'EXCEPTIONAL') continue;

//   totalOvertimeMinutes += entry.cappedMinutes || 0;

// }


// //
// const overtimePolicy = await getEffectiveOvertimePolicy({
//   userId,
//   role: user.role,
//   departmentId: user.departments || null,
//   branchId: effectiveBranchId
// });

// //
// let overtimePolicySnapshot = null;

// if (overtimePolicy) {
//   overtimePolicySnapshot = {
//     policyId: overtimePolicy._id,
//     name: overtimePolicy.name,
//     version: overtimePolicy.version,
//     scope: overtimePolicy.scope,
//     scopeId: overtimePolicy.scopeId,
//     resolvedScope: overtimePolicy._resolvedScope,
//     monthlyCap: overtimePolicy.monthlyCap || null,
//     capturedAt: new Date()
//   };
// }


// let totalOvertimeAmount = 0;
// const overtimeBreakdown = [];

// let paidOvertimeMinutes = totalOvertimeMinutes;

// if (
//   overtimePolicy?.monthlyCap?.enabled &&
//     Number.isFinite(overtimePolicy.monthlyCap.maxHours)
//   // overtimePolicy.monthlyCap.maxHours
// ) {
//   const capMinutes = overtimePolicy.monthlyCap.maxHours * 60;

//   paidOvertimeMinutes = Math.min(totalOvertimeMinutes, capMinutes);
// }

// let paymentRatio = 1;

// if (totalOvertimeMinutes > 0) {
//   paymentRatio = paidOvertimeMinutes / totalOvertimeMinutes;
// }

// //
// // for (const entry of overtimeEntries) {
// //   // totalOvertimeAmount += entry.amount;
// //   const adjustedAmount = entry.amount * paymentRatio;

// // totalOvertimeAmount += adjustedAmount;

// //   overtimeBreakdown.push({
// //     date:       entry.date,
// //     type:       entry.type,
// //     minutes:    entry.cappedMinutes,
// //     multiplier: entry.multiplier,
// //     rateType:   entry.rateType,
// //     amount: Number(adjustedAmount.toFixed(2)),
// //     // amount:     Number(entry.amount.toFixed(2)),
// //     source:     entry.source,
// //     notes:      entry.notes || null
// //   });
// // }

// for (const entry of overtimeEntries) {

//   if (entry.type === 'EXCEPTIONAL') continue; // ✅ الحل

//   let adjustedAmount = entry.amount * paymentRatio;

//   totalOvertimeAmount += adjustedAmount;

//   overtimeBreakdown.push({
//     date: entry.date,
//     type: entry.type,
//     minutes: Math.round(entry.cappedMinutes * paymentRatio),
//     multiplier: entry.multiplier,
//     rateType: entry.rateType,
//     amount: Number(adjustedAmount.toFixed(2)),
//     source: entry.source,
//     notes: entry.notes || null
//   });
// }
// // for (const entry of overtimeEntries) {

// //   let adjustedAmount = entry.amount;

// //   if (entry.type !== 'EXCEPTIONAL') {
// //     adjustedAmount = entry.amount * paymentRatio;
// //   }

// //   totalOvertimeAmount += adjustedAmount;

// //   overtimeBreakdown.push({
// //     date: entry.date,
// //     type: entry.type,
// //     // minutes: entry.cappedMinutes,
// //     minutes: entry.type === 'EXCEPTIONAL'
// //   ? entry.cappedMinutes
// //   : Math.round(entry.cappedMinutes * paymentRatio),
// //     multiplier: entry.multiplier,
// //     rateType: entry.rateType,
// //     amount: Number(adjustedAmount.toFixed(2)),
// //     source: entry.source,
// //     notes: entry.notes || null
// //   });

// // }
// /* =========================
//      🎁 BONUS
//   ========================= */
// const bonusPolicy = await getEffectiveBonusPolicy({
//   userId,
//   role:         user.role,
//   departmentId: user.departments || null,
//   branchId:     effectiveBranchId
// });

// let bonusPolicySnapshot = null;

// if (bonusPolicy) {
//   bonusPolicySnapshot = {
//     policyId: bonusPolicy._id,
//     name: bonusPolicy.name,
//     version: bonusPolicy.version,
//     scope: bonusPolicy.scope,
//     scopeId: bonusPolicy.scopeId,
//     resolvedScope: bonusPolicy._resolvedScope,
//     capturedAt: new Date()
//   };
// }

// let totalBonusAmount = 0;
// const bonusBreakdown = [];
// console.log("BONUS POLICY RESULT:", bonusPolicy);
// if (bonusPolicy) {

//   //  ✅Attendance Bonus
//   const ab = bonusPolicy.rules?.attendanceBonus;
//   if (ab?.enabled) {
//     const qualifies =
//       absences <= (ab.condition.maxAbsences ?? 0) &&
//       lateDeductionDays  <= (ab.condition.maxLateDays ?? Infinity) &&
//       // lateDeduction 
//       totalLateMinutes <= (ab.condition.
//         maxLateMinutesTotal 
//         ?? Infinity) &&
//       approvedUnpaidDays <= (ab.condition.maxUnpaidDays  ?? Infinity);

//     if (qualifies) {
//       const bonusAmount = ab.reward.type === 'fixed'
//         ? ab.reward.value
//         : baseSalary * (ab.reward.value / 100);

//       totalBonusAmount += bonusAmount;
//       bonusBreakdown.push({
//         type:   'ATTENDANCE_BONUS',
//         amount: Number(bonusAmount.toFixed(2))
//       });
//     }
//   }

//   // 💰 Fixed Bonus
//   const fb = bonusPolicy.rules?.fixedBonus;
//   if (fb?.enabled) {
//     const qualifies =
//       fb.condition === 'always' ||
//       (fb.condition === 'active_only' && approvedUnpaidDays === 0);

//     if (qualifies) {
//       totalBonusAmount += fb.amount;
//       bonusBreakdown.push({
//         type:   'FIXED_BONUS',
//         amount: Number(fb.amount.toFixed(2))
//       });
//     }
//   }
// }
// console.log("BONUS POLICY USED:", bonusPolicy);

//   // 🎁 Exceptional Bonus (Admin Manual — مخزنة في OvertimeEntry)

// // Exceptional من الـ overtimeEntries
// // const exceptionalEntries = overtimeEntries.filter(e => e.type === 'EXCEPTIONAL');
// // for (const e of exceptionalEntries) {
// //    // مش بنضيفها تاني (اتحسبت فوق في overtime loop)
// //     // بس بنضيفها في breakdown منفصل للوضوح
// //   bonusBreakdown.push({
// //     type:   'EXCEPTIONAL',
// //     amount: Number(e.amount.toFixed(2)),
// //     notes:  e.notes || null,
// //     date:   e.date
// //   });
// // }

// const exceptionalEntries = overtimeEntries.filter(e => e.type === 'EXCEPTIONAL');

// const exceptionalTotal = exceptionalEntries.reduce(
//   (sum, e) => sum + e.amount,
//   0
// );

// totalBonusAmount += exceptionalTotal;
// for (const e of exceptionalEntries) {
//   bonusBreakdown.push({
//     type: 'EXCEPTIONAL',
//     amount: Number(e.amount.toFixed(2)),
//     notes: e.notes || null,
//     date: e.date
//   });
// }
// // const exceptionalEntries = overtimeEntries.filter(e => e.type === 'EXCEPTIONAL');

// // for (const e of exceptionalEntries) {

// //   totalBonusAmount += e.amount;   // ✅ هذا هو السطر الناقص

// //   bonusBreakdown.push({
// //     type: 'EXCEPTIONAL',
// //     amount: Number(e.amount.toFixed(2)),
// //     notes: e.notes || null,
// //     date: e.date
// //   });
// // }
//   /* =========================
//      🧮 Net Salary
//   ========================= */
//   const netSalary = Math.max(
//     0,
//     baseSalary - totalDeductions + totalOvertimeAmount + totalBonusAmount
//   );

//   /* =========================
//      📤 Result
//   ========================= */
//   return {
//     period: { year, month },
//     userId,

//     baseSalary: Number(baseSalary.toFixed(2)),
//     dailySalary: Number(dailySalary.toFixed(2)),
//     hourlySalary: Number(hourlySalary.toFixed(2)),

//     expectedWorkingDays,
//     actualWorkingDays,
    
//   deductions: {
//   absence: Number(absenceDeduction.toFixed(2)),
//   late: Number(lateDeduction.toFixed(2)),
//   earlyLeave: Number(earlyDeduction.toFixed(2)), // 👈 alias واضح
//   transit: Number(transitDeduction.toFixed(2)),
//   total: Number(totalDeductions.toFixed(2))
// },

//  overtime: {
//       total:     Number(totalOvertimeAmount.toFixed(2)),
//       actualMinutes: totalOvertimeMinutes,
//   paidMinutes: paidOvertimeMinutes,
//       breakdown: overtimeBreakdown
//     },

//     bonus: {
//       total:     Number(totalBonusAmount.toFixed(2)),
//       breakdown: bonusBreakdown
//     },

//     netSalary: Number(netSalary.toFixed(2)),

// bonusPolicySnapshot,
// overtimePolicySnapshot,

//     details: {
//       paidLeaveDays,
//       approvedUnpaidDays,
//       absences,
//        lateDeductionDays
//     },

//     audit: {
//       daily: dailyBreakdown,
//       policies: Array.from(policyTimelineMap.values()).sort(
//         (a, b) => new Date(a.from) - new Date(b.from)
//       ),
//       source: 'DailyAttendanceSummary'
//     },

//     generatedAt: new Date()
//   };
// }

// module.exports = calcPayrollForUser;







































































//---------------------------------------------------------------------------------------

/* ============================================================
   helpers/calcPayrollForUser.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
// Holiday fallback uses holiday snapshot timezone via getHolidaysMap   ============================================================ */
const mongoose = require('mongoose');

const User                   = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const Attendance = require('../models/Attendance');

const OvertimeEntry          = require('../models/OvertimeEntry');
const getHolidaysMap         = require('../helpers/getHolidaysMap');

const holidaysCache          = require('../helpers/holidaysCache');
const getEffectiveBonusPolicy   = require('../helpers/overtimeBonus/getEffectiveBonusPolicy');
const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');

const { normalizeDay, resolveTimezone ,getDayBoundaries} = require('./normalizeDay');
const { getEmploymentPeriods, isInsideEmployment } = require('./employmentPeriods');

const calcExpectedWorkingDays = require('./calcExpectedWorkingDays');

const Branch = require('../models/Branch');
const Tenant = require('../models/Tenant');

/* ============================================================
   🔁 Decision Resolver — SOURCE OF TRUTH
============================================================ */
function resolveDecision(summary) {
  if (!summary) return 'NO_DATA';
  if (summary.decisionType) return summary.decisionType;
  if (summary.adminOverride?.decisionType) return summary.adminOverride.decisionType;

  switch (summary.dayStatus) {
    case 'working':          return 'WORKING_DAY';
    case 'absent':           return 'ABSENT_NO_PERMISSION';
    case 'leave_paid':       return 'LEAVE_PAID';
    case 'leave_unpaid':     return 'LEAVE_UNPAID';
    case 'holiday':
    case 'non_working_day':  return 'NON_WORKING_DAY';
    default:                 return 'NO_DATA';
  }
}

/* ============================================================
   🧾 calcPayrollForUser
   ✅ tenantId parameter مضاف
============================================================ */


// timezone: للعرض في الـ response فقط — الحسابات بتستخدم workTimezone
async function calcPayrollForUser(userId, tenantId, year, month,timezone = null) {
  if (!userId) throw new Error('userId is required');

  year  = Number(year);
  month = Number(month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12)
    throw new Error('Invalid year or month');

  // ✅ tenantId في الـ User query
  const userQuery = { _id: userId };
  if (tenantId) userQuery.tenantId = tenantId;
  const user = await User.findOne(userQuery).lean();
  if (!user) throw new Error('User not found');


// ✅ فترات التوظيف — نفس المصدر المستخدم في recalculateDayForUser
  const employmentPeriods = getEmploymentPeriods(user);

// define effectiveDeptId based on whether user has multiple departments
const isMultiDepartmentUser = 
  Array.isArray(user.departments) && user.departments.length > 1;

const effectiveDeptId = isMultiDepartmentUser 
  ? null 
  : (user.departments?.[0] || null);

  /* =========================
     🗓️ Holidays
  ========================= */
  // const isMultiBranch    = Array.isArray(user.branches) && user.branches.length > 1;
  
  // const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || user.branch);


    // ── بعد جلب الـ user ──
// ✅ جيب timezone


// let tz = timezone;



// if (!tz) {
//   const tenant = await Tenant.findById(tenantId).select('timezone').lean();
//   // tz = tenant?.timezone || 'UTC';
//   tz = resolveTimezone(null, tenant);

// }



// const tenant = await Tenant.findById(tenantId).select('timezone').lean();


// const tz = user.workTimezone || tenantTZ;

const tenant = await Tenant.findById(tenantId).select('timezone').lean();

 const tenantTZ = resolveTimezone(null, tenant);

// ✅ لو الموظف في فرع واحد بس، نجيب توقيته ونراعيه — نفس منطق resolveTimezone الموحّد
const isSingleBranchUser = Array.isArray(user.branches) && user.branches.length === 1;
const userBranchDoc = isSingleBranchUser
  ? await Branch.findById(user.branches[0]).select('timezone').lean()
  : null;

const tz = user.workTimezone || resolveTimezone(userBranchDoc, tenant);

// if (!tz) {
//   console.warn('⚠️ timezone not provided, resolving from DB');

// const [tenant, branchDoc] = await Promise.all([
//   tenantId ? Tenant.findById(tenantId).select('timezone').lean() : null,
//   effectiveBranchId
//     ? Branch.findOne({ _id: effectiveBranchId, ...(tenantId ? { tenantId } : {}) })
//         .select('timezone').lean()
//     : null,
// ]);
//   tz = resolveTimezone(branchDoc, tenant);

// }






// const tz = resolveTimezone(branchDoc, tenant);



// ✅ Migration support — نطاق PRE_WORKGUARD محدود بدقة:
// من originalEmploymentStartDate وحتى أول تاريخ بدأ فيه WorkGuard يتابع الموظف فعليًا.
// أي فجوة "not employed" بعد كده (استقالة/رجوع لاحقة أثناء استخدام WorkGuard) تفضل NOT_EMPLOYED عادي وتتخصم.
const originalStartRaw = user.originalEmploymentStartDate || user.employmentStartDate || null;
const originalStart = originalStartRaw ? normalizeDay(new Date(originalStartRaw), tz) : null;

const firstTrackedStartRaw = employmentPeriods.length
  ? new Date(Math.min(...employmentPeriods.map(p => p.start.getTime())))
  : null;
const firstTrackedStart = firstTrackedStartRaw ? normalizeDay(firstTrackedStartRaw, tz) : null;

  /* =========================
     📆 Period
  ========================= */
  // const startDate  = new Date(year, month - 1, 1);
  // const endDate    = new Date(year, month, 0, 23, 59, 59, 999);


//   const startDate = new Date(Date.UTC(year, month - 1, 1));
// const endDate   = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

// const { queryStart: startDate } =
//   getDayBoundaries(new Date(Date.UTC(year, month - 1, 1)), tz);

// const { queryEnd: endDate } =
//   getDayBoundaries(new Date(Date.UTC(year, month - 1, daysInMonth)), tz);


  // const daysInMonth = endDate.getDate();
// const daysInMonth = endDate.getUTCDate();


const lastDay = normalizeDay(new Date(year, month, 0), tz);
const daysInMonth = lastDay.getUTCDate();


// const startDate   = new Date(Date.UTC(year, month - 1, 1));
// const endDate     = new Date(Date.UTC(year, month, 0));

const { queryStart: startDate } =
  getDayBoundaries(new Date(year, month - 1, 1), tz);

const { queryEnd: endDate } =
  getDayBoundaries(new Date(year, month - 1, daysInMonth), tz);

//
 const summaryQuery = { user: userId,
     //date: { $gte: startDate, $lte: endDate } 
date: { $gte: startDate, $lt: endDate },


};
  if (tenantId) summaryQuery.tenantId = tenantId;

  const summaries = await DailyAttendanceSummary.find(summaryQuery).lean();

  const attendanceIds = [
  ...new Set(
    summaries.flatMap(s =>
      Array.isArray(s.records)
        ? s.records.map(id => String(id))
        : []
    )
  )
];

const attendanceRecords = attendanceIds.length
  ? await Attendance.find({
      tenantId,
      user: userId,
      _id: { $in: attendanceIds }
    })
      .select(`
        _id
        branch
        checkInTime
        checkOutTime
        notes
        adminNotes
        workMode
        invalidated
        invalidatedReason
        invalidatedAt
        adminOverride
      `)
      .populate('branch', 'name timezone')
      .lean()
  : [];

const attendanceById = new Map(
  attendanceRecords.map(record => [
    String(record._id),
    record
  ])
);

// const dynamicBranchId =
//    summaries?.find(s => s.branch)?.branch || effectiveBranchId || null;

//   const branchIds = [
//   ...new Set(summaries.map(s => s.branch).filter(Boolean))
// ];

// const dynamicBranchId =
//   branchIds.length === 1 ? branchIds[0] : null;


// لو user عنده أكتر من branch → نسقط branch priority
const policyBranchId =
  user.branches?.length === 1
    ? user.branches[0]
    : null;

  const cacheKey = holidaysCache.makeKey({
  startDate,
  endDate,
  //branchId: effectiveBranchId,
branchId: policyBranchId,
  userId: user._id,
  timezone: tz
});

  
  let holidaysMap = holidaysCache.get(cacheKey);

  if (!holidaysMap) {
    // ✅ tenantId في الـ getHolidaysMap
    holidaysMap = await getHolidaysMap({
      startDate, endDate,
branchId: policyBranchId,      
//      branchId: effectiveBranchId,
      userId:   user._id,
      tenantId,
      timezone: tz
    });
    holidaysCache.set(cacheKey, holidaysMap);
  }

  /* =========================
     📊 Expected Working Days
  ========================= */
  let expectedWorkingDays = calcExpectedWorkingDays(user.workingDaysNames, year, month, tz);
  if (!expectedWorkingDays) expectedWorkingDays = Number(user.requiredWorkingDays) || 22;


  /* =========================
     ⏱️ Working Hours
  ========================= */
  const workingHoursPerDay = (() => {
    if (user.workStartTime && user.workEndTime) {
      const [sh, sm] = user.workStartTime.split(':').map(Number);
      const [eh, em] = user.workEndTime.split(':').map(Number);
      let start = sh * 60 + (sm || 0), end = eh * 60 + (em || 0);
      if (user.isNightShift && end <= start) end += 1440;
      return Math.max(0, (end - start) / 60);
    }
    return Number(user.workingHoursPerDay) || 8;
  })();

  /* =========================
     💰 Salaries
  ========================= */
  const baseSalary  = Number(user.salary || 0);
  const dailySalary = expectedWorkingDays > 0 ? baseSalary / expectedWorkingDays : 0;
  const hourlySalary = workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

  /* =========================
     📑 Daily Summaries
  ========================= */
  // ✅ tenantId في الـ DailyAttendanceSummary query


  // ✅ الصح — UTC midnight عادي لأن date field دايماً UTC midnight
// const rangeStart = new Date(Date.UTC(year, month - 1, 1));
// const rangeEnd   = new Date(Date.UTC(year, month, 0));
 

  // const summaryMap = new Map();
  // summaries
  //   .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
  //   .forEach(s => {
  //     // const d = normalizeDay(s.date).getTime();
  //     const d = normalizeDay(s.date, tz).getTime();


  //     if (!summaryMap.has(d)) summaryMap.set(d, s);
  //   });
//   const summaryMap = new Map();
// summaries.forEach(s => {
//   const key = new Date(s.date).toISOString().slice(0, 10); // ✅ '2025-04-03'
//   if (!summaryMap.has(key)) summaryMap.set(key, s);
// });


const summaryMap = new Map();

summaries
  .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)) // 👈 الأحدث الأول
  .forEach(s => {
    const key = normalizeDay(s.date, tz).toISOString().slice(0, 10);
    if (!summaryMap.has(key)) summaryMap.set(key, s);
  });

if (summaries.length !== summaryMap.size) {
  console.log("⚠️ DUPLICATE SUMMARIES DETECTED");
}

// const summaryMap = new Map();
// summaries.forEach(s => {
//   // ✅ استخدم الـ date string مباشرة بدون normalizeDay تاني
//   const key = new Date(s.date).toISOString().slice(0, 10);
//   if (!summaryMap.has(key)) summaryMap.set(key, s);
// });
  /* =========================
     📊 Counters
  ========================= */
  let actualWorkingDays = 0, paidLeaveDays = 0, approvedUnpaidDays = 0, absences = 0;
  let absenceDeduction = 0, lateDeduction = 0, earlyDeduction = 0, transitDeduction = 0;
  let lateDeductionDays = 0, totalLateMinutes = 0;
   let gapDeduction = 0;
   let notEmployedDeduction = 0;
   let historicalDeduction = 0;
   let historicalOvertimeAmount = 0;
   let historicalBonusAmount = 0;

  const dailyBreakdown  = [];
  const policyTimelineMap = new Map();



//
    const overtimeQuery = { user: userId, 
      //date: { $gte: startDate, $lte: endDate },
    date: { $gte: startDate, $lt: endDate },
    status: 'approved' };
  if (tenantId) overtimeQuery.tenantId = tenantId;

  const overtimeEntries = await OvertimeEntry.find(overtimeQuery).lean();
  const overtimePoliciesUsed = [];

//
//   const overtimeMap = new Map();

// for (const e of overtimeEntries) {
//   const key = normalizeDay(e.date, tz).getTime();

//   if (!overtimeMap.has(key)) {
//     overtimeMap.set(key, {
//       ot: [],
//       bonus: []
//     });
//   }

//   if (e.type === 'EXCEPTIONAL') {
//     overtimeMap.get(key).bonus.push(e);
//   } else {
//     overtimeMap.get(key).ot.push(e);
//   }
// }
const overtimeMap = new Map();
for (const e of overtimeEntries) {
  const key = normalizeDay(e.date, tz).toISOString().slice(0, 10); // ✅ string

  if (!overtimeMap.has(key)) {
    overtimeMap.set(key, { ot: [], bonus: [] });
  }

  if (e.type === 'EXCEPTIONAL') {
    overtimeMap.get(key).bonus.push(e);
  } else {
    overtimeMap.get(key).ot.push(e);
  }
}


//console.log
// if (process.env.NODE_ENV !== 'production') {

// // 🔍 DEBUG — شيل بعد التحقق
// console.log('🔍 summaries count:', summaries.length);
// console.log('🔍 summaryMap keys:', [...summaryMap.keys()].slice(0, 5));
// console.log('🔍 daysInMonth:', daysInMonth);
// console.log('🔍 tz:', tz);

// }

  /* =========================
     🔁 Monthly Loop
  ========================= */
  for (let d = 1; d <= daysInMonth; d++) {
    // const currentDate = normalizeDay(new Date(year, month - 1, d));


    // const currentDate = normalizeDay(new Date(year, month - 1, d), tz);
// ✅ استخدم Date.UTC عشان مش تعتمد على السيرفر timezone


const currentDate = normalizeDay(
  new Date(Date.UTC(year, month - 1, d)),
  tz
);




    const dayTs  = currentDate.toISOString().slice(0, 10); 

    // const dayTs = normalizeDay(currentDate, tz).toISOString().slice(0, 10);

    //currentDate.getTime();
    const summary     = summaryMap.get(dayTs);





    // ============================================================
// 📌 Daily date-specific OT / Bonus
// Display only — does NOT affect any payroll calculation.
// ============================================================
const dayData = overtimeMap.get(dayTs) || { ot: [], bonus: [] };

const dayOT = dayData.ot;
const dayBonus = dayData.bonus;

const dayOTTotal = dayOT.reduce(
  (sum, e) => sum + Number(e.amount || 0),
  0
);

const dayBonusTotal = dayBonus.reduce(
  (sum, e) => sum + Number(e.amount || 0),
  0
);

const attachDailyOvertimeBonus = (row) => {
  row.overtime = {
    total: Number(dayOTTotal.toFixed(2)),
    entries: dayOT
  };

  row.bonus = {
    total: Number(dayBonusTotal.toFixed(2)),
    entries: dayBonus
  };

  row.hasOvertime = dayOT.length > 0;
  row.hasBonus = dayBonus.length > 0;

  return row;
};




    // ✅ فحص فترة التوظيف — أولوية على أي حاجة تانية
    const employedToday = isInsideEmployment(employmentPeriods, currentDate, normalizeDay, tz);

    if (!employedToday) {
      // const isHolidayDay   = holidaysMap.has(dayTs);
      const weekdayName    = currentDate.toLocaleString('en-US', { weekday: 'long', timeZone: tz });
      const hasWorkingList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
      const isDayOff       = hasWorkingList && !user.workingDaysNames.includes(weekdayName);
  // ✅ الأوف الأسبوعي بس: مش يوم شغل أصلاً فمفيش خصم.
  // الهولي داي مبقاش يستثني، لأنه يوم مدفوع للموظف المتوظف فقط.
    // if (isHolidayDay || isDayOff) {
     if (isDayOff) {
        
        dailyBreakdown.push({
          date: currentDate, decisionType: 'NON_WORKING_DAY',
          // nonWorkingReason: isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF',
          nonWorkingReason: 'WEEKLY_OFF',
          deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: 0 }, total: 0,
        });
        continue;
      }

     // ✅ Historical Import — أولوية مطلقة قبل PRE_WORKGUARD نفسه.
      // الشركة استوردت حضور حقيقي لليوم ده قبل بداية WorkGuard → نستخدم المبالغ المعتمدة زي ما هي
      if (summary?.historicalImport?.isHistoricalImport) {
        const hd = summary.historicalImport.deductions || {};
        const historicalTotal = Number(hd.total || 0);

        historicalDeduction += historicalTotal;
historicalOvertimeAmount += Number(summary.historicalImport.overtimeAmount || 0);
        historicalBonusAmount    += Number(summary.historicalImport.bonusAmount || 0);
        // ✅ نفس منطق العدّادات المستخدمة للأيام العادية — عشان attendance bonus/reports تفضل متسقة
        if (summary.decisionType === 'WORKING_DAY') actualWorkingDays++;
        if (summary.decisionType === 'ABSENT_NO_PERMISSION') absences++;
        if (summary.decisionType === 'LEAVE_PAID') paidLeaveDays++;
        if (summary.decisionType === 'LEAVE_UNPAID') approvedUnpaidDays++;
        if ((hd.late || 0) > 0) lateDeductionDays++;
        totalLateMinutes += summary.totalLateMinutes || 0;

        dailyBreakdown.push({
          date: currentDate,
          decisionType: summary.decisionType || 'WORKING_DAY',
          deductions: {
            late: hd.late || 0,
            earlyLeave: hd.earlyLeave || 0,
            transit: hd.transit || 0,
            absence: hd.absence || 0,
            gap: hd.gap || 0,
            notEmployed: 0,
          },
          overtime: { total: Number(summary.historicalImport.overtimeAmount || 0), entries: [] },
          bonus:    { total: Number(summary.historicalImport.bonusAmount || 0), entries: [] },
          total: historicalTotal,
          isHistoricalImport: true,
        });
        continue;
      }

      // ✅ PRE_WORKGUARD — الموظف كان موظف فعليًا (Original Employment) لكن WorkGuard لسه ما كانش بيتابعه في اليوم ده،
      // ومفيش داتا تاريخية مستوردة تغطي اليوم ده (لو الشركة اختارت Basic onboarding من غير migration)
      const isPreWorkGuard =
        originalStart && firstTrackedStart &&
        currentDate.getTime() >= originalStart.getTime() &&
        currentDate.getTime() <  firstTrackedStart.getTime();

      if (isPreWorkGuard) {
        dailyBreakdown.push({
          date: currentDate, decisionType: 'PRE_WORKGUARD',
          deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: 0 }, total: 0,
        });
        continue;
      }

      // ✅ يوم عمل فعلي حسب جدول الموظف، لكنه لسه ملحقش يتوظف أو خرج بالفعل (لا الشركة ولا WorkGuard)
      // ⚠️ نجمّع القيمة الخام (dailySalary غير مقرّبة) لتفادي تراكم فروق التقريب
      // على مستوى الشهر كامل — نفس نمط absence بالظبط. التقريب بس وقت العرض.
      notEmployedDeduction += dailySalary;
      const notEmployedDisplay = Number(dailySalary.toFixed(2));
      dailyBreakdown.push({
        date: currentDate, decisionType: 'NOT_EMPLOYED',
        deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: notEmployedDisplay },
        total: notEmployedDisplay,
      });
      continue;
    }

    // No summary + holiday
    if (!summary && holidaysMap.has(dayTs)) {
      const holiday = holidaysMap.get(dayTs);
      dailyBreakdown.push({ date: currentDate, decisionType: 'NON_WORKING_DAY', nonWorkingReason: 'HOLIDAY', holiday: { id: holiday._id, name: holiday.name, scope: holiday.scope }, deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 }, total: 0 });
      continue;
    }

    // No summary + not holiday
    if (!summary) {
      dailyBreakdown.push({ date: currentDate, decisionType: 'NO_DATA', deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 }, total: 0 });
      continue;
    }

    const snap     = summary.attendancePolicySnapshot;
    const decision = resolveDecision(summary);

    // ✅ NO_DATA صريح — منعًا لسقوطه في قسم Working Day الافتراضي بدون خصم
    if (decision === 'NO_DATA') {
      dailyBreakdown.push({
        date: currentDate, decisionType: 'NO_DATA',
        deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0, notEmployed: 0 }, total: 0,
      });
      continue;
    }

    // Policy timeline
    if (snap?.policyId && snap?.version != null) {
      const key = `${snap.policyId}_${snap.version}`;

      
      if (!policyTimelineMap.has(key)) {

        //let policyTZ = tz;
        
    // ✅ TZ السياسة من الـ snapshot نفسه (اتحفظ في attendancePolicySnapshot)
    // let policyTZ = snap.timezone || tz;
let policyTZ = snap.timezone || 'UTC';


      // ✅ اسم الفرع بيتحسب مرة واحدة هنا وقت الـ calc نفسه، ويتحفظ
      // ثابت جوه policyTimeline — عشان تقارير الشهور القديمة تفضل
      // عارضة اسم الفرع زي ما كان وقتها، حتى لو الفرع اتغيّر اسمه بعد كده
      let branchNameSnapshot = null;

if (snap?.scope === 'branch' && snap?.scopeId) {
  const matchedBranch = (summary.branchesVisited || []).find(
    b => String(b.branch) === String(snap.scopeId)
  );

  branchNameSnapshot = matchedBranch?.name || null;
}

      // if (snap?.scope === 'branch' && snap?.scopeId) {
      //   const branchDoc = await Branch.findById(snap.scopeId).select('name').lean();
      //   branchNameSnapshot = branchDoc?.name || null;
      // }

// if (snap?.scope === 'branch' && summary?.branch) {
//   const branchDoc = await Branch.findById(summary.branch).select('timezone').lean();
//  policyTZ = resolveTimezone(branchDoc, { timezone: tz });
// }

// console.log('🚨 summary.branch:', summary.branch);


// if (
//   snap?.scope === 'branch' &&
//   policyBranchId &&
//   mongoose.Types.ObjectId.isValid(policyBranchId)
// ) {
//   const branchDoc = await Branch.findById(policyBranchId).select('timezone').lean();

//   if (branchDoc) {
//     policyTZ = resolveTimezone(branchDoc, { timezone: tz });
//   }
// }


// // if (
// //   snap?.scope === 'branch' &&
// //   summary?.branch &&
// //   mongoose.Types.ObjectId.isValid(summary.branch)
// // ) {
// //   const branchDoc = await Branch.findById(summary.branch).select('timezone').lean();

// //   if (branchDoc) {
// //     policyTZ = resolveTimezone(branchDoc, { timezone: tz });
// //   }
// // }



// if (snap?.scope === 'user' && user?.workTimezone) {
//   policyTZ = user.workTimezone;
// }


        policyTimelineMap.set(key, { policyId: snap.policyId,
          name: snap.name || 'Attendance Policy',
           version: snap.version,
           effectiveFrom: snap.effectiveFrom || currentDate,
         effectiveTo: snap.effectiveTo || null,
            scope: snap.scope, scopeId: snap.scopeId, role: snap.role,
            branchName: branchNameSnapshot, from: currentDate, to: currentDate, grace: snap.grace, rates: snap.rates, absence: snap.absence,
          gap: {
    minutes: snap.grace?.gapMinutes || 0,
    rate: snap.rates?.gapPerMinute || 0
  },

  late: {
    grace: snap.grace?.lateMinutes || 0,
    rate: snap.rates?.latePerMinute || 0
  },

  earlyLeave: {
    grace: snap.grace?.earlyLeaveMinutes || 0,
    rate: snap.rates?.earlyLeavePerMinute || 0
  },

  transit: {
    rate: snap.rates?.transitPerMinute || 0
  },
          
          
          
          timezone: policyTZ });
      } else {
        policyTimelineMap.get(key).to = currentDate;
      }
    }

    // const row = {
    //   date: currentDate, decisionType: decision,
    //   deductions: { late: 0, earlyLeave: 0, transit: 0, absence: 0 }, total: 0,
    //   workMode:        summary.workMode === 'REMOTE' ? 'REMOTE' : 'ONSITE',
    //   nonWorkingReason: decision === 'NON_WORKING_DAY' ? (summary.nonWorkingReason || 'WEEKLY_OFF') : null,
    // };


const row = attachDailyOvertimeBonus({
  date: currentDate,
  decisionType: decision,

  hasCheckIn: !!summary.hasCheckIn,
  hasCheckOut: !!summary.hasCheckOut,

  firstCheckInTime: summary.firstCheckInTime || null,
  lastCheckOutTime: summary.lastCheckOutTime || null,

  firstCheckInTimezone: summary.firstCheckInTimezone || null,
  lastCheckOutTimezone: summary.lastCheckOutTimezone || null,
  shiftTimezone: summary.shiftTimezone || null,

  // ✅ Branches visited during this day
  branchesVisited:
    (summary.branchesVisited || []).map(branch => ({
      id: branch.branch || null,
      name: branch.name || null,
      timezone: branch.timezone || null,
    })),

  // ✅ Transit details
  transits:
    (summary.transits || []).map(transit => ({
      fromBranchName: transit.fromBranchName || null,
      toBranchName: transit.toBranchName || null,
      gapMinutes: Number(transit.gapMinutes || 0),
      threshold: Number(transit.threshold || 0),
      deductionMinutes: Number(transit.deductionMinutes || 0),
      paid: transit.paid ?? false,
    })),

  // ✅ Snapshot of notes belonging to individual Attendance records
 attendanceRecords:
  (summary.records || [])
    .map(recordId =>
      attendanceById.get(String(recordId))
    )
    .filter(Boolean)
    .map(record => ({
      id: String(record._id),

      checkInTime: record.checkInTime || null,
      checkOutTime: record.checkOutTime || null,

      branchId: record.branch?._id
        ? String(record.branch._id)
        : record.branch
          ? String(record.branch)
          : null,

      branchName:
        record.branch?.name || null,

      branchTimezone:
        record.branch?.timezone || null,

      workMode:
        record.workMode || 'ONSITE',

      notes:
        Array.isArray(record.notes)
          ? record.notes
          : [],

      adminNotes:
        Array.isArray(record.adminNotes)
          ? record.adminNotes
          : [],

      invalidated:
        !!record.invalidated,

      invalidatedReason:
        record.invalidatedReason || null,
      invalidatedAt:
        record.invalidatedAt || null,
      adminOverride:
        record.adminOverride || null,
    })),

// ── Attendance deduction minutes snapshot ──
totalLateMinutes:
  Number(summary.totalLateMinutes || 0),

totalEarlyLeaveMinutes:
  Number(summary.totalEarlyLeaveMinutes || 0),

totalTransitDeductionMinutes:
  Number(summary.totalTransitDeductionMinutes || 0),
  // ── Break / gap snapshot ──
totalGapMinutes:
  Number(summary.totalGapMinutes || 0),
totalGapDeductionMinutes:
  Number(summary.totalGapDeductionMinutes || 0),
gaps:
  summary.gaps || [],

  // Attendance details snapshot
  earlyArrivalMinutes: Number(summary.earlyArrivalMinutes || 0),
  lateDepartureMinutes: Number(summary.lateDepartureMinutes || 0),

  breakTime: {
    minutes: Number(summary.totalGapMinutes || 0),
    gaps: summary.gaps || [],
  },


// ── Notes snapshot ──
adminNotes:
  summary.adminNotes || [],
  notes: summary.adminNotes || [],

  deductions: {
    late: 0,
    earlyLeave: 0,
    transit: 0,
    absence: 0,
    gap: 0,
    notEmployed: 0,
    total: 0,
  },

  total: 0,

  workMode: summary.workMode === 'REMOTE' ? 'REMOTE' : 'ONSITE',

  nonWorkingReason:
    decision === 'NON_WORKING_DAY'
      ? (summary.nonWorkingReason || 'WEEKLY_OFF')
      : null,
});

    /* ===== Absence / Unpaid Leave ===== */
    if (decision === 'ABSENT_NO_PERMISSION' || decision === 'LEAVE_UNPAID') {
      const isHolidayDay    = holidaysMap.has(dayTs);
      // const weekdayName     = currentDate.toLocaleString('en-US', { weekday: 'long' });
  const weekdayName = currentDate.toLocaleString('en-US', {
  weekday: 'long',
  timeZone: tz
});
      const hasWorkingList  = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
      const isDayOff        = hasWorkingList && !user.workingDaysNames.includes(weekdayName);

      if (isHolidayDay || isDayOff) {
        row.decisionType     = 'NON_WORKING_DAY';
        row.nonWorkingReason = isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF';
        dailyBreakdown.push(row);
        continue;
      }

      // const dayRate = snap?.absence?.deductSalary === true ? (snap.absence.dayRate ?? 1) : 0;
      // const a       = dailySalary * dayRate;
      // absenceDeduction        += a;
      // row.deductions.absence   = Number(a.toFixed(2));
    let absenceAmount = 0;

    if (decision === 'LEAVE_UNPAID') {
      // إجازة معتمدة غير مدفوعة: يوم واحد دايمًا، مستقلة عن سياسة الغياب
      absenceAmount = dailySalary;
    } else if (!snap?.absence?.deductSalary) {
      absenceAmount = 0;
    } else if (snap?.absence?.paid) {
      absenceAmount = 0;
    } else {
      absenceAmount = dailySalary * (snap?.absence?.dayRate ?? 1);
    }
    // let absenceAmount = 0;

    // // ❗ لو مفيش خصم أصلاً
    //  if (!snap?.absence?.deductSalary) {
    //        absenceAmount = 0;

    //          // ❗ لو Paid Absence
    //        } else if (snap?.absence?.paid) {
    //          absenceAmount = 0;
   
    //           // ❗ لو Unpaid
    //         } else {
    //          const dayRate = snap?.absence?.dayRate ?? 1;
    //          absenceAmount = dailySalary * dayRate;
    //    }

absenceDeduction      += absenceAmount;
row.deductions.absence = Number(absenceAmount.toFixed(2));


      row.total   = row.deductions.absence;
      if (decision === 'ABSENT_NO_PERMISSION') absences++;
      if (decision === 'LEAVE_UNPAID')         approvedUnpaidDays++;
      dailyBreakdown.push(row);
      continue;
    }

    /* ===== Non-working / Paid Leave ===== */
    if (decision === 'NON_WORKING_DAY') { dailyBreakdown.push(row); continue; }
    if (decision === 'LEAVE_PAID')      { paidLeaveDays++; dailyBreakdown.push(row); continue; }

    /* ===== Working Day ===== */
    actualWorkingDays++;
    const rates = snap?.rates || {};
    const late    = ((summary.totalLateMinutes        || 0) / 60) * hourlySalary * (rates.latePerMinute        || 0);
    const early   = ((summary.totalEarlyLeaveMinutes  || 0) / 60) * hourlySalary * (rates.earlyLeavePerMinute  || 0);
    const transit = ((summary.totalTransitDeductionMinutes || 0) / 60) * hourlySalary * (rates.transitPerMinute || 0);

    const gapMinutes = summary.totalGapMinutes || 0;
const gapRate    = rates.gapPerMinute || 0;

const gapAmount  = (gapMinutes / 60) * hourlySalary * gapRate;

    // const gap = ((summary.totalGapMinutes || 0) / 60) * hourlySalary * (rates.gapPerMinute || 0);
    

 


    totalLateMinutes += summary.totalLateMinutes || 0;
    if ((summary.totalLateMinutes || 0) > 0) lateDeductionDays++;

    lateDeduction    += late;
    earlyDeduction   += early;
    transitDeduction += transit;
    // gapDeduction += gap;
gapDeduction += gapAmount;
    row.deductions.late      = Number(late.toFixed(2));
    row.deductions.earlyLeave = Number(early.toFixed(2));
    row.deductions.transit   = Number(transit.toFixed(2));
    // row.deductions.gap = Number(gap.toFixed(2));
    row.deductions.gap = Number(gapAmount.toFixed(2));

row.gap = gapMinutes > 0 ? {
  minutes: gapMinutes,
  rate: gapRate,
  amount: Number(gapAmount.toFixed(2))
} : null;

    row.total = Number((row.deductions.late + row.deductions.earlyLeave + row.deductions.transit +
    row.deductions.gap).toFixed(2));


    // 🔥 هاتي OT و Bonus لليوم ده
// const dayOT = overtimeEntries.filter(e =>
//   // normalizeDay(e.date).getTime() === dayTs 
  
//   normalizeDay(e.date, tz).getTime() === dayTs
// && e.type !== 'EXCEPTIONAL'
// );

// const dayBonus = overtimeEntries.filter(e =>
//  // normalizeDay(e.date).getTime() === dayTs
  
//   normalizeDay(e.date, tz).getTime() === dayTs
// && e.type === 'EXCEPTIONAL'
// );

// const dayData = overtimeMap.get(dayTs) || { ot: [], bonus: [] };

// const dayOT = dayData.ot;
// const dayBonus = dayData.bonus;


// // 🧮 totals
// const dayOTTotal = dayOT.reduce((sum, e) => sum + (e.amount || 0), 0);
// const dayBonusTotal = dayBonus.reduce((sum, e) => sum + (e.amount || 0), 0);

// // ✨ ضيفيهم للـ row
// row.overtime = {
//   total: Number(dayOTTotal.toFixed(2)),
//   entries: dayOT
// };

// row.bonus = {
//   total: Number(dayBonusTotal.toFixed(2)),
//   entries: dayBonus
// };

// // 🚩 flags (مهمين للفرونت)
// row.hasOvertime = dayOT.length > 0;
// row.hasBonus = dayBonus.length > 0;

    dailyBreakdown.push(row);
  }

  /* =========================
     🧮 Total Deductions
  ========================= */
  const totalDeductions = absenceDeduction + lateDeduction + earlyDeduction + transitDeduction +
  gapDeduction + notEmployedDeduction + historicalDeduction;

// const totalDeductions = absenceDeduction + lateDeduction + earlyDeduction + transitDeduction +
//   gapDeduction + notEmployedDeduction;

  /* =========================
     ⏱️ OVERTIME
  ========================= */
  // ✅ tenantId في الـ OvertimeEntry query


  let totalOvertimeMinutes = 0;
  for (const entry of overtimeEntries) {
    if (entry.type === 'EXCEPTIONAL') continue;
    totalOvertimeMinutes += entry.cappedMinutes || 0;
  }

  // ✅ tenantId ممرر لـ getEffectiveOvertimePolicy

  //يعرف دوره monthlyCap.maxHoursovertime الحقيقي اتحسب واتخزن قبل كدا
  const overtimePolicy = await getEffectiveOvertimePolicy({
     tenantId,
      userId,
      role: user.role,
       departmentId: user.departments || null, 
     departmentId:   effectiveDeptId,
    //branchId: effectiveBranchId,
    branchId: policyBranchId,
     isMultiBranchOvertimeDay: false,   // في الـ payroll مش بنعرف
  isMultiDepartmentUser, 
  });


  let overtimePolicySnapshot = [];

if (overtimePolicy) {
  overtimePolicySnapshot.push({
    policyId: overtimePolicy._id,
    name: overtimePolicy.name || 'Overtime Policy',

    version: overtimePolicy.version || 1,

    timezone:
      overtimePolicy._timezone || 'UTC',

    scope: overtimePolicy.scope || 'global',

    scopeId:
      overtimePolicy.scopeId || null,

    role:
      overtimePolicy.role || null,

    monthlyCap:
      overtimePolicy.monthlyCap || null,

    overtimeTypes:
      overtimePolicy.overtimeTypes || [],

    active:
      overtimePolicy.active,

    capturedAt: new Date(),
  });
}

//   let overtimePolicySnapshot = null;
//   if (overtimePolicy) {
//     overtimePolicySnapshot = { policyId: overtimePolicy._id, name: overtimePolicy.name, 
//       version: overtimePolicy.version,
//       timezone:
//   overtimePolicy._timezone || 'UTC',

// timezoneSource:
//   overtimePolicy._timezoneSource || 'tenant',


//       scope: overtimePolicy.scope, scopeId: overtimePolicy.scopeId, resolvedScope: overtimePolicy._resolvedScope,
//        monthlyCap: overtimePolicy.monthlyCap || null,
//       // capturedAt: normalizeDay(new Date(), tz) 
        
//         capturedAt: new Date()
//       };
//   }

  let paidOvertimeMinutes = totalOvertimeMinutes;
  if (overtimePolicy?.monthlyCap?.enabled && Number.isFinite(overtimePolicy.monthlyCap.maxHours)) {
    paidOvertimeMinutes = Math.min(totalOvertimeMinutes, overtimePolicy.monthlyCap.maxHours * 60);
  }

  const paymentRatio = totalOvertimeMinutes > 0 ? paidOvertimeMinutes / totalOvertimeMinutes : 1;

  let totalOvertimeAmount = 0;
  const overtimeBreakdown = [];
  for (const entry of overtimeEntries) {

if (entry.policySnapshot) {

  const exists = overtimePoliciesUsed.some(
    p =>
      String(p.policyId) ===
        String(entry.policySnapshot.policyId)
      &&
      String(p.version) ===
        String(entry.policySnapshot.version)
  );

  if (!exists) {
    overtimePoliciesUsed.push({
      ...entry.policySnapshot
    });
  }
}

    if (entry.type === 'EXCEPTIONAL') continue;
    const adjustedAmount = entry.amount * paymentRatio;
    
    totalOvertimeAmount += adjustedAmount;
    overtimeBreakdown.push({ date: entry.date, type: entry.type, minutes: Math.round(entry.cappedMinutes * paymentRatio), multiplier: entry.multiplier, rateType: entry.rateType, amount: Number(adjustedAmount.toFixed(2)), source: entry.source, notes: entry.notes || null ,
       policySnapshot:
    entry.policySnapshot || null
    });
    
  }

  // ✅ إضافة أي Overtime مستورد تاريخيًا (أيام قبل WorkGuard) لإجمالي الشهر
  if (historicalOvertimeAmount > 0) {
    totalOvertimeAmount += historicalOvertimeAmount;
    overtimeBreakdown.push({
      date: null, type: 'HISTORICAL_IMPORT', minutes: null, multiplier: null, rateType: null,
      amount: Number(historicalOvertimeAmount.toFixed(2)), source: 'historical_import',
      notes: 'Aggregated overtime from imported historical attendance (pre-WorkGuard days)',
      policySnapshot: null,
    });
  }

  /* =========================
     🎁 BONUS
  ========================= */
  // ✅ tenantId ممرر لـ getEffectiveBonusPolicy
  const bonusPolicy = await getEffectiveBonusPolicy({
    tenantId, userId, role: user.role,
    
    //departmentId: user.departments || null, 

    departmentId:   effectiveDeptId,  
    branchId: policyBranchId,
    //branchId: effectiveBranchId,
    isMultiBranchDay:      false,
  isMultiDepartmentUser,  
  });

    // ✅ اسم الفرع بيتحسب مرة واحدة هنا (لو السياسة scope='branch')، ويتحفظ
  // ثابت جوه كل bonusSnapshot — نفس مبدأ سياسة الحضور بالظبط
  let bonusBranchName = null;
  if (bonusPolicy?.scope === 'branch' && bonusPolicy?.scopeId) {
    const bonusBranchDoc = await Branch.findById(bonusPolicy.scopeId).select('name').lean();
    bonusBranchName = bonusBranchDoc?.name || null;
  }

  let bonusPolicySnapshot = null;
  if (bonusPolicy) {
    bonusPolicySnapshot = { policyId: bonusPolicy._id, name: bonusPolicy.name, version: bonusPolicy.version, scope: bonusPolicy.scope, scopeId: bonusPolicy.scopeId, resolvedScope: bonusPolicy._resolvedScope, capturedAt: normalizeDay(new Date(), tz) };
  }

  let totalBonusAmount = 0;
  const bonusBreakdown = [];
const bonusPoliciesUsed = [];
 

  if (bonusPolicy) {
    // Attendance Bonus
    const ab = bonusPolicy.rules?.attendanceBonus;
    if (ab?.enabled) {
      const qualifies =
        absences           <= (ab.condition.maxAbsences        ?? 0)        &&
        lateDeductionDays  <= (ab.condition.maxLateDays        ?? Infinity) &&
        totalLateMinutes   <= (ab.condition.maxLateMinutesTotal ?? Infinity) &&
        approvedUnpaidDays <= (ab.condition.maxUnpaidDays      ?? Infinity);
if (qualifies) {

  const bonusAmount =
    ab.reward.type === 'fixed'
      ? ab.reward.value
      : baseSalary * (ab.reward.value / 100);

  totalBonusAmount += bonusAmount;

  // ✅ immutable snapshot
  const bonusSnapshot = {
    policyId: bonusPolicy._id,

    name: bonusPolicy.name,

    version: bonusPolicy.version || 1,

    scope: bonusPolicy.scope,

    scopeId: bonusPolicy.scopeId || null,

    role: bonusPolicy.role || null,
    branchName: bonusBranchName,
    effectiveFrom:
      bonusPolicy.effectiveFrom || null,

    effectiveTo:
      bonusPolicy.effectiveTo || null,

    timezone:
      bonusPolicy._timezone || tenantTZ,

    timezoneSource:
      bonusPolicy._timezoneSource || 'tenant',

    rules:
      bonusPolicy.rules || {},

    capturedAt: new Date(),
  };

  // ✅ policy timeline
  const exists = bonusPoliciesUsed.some(
    p =>
      String(p.policyId) ===
        String(bonusSnapshot.policyId)
      &&
      String(p.version) ===
        String(bonusSnapshot.version)
  );

  if (!exists) {
    bonusPoliciesUsed.push(bonusSnapshot);
  }

  bonusBreakdown.push({
    type: 'ATTENDANCE_BONUS',

    policyName:
      bonusPolicy.name || 'Attendance Bonus',

    amount:
      Number(bonusAmount.toFixed(2)),

    policySnapshot: bonusSnapshot,

    status: 'approved',

    date: new Date(),

    notes:
      'Attendance bonus generated automatically',
  });
}
    }

//       if (qualifies) {
//         const bonusAmount = ab.reward.type === 'fixed' ? ab.reward.value : baseSalary * (ab.reward.value / 100);
//         totalBonusAmount += bonusAmount;

        
//        bonusBreakdown.push({
//   type: 'ATTENDANCE_BONUS',

//   policyName:
//     bonusPolicy.name || 'Attendance Bonus',

//   amount:
//     Number(bonusAmount.toFixed(2)),
// policySnapshot: {
//   policyId: bonusPolicy._id,

//   name: bonusPolicy.name,

//   version: bonusPolicy.version || 1,

//   scope: bonusPolicy.scope,

//   scopeId: bonusPolicy.scopeId || null,

//   role: bonusPolicy.role || null,

//   effectiveFrom:
//     bonusPolicy.effectiveFrom || null,

//   effectiveTo:
//     bonusPolicy.effectiveTo || null,

//   timezone:
//     bonusPolicy._timezone || tenantTZ,

//   timezoneSource:
//     bonusPolicy._timezoneSource || 'tenant',

//   rules:
//     bonusPolicy.rules || {},

//   capturedAt: new Date(),
// },

//   status: 'approved',

//   date: new Date(),

//   notes:
//     'Attendance bonus generated automatically',
// });
//       }
//     }

    // Fixed Bonus
    const fb = bonusPolicy.rules?.fixedBonus;
    if (fb?.enabled) {
      const qualifies = fb.condition === 'always' || (fb.condition === 'active_only' && approvedUnpaidDays === 0);
      if (qualifies) {
        totalBonusAmount += fb.amount;
        const bonusSnapshot = {
  policyId: bonusPolicy._id,

  name: bonusPolicy.name,

  version: bonusPolicy.version || 1,

  scope: bonusPolicy.scope,

  scopeId: bonusPolicy.scopeId || null,

  role: bonusPolicy.role || null,
  branchName: bonusBranchName,
  effectiveFrom:
    bonusPolicy.effectiveFrom || null,

  effectiveTo:
    bonusPolicy.effectiveTo || null,

  timezone:
    bonusPolicy._timezone || tenantTZ,

  timezoneSource:
    bonusPolicy._timezoneSource || 'tenant',

  rules:
    bonusPolicy.rules || {},

  capturedAt: new Date(),
};

const exists = bonusPoliciesUsed.some(
  p =>
    String(p.policyId) ===
      String(bonusSnapshot.policyId)
    &&
    String(p.version) ===
      String(bonusSnapshot.version)
);

if (!exists) {
  bonusPoliciesUsed.push(bonusSnapshot);
}


       bonusBreakdown.push({
  type: 'FIXED_BONUS',

  policyName:
    bonusPolicy.name || 'Fixed Monthly Bonus',

  amount:
    Number(fb.amount.toFixed(2)),
policySnapshot: {
  policyId: bonusPolicy._id,

  name: bonusPolicy.name,

  version: bonusPolicy.version || 1,

  scope: bonusPolicy.scope,

  scopeId: bonusPolicy.scopeId || null,

  role: bonusPolicy.role || null,

  effectiveFrom:
    bonusPolicy.effectiveFrom || null,

  effectiveTo:
    bonusPolicy.effectiveTo || null,

  timezone:
    bonusPolicy._timezone || tenantTZ,

  timezoneSource:
    bonusPolicy._timezoneSource || 'tenant',

  rules:
    bonusPolicy.rules || {},

  capturedAt: new Date(),
},
  status: 'approved',

  date: new Date(),

  notes:
    'Fixed monthly bonus',
});
      }
    }
  }

  

  // Exceptional Bonus
  const exceptionalEntries = overtimeEntries.filter(e => e.type === 'EXCEPTIONAL');
  const exceptionalTotal   = exceptionalEntries.reduce((sum, e) => sum + e.amount, 0);
  totalBonusAmount += exceptionalTotal;
  for (const e of exceptionalEntries) {
  bonusBreakdown.push({
  type: 'EXCEPTIONAL',

  policyName:
    'Exceptional Bonus',

  amount:
    Number(e.amount.toFixed(2)),

  notes:
    e.notes || null,

  status:
    e.status || 'approved',
policySnapshot: {
  name: 'Exceptional Bonus',
  type: 'manual',
  timezone:
      e.timezoneSnapshot?.timezone ||
      null,

    timezoneSource:
      e.timezoneSnapshot?.source ||
      null,

    capturedAt:
      e.timezoneSnapshot?.capturedAt ||
      null,
  // capturedAt: new Date(),
},
  date:
    e.date,
});
  }


  // ✅ إضافة أي Bonus مستورد تاريخيًا (أيام قبل WorkGuard) لإجمالي الشهر
  if (historicalBonusAmount > 0) {
    totalBonusAmount += historicalBonusAmount;
    bonusBreakdown.push({
      type: 'HISTORICAL_IMPORT', policyName: 'Historical Import',
      amount: Number(historicalBonusAmount.toFixed(2)),
      notes: 'Aggregated bonus from imported historical attendance (pre-WorkGuard days)',
      status: 'approved', policySnapshot: null, date: null,
    });
  }
  /* =========================
     🧮 Net Salary
  ========================= */
  const netSalary = baseSalary - totalDeductions + totalOvertimeAmount + totalBonusAmount;

  /* =========================
     📤 Result
  ========================= */
  return {
    period: { year, month },
    userId,
    baseSalary:   Number(baseSalary.toFixed(2)),
    dailySalary:  Number(dailySalary.toFixed(2)),
    hourlySalary: Number(hourlySalary.toFixed(2)),
    expectedWorkingDays,
    actualWorkingDays,
  deductions: {
      absence:     Number(absenceDeduction.toFixed(2)),
      late:        Number(lateDeduction.toFixed(2)),
      earlyLeave:  Number(earlyDeduction.toFixed(2)),
      transit:     Number(transitDeduction.toFixed(2)),
      gap:         Number(gapDeduction.toFixed(2)),
      notEmployed: Number(notEmployedDeduction.toFixed(2)),
      historical:  Number(historicalDeduction.toFixed(2)),

      total:       Number(totalDeductions.toFixed(2)),
    },
    // overtime: {
    //   total:         Number(totalOvertimeAmount.toFixed(2)),
    //   actualMinutes: totalOvertimeMinutes,
    //   paidMinutes:   paidOvertimeMinutes,
    //   breakdown:     overtimeBreakdown,
      
    // },
    
overtime: {
  total:         Number(totalOvertimeAmount.toFixed(2)),
  actualMinutes: totalOvertimeMinutes,
  paidMinutes:   paidOvertimeMinutes,

  breakdown:
    overtimeBreakdown,
// policyTimeline:
//     overtimePolicySnapshot,
 policyTimeline: overtimePoliciesUsed,
  // policyTimeline:
  //   overtimePolicy
  //     ? [{
  //         policyId: overtimePolicy._id,

  //         name:
  //           overtimePolicy.name,

  //         version:
  //           overtimePolicy.version,

  //         scope:
  //           overtimePolicy.scope,

  //         scopeId:
  //           overtimePolicy.scopeId || null,

  //         role:
  //           overtimePolicy.role || null,

  //         timezone:
  //           overtimePolicy._timezone || tenantTZ,

  //         monthlyCap:
  //           overtimePolicy.monthlyCap || null,

  //         overtimeTypes:
  //           overtimePolicy.overtimeTypes || [],

  //         capturedAt:
  //           new Date(),
  //       }]
  //     : [],
},


    bonus: {
      total:     Number(totalBonusAmount.toFixed(2)),
      breakdown: bonusBreakdown,
 policyTimeline: bonusPoliciesUsed,
  // policyTimeline:
  // bonusPolicy
  //   ? [{
  //       policyId: bonusPolicy._id,

  //       name:
  //         bonusPolicy.name,

  //       version:
  //         bonusPolicy.version,

  //       scope:
  //         bonusPolicy.scope,

  //       scopeId:
  //         bonusPolicy.scopeId || null,

  //       role:
  //         bonusPolicy.role || null,

  //       timezone:
  //         bonusPolicy._timezone || tenantTZ,

  //       rules:
  //         bonusPolicy.rules || {},

  //       capturedAt:
  //         new Date(),
  //     }]
  //   : [],
    
    },
    netSalary: Number(netSalary.toFixed(2)),
    bonusPolicySnapshot,
    // overtimePolicySnapshot,
    details: { paidLeaveDays, approvedUnpaidDays, absences, lateDeductionDays },
    audit: {
      daily:    dailyBreakdown,
      policies: Array.from(policyTimelineMap.values()).sort((a, b) => new Date(a.from) - new Date(b.from)),
      source:   'DailyAttendanceSummary',
    },
    // generatedAt: normalizeDay(new Date(), tz)
    
    generatedAt: new Date(),
  };
}

module.exports = calcPayrollForUser;