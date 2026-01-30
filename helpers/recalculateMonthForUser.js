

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

const mongoose = require('mongoose');
const User = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

/* ------------------------------------------------------
   Helpers
------------------------------------------------------ */

/**
 * ISO date: YYYY-MM-DD (stable – no timezone shift)
 */
function toIsoDate(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Weekday name: Sunday, Monday, ...
 */
function getWeekdayName(date) {
  return date.toLocaleDateString('en-US', { weekday: 'long' });
}

/* ------------------------------------------------------
   Employment Helpers (SOURCE OF TRUTH)
------------------------------------------------------ */

function getEmploymentPeriods(user) {
  if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
    return user.employmentHistory
      .filter(h => h.startDate)
      .map(h => ({
        start: new Date(h.startDate),
        end: h.endDate ? new Date(h.endDate) : null,
        status: h.status || 'active'
      }));
  }

  // fallback للموظفين القدام
  return [{
    start: new Date(user.createdAt),
    end: null,
    status: 'active'
  }];
}

function isInsideEmployment(date, periods) {
  const ts = date.getTime();

  return periods.some(p => {
    const startTs = new Date(p.start).setHours(0, 0, 0, 0);
    const endTs = p.end
      ? new Date(p.end).setHours(0, 0, 0, 0)
      : Infinity;

    return (
      p.status === 'active' &&
      ts >= startTs &&
      ts <= endTs
    );
  });
}

/* ------------------------------------------------------
   Main Function
------------------------------------------------------ */

async function recalculateMonthForUser(userId, year, month) {
  if (!userId || !year || !month) {
    throw new Error('userId, year, and month are required');
  }

  year = Number(year);
  month = Number(month);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    throw new Error('Invalid year or month');
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);

  /* --------------------------------------------------
     1️⃣ Load user
  -------------------------------------------------- */
  const user = await User.findById(userObjectId)
    .select('workingDaysNames employmentHistory createdAt')
    .lean();

  if (!user) {
    throw new Error('User not found');
  }

  const employmentPeriods = getEmploymentPeriods(user);

  const workingDaysNames = Array.isArray(user.workingDaysNames)
    ? user.workingDaysNames
    : [];

  /* --------------------------------------------------
     2️⃣ Month boundaries
  -------------------------------------------------- */
  const monthStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);

  /* --------------------------------------------------
     3️⃣ Load DailyAttendanceSummary (SOURCE OF TRUTH)
  -------------------------------------------------- */
  const summaries = await DailyAttendanceSummary.find({
    user: userObjectId,
    date: { $gte: monthStart, $lte: monthEnd }
  }).lean();

  const summaryMap = {};
  summaries.forEach(s => {
    summaryMap[toIsoDate(s.date)] = s;
  });

  /* --------------------------------------------------
     4️⃣ Iterate full month timeline
  -------------------------------------------------- */
  const days = [];

  let workingDays = 0;
  let paidLeaveDays = 0;
  let unpaidLeaveDays = 0;
  let absentDays = 0;
  let holidayDays = 0;
  let invalidDays = 0;

  let totalLateMinutes = 0;
  let totalEarlyLeaveMinutes = 0;
  let totalTransitDeductionMinutes = 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cursor = new Date(monthStart);

  while (cursor <= monthEnd) {

    // ⛔ مستقبل
    if (cursor > today) {
      cursor.setDate(cursor.getDate() + 1);
      continue;
    }

    // ⛔ خارج فترة التعيين
    if (!isInsideEmployment(cursor, employmentPeriods)) {
      cursor.setDate(cursor.getDate() + 1);
      continue;
    }

    const iso = toIsoDate(cursor);
    const weekday = getWeekdayName(cursor);
    const isWorkingDay = workingDaysNames.includes(weekday);

    const summary = summaryMap[iso];

    if (summary) {

      if (summary.allInvalid) {
        invalidDays++;
      }

      days.push({
        date: iso,
        weekday,
        dayStatus: summary.dayStatus,
        isWorkingDay: summary.isWorkingDay,
        branchesVisited: summary.branchesVisited || [],
        firstCheckInTime: summary.firstCheckInTime || null,
        lastCheckOutTime: summary.lastCheckOutTime || null,
        lateMinutes: summary.totalLateMinutes || 0,
        earlyLeaveMinutes: summary.totalEarlyLeaveMinutes || 0,
        transitDeductionMinutes: summary.totalTransitDeductionMinutes || 0,
        earlyArrivalMinutes: summary.earlyArrivalMinutes || 0,
        lateDepartureMinutes: summary.lateDepartureMinutes || 0,
        adminNotes: summary.adminNotes || [],
        attendancePolicy: summary.attendancePolicySnapshot || null
      });

      // switch (summary.dayStatus) {
      //   case 'working':
      //     workingDays++;
      //     break;
      //   case 'absent':
      //     absentDays++;
      //     break;
      //   case 'holiday':
      //     holidayDays++;
      //     break;
      //   case 'leave_paid':
      //     paidLeaveDays++;
      //     break;
      //   case 'leave_unpaid':
      //   case 'partial_leave':
      //     unpaidLeaveDays++;
      //     break;
      // }
switch (summary.decisionType) {
  case 'WORKING_DAY':
    workingDays++;
    break;

  case 'ABSENT_NO_PERMISSION':
    absentDays++;
    break;

  case 'LEAVE_PAID':
    paidLeaveDays++;
    break;

  case 'LEAVE_UNPAID':
    unpaidLeaveDays++;
    break;

  case 'NON_WORKING_DAY':
    if (summary.dayStatus === 'holiday') {
      holidayDays++;
    }
    break;
}

      totalLateMinutes += summary.totalLateMinutes || 0;
      totalEarlyLeaveMinutes += summary.totalEarlyLeaveMinutes || 0;
      totalTransitDeductionMinutes += summary.totalTransitDeductionMinutes || 0;

    } else {
      // يوم داخل فترة التعيين لكنه لم يُحسب بعد
      days.push({
        date: iso,
        weekday,
        dayStatus: 'unprocessed',
        isWorkingDay,
        lateMinutes: 0,
        earlyLeaveMinutes: 0,
        transitDeductionMinutes: 0,
        adminNotes: ['Not processed yet']
      });
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  days.sort((a, b) => b.date.localeCompare(a.date));

  /* --------------------------------------------------
     5️⃣ Final response
  -------------------------------------------------- */
  return {
    userId: String(userId),
    year,
    month,
    totals: {
      workingDays,
      paidLeaveDays,
      unpaidLeaveDays,
      absentDays,
      holidayDays,
      invalidDays,
      totalLateMinutes,
      totalEarlyLeaveMinutes,
      totalTransitDeductionMinutes
    },
    days
  };
}

module.exports = recalculateMonthForUser;
