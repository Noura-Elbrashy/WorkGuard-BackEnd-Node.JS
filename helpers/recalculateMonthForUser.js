

// // helpers/recalculateMonthForUser.js
// // ------------------------------------------------------
// // 🎯 Purpose
// // ------------------------------------------------------
// // - Build a FULL monthly view for a single user
// // - Based ONLY on DailyAttendanceSummary (source of truth)
// // - No recalculation, no Attendance access
// // - Ensures:
// //   • All days are shown
// //   • Consistent with payroll & daily logic
// //   • Safe for UI & reports
// // ------------------------------------------------------

// const mongoose = require('mongoose');
// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// /* ------------------------------------------------------
//    Helpers
// ------------------------------------------------------ */

// /**
//  * ISO date: YYYY-MM-DD
//  */
// // function toIsoDate(date) {
// //   const d = new Date(date);
// //   d.setHours(0, 0, 0, 0);
// //   return d.toISOString().slice(0, 10);
// // }
// function toIsoDate(date) {
//   const d = new Date(date);
//   const year = d.getFullYear();
//   const month = String(d.getMonth() + 1).padStart(2, '0');
//   const day = String(d.getDate()).padStart(2, '0');
//   return `${year}-${month}-${day}`;
// }

// /**
//  * Weekday name: Sunday, Monday, ...
//  */
// function getWeekdayName(date) {
//   return date.toLocaleDateString('en-US', { weekday: 'long' });
// }
// /* ------------------------------------------------------
//    Employment Helpers
// ------------------------------------------------------ */

// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start: new Date(h.startDate),
//         end: h.endDate ? new Date(h.endDate) : null,
//         status: h.status
//       }));
//   }

//   // fallback للموظفين القدام
//   return [{
//     start: new Date(user.createdAt),
//     end: null,
//     status: 'active'
//   }];
// }

// /* ------------------------------------------------------
//    Main Function
// ------------------------------------------------------ */

// async function recalculateMonthForUser(userId, year, month) {
//   if (!userId || !year || !month) {
//     throw new Error('userId, year, and month are required');
//   }

//   const userObjectId = new mongoose.Types.ObjectId(userId);

//   /* --------------------------------------------------
//      1️⃣ Load user working days
//   -------------------------------------------------- */
//   // const user = await User.findById(userObjectId)
//   //   .select('workingDaysNames')
//   //   .lean();
// const user = await User.findById(userObjectId)
// .select('workingDaysNames employmentHistory employmentStartDate createdAt')
//   .lean();

//   if (!user) {
//     throw new Error('User not found');
//   }
//   const employmentPeriods = getEmploymentPeriods(user);


//   const workingDaysNames = Array.isArray(user.workingDaysNames)
//     ? user.workingDaysNames
//     : [];

//   /* --------------------------------------------------
//      2️⃣ Month boundaries
//   -------------------------------------------------- */
//   const monthStart = new Date(year, month - 1, 1);
//   monthStart.setHours(0, 0, 0, 0);

//   const monthEnd = new Date(year, month, 0);
//   monthEnd.setHours(23, 59, 59, 999);

//   /* --------------------------------------------------
//      3️⃣ Load daily summaries (source of truth)
//   -------------------------------------------------- */
//   // const summaries = await DailyAttendanceSummary.find({
//   //   user: userObjectId,
//   //   date: { $gte: monthStart, $lte: monthEnd }
//   // }).lean();

// const monthStartKey = `${year}-${String(month).padStart(2,'0')}-01`;
// const monthEndKey   = `${year}-${String(month).padStart(2,'0')}-31`;

//   const summaries = await DailyAttendanceSummary.find({
//   user: userObjectId,
//   date: { $gte: monthStartKey, $lte: monthEndKey }
// }).lean();

//   const summaryMap = {};
//   summaries.forEach(s => {
//     summaryMap[toIsoDate(s.date)] = s;
//   });

//   /* --------------------------------------------------
//      4️⃣ Iterate full month timeline
//   -------------------------------------------------- */
//   const days = [];

//   let workingDays = 0;
//   let paidLeaveDays = 0;
//   let unpaidLeaveDays = 0;
//   let absentDays = 0;
//   let holidayDays = 0;
//   let invalidDays = 0;

//   let totalLateMinutes = 0;
//   let totalEarlyLeaveMinutes = 0;
//   let totalTransitDeductionMinutes = 0;

//   const today = new Date();
// today.setHours(0, 0, 0, 0);

//   const cursor = new Date(monthStart);

// //   while (cursor <= monthEnd) {
// // // ⛔ يوم مستقبلي → لا يُعرض
// // if (cursor > today) {
// //   cursor.setDate(cursor.getDate() + 1);
// //   continue;
// // }

// //     const iso = toIsoDate(cursor);
// //     const weekday = getWeekdayName(cursor);
// //     const isWorkingDay = workingDaysNames.includes(weekday);
// //   const isInsideEmployment = employmentPeriods.some(p =>
// //     p.status === 'active' &&
// //     cursor >= p.start &&
// //     (!p.end || cursor <= p.end)
// //   );
  
// // // if (!isInsideEmployment || cursor > today) {
// // //   cursor.setDate(cursor.getDate() + 1);
// // //   continue;
// // // }
// // //   let dayType = null;
// // // let adminNote = null;

// // /* خارج فترة العمل */
// // // if (!isInsideEmployment) {
// // //   dayType = 'out_of_scope';
// // //   adminNote = 'Outside employment period';
// // // }

// // // /* يوم مستقبلي */
// // // else if (cursor > today) {
// // //   dayType = 'future';
// // //   adminNote = 'Future date';
// // // }

// // /* اليوم داخل فترة العمل */
// // // else {
// // //   const summary = summaryMap[iso];

// // //   if (summary) {
// // //     dayType = summary.dayStatus;
// // //     adminNote = summary.adminNote || null;
// // //   } else {
// // //     dayType = 'unprocessed';
// // //     adminNote = 'Not processed yet';
// // //   }
// // // }

// // // if (cursor < employmentStart) {
// // //   days.push({
// // //     date: iso,
// // //     weekday,
// // //     dayType: 'out_of_scope',
// // //     isWorkingDay: false,
// // //     lateMinutes: 0,
// // //     earlyLeaveMinutes: 0,
// // //     transitDeductionMinutes: 0,
// // //     adminNote: 'Employee not started yet'
// // //   });

// // //   cursor.setDate(cursor.getDate() + 1);
// // //   continue;
// // // }

// // // if (cursor < employmentStart || cursor > today) {
// // //   cursor.setDate(cursor.getDate() + 1);
// // //   continue;
// // // }


// // // if (cursor > today) {
// // //   days.push({
// // //     date: iso,
// // //     weekday,
// // //     dayType: 'future',
// // //     isWorkingDay,
// // //     lateMinutes: 0,
// // //     earlyLeaveMinutes: 0,
// // //     transitDeductionMinutes: 0,
// // //     adminNote: 'Future date'
// // //   });

// // //   cursor.setDate(cursor.getDate() + 1);
// // //   continue;
// // // }
    
// // const summary = summaryMap[iso];
// // // ⛔ يوم مستقبلي → لا يُعرض
// // if (cursor > today) {
// //   cursor.setDate(cursor.getDate() + 1);
// //   continue;
// // }

// // // ⛔ قبل بداية التوظيف → لا يُعرض
// // if (firstEmploymentStart && cursor < firstEmploymentStart) {
// //   cursor.setDate(cursor.getDate() + 1);
// //   continue;
// // }

// //     if (summary) {
// //       const dayType = summary.dayStatus;

// //       days.push({
// //         date: iso,
// //         weekday,
// //         dayType: summary.dayStatus,
// //         isWorkingDay: summary.isWorkingDay,
// //          branchesVisited: summary.branchesVisited || [],
// //   firstCheckInTime: summary.firstCheckInTime || null,
// //   lastCheckOutTime: summary.lastCheckOutTime || null,

// //         lateMinutes: summary.totalLateMinutes || 0,
// //         earlyLeaveMinutes: summary.totalEarlyLeaveMinutes || 0,
// //         transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,
        
// //   earlyArrivalMinutes: summary.earlyArrivalMinutes || 0,
// //   lateDepartureMinutes: summary.lateDepartureMinutes || 0,
// //   adminNote: summary.adminNote || null ,
// //       });

// //       // Counters
      
// //   switch (summary.dayStatus) {
// //     case 'working': workingDays++; break;
// //     case 'absent': absentDays++; break;
// //     case 'holiday': holidayDays++; break;
// //     case 'leave_paid': paidLeaveDays++; break;
// //     case 'leave_unpaid':
// //     case 'partial_leave': unpaidLeaveDays++; break;
// //   }


// //       // switch (dayType) {
// //       //   case 'working':
// //       //     workingDays++;
// //       //     break;
// //       //   case 'leave_paid':
// //       //     paidLeaveDays++;
// //       //     break;
// //       //   case 'leave_unpaid':
// //       //   case 'partial_leave':
// //       //     unpaidLeaveDays++;
// //       //     break;
// //       //   case 'absent':
// //       //     absentDays++;
// //       //     break;
// //       //   case 'holiday':
// //       //     holidayDays++;
// //       //     break;
// //       //   case 'invalid':
// //       //     invalidDays++;
// //       //     break;
// //       // }

// //       totalLateMinutes += summary.totalLateMinutes || 0;
// //       totalEarlyLeaveMinutes += summary.totalEarlyLeaveMinutes || 0;
// //       totalTransitDeductionMinutes += summary.totalTransitDeductionMinutes || 0;
// //     } else {
// //   // Past working day without summary → absent (valid case)
// // // const dayType = 'unprocessed';
// //   days.push({
// //     date: iso,
// //     weekday,
// //     dayType:'unprocessed',
    
// //     isWorkingDay,
// //     lateMinutes: 0,
// //     earlyLeaveMinutes: 0,
// //     transitDeductionMinutes: 0,
// //     adminNote: 'No attendance record'
// //   });

// //    }
// //   cursor.setDate(cursor.getDate() + 1);
// // }

// while (cursor <= monthEnd) {

//   // ⛔ يوم مستقبلي → لا يُعرض
//   if (cursor > today) {
//     cursor.setDate(cursor.getDate() + 1);
//     continue;
//   }

//   const iso = toIsoDate(cursor);
//   const weekday = getWeekdayName(cursor);
//   const isWorkingDay = workingDaysNames.includes(weekday);

//   const summary = summaryMap[iso];

//   if (summary) {
//     days.push({
//       date: iso,
//       weekday,
//       dayType: summary.dayStatus,
//       isWorkingDay: summary.isWorkingDay,
//       branchesVisited: summary.branchesVisited || [],
//       firstCheckInTime: summary.firstCheckInTime || null,
//       lastCheckOutTime: summary.lastCheckOutTime || null,
//       lateMinutes: summary.totalLateMinutes || 0,
//       earlyLeaveMinutes: summary.totalEarlyLeaveMinutes || 0,
//       transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,
//       earlyArrivalMinutes: summary.earlyArrivalMinutes || 0,
//       lateDepartureMinutes: summary.lateDepartureMinutes || 0,
//       adminNote: summary.adminNote || null,
//     });

//     switch (summary.dayStatus) {
//       case 'working': workingDays++; break;
//       case 'absent': absentDays++; break;
//       case 'holiday': holidayDays++; break;
//       case 'leave_paid': paidLeaveDays++; break;
//       case 'leave_unpaid':
//       case 'partial_leave': unpaidLeaveDays++; break;
//     }

//     totalLateMinutes += summary.totalLateMinutes || 0;
//     totalEarlyLeaveMinutes += summary.totalEarlyLeaveMinutes || 0;
//     totalTransitDeductionMinutes += summary.totalTransitDeductionMinutes || 0;

//   } else {
//     // يوم داخل الشهر لكنه لم يُحسب بعد
//     days.push({
//       date: iso,
//       weekday,
//       dayType: 'unprocessed',
//       isWorkingDay,
//       lateMinutes: 0,
//       earlyLeaveMinutes: 0,
//       transitDeductionMinutes: 0,
//       adminNote: 'Not processed yet',
//     });
//   }

//   cursor.setDate(cursor.getDate() + 1);
// }

// days.sort((a, b) => b.date.localeCompare(a.date));


//   /* --------------------------------------------------
//      5️⃣ Final response
//   -------------------------------------------------- */
//   return {
//     userId: String(userId),
//     year,
//     month,
//     totals: {
//       workingDays,
//       paidLeaveDays,
//       unpaidLeaveDays,
//       absentDays,
//       holidayDays,
//       invalidDays,
//       totalLateMinutes,
//       totalEarlyLeaveMinutes,
//       totalTransitDeductionMinutes
//     },
//     days
//   };
// }

// module.exports = recalculateMonthForUser;









// //=====================================1
// const mongoose = require('mongoose');
// const User = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// /* ------------------------------------------------------
//    Helpers
// ------------------------------------------------------ */

// /**
//  * ISO date: YYYY-MM-DD (stable – no timezone shift)
//  */
// function toIsoDate(date) {
//   const d = new Date(date);
//   const year = d.getFullYear();
//   const month = String(d.getMonth() + 1).padStart(2, '0');
//   const day = String(d.getDate()).padStart(2, '0');
//   return `${year}-${month}-${day}`;
// }

// /**
//  * Weekday name: Sunday, Monday, ...
//  */
// function getWeekdayName(date) {
//   return date.toLocaleDateString('en-US', { weekday: 'long' });
// }

// /* ------------------------------------------------------
//    Employment Helpers (SOURCE OF TRUTH)
// ------------------------------------------------------ */

// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start: new Date(h.startDate),
//         end: h.endDate ? new Date(h.endDate) : null,
//         status: h.status || 'active'
//       }));
//   }

//   // fallback للموظفين القدام
//   return [{
//     start: new Date(user.createdAt),
//     end: null,
//     status: 'active'
//   }];
// }

// function isInsideEmployment(date, periods) {
//   const ts = date.getTime();

//   return periods.some(p => {
//     const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//     const endTs = p.end
//       ? new Date(p.end).setHours(0, 0, 0, 0)
//       : Infinity;

//     return (
//       p.status === 'active' &&
//       ts >= startTs &&
//       ts <= endTs
//     );
//   });
// }

// /* ------------------------------------------------------
//    Main Function
// ------------------------------------------------------ */

// async function recalculateMonthForUser(userId, year, month) {
//   if (!userId || !year || !month) {
//     throw new Error('userId, year, and month are required');
//   }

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

//   const userObjectId = new mongoose.Types.ObjectId(userId);

//   /* --------------------------------------------------
//      1️⃣ Load user
//   -------------------------------------------------- */
//   const user = await User.findById(userObjectId)
//     .select('workingDaysNames employmentHistory createdAt')
//     .lean();

//   if (!user) {
//     throw new Error('User not found');
//   }

//   const employmentPeriods = getEmploymentPeriods(user);

//   const workingDaysNames = Array.isArray(user.workingDaysNames)
//     ? user.workingDaysNames
//     : [];

//   /* --------------------------------------------------
//      2️⃣ Month boundaries
//   -------------------------------------------------- */
//   const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
//   const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);

//   /* --------------------------------------------------
//      3️⃣ Load DailyAttendanceSummary (SOURCE OF TRUTH)
//   -------------------------------------------------- */
//   const summaries = await DailyAttendanceSummary.find({
//     user: userObjectId,
//     date: { $gte: monthStart, $lte: monthEnd }
//   }).lean();

//   const summaryMap = {};
//   summaries.forEach(s => {
//     summaryMap[toIsoDate(s.date)] = s;
//   });

//   /* --------------------------------------------------
//      4️⃣ Iterate full month timeline
//   -------------------------------------------------- */
//   const days = [];

//   let workingDays = 0;
//   let paidLeaveDays = 0;
//   let unpaidLeaveDays = 0;
//   let absentDays = 0;
//   let holidayDays = 0;
//   let invalidDays = 0;

//   let totalLateMinutes = 0;
//   let totalEarlyLeaveMinutes = 0;
//   let totalTransitDeductionMinutes = 0;

//   const today = new Date();
//   today.setHours(0, 0, 0, 0);

//   const cursor = new Date(monthStart);

//   while (cursor <= monthEnd) {

//     // ⛔ مستقبل
//     if (cursor > today) {
//       cursor.setDate(cursor.getDate() + 1);
//       continue;
//     }

//     // ⛔ خارج فترة التعيين
//     if (!isInsideEmployment(cursor, employmentPeriods)) {
//       cursor.setDate(cursor.getDate() + 1);
//       continue;
//     }

//     const iso = toIsoDate(cursor);
//     const weekday = getWeekdayName(cursor);
//     const isWorkingDay = workingDaysNames.includes(weekday);

//     const summary = summaryMap[iso];

//     if (summary) {

//       if (summary.allInvalid) {
//         invalidDays++;
//       }

//       days.push({
//         date: iso,
//         weekday,
//         dayStatus: summary.dayStatus,
//         isWorkingDay: summary.isWorkingDay,
//         branchesVisited: summary.branchesVisited || [],
//         firstCheckInTime: summary.firstCheckInTime || null,
//         lastCheckOutTime: summary.lastCheckOutTime || null,
//         lateMinutes: summary.totalLateMinutes || 0,
//         earlyLeaveMinutes: summary.totalEarlyLeaveMinutes || 0,
//         transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,
//         earlyArrivalMinutes: summary.earlyArrivalMinutes || 0,
//         lateDepartureMinutes: summary.lateDepartureMinutes || 0,
//         adminNotes: summary.adminNotes || [],
//         attendancePolicy: summary.attendancePolicySnapshot || null
//       });

//       // switch (summary.dayStatus) {
//       //   case 'working':
//       //     workingDays++;
//       //     break;
//       //   case 'absent':
//       //     absentDays++;
//       //     break;
//       //   case 'holiday':
//       //     holidayDays++;
//       //     break;
//       //   case 'leave_paid':
//       //     paidLeaveDays++;
//       //     break;
//       //   case 'leave_unpaid':
//       //   case 'partial_leave':
//       //     unpaidLeaveDays++;
//       //     break;
//       // }
// switch (summary.decisionType) {
//   case 'WORKING_DAY':
//     workingDays++;
//     break;

//   case 'ABSENT_NO_PERMISSION':
//     absentDays++;
//     break;

//   case 'LEAVE_PAID':
//     paidLeaveDays++;
//     break;

//   case 'LEAVE_UNPAID':
//     unpaidLeaveDays++;
//     break;

//   case 'NON_WORKING_DAY':
//     if (summary.dayStatus === 'holiday') {
//       holidayDays++;
//     }
//     break;
// }

//       totalLateMinutes += summary.totalLateMinutes || 0;
//       totalEarlyLeaveMinutes += summary.totalEarlyLeaveMinutes || 0;
//       totalTransitDeductionMinutes += summary.totalTransitDeductionMinutes || 0;

//     } else {
//       // يوم داخل فترة التعيين لكنه لم يُحسب بعد
//       days.push({
//         date: iso,
//         weekday,
//         dayStatus: 'unprocessed',
//         isWorkingDay,
//         lateMinutes: 0,
//         earlyLeaveMinutes: 0,
//         transitDeductionMinutes: 0,
//         adminNotes: ['Not processed yet']
//       });
//     }

//     cursor.setDate(cursor.getDate() + 1);
//   }

//   days.sort((a, b) => b.date.localeCompare(a.date));

//   /* --------------------------------------------------
//      5️⃣ Final response
//   -------------------------------------------------- */
//   return {
//     userId: String(userId),
//     year,
//     month,
//     totals: {
//       workingDays,
//       paidLeaveDays,
//       unpaidLeaveDays,
//       absentDays,
//       holidayDays,
//       invalidDays,
//       totalLateMinutes,
//       totalEarlyLeaveMinutes,
//       totalTransitDeductionMinutes
//     },
//     days
//   };
// }

// module.exports = recalculateMonthForUser;




// const mongoose = require('mongoose');
// const User = require('../models/User');
// const PayrollRun = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const recalculateDayForUser = require('./recalculateDayForUser');

// /* ============================================================
//    📌 CONSTANTS
// ============================================================ */
// const MAX_PARALLEL_DAYS = 5; // حماية من DB overload

// /* ============================================================
//    🛠️  HELPERS
// ============================================================ */

// /**
//  * YYYY-MM-DD — stable, no timezone shift
//  */
// function toIsoDate(d) {
//   const dt = new Date(d);
//   return [
//     dt.getFullYear(),
//     String(dt.getMonth() + 1).padStart(2, '0'),
//     String(dt.getDate()).padStart(2, '0')
//   ].join('-');
// }

// /** Sunday, Monday … */
// function getWeekdayName(d) {
//   return new Date(d).toLocaleDateString('en-US', { weekday: 'long' });
// }

// /* ============================================================
//    👔  Employment Helpers (mirrors recalculateDayForUser)
// ============================================================ */
// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start: new Date(h.startDate),
//         end: h.endDate ? new Date(h.endDate) : null,
//         status: h.status || 'active'
//       }));
//   }
//   return [{ start: new Date(user.createdAt), end: null, status: 'active' }];
// }

// function isInsideEmployment(date, periods) {
//   const ts = date.getTime();
//   return periods.some(p => {
//     const s = new Date(p.start).setHours(0, 0, 0, 0);
//     const e = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//     return p.status === 'active' && ts >= s && ts <= e;
//   });
// }

// /* ============================================================
//    🔒  Payroll Lock — month-level check
// ============================================================ */
// async function isMonthPayrollLocked(userId, year, month) {
//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();
//   return !!run;
// }

// /* ============================================================
//    🗂️  Map summary → day row (unified shape for reports)
// ============================================================ */
// function summaryToRow(summary, iso, weekday, isWorkingDay) {
//   return {
//     date: iso,
//     weekday,
//     isWorkingDay: summary.isWorkingDay ?? isWorkingDay,

//     // SOURCE OF TRUTH for payroll / reports
//     decisionType: summary.decisionType || null,

//     // UI label
//     dayStatus: summary.dayStatus || 'unprocessed',

//     // Work mode
//     workMode: summary.workMode || null,

//     // Check-in / out
//     hasCheckIn: summary.hasCheckIn || false,
//     hasCheckOut: summary.hasCheckOut || false,
//     firstCheckInTime: summary.firstCheckInTime || null,
//     lastCheckOutTime: summary.lastCheckOutTime || null,

//     // Deduction minutes
//     lateMinutes: summary.totalLateMinutes || 0,
//     earlyLeaveMinutes: summary.totalEarlyLeaveMinutes || 0,
//     transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,

//     // OT minutes (for report display — amount in OvertimeEntry)
//     earlyArrivalMinutes: summary.earlyArrivalMinutes || 0,
//     lateDepartureMinutes: summary.lateDepartureMinutes || 0,

//     // Validity
//     allInvalid: summary.allInvalid || false,
//     hasInvalidRecords: summary.hasInvalidRecords || false,

//     // Branches
//     branchesVisited: summary.branchesVisited || [],

//     // Transits
//     transits: summary.transits || [],

//     // Absence / leave breakdown
//     absenceSnapshot: summary.absenceSnapshot || null,

//     // Flags
//     attendedWhileNotWorking: summary.attendedWhileNotWorking || false,
//     attendanceInfo: summary.attendanceInfo || null,
//     hasConflict: summary.hasConflict || false,

//     // Policy snapshot (for audit / payroll)
//     attendancePolicySnapshot: summary.attendancePolicySnapshot || null,

//     // Admin
//     adminNotes: summary.adminNotes || [],

//     // Meta
//     nonWorkingReason: summary.nonWorkingReason || null,
//     effectiveWorkingDay: summary.effectiveWorkingDay || false
//   };
// }

// /* ============================================================
//    📊  Build totals from days array  (SOURCE OF TRUTH = decisionType)
// ============================================================ */
// function buildTotals(days) {
//   const totals = {
//     workingDays: 0,
//     paidLeaveDays: 0,
//     unpaidLeaveDays: 0,
//     absentDays: 0,
//     holidayDays: 0,
//     nonWorkingDays: 0,
//     invalidDays: 0,
//     unprocessedDays: 0,

//     totalLateMinutes: 0,
//     totalEarlyLeaveMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes: 0,
//     totalLateDepartureMinutes: 0
//   };

//   for (const d of days) {
//     // ⛔ unprocessed / skipped
//     if (!d.decisionType) {
//       if (d.dayStatus === 'unprocessed') totals.unprocessedDays++;
//       continue;
//     }

//     switch (d.decisionType) {
//       case 'WORKING_DAY':
//         totals.workingDays++;
//         break;
//       case 'ABSENT_NO_PERMISSION':
//         totals.absentDays++;
//         break;
//       case 'LEAVE_PAID':
//         totals.paidLeaveDays++;
//         break;
//       case 'LEAVE_UNPAID':
//         totals.unpaidLeaveDays++;
//         break;
//       case 'NON_WORKING_DAY':
//         totals.nonWorkingDays++;
//         if (d.nonWorkingReason === 'HOLIDAY') totals.holidayDays++;
//         break;
//       case 'NO_DATA':
//         // outside employment — ignored
//         break;
//     }

//     if (d.allInvalid) totals.invalidDays++;

//     totals.totalLateMinutes += d.lateMinutes;
//     totals.totalEarlyLeaveMinutes += d.earlyLeaveMinutes;
//     totals.totalTransitDeductionMinutes += d.transitDeductionMinutes;
//     totals.totalEarlyArrivalMinutes += d.earlyArrivalMinutes;
//     totals.totalLateDepartureMinutes += d.lateDepartureMinutes;
//   }

//   return totals;
// }

// /* ============================================================
//    🔄  Process days in small batches (avoid DB hammering)
// ============================================================ */
// async function processBatch(tasks) {
//   const results = [];
//   for (let i = 0; i < tasks.length; i += MAX_PARALLEL_DAYS) {
//     const slice = tasks.slice(i, i + MAX_PARALLEL_DAYS);
//     const settled = await Promise.allSettled(slice.map(fn => fn()));
//     results.push(...settled);
//   }
//   return results;
// }

// /* ============================================================
//    🚀  MAIN EXPORT
// ============================================================ */

// /**
//  * recalculateMonthForUser
//  *
//  * Iterates every calendar day in [year, month] that falls inside
//  * the user's active employment period and:
//  *
//  *  • Calls `recalculateDayForUser` to RECOMPUTE each day → writes to
//  *    DailyAttendanceSummary (SOURCE OF TRUTH)
//  *  • Then reads the freshly saved summaries to build the month report
//  *
//  * Options:
//  *  @param {String|ObjectId}  userId
//  *  @param {Number}           year
//  *  @param {Number}           month        1–12
//  *  @param {Object}           [opts]
//  *  @param {Boolean}          [opts.forceRecalculate=true]
//  *      true  → always call recalculateDayForUser (default, recommended)
//  *      false → read existing summaries only (fast read-only mode)
//  *  @param {Boolean}          [opts.stopOnError=false]
//  *      true  → throw on first day error
//  *      false → collect errors, continue (default)
//  *  @param {mongoose.ClientSession} [opts.session]
//  *
//  * @returns {Promise<MonthReport>}
//  */
// async function recalculateMonthForUser(userId, year, month, opts = {}) {
//   /* ----------------------------------------------------------
//      0️⃣  Validate inputs
//   ---------------------------------------------------------- */
//   if (!userId) throw new Error('recalculateMonthForUser: userId is required');

//   year = Number(year);
//   month = Number(month);

//   if (
//     !Number.isInteger(year) || year < 2000 || year > 2100 ||
//     !Number.isInteger(month) || month < 1 || month > 12
//   ) {
//     throw new Error('recalculateMonthForUser: invalid year or month');
//   }

//   const {
//     forceRecalculate = true,
//     stopOnError = false,
//     session = null
//   } = opts;

//   const userObjectId = new mongoose.Types.ObjectId(String(userId));

//   /* ----------------------------------------------------------
//      1️⃣  Payroll lock — refuse full recalculation if locked
//   ---------------------------------------------------------- */
//   const locked = await isMonthPayrollLocked(userObjectId, year, month);

//   if (locked && forceRecalculate) {
//     throw new Error(
//       `recalculateMonthForUser: Payroll approved for ${year}/${month}. Recalculation is locked.`
//     );
//   }

//   /* ----------------------------------------------------------
//      2️⃣  Load user (minimal fields needed)
//   ---------------------------------------------------------- */
//   const user = await User.findById(userObjectId)
//     .select('workingDaysNames employmentHistory createdAt')
//     .lean();

//   if (!user) throw new Error(`recalculateMonthForUser: user ${userId} not found`);

//   const employmentPeriods = getEmploymentPeriods(user);
//   const workingDaysNames  = Array.isArray(user.workingDaysNames) ? user.workingDaysNames : [];

//   /* ----------------------------------------------------------
//      3️⃣  Build list of eligible days
//   ---------------------------------------------------------- */
//   const today      = new Date(); today.setHours(0, 0, 0, 0);
//   const monthStart = new Date(year, month - 1, 1,  0,  0,  0,   0);
//   const monthEnd   = new Date(year, month,     0, 23, 59, 59, 999);

//   const eligibleDays = []; // { iso, date, weekday, isWorkingDay }

//   const cursor = new Date(monthStart);
//   while (cursor <= monthEnd) {
//     // ⛔ future
//     if (cursor > today) { cursor.setDate(cursor.getDate() + 1); continue; }

//     // ⛔ outside employment
//     if (!isInsideEmployment(cursor, employmentPeriods)) {
//       cursor.setDate(cursor.getDate() + 1);
//       continue;
//     }

//     eligibleDays.push({
//       iso:          toIsoDate(cursor),
//       date:         new Date(cursor),
//       weekday:      getWeekdayName(cursor),
//       isWorkingDay: workingDaysNames.includes(getWeekdayName(cursor))
//     });

//     cursor.setDate(cursor.getDate() + 1);
//   }

//   /* ----------------------------------------------------------
//      4️⃣  (Re)calculate each eligible day
//   ---------------------------------------------------------- */
//   const errors = [];

//   if (forceRecalculate && !locked) {
//     const tasks = eligibleDays.map(({ date }) => async () => {
//       await recalculateDayForUser(userObjectId, date, session);
//     });

//     const settled = await processBatch(tasks);

//     settled.forEach((result, i) => {
//       if (result.status === 'rejected') {
//         const err = result.reason;
//         const iso = eligibleDays[i].iso;

//         // payroll lock per-day → skip silently (already locked)
//         if (err?.message?.includes('Payroll approved')) {
//           errors.push({ date: iso, error: 'PAYROLL_LOCKED', skipped: true });
//           return;
//         }

//         if (stopOnError) throw err;
//         errors.push({ date: iso, error: err?.message || String(err) });
//         console.error(`[recalculateMonthForUser] ❌ ${iso}`, err?.message);
//       }
//     });
//   }

//   /* ----------------------------------------------------------
//      5️⃣  Read fresh summaries from DB
//   ---------------------------------------------------------- */
//   const summaries = await DailyAttendanceSummary.find({
//     user: userObjectId,
//     date: { $gte: monthStart, $lte: monthEnd }
//   })
//     .lean()
//     .session(session);

//   const summaryMap = {};
//   summaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });

//   /* ----------------------------------------------------------
//      6️⃣  Build days array
//   ---------------------------------------------------------- */
//   const days = eligibleDays.map(({ iso, weekday, isWorkingDay }) => {
//     const summary = summaryMap[iso];

//     if (!summary) {
//       // eligible but recalculation failed or not yet run
//       return {
//         date:        iso,
//         weekday,
//         isWorkingDay,
//         decisionType: null,
//         dayStatus:   'unprocessed',
//         lateMinutes: 0,
//         earlyLeaveMinutes: 0,
//         transitDeductionMinutes: 0,
//         earlyArrivalMinutes: 0,
//         lateDepartureMinutes: 0,
//         adminNotes:  ['Not processed yet'],
//         error: errors.find(e => e.date === iso)?.error || null
//       };
//     }

//     const row = summaryToRow(summary, iso, weekday, isWorkingDay);

//     // attach any error that happened during recalculation (non-fatal)
//     const dayError = errors.find(e => e.date === iso);
//     if (dayError) row.recalcError = dayError.error;

//     return row;
//   });

//   // newest first (UI default) — consumers can reverse if needed
//   days.sort((a, b) => b.date.localeCompare(a.date));

//   /* ----------------------------------------------------------
//      7️⃣  Totals
//   ---------------------------------------------------------- */
//   const totals = buildTotals(days);

//   /* ----------------------------------------------------------
//      8️⃣  Return unified report object
//   ---------------------------------------------------------- */
//   return {
//     // Identity
//     userId: String(userId),
//     year,
//     month,

//     // Meta
//     payrollLocked: locked,
//     recalculated:  forceRecalculate && !locked,
//     processedAt:   new Date(),

//     // Errors (non-fatal)
//     errors: errors.length ? errors : undefined,

//     // Summary counters
//     totals,

//     // Day-level detail
//     days
//   };
// }

// module.exports = recalculateMonthForUser;

//==================================================================================================




/**
 * ============================================================
 * recalculateMonthForUser  &  recalculateMonthForAllUsers
 * ============================================================
 *
 * SOURCE OF TRUTH → recalculateDayForUser → DailyAttendanceSummary
 *
 * ┌──────────────┬──────────────────────────────────────────────────┐
 * │  mode        │  behaviour                                       │
 * ├──────────────┼──────────────────────────────────────────────────┤
 * │ 'smart'      │ Only days missing a summary OR stale (default)   │
 * │ 'force'      │ Recompute every eligible day (admin / fix)       │
 * │ 'readonly'   │ Read existing summaries only, zero DB writes     │
 * └──────────────┴──────────────────────────────────────────────────┘
 */

// const mongoose = require('mongoose');
// const User = require('../models/User');
// const PayrollRun = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const recalculateDayForUser = require('./recalculateDayForUser');

// /* ============================================================
//    📌 CONSTANTS
// ============================================================ */

// /** Max concurrent users in recalculateMonthForAllUsers */
// const MAX_PARALLEL_USERS = 3;

// /**
//  * A summary older than this (in hours) is considered "stale"
//  * and will be recomputed in 'smart' mode.
//  * Set to 0 to disable staleness check.
//  */
// const SMART_STALE_HOURS = 24;

// /* ============================================================
//    🛠️  DATE HELPERS
// ============================================================ */

// /** Returns "YYYY-MM-DD" — stable, no timezone shift */
// function toIsoDate(d) {
//   const dt = new Date(d);
//   return [
//     dt.getFullYear(),
//     String(dt.getMonth() + 1).padStart(2, '0'),
//     String(dt.getDate()).padStart(2, '0')
//   ].join('-');
// }

// /** Returns "Sunday", "Monday", … */
// function getWeekdayName(d) {
//   return new Date(d).toLocaleDateString('en-US', { weekday: 'long' });
// }

// /* ============================================================
//    👔  EMPLOYMENT HELPERS  (mirrors recalculateDayForUser)
// ============================================================ */

// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start:  new Date(h.startDate),
//         end:    h.endDate ? new Date(h.endDate) : null,
//         status: h.status || 'active'
//       }));
//   }
//   // fallback for legacy users
//   return [{ start: new Date(user.createdAt), end: null, status: 'active' }];
// }

// function isInsideEmployment(date, periods) {
//   const ts = date.getTime();
//   return periods.some(p => {
//     const s = new Date(p.start).setHours(0, 0, 0, 0);
//     const e = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//     return p.status === 'active' && ts >= s && ts <= e;
//   });
// }

// /* ============================================================
//    🔒  PAYROLL LOCK
// ============================================================ */

// async function isMonthPayrollLocked(userId, year, month) {
//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year':  year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();
//   return !!run;
// }

// /* ============================================================
//    🎯  SMART MODE — decide if a day needs recomputation
// ============================================================ */

// /**
//  * Returns true if the day should be recomputed in 'smart' mode:
//  *  • No existing summary                    → always recompute
//  *  • decisionType missing / unprocessed     → recompute
//  *  • Summary is stale (> SMART_STALE_HOURS) → recompute
//  */
// function needsSmartRecalc(summary) {
//   if (!summary) return true;
//   if (!summary.decisionType) return true;
//   if (summary.dayStatus === 'unprocessed') return true;

//   // staleness check
//   if (SMART_STALE_HOURS > 0 && summary.updatedAt) {
//     const ageHours =
//       (Date.now() - new Date(summary.updatedAt).getTime()) / 3_600_000;
//     if (ageHours > SMART_STALE_HOURS) return true;
//   }

//   return false;
// }

// /* ============================================================
//    🗂️  SUMMARY → DAY ROW  (unified shape for all consumers)
// ============================================================ */

// function summaryToRow(summary, iso, weekday, isWorkingDay) {
//   return {
//     date:        iso,
//     weekday,
//     isWorkingDay: summary.isWorkingDay ?? isWorkingDay,

//     // ── Payroll source of truth ──────────────────────────────
//     decisionType:       summary.decisionType      || null,

//     // ── UI label ─────────────────────────────────────────────
//     dayStatus:          summary.dayStatus         || 'unprocessed',

//     // ── Work mode ────────────────────────────────────────────
//     workMode:           summary.workMode          || null,

//     // ── Attendance ───────────────────────────────────────────
//     hasCheckIn:         summary.hasCheckIn        || false,
//     hasCheckOut:        summary.hasCheckOut       || false,
//     firstCheckInTime:   summary.firstCheckInTime  || null,
//     lastCheckOutTime:   summary.lastCheckOutTime  || null,

//     // ── Deduction minutes ────────────────────────────────────
//     lateMinutes:             summary.totalLateMinutes             || 0,
//     earlyLeaveMinutes:       summary.totalEarlyLeaveMinutes       || 0,
//     transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,

//     // ── OT minutes (amounts live in OvertimeEntry) ───────────
//     earlyArrivalMinutes:  summary.earlyArrivalMinutes  || 0,
//     lateDepartureMinutes: summary.lateDepartureMinutes || 0,

//     // ── Validity ─────────────────────────────────────────────
//     allInvalid:        summary.allInvalid        || false,
//     hasInvalidRecords: summary.hasInvalidRecords || false,

//     // ── Branches / Transits ──────────────────────────────────
//     branchesVisited: summary.branchesVisited || [],
//     transits:        summary.transits        || [],

//     // ── Leave / Absence ──────────────────────────────────────
//     absenceSnapshot: summary.absenceSnapshot || null,

//     // ── Flags ────────────────────────────────────────────────
//     attendedWhileNotWorking: summary.attendedWhileNotWorking || false,
//     attendanceInfo:          summary.attendanceInfo          || null,
//     hasConflict:             summary.hasConflict             || false,
//     effectiveWorkingDay:     summary.effectiveWorkingDay     || false,
//     nonWorkingReason:        summary.nonWorkingReason        || null,

//     // ── Policy snapshot (for audit / payroll) ────────────────
//     attendancePolicySnapshot: summary.attendancePolicySnapshot || null,

//     // ── Admin ────────────────────────────────────────────────
//     adminNotes: summary.adminNotes || [],

//     // ── Meta ─────────────────────────────────────────────────
//     summaryUpdatedAt: summary.updatedAt || null
//   };
// }

// /* ============================================================
//    📊  BUILD TOTALS  (SOURCE OF TRUTH = decisionType)
// ============================================================ */

// function buildTotals(days) {
//   const t = {
//     workingDays:     0,
//     paidLeaveDays:   0,
//     unpaidLeaveDays: 0,
//     absentDays:      0,
//     holidayDays:     0,
//     nonWorkingDays:  0,
//     invalidDays:     0,
//     unprocessedDays: 0,

//     totalLateMinutes:             0,
//     totalEarlyLeaveMinutes:       0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes:     0,
//     totalLateDepartureMinutes:    0
//   };

//   for (const d of days) {
//     if (!d.decisionType) {
//       if (d.dayStatus === 'unprocessed') t.unprocessedDays++;
//       continue;
//     }

//     switch (d.decisionType) {
//       case 'WORKING_DAY':          t.workingDays++;     break;
//       case 'ABSENT_NO_PERMISSION': t.absentDays++;      break;
//       case 'LEAVE_PAID':           t.paidLeaveDays++;   break;
//       case 'LEAVE_UNPAID':         t.unpaidLeaveDays++; break;
//       case 'NON_WORKING_DAY':
//         t.nonWorkingDays++;
//         if (d.nonWorkingReason === 'HOLIDAY') t.holidayDays++;
//         break;
//       case 'NO_DATA':
//         // outside employment period — not counted
//         break;
//     }

//     if (d.allInvalid) t.invalidDays++;

//     t.totalLateMinutes             += d.lateMinutes;
//     t.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes;
//     t.totalTransitDeductionMinutes += d.transitDeductionMinutes;
//     t.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes;
//     t.totalLateDepartureMinutes    += d.lateDepartureMinutes;
//   }

//   return t;
// }

// /* ============================================================
//    🔄  SEQUENTIAL DAY RUNNER  (safe, controlled load)
// ============================================================ */

// async function runDaysSequentially(tasks) {
//   const results = [];
//   for (const fn of tasks) {
//     try {
//       await fn();
//       results.push({ status: 'fulfilled' });
//     } catch (err) {
//       results.push({ status: 'rejected', reason: err });
//     }
//   }
//   return results;
// }

// /* ============================================================
//    🚀  recalculateMonthForUser  (single user)
// ============================================================ */

// /**
//  * Builds a full month attendance report for one user.
//  *
//  * @param {String|ObjectId}  userId
//  * @param {Number}           year
//  * @param {Number}           month          1–12
//  * @param {Object}           [opts]
//  *
//  * @param {'smart'|'force'|'readonly'}  [opts.mode='smart']
//  *   'smart'    → Recompute only missing / stale days        ✅ default
//  *   'force'    → Recompute every eligible day               (admin / policy change)
//  *   'readonly' → Read existing summaries only, no writes    (reports / dashboards)
//  *
//  * @param {Boolean}                     [opts.stopOnError=false]
//  * @param {mongoose.ClientSession}      [opts.session]
//  *
//  * @returns {Promise<MonthReport>}
//  *
//  * @example
//  * // Dashboard — fast, no writes
//  * await recalculateMonthForUser(id, 2025, 3, { mode: 'readonly' });
//  *
//  * // Nightly cron / new employee — fill gaps only
//  * await recalculateMonthForUser(id, 2025, 3);
//  *
//  * // Admin changed attendance policy — full recompute
//  * await recalculateMonthForUser(id, 2025, 3, { mode: 'force' });
//  */
// async function recalculateMonthForUser(userId, year, month, opts = {}) {

//   /* ── 0. Validate inputs ──────────────────────────────────── */
//   if (!userId) throw new Error('recalculateMonthForUser: userId is required');

//   year  = Number(year);
//   month = Number(month);

//   if (
//     !Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
//     !Number.isInteger(month) || month < 1    || month > 12
//   ) throw new Error('recalculateMonthForUser: invalid year or month');

//   const VALID_MODES = ['smart', 'force', 'readonly'];
//   const { mode = 'smart', stopOnError = false, session = null } = opts;

//   if (!VALID_MODES.includes(mode)) {
//     throw new Error(
//       `recalculateMonthForUser: invalid mode "${mode}". ` +
//       `Must be one of: ${VALID_MODES.join(', ')}`
//     );
//   }

//   const userObjectId = new mongoose.Types.ObjectId(String(userId));

//   /* ── 1. Payroll lock ─────────────────────────────────────── */
//   const locked = await isMonthPayrollLocked(userObjectId, year, month);

//   // 'force' on a locked month is forbidden — use 'readonly' to view it
//   if (locked && mode === 'force') {
//     throw new Error(
//       `recalculateMonthForUser: Payroll approved for ${year}/${month}. ` +
//       `Recalculation blocked. Use mode='readonly' to view locked data.`
//     );
//   }

//   /* ── 2. Load user ────────────────────────────────────────── */
//   const user = await User.findById(userObjectId)
//     .select('workingDaysNames employmentHistory createdAt')
//     .lean();

//   if (!user) throw new Error(`recalculateMonthForUser: user ${userId} not found`);

//   const employmentPeriods = getEmploymentPeriods(user);
//   const workingDaysNames  = Array.isArray(user.workingDaysNames)
//     ? user.workingDaysNames : [];

//   /* ── 3. Month boundaries ─────────────────────────────────── */
//   const today      = new Date(); today.setHours(0, 0, 0, 0);
//   const monthStart = new Date(year, month - 1,  1,  0,  0,  0,   0);
//   const monthEnd   = new Date(year, month,       0, 23, 59, 59, 999);

//   /* ── 4. Build eligible days ──────────────────────────────── */
//   const eligibleDays = [];
//   const cursor = new Date(monthStart);

//   while (cursor <= monthEnd) {
//     if (cursor <= today && isInsideEmployment(cursor, employmentPeriods)) {
//       eligibleDays.push({
//         iso:          toIsoDate(cursor),
//         date:         new Date(cursor),
//         weekday:      getWeekdayName(cursor),
//         isWorkingDay: workingDaysNames.includes(getWeekdayName(cursor))
//       });
//     }
//     cursor.setDate(cursor.getDate() + 1);
//   }

//   /* ── 5. Load existing summaries (single DB call) ─────────── */
//   const existingSummaries = await DailyAttendanceSummary.find({
//     user: userObjectId,
//     date: { $gte: monthStart, $lte: monthEnd }
//   }).lean().session(session);

//   const summaryMap = {};
//   existingSummaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });

//   /* ── 6. Decide which days need (re)computation ───────────── */
//   //
//   //  readonly           → 0 days to process
//   //  locked             → 0 days to process (data is frozen)
//   //  force              → all eligible days
//   //  smart              → only days that fail needsSmartRecalc()
//   //
//   let daysToProcess = [];

//   if (mode !== 'readonly' && !locked) {
//     daysToProcess = eligibleDays.filter(({ iso }) =>
//       mode === 'force' ? true : needsSmartRecalc(summaryMap[iso])
//     );
//   }

//   /* ── 7. Run recalculation ────────────────────────────────── */
//   const errors = [];

//   if (daysToProcess.length > 0) {
//     console.log(
//       `[recalculateMonthForUser] 🔄 ` +
//       `user=${userId} | ${year}/${String(month).padStart(2,'0')} | ` +
//       `mode=${mode} | processing ${daysToProcess.length} day(s)`
//     );

//     const tasks = daysToProcess.map(({ date, iso }) => async () => {
//       await recalculateDayForUser(userObjectId, date, session);
//     });

//     const settled = await runDaysSequentially(tasks);

//     settled.forEach((result, i) => {
//       if (result.status === 'rejected') {
//         const err = result.reason;
//         const iso = daysToProcess[i].iso;

//         // per-day payroll lock → silent skip
//         if (err?.message?.includes('Payroll approved')) {
//           errors.push({ date: iso, error: 'PAYROLL_LOCKED', skipped: true });
//           return;
//         }

//         if (stopOnError) throw err;

//         errors.push({ date: iso, error: err?.message || String(err) });
//         console.error(`[recalculateMonthForUser] ❌ ${iso}`, err?.message);
//       }
//     });

//     /* ── 8. Reload fresh summaries after writes ─────────────── */
//     const freshSummaries = await DailyAttendanceSummary.find({
//       user: userObjectId,
//       date: { $gte: monthStart, $lte: monthEnd }
//     }).lean().session(session);

//     freshSummaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });
//   }

//   /* ── 9. Build unified day rows ───────────────────────────── */
//   const days = eligibleDays.map(({ iso, weekday, isWorkingDay }) => {
//     const summary  = summaryMap[iso];
//     const dayError = errors.find(e => e.date === iso);

//     if (!summary) {
//       return {
//         date:        iso,
//         weekday,
//         isWorkingDay,
//         decisionType:            null,
//         dayStatus:               'unprocessed',
//         lateMinutes:             0,
//         earlyLeaveMinutes:       0,
//         transitDeductionMinutes: 0,
//         earlyArrivalMinutes:     0,
//         lateDepartureMinutes:    0,
//         adminNotes: ['Not processed yet'],
//         error: dayError?.error || null
//       };
//     }

//     const row = summaryToRow(summary, iso, weekday, isWorkingDay);
//     if (dayError) row.recalcError = dayError.error;
//     return row;
//   });

//   days.sort((a, b) => b.date.localeCompare(a.date)); // newest first

//   /* ── 10. Return final report ─────────────────────────────── */
//   return {
//     userId:  String(userId),
//     year,
//     month,

//     // run meta
//     mode,
//     payrollLocked:      locked,
//     recalculated:       daysToProcess.length > 0,
//     processedDaysCount: daysToProcess.length,
//     processedAt:        new Date(),

//     // non-fatal per-day errors
//     errors: errors.length ? errors : undefined,

//     // aggregated counters (decisionType is source of truth)
//     totals: buildTotals(days),

//     // full day-level detail
//     days
//   };
// }

// /* ============================================================
//    🌍  recalculateMonthForAllUsers
// ============================================================ */

// /**
//  * Runs recalculateMonthForUser for every active user in batches.
//  *
//  * @param {Number}  year
//  * @param {Number}  month
//  * @param {Object}  [opts]
//  * @param {'smart'|'force'|'readonly'}  [opts.mode='smart']
//  * @param {Boolean} [opts.stopOnError=false]
//  *
//  * @returns {Promise<AllUsersReport>}
//  *
//  * @example
//  * // Nightly cron — fill missing days only
//  * await recalculateMonthForAllUsers(2025, 3);
//  *
//  * // After a policy change — full recompute for everyone
//  * await recalculateMonthForAllUsers(2025, 3, { mode: 'force' });
//  */
// async function recalculateMonthForAllUsers(year, month, opts = {}) {
//   const { mode = 'smart', stopOnError = false } = opts;

//   year  = Number(year);
//   month = Number(month);

//   if (
//     !Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
//     !Number.isInteger(month) || month < 1    || month > 12
//   ) throw new Error('recalculateMonthForAllUsers: invalid year or month');

//   const users = await User.find({ status: 'active' }).select('_id').lean();

//   if (!users.length) {
//     return { year, month, mode, totalUsers: 0, results: [], errors: [] };
//   }

//   console.log(
//     `[recalculateMonthForAllUsers] 🚀 ` +
//     `mode=${mode} | ${year}/${String(month).padStart(2,'0')} | ` +
//     `users: ${users.length}`
//   );

//   const results = [];
//   const errors  = [];

//   for (let i = 0; i < users.length; i += MAX_PARALLEL_USERS) {
//     const batch = users.slice(i, i + MAX_PARALLEL_USERS);

//     const settled = await Promise.allSettled(
//       batch.map(u =>
//         recalculateMonthForUser(u._id, year, month, { mode })
//       )
//     );

//     settled.forEach((result, idx) => {
//       const uid = String(batch[idx]._id);

//       if (result.status === 'fulfilled') {
//         const r = result.value;
//         results.push({
//           userId:             uid,
//           mode:               r.mode,
//           processedDaysCount: r.processedDaysCount,
//           payrollLocked:      r.payrollLocked,
//           totals:             r.totals,
//           hasErrors:          !!(r.errors?.length)
//         });
//       } else {
//         const err = result.reason;
//         if (stopOnError) throw err;
//         errors.push({ userId: uid, error: err?.message || String(err) });
//         console.error(
//           `[recalculateMonthForAllUsers] ❌ user ${uid}`, err?.message
//         );
//       }
//     });
//   }

//   console.log(
//     `[recalculateMonthForAllUsers] ✅ Done | ` +
//     `success=${results.length} errors=${errors.length}`
//   );

//   return {
//     year,
//     month,
//     mode,
//     totalUsers:   users.length,
//     successCount: results.length,
//     errorCount:   errors.length,
//     processedAt:  new Date(),
//     results,
//     errors: errors.length ? errors : undefined
//   };
// }

// /* ============================================================
//    📤  EXPORTS
// ============================================================ */
// module.exports = {
//   recalculateMonthForUser,
//   recalculateMonthForAllUsers
// };
//===================================================================================================================================================






// const mongoose = require('mongoose');
// const User = require('../models/User');
// const PayrollRun = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const recalculateDayForUser = require('./recalculateDayForUser');

// /* ============================================================
//    📌 CONSTANTS
// ============================================================ */
// const MAX_PARALLEL_USERS = 3;
// const SMART_STALE_HOURS  = 24;

// /* ============================================================
//    🛠️  DATE HELPERS
// ============================================================ */
// function toIsoDate(d) {
//   const dt = new Date(d);
//   return [
//     dt.getFullYear(),
//     String(dt.getMonth() + 1).padStart(2, '0'),
//     String(dt.getDate()).padStart(2, '0')
//   ].join('-');
// }

// function getWeekdayName(d) {
//   return new Date(d).toLocaleDateString('en-US', { weekday: 'long' });
// }

// /* ============================================================
//    👔  EMPLOYMENT HELPERS
// ============================================================ */
// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start:  new Date(h.startDate),
//         end:    h.endDate ? new Date(h.endDate) : null,
//         status: h.status || 'active'
//       }));
//   }
//   return [{ start: new Date(user.createdAt), end: null, status: 'active' }];
// }

// function isInsideEmployment(date, periods) {
//   const ts = date.getTime();
//   return periods.some(p => {
//     const s = new Date(p.start).setHours(0, 0, 0, 0);
//     const e = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//     return p.status === 'active' && ts >= s && ts <= e;
//   });
// }

// /* ============================================================
//    🔒  PAYROLL LOCK
// ============================================================ */
// async function isMonthPayrollLocked(userId, year, month) {
//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year':  year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();
//   return !!run;
// }

// /* ============================================================
//    🎯  SMART MODE
// ============================================================ */
// function needsSmartRecalc(summary) {
//   if (!summary) return true;
//   if (!summary.decisionType) return true;
//   if (summary.dayStatus === 'unprocessed') return true;
//   if (SMART_STALE_HOURS > 0 && summary.updatedAt) {
//     const ageHours = (Date.now() - new Date(summary.updatedAt).getTime()) / 3_600_000;
//     if (ageHours > SMART_STALE_HOURS) return true;
//   }
//   return false;
// }

// /* ============================================================
//    🗂️  SUMMARY → DAY ROW
// ============================================================ */
// function summaryToRow(summary, iso, weekday, isWorkingDay) {
//   return {
//     date:        iso,
//     weekday,
//     isWorkingDay: summary.isWorkingDay ?? isWorkingDay,
//     decisionType:       summary.decisionType      || null,
//     dayStatus:          summary.dayStatus         || 'unprocessed',
//     workMode:           summary.workMode          || null,
//     hasCheckIn:         summary.hasCheckIn        || false,
//     hasCheckOut:        summary.hasCheckOut       || false,
//     firstCheckInTime:   summary.firstCheckInTime  || null,
//     lastCheckOutTime:   summary.lastCheckOutTime  || null,
//     lateMinutes:             summary.totalLateMinutes             || 0,
//     earlyLeaveMinutes:       summary.totalEarlyLeaveMinutes       || 0,
//     transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,
//     earlyArrivalMinutes:  summary.earlyArrivalMinutes  || 0,
//     lateDepartureMinutes: summary.lateDepartureMinutes || 0,
//     allInvalid:        summary.allInvalid        || false,
//     hasInvalidRecords: summary.hasInvalidRecords || false,
//     branchesVisited: summary.branchesVisited || [],
//     transits:        summary.transits        || [],
//     absenceSnapshot: summary.absenceSnapshot || null,
//     attendedWhileNotWorking: summary.attendedWhileNotWorking || false,
//     attendanceInfo:          summary.attendanceInfo          || null,
//     hasConflict:             summary.hasConflict             || false,
//     effectiveWorkingDay:     summary.effectiveWorkingDay     || false,
//     nonWorkingReason:        summary.nonWorkingReason        || null,
//     attendancePolicySnapshot: summary.attendancePolicySnapshot || null,
//     adminNotes: summary.adminNotes || [],
//     summaryUpdatedAt: summary.updatedAt || null
//   };
// }

// /* ============================================================
//    📊  BUILD TOTALS
// ============================================================ */
// function buildTotals(days) {
//   const t = {
//     workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
//     absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
//     invalidDays: 0, unprocessedDays: 0,
//     totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//     totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0
//   };

//   for (const d of days) {
//     if (!d.decisionType) {
//       if (d.dayStatus === 'unprocessed') t.unprocessedDays++;
//       continue;
//     }
//     switch (d.decisionType) {
//       case 'WORKING_DAY':          t.workingDays++;     break;
//       case 'ABSENT_NO_PERMISSION': t.absentDays++;      break;
//       case 'LEAVE_PAID':           t.paidLeaveDays++;   break;
//       case 'LEAVE_UNPAID':         t.unpaidLeaveDays++; break;
//       case 'NON_WORKING_DAY':
//         t.nonWorkingDays++;
//         if (d.nonWorkingReason === 'HOLIDAY') t.holidayDays++;
//         break;
//     }
//     if (d.allInvalid) t.invalidDays++;
//     t.totalLateMinutes             += d.lateMinutes;
//     t.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes;
//     t.totalTransitDeductionMinutes += d.transitDeductionMinutes;
//     t.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes;
//     t.totalLateDepartureMinutes    += d.lateDepartureMinutes;
//   }
//   return t;
// }

// /* ============================================================
//    🔄  SEQUENTIAL DAY RUNNER
// ============================================================ */
// async function runDaysSequentially(tasks) {
//   const results = [];
//   for (const fn of tasks) {
//     try {
//       await fn();
//       results.push({ status: 'fulfilled' });
//     } catch (err) {
//       results.push({ status: 'rejected', reason: err });
//     }
//   }
//   return results;
// }

// /* ============================================================
//    🚀  recalculateMonthForUser
// ============================================================ */
// async function recalculateMonthForUser(userId, year, month, opts = {}) {
//   if (!userId) throw new Error('recalculateMonthForUser: userId is required');

//   year  = Number(year);
//   month = Number(month);

//   if (
//     !Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
//     !Number.isInteger(month) || month < 1    || month > 12
//   ) throw new Error('recalculateMonthForUser: invalid year or month');

//   const VALID_MODES = ['smart', 'force', 'readonly'];
//   const { mode = 'smart', stopOnError = false, session = null } = opts;

//   if (!VALID_MODES.includes(mode)) {
//     throw new Error(`recalculateMonthForUser: invalid mode "${mode}"`);
//   }

//   const userObjectId = new mongoose.Types.ObjectId(String(userId));

//   const locked = await isMonthPayrollLocked(userObjectId, year, month);

//   if (locked && mode === 'force') {
//     throw new Error(
//       `recalculateMonthForUser: Payroll approved for ${year}/${month}. ` +
//       `Use mode='readonly' to view locked data.`
//     );
//   }

//   const user = await User.findById(userObjectId)
//     .select('workingDaysNames employmentHistory createdAt')
//     .lean();

//   if (!user) throw new Error(`recalculateMonthForUser: user ${userId} not found`);

//   const employmentPeriods = getEmploymentPeriods(user);
//   const workingDaysNames  = Array.isArray(user.workingDaysNames) ? user.workingDaysNames : [];

//   const today      = new Date(); today.setHours(0, 0, 0, 0);
//   const monthStart = new Date(year, month - 1,  1,  0,  0,  0,   0);
//   const monthEnd   = new Date(year, month,       0, 23, 59, 59, 999);

//   const eligibleDays = [];
//   const cursor = new Date(monthStart);

//   while (cursor <= monthEnd) {
//     if (cursor <= today && isInsideEmployment(cursor, employmentPeriods)) {
//       eligibleDays.push({
//         iso:          toIsoDate(cursor),
//         date:         new Date(cursor),
//         weekday:      getWeekdayName(cursor),
//         isWorkingDay: workingDaysNames.includes(getWeekdayName(cursor))
//       });
//     }
//     cursor.setDate(cursor.getDate() + 1);
//   }

//   const existingSummaries = await DailyAttendanceSummary.find({
//     user: userObjectId,
//     date: { $gte: monthStart, $lte: monthEnd }
//   }).lean().session(session);

//   const summaryMap = {};
//   existingSummaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });

//   let daysToProcess = [];
//   if (mode !== 'readonly' && !locked) {
//     daysToProcess = eligibleDays.filter(({ iso }) =>
//       mode === 'force' ? true : needsSmartRecalc(summaryMap[iso])
//     );
//   }

//   const errors = [];

//   if (daysToProcess.length > 0) {
//     console.log(
//       `[recalculateMonthForUser] 🔄 ` +
//       `user=${userId} | ${year}/${String(month).padStart(2,'0')} | ` +
//       `mode=${mode} | processing ${daysToProcess.length} day(s)`
//     );

//     const tasks = daysToProcess.map(({ date }) => async () => {
//       await recalculateDayForUser(userObjectId, date, session);
//     });

//     const settled = await runDaysSequentially(tasks);

//     settled.forEach((result, i) => {
//       if (result.status === 'rejected') {
//         const err = result.reason;
//         const iso = daysToProcess[i].iso;
//         if (err?.message?.includes('Payroll approved')) {
//           errors.push({ date: iso, error: 'PAYROLL_LOCKED', skipped: true });
//           return;
//         }
//         if (stopOnError) throw err;
//         errors.push({ date: iso, error: err?.message || String(err) });
//         console.error(`[recalculateMonthForUser] ❌ ${iso}`, err?.message);
//       }
//     });

//     const freshSummaries = await DailyAttendanceSummary.find({
//       user: userObjectId,
//       date: { $gte: monthStart, $lte: monthEnd }
//     }).lean().session(session);

//     freshSummaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });
//   }

//   const days = eligibleDays.map(({ iso, weekday, isWorkingDay }) => {
//     const summary  = summaryMap[iso];
//     const dayError = errors.find(e => e.date === iso);

//     if (!summary) {
//       return {
//         date: iso, weekday, isWorkingDay,
//         decisionType: null, dayStatus: 'unprocessed',
//         lateMinutes: 0, earlyLeaveMinutes: 0, transitDeductionMinutes: 0,
//         earlyArrivalMinutes: 0, lateDepartureMinutes: 0,
//         adminNotes: ['Not processed yet'],
//         error: dayError?.error || null
//       };
//     }

//     const row = summaryToRow(summary, iso, weekday, isWorkingDay);
//     if (dayError) row.recalcError = dayError.error;
//     return row;
//   });

//   days.sort((a, b) => b.date.localeCompare(a.date));

//   return {
//     userId: String(userId), year, month, mode,
//     payrollLocked:      locked,
//     recalculated:       daysToProcess.length > 0,
//     processedDaysCount: daysToProcess.length,
//     processedAt:        new Date(),
//     errors: errors.length ? errors : undefined,
//     totals: buildTotals(days),
//     days
//   };
// }

// /* ============================================================
//    🌍  recalculateMonthForAllUsers
// ============================================================ */
// async function recalculateMonthForAllUsers(year, month, opts = {}) {
//   const { mode = 'smart', stopOnError = false } = opts;

//   year  = Number(year);
//   month = Number(month);

//   if (
//     !Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
//     !Number.isInteger(month) || month < 1    || month > 12
//   ) throw new Error('recalculateMonthForAllUsers: invalid year or month');

//   // ✅ FIX: كان status:'active' — حقل مش موجود في User model
//   // الصح هو isActive: true مع currentEmploymentStatus
//   const users = await User.find({
//     isActive: true,
//     currentEmploymentStatus: 'active'
//   }).select('_id').lean();

//   if (!users.length) {
//     return { year, month, mode, totalUsers: 0, results: [], errors: [] };
//   }

//   console.log(
//     `[recalculateMonthForAllUsers] 🚀 ` +
//     `mode=${mode} | ${year}/${String(month).padStart(2,'0')} | users: ${users.length}`
//   );

//   const results = [];
//   const errors  = [];

//   for (let i = 0; i < users.length; i += MAX_PARALLEL_USERS) {
//     const batch = users.slice(i, i + MAX_PARALLEL_USERS);

//     const settled = await Promise.allSettled(
//       batch.map(u => recalculateMonthForUser(u._id, year, month, { mode }))
//     );

//     settled.forEach((result, idx) => {
//       const uid = String(batch[idx]._id);
//       if (result.status === 'fulfilled') {
//         const r = result.value;
//         results.push({
//           userId: uid, mode: r.mode,
//           processedDaysCount: r.processedDaysCount,
//           payrollLocked: r.payrollLocked,
//           totals: r.totals,
//           hasErrors: !!(r.errors?.length)
//         });
//       } else {
//         const err = result.reason;
//         if (stopOnError) throw err;
//         errors.push({ userId: uid, error: err?.message || String(err) });
//         console.error(`[recalculateMonthForAllUsers] ❌ user ${uid}`, err?.message);
//       }
//     });
//   }

//   console.log(
//     `[recalculateMonthForAllUsers] ✅ Done | success=${results.length} errors=${errors.length}`
//   );

//   return {
//     year, month, mode,
//     totalUsers:   users.length,
//     successCount: results.length,
//     errorCount:   errors.length,
//     processedAt:  new Date(),
//     results,
//     errors: errors.length ? errors : undefined
//   };
// }

// module.exports = { recalculateMonthForUser, recalculateMonthForAllUsers };


//--------------------------------------------------------------------------------------

/* ============================================================
   helpers/recalculateMonth.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const User                   = require('../models/User');
const PayrollRun             = require('../models/PayrollRun');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const recalculateDayForUser  = require('./recalculateDayForUser');

/* ============================================================
   📌 CONSTANTS
============================================================ */
const MAX_PARALLEL_USERS = 3;
const SMART_STALE_HOURS  = 24;

/* ============================================================
   🛠️ DATE HELPERS
============================================================ */
function toIsoDate(d) {
  const dt = new Date(d);
  return [dt.getFullYear(), String(dt.getMonth() + 1).padStart(2, '0'), String(dt.getDate()).padStart(2, '0')].join('-');
}

function getWeekdayName(d) {
  return new Date(d).toLocaleDateString('en-US', { weekday: 'long' });
}

/* ============================================================
   👔 EMPLOYMENT HELPERS
============================================================ */
function getEmploymentPeriods(user) {
  if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
    return user.employmentHistory.filter(h => h.startDate).map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status || 'active' }));
  }
  return [{ start: new Date(user.createdAt), end: null, status: 'active' }];
}

function isInsideEmployment(date, periods) {
  const ts = date.getTime();
  return periods.some(p => {
    const s = new Date(p.start).setHours(0, 0, 0, 0);
    const e = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
    return p.status === 'active' && ts >= s && ts <= e;
  });
}

/* ============================================================
   🔒 PAYROLL LOCK
   ✅ tenantId في الـ PayrollRun query
============================================================ */
async function isMonthPayrollLocked(userId, year, month, tenantId) {
  const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
  if (tenantId) query.tenantId = tenantId;
  const run = await PayrollRun.findOne(query).lean();
  return !!run;
}

/* ============================================================
   🎯 SMART MODE
============================================================ */
function needsSmartRecalc(summary) {
  if (!summary)               return true;
  if (!summary.decisionType)  return true;
  if (summary.dayStatus === 'unprocessed') return true;
  if (SMART_STALE_HOURS > 0 && summary.updatedAt) {
    const ageHours = (Date.now() - new Date(summary.updatedAt).getTime()) / 3_600_000;
    if (ageHours > SMART_STALE_HOURS) return true;
  }
  return false;
}

/* ============================================================
   🗂️ SUMMARY → DAY ROW
============================================================ */
function summaryToRow(summary, iso, weekday, isWorkingDay) {
  return {
    date: iso, weekday,
    isWorkingDay:            summary.isWorkingDay            ?? isWorkingDay,
    decisionType:            summary.decisionType            || null,
    dayStatus:               summary.dayStatus               || 'unprocessed',
    workMode:                summary.workMode                || null,
    hasCheckIn:              summary.hasCheckIn              || false,
    hasCheckOut:             summary.hasCheckOut             || false,
    firstCheckInTime:        summary.firstCheckInTime        || null,
    lastCheckOutTime:        summary.lastCheckOutTime        || null,
    lateMinutes:             summary.totalLateMinutes        || 0,
    earlyLeaveMinutes:       summary.totalEarlyLeaveMinutes  || 0,
    transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,
    earlyArrivalMinutes:     summary.earlyArrivalMinutes     || 0,
    lateDepartureMinutes:    summary.lateDepartureMinutes    || 0,
    allInvalid:              summary.allInvalid              || false,
    hasInvalidRecords:       summary.hasInvalidRecords       || false,
    branchesVisited:         summary.branchesVisited         || [],
    transits:                summary.transits                || [],
    absenceSnapshot:         summary.absenceSnapshot         || null,
    attendedWhileNotWorking: summary.attendedWhileNotWorking || false,
    attendanceInfo:          summary.attendanceInfo          || null,
    hasConflict:             summary.hasConflict             || false,
    effectiveWorkingDay:     summary.effectiveWorkingDay     || false,
    nonWorkingReason:        summary.nonWorkingReason        || null,
    attendancePolicySnapshot:summary.attendancePolicySnapshot|| null,
    adminNotes:              summary.adminNotes              || [],
    summaryUpdatedAt:        summary.updatedAt               || null,
  };
}

/* ============================================================
   📊 BUILD TOTALS
============================================================ */
function buildTotals(days) {
  const t = {
    workingDays: 0, paidLeaveDays: 0, unpaidLeaveDays: 0,
    absentDays: 0, holidayDays: 0, nonWorkingDays: 0,
    invalidDays: 0, unprocessedDays: 0,
    totalLateMinutes: 0, totalEarlyLeaveMinutes: 0,
    totalTransitDeductionMinutes: 0,
    totalEarlyArrivalMinutes: 0, totalLateDepartureMinutes: 0,
  };

  for (const d of days) {
    if (!d.decisionType) { if (d.dayStatus === 'unprocessed') t.unprocessedDays++; continue; }
    switch (d.decisionType) {
      case 'WORKING_DAY':          t.workingDays++;     break;
      case 'ABSENT_NO_PERMISSION': t.absentDays++;      break;
      case 'LEAVE_PAID':           t.paidLeaveDays++;   break;
      case 'LEAVE_UNPAID':         t.unpaidLeaveDays++; break;
      case 'NON_WORKING_DAY':
        t.nonWorkingDays++;
        if (d.nonWorkingReason === 'HOLIDAY') t.holidayDays++;
        break;
    }
    if (d.allInvalid) t.invalidDays++;
    t.totalLateMinutes             += d.lateMinutes;
    t.totalEarlyLeaveMinutes       += d.earlyLeaveMinutes;
    t.totalTransitDeductionMinutes += d.transitDeductionMinutes;
    t.totalEarlyArrivalMinutes     += d.earlyArrivalMinutes;
    t.totalLateDepartureMinutes    += d.lateDepartureMinutes;
  }
  return t;
}

/* ============================================================
   🔄 SEQUENTIAL DAY RUNNER
============================================================ */
async function runDaysSequentially(tasks) {
  const results = [];
  for (const fn of tasks) {
    try { await fn(); results.push({ status: 'fulfilled' }); }
    catch (err) { results.push({ status: 'rejected', reason: err }); }
  }
  return results;
}

/* ============================================================
   🚀 recalculateMonthForUser
   ✅ tenantId parameter مضاف
============================================================ */
async function recalculateMonthForUser(userId, year, month, opts = {}) {
  if (!userId) throw new Error('recalculateMonthForUser: userId is required');

  year  = Number(year);
  month = Number(month);

  if (!Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
      !Number.isInteger(month) || month < 1    || month > 12)
    throw new Error('recalculateMonthForUser: invalid year or month');

  const VALID_MODES = ['smart', 'force', 'readonly'];
  const { mode = 'smart', stopOnError = false, session = null, tenantId = null } = opts;

  if (!VALID_MODES.includes(mode)) throw new Error(`recalculateMonthForUser: invalid mode "${mode}"`);

  const userObjectId = new mongoose.Types.ObjectId(String(userId));

  // ✅ tenantId في الـ payroll lock check
  const locked = await isMonthPayrollLocked(userObjectId, year, month, tenantId);

  if (locked && mode === 'force')
    throw new Error(`recalculateMonthForUser: Payroll approved for ${year}/${month}. Use mode='readonly' to view locked data.`);

  // ✅ tenantId في الـ User.findById
  const userQuery = { _id: userObjectId };
  if (tenantId) userQuery.tenantId = tenantId;

  const user = await User.findOne(userQuery)
    .select('workingDaysNames employmentHistory createdAt')
    .lean();

  if (!user) throw new Error(`recalculateMonthForUser: user ${userId} not found`);

  const employmentPeriods = getEmploymentPeriods(user);
  const workingDaysNames  = Array.isArray(user.workingDaysNames) ? user.workingDaysNames : [];

  const today      = new Date(); today.setHours(0, 0, 0, 0);
  const monthStart = new Date(year, month - 1,  1,  0,  0,  0,   0);
  const monthEnd   = new Date(year, month,       0, 23, 59, 59, 999);

  const eligibleDays = [];
  const cursor       = new Date(monthStart);

  while (cursor <= monthEnd) {
    if (cursor <= today && isInsideEmployment(cursor, employmentPeriods)) {
      eligibleDays.push({ iso: toIsoDate(cursor), date: new Date(cursor), weekday: getWeekdayName(cursor), isWorkingDay: workingDaysNames.includes(getWeekdayName(cursor)) });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  // ✅ tenantId في الـ DailyAttendanceSummary.find
  const summaryQuery = { user: userObjectId, date: { $gte: monthStart, $lte: monthEnd } };
  if (tenantId) summaryQuery.tenantId = tenantId;

  const existingSummaries = await DailyAttendanceSummary.find(summaryQuery).lean().session(session);

  const summaryMap = {};
  existingSummaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });

  let daysToProcess = [];
  if (mode !== 'readonly' && !locked) {
    daysToProcess = eligibleDays.filter(({ iso }) => mode === 'force' ? true : needsSmartRecalc(summaryMap[iso]));
  }

  const errors = [];

  if (daysToProcess.length > 0) {
    console.log(`[recalculateMonthForUser] 🔄 user=${userId} | ${year}/${String(month).padStart(2,'0')} | mode=${mode} | processing ${daysToProcess.length} day(s)`);

    // ✅ tenantId ممرر لـ recalculateDayForUser
    const tasks = daysToProcess.map(({ date }) => async () => {
      await recalculateDayForUser(userObjectId, tenantId, date, session);
    });

    const settled = await runDaysSequentially(tasks);

    settled.forEach((result, i) => {
      if (result.status === 'rejected') {
        const err = result.reason;
        const iso = daysToProcess[i].iso;
        if (err?.message?.includes('Payroll approved')) { errors.push({ date: iso, error: 'PAYROLL_LOCKED', skipped: true }); return; }
        if (stopOnError) throw err;
        errors.push({ date: iso, error: err?.message || String(err) });
        console.error(`[recalculateMonthForUser] ❌ ${iso}`, err?.message);
      }
    });

    // ✅ tenantId في الـ fresh summaries query
    const freshSummaries = await DailyAttendanceSummary.find(summaryQuery).lean().session(session);
    freshSummaries.forEach(s => { summaryMap[toIsoDate(s.date)] = s; });
  }

  const days = eligibleDays.map(({ iso, weekday, isWorkingDay }) => {
    const summary  = summaryMap[iso];
    const dayError = errors.find(e => e.date === iso);
    if (!summary) {
      return { date: iso, weekday, isWorkingDay, decisionType: null, dayStatus: 'unprocessed', lateMinutes: 0, earlyLeaveMinutes: 0, transitDeductionMinutes: 0, earlyArrivalMinutes: 0, lateDepartureMinutes: 0, adminNotes: ['Not processed yet'], error: dayError?.error || null };
    }
    const row = summaryToRow(summary, iso, weekday, isWorkingDay);
    if (dayError) row.recalcError = dayError.error;
    return row;
  });

  days.sort((a, b) => b.date.localeCompare(a.date));

  return {
    userId: String(userId), year, month, mode,
    payrollLocked:      locked,
    recalculated:       daysToProcess.length > 0,
    processedDaysCount: daysToProcess.length,
    processedAt:        new Date(),
    errors:             errors.length ? errors : undefined,
    totals:             buildTotals(days),
    days,
  };
}

/* ============================================================
   🌍 recalculateMonthForAllUsers
   ✅ tenantId — بيحصر العملية في شركة واحدة بس
============================================================ */
async function recalculateMonthForAllUsers(year, month, opts = {}) {
  const { mode = 'smart', stopOnError = false, tenantId = null } = opts;

  year  = Number(year);
  month = Number(month);

  if (!Number.isInteger(year)  || year  < 2000 || year  > 2100 ||
      !Number.isInteger(month) || month < 1    || month > 12)
    throw new Error('recalculateMonthForAllUsers: invalid year or month');

  // ✅ tenantId في الـ User.find — بنجيب users الشركة دي بس
  const userQuery = { isActive: true, currentEmploymentStatus: 'active' };
  if (tenantId) userQuery.tenantId = tenantId;

  const users = await User.find(userQuery).select('_id').lean();

  if (!users.length) return { year, month, mode, totalUsers: 0, results: [], errors: [] };

  console.log(`[recalculateMonthForAllUsers] 🚀 mode=${mode} | ${year}/${String(month).padStart(2,'0')} | users: ${users.length}`);

  const results = [];
  const errors  = [];

  for (let i = 0; i < users.length; i += MAX_PARALLEL_USERS) {
    const batch = users.slice(i, i + MAX_PARALLEL_USERS);

    const settled = await Promise.allSettled(
      // ✅ tenantId ممرر في الـ opts
      batch.map(u => recalculateMonthForUser(u._id, year, month, { mode, tenantId }))
    );

    settled.forEach((result, idx) => {
      const uid = String(batch[idx]._id);
      if (result.status === 'fulfilled') {
        const r = result.value;
        results.push({ userId: uid, mode: r.mode, processedDaysCount: r.processedDaysCount, payrollLocked: r.payrollLocked, totals: r.totals, hasErrors: !!(r.errors?.length) });
      } else {
        const err = result.reason;
        if (stopOnError) throw err;
        errors.push({ userId: uid, error: err?.message || String(err) });
        console.error(`[recalculateMonthForAllUsers] ❌ user ${uid}`, err?.message);
      }
    });
  }

  console.log(`[recalculateMonthForAllUsers] ✅ Done | success=${results.length} errors=${errors.length}`);

  return {
    year, month, mode, totalUsers: users.length,
    successCount: results.length,
    errorCount:   errors.length,
    processedAt:  new Date(),
    results,
    errors:       errors.length ? errors : undefined,
  };
}

module.exports = { recalculateMonthForUser, recalculateMonthForAllUsers };