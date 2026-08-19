// // helpers/recalculateDayForUser.js

// const mongoose = require('mongoose');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const Branch = require('../models/Branch');
// // لو حبيتي تضيفي إجازات / ليف بعدين
// const Leave = require('../models/leave.model');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// const GLOBAL_TRANSIT_DEFAULT =
//   Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);
// const isHoliday = require('../helpers/isHoliday');
// /**
//  * 🔄 recalculateDayForUser
//  *
//  * تعيد حساب:
//  * - التأخير Late
//  * - الانصراف المبكر Early Leave
//  * - التنقل بين الفروع Transit (gap + threshold + deduction)
//  *
//  * * ⛔ لا تغيّر:
//  * - invalidated في Attendance
//  *
//  * ✅ يحسب:
//  * - dayStatus النهائي لليوم (في DailyAttendanceSummary)

//  * ✅ الفانكشن دي هي "عقل" اليوم:
//  *   تُستخدم بعد أي تعديل أدمن على سجلات الحضور لليوم ده،
//  *   عشان كل الخصومات تبقى ماشية مع القواعد الجديدة.
//  *
//  * @param {String|mongoose.Types.ObjectId} userId
//  * @param {Date|String} date - اليوم اللي عايزين نعيد حسابه (أي فورمات مقبول للـ Date)
//  * @param {mongoose.ClientSession} [session] - اختياري، لو بتستدعيها جوه Transaction
//  *
//  * @returns {Promise<Object>} summary
//  */
// module.exports = async function recalculateDayForUser(userId, date, session = null) {
//   if (!userId) {
//     throw new Error('recalculateDayForUser: userId is required');
//   }

//   const targetDay = new Date(date);
//   if (isNaN(targetDay.getTime())) {
//     throw new Error('recalculateDayForUser: invalid date');
//   }

//   // ✅ نحدد بداية ونهاية اليوم (00:00 - 23:59)
//   const dayStart = new Date(targetDay);
//   dayStart.setHours(0, 0, 0, 0);

// const leave = await Leave.findOne({
//   user: userId,
//   date: dayStart,
//   status: 'approved'
// }).session(session);

  

//   // 🧑‍💼 نجيب بيانات المستخدم
//   const user = await User.findById(userId).session(session);
//   // if (!user) {
//   //   throw new Error('recalculateDayForUser: user not found');
//   // }
// if (!user) {
//   console.warn(
//     '[recalculateDayForUser] user not found',
//     userId?.toString()
//   );
//   return null;
// }



// // ===============================
// // 🛑 Employment Period Guard
// // ===============================
// const employmentPeriods = Array.isArray(user.employmentHistory) &&
//   user.employmentHistory.length
//   ? user.employmentHistory.map(p => ({
//       start: new Date(p.startDate),
//       end: p.endDate ? new Date(p.endDate) : null
//     }))
//   : [{
//       start: new Date(user.createdAt),
//       end: user.employmentEndedAt
//         ? new Date(user.employmentEndedAt)
//         : null
//     }];

// const isInsideEmployment = employmentPeriods.some(p =>
//   dayStart >= p.start && (!p.end || dayStart <= p.end)
// );

// if (!isInsideEmployment) {
//   // ❌ خارج فترة العمل → لا نحسب ولا نكتب summary
//   return null;
// }

//   // 🔤 اسم اليوم (Sunday, Monday, ...)
//   const weekdayName = dayStart.toLocaleString('en-US', { weekday: 'long' });

//   // 🗓️ هل اليوم ده من أيام العمل الفعلية؟
//   // لو مفيش workingDaysNames، نعتبر كل الأيام أيام عمل (ممكن تغيري القاعدة لو حابة)
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay = hasWorkingDaysList
//     ? user.workingDaysNames.includes(weekdayName)
//     : true;
// const holiday = await isHoliday(dayStart, user.branch);
// // const isEffectiveWorkingDay =
// //   isWorkingDay && !holiday;
//   const dayEnd = new Date(targetDay);
//   dayEnd.setHours(23, 59, 59, 999);
//   // 🧾 نجيب كل سجلات الحضور لليوم ده (سواء valid أو invalid)
//   const dayAttendances = await Attendance.find({
//     user: userId,
//     checkInTime: { $gte: dayStart, $lte: dayEnd }
//   })
//     .sort({ checkInTime: 1 }) // من الأقدم للأحدث
//     .session(session);

//     // =======================
// // 🟢 Step 2.1 – flags أساسية لليوم
// // =======================

// const hasCheckIn = dayAttendances.some(r => !!r.checkInTime);
// const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);

// const allInvalid =
//   dayAttendances.length > 0 &&
//   dayAttendances.every(r => r.invalidated === true);
// // =======================
// // 🏢 Branches visited (DISPLAY + INVALID FLAG)
// // =======================
// const branchesVisitedMap = new Map();

// dayAttendances.forEach(rec => {
//   if (!rec.branch) return;

//   const key = String(rec.branch);

//   if (!branchesVisitedMap.has(key)) {
//     branchesVisitedMap.set(key, {
//       branch: rec.branch,
//       hasInvalid: false
//     });
//   }

//   if (rec.invalidated === true) {
//     branchesVisitedMap.get(key).hasInvalid = true;
//   }
// });

// const branchDocsVisited = await Branch.find({
//   _id: { $in: [...branchesVisitedMap.keys()] }
// }).session(session);

// const branchesVisited = branchDocsVisited.map(b => ({
//   branch: b._id,
//   name: b.name,
//   hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false
// }));

// // =======================
// // 🎯 Summary base values
// // =======================
// let finalDayStatus = 'working';
// let totalLateMinutes = 0;
// let totalEarlyLeaveMinutes = 0;
// let totalTransitDeductionMinutes = 0;
// let earlyArrivalMinutes = 0;
// let lateDepartureMinutes = 0;

// let workingRecordsCount = 0;
// // let effectiveWorkingDay = isEffectiveWorkingDay;
// let effectiveWorkingDay = false;

// // if (!dayAttendances.length) {
 
// //   if (holiday) {
// //     finalDayStatus = 'holiday';
// //     effectiveWorkingDay = false;
// //   } else if (leave) {
// //     finalDayStatus = leave.type;
// //     effectiveWorkingDay = false;
// //   } else if (!isWorkingDay) {
// //     finalDayStatus = 'holiday'; // أو off لو عندك
// //     effectiveWorkingDay = false;
// //   } else {
// //     finalDayStatus = 'absent';
// //     effectiveWorkingDay = false;
// //   }

// // }
// // =======================


//   // لو مفيش حضور خالص → نرجع Summary بسيط، البايرول هو اللي يقرر Absence
//   // if (!dayAttendances.length) {
//   //   return {
//   //     userId: String(userId),
//   //     date: dayStart.toISOString().slice(0, 10),
//   //     isWorkingDay,
//   //     attendanceCount: 0,
//   //     workingRecordsCount: 0,
//   //     totalLateMinutes: 0,
//   //     totalEarlyLeaveMinutes: 0,
//   //     totalTransitDeductionMinutes: 0
//   //   };
//   // }
// // if (!dayAttendances.length) {
// //   let finalDayStatus = 'working';

// // if (holiday) finalDayStatus = 'holiday';
// // else if (!isWorkingDay) finalDayStatus = 'off';
// // // else if (validWorkingRecords.length === 0) finalDayStatus = 'absent';
// // else finalDayStatus = 'absent';
// //   const calculatedData = {
// //     user: userId,
// //     date: dayStart,
// //     isWorkingDay,
// //     isHoliday: !!holiday,
// //     effectiveWorkingDay: false,

// //     attendanceCount: 0,
// //     workingRecordsCount: 0,

// //     totalLateMinutes: 0,
// //     totalEarlyLeaveMinutes: 0,
// //     totalTransitDeductionMinutes: 0,

   
// //    dayStatus: finalDayStatus,
// //     // dayStatus: isWorkingDay ? 'absent' : 'off',
// //     updatedAt: new Date()
// // ,    

// //   };

// //   await DailyAttendanceSummary.updateOne(
// //     { user: userId, date: dayStart },
// //     { $set: calculatedData },
// //     { upsert: true, session }
// //   );

// //   return calculatedData;
// // }

//   // ✅ أول حاجة: نصفر كل حاجات اليوتيلتي في كل سجلات اليوم
//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0;
//     rec.earlyLeaveMinutes = 0;

//     rec.transitFromBranch = null;
//     rec.transitGapMinutes = 0;
//     rec.transitPaid = false;
//     rec.transitDeductionMinutes = 0;
//   }

//   // 🧮 نحدد السجلات "الصـالحة" للحسابات:
//   // - مش invalidated
//   // - فيها checkOutTime (اللي مالوش انصراف = مش محسوب في الخصومات)
//   const validWorkingRecords = dayAttendances.filter((a) => {
//     if (a.invalidated === true) return false;
//     if (!a.checkInTime || !a.checkOutTime) return false;
//     // نعتبر أي dayStatus مش "invalidated" ممكن يدخل في الحساب
//     // لو عاوزاه working بس:
//     // return a.dayStatus === 'working';
//     return true;
//   });

// // if (hasAnyValidWork) {
// //   finalDayStatus = 'working';
// //   effectiveWorkingDay = true;
// // }


// workingRecordsCount = validWorkingRecords.length;
// // if (!leave) {
// // if (!validWorkingRecords.length && dayAttendances.length) {
// //   finalDayStatus = isWorkingDay && !holiday ? 'absent' : 'off';
// //   effectiveWorkingDay = false;
// // }
// // if (
// //   validWorkingRecords.length === 0 &&
// //   dayAttendances.length > 0 &&
// //   isWorkingDay &&
// //   !holiday &&
// //   !leave
// // ) {
// //   finalDayStatus = 'absent';
// //   effectiveWorkingDay = false;
// // }

// // if (!isWorkingDay || holiday) {
// //   finalDayStatus = holiday ? 'holiday' : 'off';
// //   effectiveWorkingDay = false;
// // }}
// const hasAnyValidWork = validWorkingRecords.length > 0;

// // 🧠 FINAL dayStatus logic (SOURCE OF TRUTH)
// // =======================

// if (holiday) {
//   // عطلة رسمية
//   finalDayStatus = 'holiday';

// } else if (leave) {
//   // إجازة معتمدة
//   finalDayStatus = leave.type; // leave_paid | leave_unpaid | partial_leave

// } else if (!isWorkingDay && hasCheckIn) {
//   // حضر في يوم مش من دوامه
//   finalDayStatus = 'working';

// } else if (isWorkingDay && !hasAnyValidWork) {
//   // يوم عمل ومفيش حضور
//   finalDayStatus = 'absent';

// } else if (hasAnyValidWork) {
//   // حضر في يوم عمل
//   finalDayStatus = 'working';

// } else {
//   // fallback
//   finalDayStatus = 'holiday';
// }
// // =======================
// // // 🧠 تحديد حالة اليوم (وصف فقط)
// // // =======================
// // if (holiday) {
// //   finalDayStatus = 'holiday';
// // } else if (leave) {
// //   finalDayStatus = leave.type; // leave_paid | leave_unpaid | partial_leave
// // } else if (!hasAnyValidWork && dayAttendances.length > 0) {
// //   // يوم عمل مفروض، بس مفيش حضور صالح
// //   finalDayStatus = 'absent';
// // } else {
// //   // حضر (حتى لو حضر في عطلة)
// //   finalDayStatus = 'working';
// // }

// // =======================
// // 🧮 هل اليوم يدخل في الحسابات؟
// // =======================
// effectiveWorkingDay =
//   hasAnyValidWork &&
//   isWorkingDay &&
//   !holiday &&
//   !leave;


//   // 🕒 تجهيز حدود الشيفت (Start / End) مع دعم الشيفت الليلي
//   let shiftStart = null;
//   let shiftEnd = null;

//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);

//     shiftStart = new Date(dayStart);
//     shiftStart.setHours(sh || 0, sm || 0, 0, 0);

//     shiftEnd = new Date(dayStart);
//     shiftEnd.setHours(eh || 0, em || 0, 0, 0);

//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes = eh * 60 + (em || 0);

//     // ⏱️ لو شيفت ليلي (بين يومين)
//     if (user.isNightShift && endMinutes <= startMinutes) {
//       // نهاية الشيفت على اليوم اللي بعده
//       shiftEnd.setDate(shiftEnd.getDate() + 1);
//     }
//   }

//   // 🔁 نرتب السجلات الصالحة من جديد (تأكيد)
//   validWorkingRecords.sort((a, b) => {
//     return new Date(a.checkInTime) - new Date(b.checkInTime);
//   });

//   // 🕳️ هل في overlap فعلي مع الشيفت؟ (وليس فقط قبل بدايته)
//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true; // لو مفيش تعريف شيفت، نعتبره عامل
//     const inTime = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) <
//            Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);

//   // ========================
//   // 1️⃣ حساب التأخير Late
//   // ========================

//   // let totalLateMinutes = 0;
// if (!effectiveWorkingDay) {
//   // مفيش أي حسابات
// } else {

//   if (isEffectiveWorkingDay && shiftStart && shiftEnd && anyOverlapWithShift) {
//     const firstRec = validWorkingRecords[0];
//     const firstIn = new Date(firstRec.checkInTime);

//     if (firstIn > shiftStart) {
//       const diffMs = firstIn - shiftStart;
//       const diffMin = Math.floor(diffMs / 60000);
//       firstRec.lateMinutes = diffMin > 0 ? diffMin : 0;
//       totalLateMinutes = firstRec.lateMinutes;
//     }
//   }

//   // ==============================
//   // 2️⃣ حساب الانصراف المبكر Early
//   // ==============================

//   // let totalEarlyLeaveMinutes = 0;

//   if (isEffectiveWorkingDay && shiftStart && shiftEnd && anyOverlapWithShift) {
//     // نختار آخر سجل صالح بناءً على checkOutTime
//     const lastRec = validWorkingRecords.reduce((acc, cur) => {
//       if (!acc) return cur;
//       if (!cur.checkOutTime) return acc;
//       if (!acc.checkOutTime) return cur;
//       return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//     }, null);

//     if (lastRec && lastRec.checkOutTime) {
//       const outTime = new Date(lastRec.checkOutTime);

//       // لو انصرف قبل نهاية الشيفت بس بعد بدأه → نحسب Early
//       if (outTime > shiftStart && outTime < shiftEnd) {
//         const diffMs = shiftEnd - outTime;
//         const diffMin = Math.floor(diffMs / 60000);
//         lastRec.earlyLeaveMinutes = diffMin > 0 ? diffMin : 0;
//         totalEarlyLeaveMinutes = lastRec.earlyLeaveMinutes;
//       }
//     }
//   }
//  earlyArrivalMinutes = 0;
//  lateDepartureMinutes = 0;

// if (
//   effectiveWorkingDay &&
//   shiftStart &&
//   shiftEnd &&
//   validWorkingRecords.length
// ) {
//   const firstRec = validWorkingRecords[0];
//   const lastRec = validWorkingRecords[validWorkingRecords.length - 1];

//   // 🟢 حضر بدري
//   if (firstRec.checkInTime) {
//     const inTime = new Date(firstRec.checkInTime);
//     if (inTime < shiftStart) {
//       earlyArrivalMinutes = Math.floor(
//         (shiftStart - inTime) / 60000
//       );
//           firstRec.earlyArrivalMinutes = earlyArrivalMinutes;

//     }
//   }

//   // 🟢 انصرف متأخر
//   if (lastRec.checkOutTime) {
//     const outTime = new Date(lastRec.checkOutTime);
//     if (outTime > shiftEnd) {
//       lateDepartureMinutes = Math.floor(
//         (outTime - shiftEnd) / 60000
//       );
//           lastRec.lateDepartureMinutes = lateDepartureMinutes;

//     }
//   }
// }

//   // let totalTransitDeductionMinutes = 0;

//   // ===========================
//   // 3️⃣ حساب التنقل بين الفروع
//   // ===========================
  

// if (isEffectiveWorkingDay) {
//   // 🏬 نجيب بيانات الفروع المستخدمة مرة واحدة
//   const branchIds = [
//     ...new Set(
//       validWorkingRecords
//         .map((r) => (r.branch ? String(r.branch) : null))
//         .filter(Boolean)
//     )
//   ];

//   const branches = await Branch.find({ _id: { $in: branchIds } }).session(session);
//   const branchMap = new Map();
//   for (const b of branches) {
//     branchMap.set(String(b._id), b);
//   }

//   // helper: نجيب threshold للتنقل من الأولويات:
//   // 1) user.allowedTransitMinutes
//   // 2) prevBranch.transitThresholdMinutes
//   // 3) currentBranch.transitThresholdMinutes
//   // 4) GLOBAL_TRANSIT_DEFAULT (من الـ env)
//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit =
//       typeof userDoc.allowedTransitMinutes === 'number' &&
//       userDoc.allowedTransitMinutes >= 0
//         ? Number(userDoc.allowedTransitMinutes)
//         : null;

//     const prevBranchTransit =
//       prevBranchDoc &&
//       typeof prevBranchDoc.transitThresholdMinutes === 'number' &&
//       prevBranchDoc.transitThresholdMinutes != null
//         ? Number(prevBranchDoc.transitThresholdMinutes)
//         : null;

//     const currBranchTransit =
//       currBranchDoc &&
//       typeof currBranchDoc.transitThresholdMinutes === 'number' &&
//       currBranchDoc.transitThresholdMinutes != null
//         ? Number(currBranchDoc.transitThresholdMinutes)
//         : null;

//     return (
//       userTransit ??
//       prevBranchTransit ??
//       currBranchTransit ??
//       GLOBAL_TRANSIT_DEFAULT
//     );
//   }


//   // نحسب التنقل بين كل سجل صالح والسجل اللي بعده
//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];

//     // لو واحد منهم ملوش branch نطنّش
//     if (!prev.branch || !curr.branch) continue;

//     const prevOut = new Date(prev.checkOutTime);
//     const currIn = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;

//     // الفرق بالدقايق
//     const gapMinutes = Math.max(
//       0,
//       Math.floor((currIn.getTime() - prevOut.getTime()) / 60000)
//     );

//     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;

//     const threshold = getTransitThreshold(user, prevBranchDoc, currBranchDoc);

//     const isPaid = gapMinutes <= threshold;
//     const deductionMinutes = isPaid ? 0 : gapMinutes - threshold;

//     // ❗ حسب القاعدة: التنقل يتكتب على السجل اللاحق (curr)
//     curr.transitFromBranch = prev.branch;
//     curr.transitGapMinutes = gapMinutes;
//     curr.transitPaid = isPaid;
//     curr.transitDeductionMinutes = deductionMinutes;

//     totalTransitDeductionMinutes += deductionMinutes;
//   }
// }}const firstCheckInTime = hasCheckIn
//   ? dayAttendances
//       .filter(r => r.checkInTime)
//       .sort((a,b) => a.checkInTime - b.checkInTime)[0].checkInTime
//   : null;

// const lastCheckOutTime = hasCheckOut
//   ? dayAttendances
//       .filter(r => r.checkOutTime)
//       .sort((a,b) => b.checkOutTime - a.checkOutTime)[0].checkOutTime
//   : null;
// // if (allInvalid) {
// //   finalDayStatus = 'working';
// //   effectiveWorkingDay = false;
// // }
// if (allInvalid && finalDayStatus === 'working') {
//   effectiveWorkingDay = false;
// }
// let adminNote = null;
// if (!isWorkingDay && hasCheckIn) {
//   adminNote = 'Attended on non-working day – not counted';
// }
// if ((holiday || leave) && hasCheckIn) {
//   adminNote = 'Attended on holiday/leave – not counted in calculations';
// }

// if (allInvalid && hasCheckIn) {
//   adminNote = 'All attendance records invalidated by system/admin';
// }
// if (!isWorkingDay && hasCheckIn && allInvalid) {
//   adminNote = 'Attendance on non-working day (all records invalidated)';
// }

//   // ===========================
//   // 4️⃣ حفظ كل السجلات بعد التعديل
//   // ===========================

//   await Promise.all(dayAttendances.map((a) => a.save({ session })));
//   const firstValid = validWorkingRecords[0];
// const calculatedData = {
//   user: userId,
//   branch: firstValid?.branch || user.branch || null,
//   branchesVisited,
//   date: dayStart,
//   isWorkingDay,
//   isHoliday: !!holiday,
// effectiveWorkingDay: effectiveWorkingDay,
//  hasCheckIn,
//   hasCheckOut,

//   firstCheckInTime,
//   lastCheckOutTime,

//   attendanceCount: dayAttendances.length,
//   workingRecordsCount: validWorkingRecords.length,

//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//   lateDepartureMinutes,
// allInvalid,
//   dayStatus: finalDayStatus,
//   adminNote,
//   records: dayAttendances.map(r => r._id),
// // transits: transits.map(t => ({
// //   fromBranch: t.prevBranch?._id || null,
// //   toBranch: t.currBranch?._id || null,
// //   fromBranchName: t.prevBranch?.name || 'Unknown',
// //   toBranchName: t.currBranch?.name || 'Unknown',
// //   gapMinutes: t.gapMinutes || 0,
// //   deductionMinutes: t.deductionMinutes || 0
// // })),
//   updatedAt: new Date()
// };

// await DailyAttendanceSummary.updateOne(
//   { user: userId, date: dayStart },
//   { $set: calculatedData },
//   { upsert: true, session }
// );
// return calculatedData;
//   // ===========================
//   // 5️⃣ نرجّع Summary لليوم
//   // ===========================

//   // return {
//   //   userId: String(userId),
//   //   date: dayStart.toISOString().slice(0, 10),
//   //   isWorkingDay,
//   //   isHoliday: !!holiday,
//   //   attendanceCount: dayAttendances.length,
//   //   workingRecordsCount: validWorkingRecords.length,
//   //   effectiveWorkingDay: isEffectiveWorkingDay,
//   //   totalLateMinutes,
//   //   totalEarlyLeaveMinutes,
//   //   totalTransitDeductionMinutes
//   //   // ممكن تزودي هنا أي معلومات محتاجة تعرضيها في الواجهة:
//   //   // e.g. hasOverlapWithShift: anyOverlapWithShift
//   // };
// };

//////////////=============================================

//1
// const mongoose = require('mongoose');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const Branch = require('../models/Branch');
// const Leave = require('../models/leave.model');
// const PayrollRun = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const getEffectiveAttendancePolicy =
//   require('../helpers/getEffectiveAttendancePolicy');
// const isHoliday = require('../helpers/isHoliday');

// const GLOBAL_TRANSIT_DEFAULT =
//   Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// // ===============================
// // Payroll lock guard
// // ===============================
// async function isPayrollLocked(userId, date) {
//   const year = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();

//   return !!run;
// }

// // ===============================
// // MAIN
// // ===============================
// module.exports = async function recalculateDayForUser(
//   userId,
//   date,
//   session = null
// ) {
//   if (!userId) throw new Error('userId is required');

//   const targetDay = new Date(date);
//   if (isNaN(targetDay)) throw new Error('invalid date');

//   const dayStart = new Date(targetDay);
//   dayStart.setHours(0, 0, 0, 0);

//   // 🔒 Payroll lock
//   if (!session && (await isPayrollLocked(userId, dayStart))) {
//     throw new Error('Payroll approved for this period');
//   }

//   // ⏭️ Future day
//   const today = new Date();
//   today.setHours(0, 0, 0, 0);
//   if (dayStart > today) return { skipped: true, reason: 'future_day' };

//   // ===============================
//   // Load user
//   // ===============================
//   const user = await User.findById(userId).session(session);
//   if (!user) return null;

//   // ===============================
//   // Employment guard
//   // ===============================
//   const employmentPeriods = Array.isArray(user.employmentHistory) &&
//     user.employmentHistory.length
//     ? user.employmentHistory.map(p => ({
//         start: new Date(p.startDate),
//         end: p.endDate ? new Date(p.endDate) : null,
//         status: p.status
//       }))
//     : [{
//         start: new Date(user.createdAt),
//         end: user.employmentEndedAt
//           ? new Date(user.employmentEndedAt)
//           : null,
//         status: 'active'
//       }];

//   const dayTs = dayStart.getTime();
//   const insideEmployment = employmentPeriods.some(p => {
//     const start = new Date(p.start).setHours(0,0,0,0);
//     const end = p.end ? new Date(p.end).setHours(0,0,0,0) : Infinity;
//     return p.status === 'active' && dayTs >= start && dayTs <= end;
//   });

//   if (!insideEmployment && !session) return { skipped: true };

//   // ===============================
//   // Leave + existing summary
//   // ===============================
//   const approvedLeave = await Leave.findOne({
//     user: userId,
//     status: 'approved',
//     startDate: { $lte: dayStart },
//     endDate: { $gte: dayStart }
//   }).session(session);

//   const existingSummary = await DailyAttendanceSummary.findOne({
//     user: userId,
//     date: dayStart
//   }).session(session);

//   const adminOverride = existingSummary?.adminOverride || null;

//   // leave locks day unless admin override
//   if (approvedLeave && !adminOverride?.applied) {
//     return { skipped: true, reason: 'approved_leave_day_locked' };
//   }

//   // ===============================
//   // Working day / holiday
//   // ===============================
//   const weekdayName = dayStart.toLocaleString('en-US', { weekday: 'long' });
//   const isWorkingDay = Array.isArray(user.workingDaysNames) &&
//     user.workingDaysNames.length
//     ? user.workingDaysNames.includes(weekdayName)
//     : true;

//   const holiday = await isHoliday(dayStart, user.branch);

//   // ===============================
//   // Attendance records
//   // ===============================
//   const dayEnd = new Date(dayStart);
//   dayEnd.setHours(23, 59, 59, 999);

//   const attendances = await Attendance.find({
//     user: userId,
//     checkInTime: { $gte: dayStart, $lte: dayEnd }
//   })
//     .sort({ checkInTime: 1 })
//     .session(session);

//   const hasCheckIn = attendances.some(r => r.checkInTime);
//   const hasCheckOut = attendances.some(r => r.checkOutTime);

//   const allInvalid =
//     attendances.length > 0 &&
//     attendances.every(r => r.invalidated === true);

//   // reset utilities
//   for (const r of attendances) {
//     r.lateMinutes = 0;
//     r.earlyLeaveMinutes = 0;
//     r.transitFromBranch = null;
//     r.transitGapMinutes = 0;
//     r.transitPaid = false;
//     r.transitDeductionMinutes = 0;
//   }

//   const validRecords = attendances.filter(r =>
//     !r.invalidated && r.checkInTime && r.checkOutTime
//   );

//   // ===============================
//   // Attendance policy
//   // ===============================
//   const policy = await getEffectiveAttendancePolicy({
//     userId,
//     role: user.role,
//     branchId: validRecords[0]?.branch || user.branch,
//     date: dayStart
//   });

//   // ===============================
//   // FINAL DECISION (SOURCE OF TRUTH)
//   // ===============================
//   let decisionType = null;
//   let dayStatus = null;

//   if (adminOverride?.applied) {
//     if (adminOverride.decision === 'count_as_working') {
//       decisionType = 'WORKING_DAY';
//       dayStatus = 'working';
//     } else if (adminOverride.decision === 'force_absent') {
//       decisionType = 'ABSENT_NO_PERMISSION';
//       dayStatus = 'absent';
//     }
//   }

//   if (!decisionType) {
//     if (holiday || !isWorkingDay) {
//       decisionType = 'NON_WORKING_DAY';
//       dayStatus = holiday ? 'holiday' : 'non_working_day';
//     } else if (approvedLeave) {
//       decisionType =
//         approvedLeave.leaveType === 'unpaid'
//           ? 'LEAVE_UNPAID'
//           : 'LEAVE_PAID';
//       dayStatus =
//         approvedLeave.leaveType === 'unpaid'
//           ? 'leave_unpaid'
//           : 'leave_paid';
//     } else if (validRecords.length === 0 || (allInvalid && hasCheckIn)) {
//       decisionType = 'ABSENT_NO_PERMISSION';
//       dayStatus = 'absent';
//     } else {
//       decisionType = 'WORKING_DAY';
//       dayStatus = 'working';
//     }
//   }

//   // مشتق – لا يُعدل يدويًا
//   const effectiveWorkingDay =
//     decisionType === 'WORKING_DAY' ||
//     decisionType === 'ABSENT_NO_PERMISSION';

//   // ===============================
//   // Calculations (ONLY if working)
//   // ===============================
//   let totalLateMinutes = 0;
//   let totalEarlyLeaveMinutes = 0;
//   let totalTransitDeductionMinutes = 0;
//   let earlyArrivalMinutes = 0;
//   let lateDepartureMinutes = 0;
//   let transits = [];

//   if (decisionType === 'WORKING_DAY' && validRecords.length) {
//     // shift
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);

//     const shiftStart = new Date(dayStart);
//     shiftStart.setHours(sh, sm || 0, 0, 0);

//     const shiftEnd = new Date(dayStart);
//     shiftEnd.setHours(eh, em || 0, 0, 0);

//     if (user.isNightShift && (eh * 60 + em) <= (sh * 60 + sm)) {
//       shiftEnd.setDate(shiftEnd.getDate() + 1);
//     }

//     // late
//     const first = validRecords[0];
//     if (new Date(first.checkInTime) > shiftStart) {
//       const raw =
//         Math.floor((new Date(first.checkInTime) - shiftStart) / 60000);
//       const grace = policy.grace?.lateMinutes || 0;
//       totalLateMinutes = Math.max(raw - grace, 0);
//       first.lateMinutes = totalLateMinutes;
//     }

//     // early leave
//     const last = validRecords[validRecords.length - 1];
//     if (new Date(last.checkOutTime) < shiftEnd) {
//       const raw =
//         Math.floor((shiftEnd - new Date(last.checkOutTime)) / 60000);
//       const grace = policy.grace?.earlyLeaveMinutes || 0;
//       totalEarlyLeaveMinutes = Math.max(raw - grace, 0);
//       last.earlyLeaveMinutes = totalEarlyLeaveMinutes;
//     }

//     // transit
//     const branchIds = [...new Set(validRecords.map(r => String(r.branch)))];
//     const branches = await Branch.find({ _id: { $in: branchIds } }).session(session);
//     const branchMap = new Map(branches.map(b => [String(b._id), b]));

//     for (let i = 1; i < validRecords.length; i++) {
//       const prev = validRecords[i - 1];
//       const curr = validRecords[i];
//       if (!prev.branch || !curr.branch) continue;

//       const gap = Math.max(
//         0,
//         Math.floor(
//           (new Date(curr.checkInTime) - new Date(prev.checkOutTime)) / 60000
//         )
//       );

//       const threshold =
//         user.allowedTransitMinutes ??
//         branchMap.get(String(prev.branch))?.transitThresholdMinutes ??
//         branchMap.get(String(curr.branch))?.transitThresholdMinutes ??
//         GLOBAL_TRANSIT_DEFAULT;

//       const deduction = gap > threshold ? gap - threshold : 0;

//       curr.transitFromBranch = prev.branch;
//       curr.transitGapMinutes = gap;
//       curr.transitPaid = gap <= threshold;
//       curr.transitDeductionMinutes = deduction;

//       totalTransitDeductionMinutes += deduction;
//       transits.push({ gap, threshold, deduction });
//     }
//   }

//   // ===============================
//   // Absence snapshot
//   // ===============================
//   let absenceSnapshot = null;
//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     const dailySalary = policy?.dailySalarySnapshot || 0;
//     const abs = policy.absence || {};
//     const deduction =
//       abs.deductSalary
//         ? abs.deductionType === 'percentage'
//           ? dailySalary * ((abs.percentage || 100) / 100)
//           : dailySalary * (abs.dayRate || 1)
//         : 0;

//     absenceSnapshot = {
//       type: 'absent',
//       reason: 'no_permission',
//       salaryDeducted: abs.deductSalary === true,
//       deductionAmount: deduction
//     };
//   }

//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = {
//       type: 'leave_unpaid',
//       reason: 'approved_unpaid_leave',
//       salaryDeducted: true,
//       deductionAmount: policy?.dailySalarySnapshot || 0
//     };
//   }

//   // ===============================
//   // Save
//   // ===============================
//   await Promise.all(attendances.map(a => a.save({ session })));

//   const summary = {
//     user: userId,
//     branch: validRecords[0]?.branch || user.branch || null,
//     date: dayStart,
//     decisionType,
//     dayStatus,
//     effectiveWorkingDay,
//     isWorkingDay,
//     isHoliday: !!holiday,
//     hasCheckIn,
//     hasCheckOut,
//     attendanceCount: attendances.length,
//     workingRecordsCount: validRecords.length,
//     totalLateMinutes,
//     totalEarlyLeaveMinutes,
//     totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//     lateDepartureMinutes,
//     absenceSnapshot,
//     records: attendances.map(r => r._id),
//     transits,
//     updatedAt: new Date()
//   };

//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart },
//     { $set: summary },
//     { upsert: true, session }
//   );

//   return summary;
// };
/////////////////////////////////////////////
//3
 
// const mongoose = require('mongoose');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const Branch = require('../models/Branch');
// const getEffectiveAttendancePolicy =
//   require('../helpers/getEffectiveAttendancePolicy');
// const Leave = require('../models/leave.model');
// const PayrollRun = require('../models/PayrollRun');

// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const normalizeDay = require('./normalizeDay');

// const GLOBAL_TRANSIT_DEFAULT =
//   Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);
// const isHoliday = require('../helpers/isHoliday');


// //helper
// async function isPayrollLocked(userId, date) {
//   const year  = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();

//   return !!run;
// }


// // ===============================
// /**
//  * 🔄 recalculateDayForUser
//  *
//  * تعيد حساب:
//  * - التأخير Late
//  * - الانصراف المبكر Early Leave
//  * - التنقل بين الفروع Transit (gap + threshold + deduction)
//  *
//  * * ⛔ لا تغيّر:
//  * - invalidated في Attendance
//  *
//  * ✅ يحسب:
//  * - dayStatus النهائي لليوم (في DailyAttendanceSummary)

//  * ✅ الفانكشن دي هي "عقل" اليوم:
//  *   تُستخدم بعد أي تعديل أدمن على سجلات الحضور لليوم ده،
//  *   عشان كل الخصومات تبقى ماشية مع القواعد الجديدة.
//  *
//  * @param {String|mongoose.Types.ObjectId} userId
//  * @param {Date|String} date - اليوم اللي عايزين نعيد حسابه (أي فورمات مقبول للـ Date)
//  * @param {mongoose.ClientSession} [session] - اختياري، لو بتستدعيها جوه Transaction
//  *
//  * @returns {Promise<Object>} summary
//  */
// /**
//  * decisionType = SOURCE OF TRUTH
//  * Payroll / UI / Analytics MUST rely on decisionType only
//  * dayStatus = UI label (derived)
//  * effectiveWorkingDay = UI / analytics flag ONLY
//  */

// // ⚠️ effectiveWorkingDay is a UI / Analytics flag
// // ⚠️ Payroll calculations MUST rely on decisionType only

// module.exports = async function recalculateDayForUser(userId, date, session = null) {
//   if (!userId) {
//     throw new Error('recalculateDayForUser: userId is required');
//   }

//   // const targetDay = new Date(date);
//   // if (isNaN(targetDay.getTime())) {
//   //   throw new Error('recalculateDayForUser: invalid date');
//   // }

//   // ✅ نحدد بداية ونهاية اليوم (00:00 - 23:59)
//   // const dayStart = new Date(targetDay);
//   const dayStart = normalizeDay(date);
//   // dayStart.setHours(0, 0, 0, 0);

// const locked = await isPayrollLocked(userId, dayStart);
// // if (!session && locked) {
// //   throw new Error('Payroll approved for this period. Recalculation is locked.');
// // }
// if (locked) {
//   throw new Error('Payroll approved for this period. Recalculation is locked.');
// }



//   const today = new Date();
// today.setHours(0, 0, 0, 0);

// if (dayStart > today) {
//   return {
//     skipped: true,
//     reason: 'future_day'
//   };
// }


//   // 🧑‍💼 نجيب بيانات المستخدم
//   const user = await User.findById(userId).session(session);
//   // if (!user) {
//   //   throw new Error('recalculateDayForUser: user not found');
//   // }
// if (!user) {
//   console.warn(
//     '[recalculateDayForUser] user not found',
//     userId?.toString()
//   );
//   return null;
// }

// const approvedLeave = await Leave.findOne({
//   user: userId,
//   status: 'approved',
//   startDate: { $lte: dayStart },
//   endDate: { $gte: dayStart }
// }).session(session);



// //Leave,Holiday,Absence كلهم مالهمش كلمة بعد قرار الأدمن
// const existingSummary = await DailyAttendanceSummary.findOne({
//   user: userId,
//   date: dayStart
// }).session(session);

// if (
//   existingSummary?.adminOverride?.applied &&
//   existingSummary.adminOverride.decision === 'keep_leave'
// ) {
//   return existingSummary;
// }


// // if (approvedLeave  && !existingSummary?.adminOverride?.applied) {
// //   return {
// //     skipped: true,
// //     reason: 'approved_leave_day_locked'
// //   };
// // }


// // ===============================
// // 🧑‍💼 Employment Period (SOURCE OF TRUTH)
// // ===============================

// function getEmploymentPeriods(user) {
//   // 🔹 موظفين جدد (عندهم employmentHistory)
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start: new Date(h.startDate),
//         end: h.endDate ? new Date(h.endDate) : null,
//         status: h.status
//       }));
//   }

//   // 🔹 موظفين قدام (fallback)
//   return [{
//     start: new Date(user.createdAt),
//     end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null,
//     status: 'active'
//   }];
// }


//     const employmentPeriods = getEmploymentPeriods(user);

// // const isInsideEmployment = employmentPeriods.some(p =>
// //   p.status === 'active' && dayStart >= p.start && (!p.end || dayStart <= p.end)
// // );

// const dayTs = dayStart.getTime();

// const isInsideEmployment = employmentPeriods.some(p => {
//   const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//   const endTs = p.end
//     ? new Date(p.end).setHours(0, 0, 0, 0)
//     : Infinity;

//   return (
//     p.status === 'active' &&
//     dayTs >= startTs &&
//     dayTs <= endTs
//   );
// });

// // ===============================
// // 🛑 Outside Employment Guard
// // ===============================
// // if (!isInsideEmployment && !session) {
// //   return { skipped: true };
// // }




//   // 🔤 اسم اليوم (Sunday, Monday, ...)
//   const weekdayName = dayStart.toLocaleString('en-US', { weekday: 'long' });

//   // 🗓️ هل اليوم ده من أيام العمل الفعلية؟
//   // لو مفيش workingDaysNames، نعتبر كل الأيام أيام عمل (ممكن تغيري القاعدة لو حابة)
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay = hasWorkingDaysList
//     ? user.workingDaysNames.includes(weekdayName)
//     : true;
// const holiday = await isHoliday(dayStart, user.branch);
// // const isEffectiveWorkingDay =
// //   isWorkingDay && !holiday;
//   // const dayEnd = new Date(targetDay);
//   const dayEnd = new Date(dayStart);

//   dayEnd.setHours(23, 59, 59, 999);
//   // 🧾 نجيب كل سجلات الحضور لليوم ده (سواء valid أو invalid)

 
// const dayAttendances = await Attendance.find({
//   user: userId,
//   $or: [
//     { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//     // { createdAt: { $gte: dayStart, $lte: dayEnd } }
//   ]
// })
// .sort({ checkInTime: 1 })
// .session(session);



//     // =======================
// // 🟢 Step 2.1 – flags أساسية لليوم
// // =======================

// const hasCheckIn = dayAttendances.some(r => !!r.checkInTime);
// const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);

// const allInvalid =
//   dayAttendances.length > 0 &&
//   dayAttendances.every(r => r.invalidated === true);
// // =======================
// // 🏢 Branches visited (DISPLAY + INVALID FLAG)
// // =======================
// const branchesVisitedMap = new Map();

// dayAttendances.forEach(rec => {
//   if (!rec.branch) return;

//   const key = String(rec.branch);

//   if (!branchesVisitedMap.has(key)) {
//     branchesVisitedMap.set(key, {
//       branch: rec.branch,
//       hasInvalid: false
//     });
//   }

//   if (rec.invalidated === true) {
//     branchesVisitedMap.get(key).hasInvalid = true;
//   }
// });

// const branchDocsVisited = await Branch.find({
//   _id: { $in: [...branchesVisitedMap.keys()] }
// }).session(session);

// const branchesVisited = branchDocsVisited.map(b => ({
//   branch: b._id,
//   name: b.name,
//   hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false
// }));

// // =======================
// // 🎯 Summary base values
// // =======================
// let finalDayStatus = 'working';
// let totalLateMinutes = 0;
// let totalEarlyLeaveMinutes = 0;
// let totalTransitDeductionMinutes = 0;
// let earlyArrivalMinutes = 0;
// let lateDepartureMinutes = 0;
// let absenceSnapshot = null;
// // let leaveDayStatus = null;
// let decisionType = null;



// let transits = [];
// let workingRecordsCount = 0;
// // let effectiveWorkingDay = isEffectiveWorkingDay;


// // effectiveWorkingDay = true هنا معناها:
// // اليوم داخل في الحسابات والخصومات، مش إن الموظف اشتغل

// let effectiveWorkingDay = false;
// // let effectiveWorkingDay = isWorkingDay && !holiday;
// // if (approvedLeave && !existingSummary?.adminOverride?.applied) {
// //   decisionType = approvedLeave.leaveType === 'unpaid'
// //     ? 'LEAVE_UNPAID'
// //     : 'LEAVE_PAID';

// //   finalDayStatus = approvedLeave.leaveType === 'unpaid'
// //     ? 'leave_unpaid'
// //     : 'leave_paid';

// //   effectiveWorkingDay = false;
// // }
// // =======================


//   // ✅ أول حاجة: نصفر كل حاجات اليوتيلتي في كل سجلات اليوم
//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0;
//     rec.earlyLeaveMinutes = 0;

//     rec.transitFromBranch = null;
//     rec.transitGapMinutes = 0;
//     rec.transitPaid = false;
//     rec.transitDeductionMinutes = 0;
//   }

//   // 🧮 نحدد السجلات "الصـالحة" للحسابات:
//   // - مش invalidated
//   // - فيها checkOutTime (اللي مالوش انصراف = مش محسوب في الخصومات)
//   const validWorkingRecords = dayAttendances.filter((a) => {
//     if (a.invalidated === true) return false;
//     if (!a.checkInTime || !a.checkOutTime) return false;
//     // نعتبر أي dayStatus مش "invalidated" ممكن يدخل في الحساب
//     // لو عاوزاه working بس:
//     // return a.dayStatus === 'working';
//     return true;
//   });



// workingRecordsCount = validWorkingRecords.length;
// const hasAnyValidWork = validWorkingRecords.length > 0;





// // if (leave) {
// //   if (leave.leaveType === 'unpaid') {
// //     leaveDayStatus = 'leave_unpaid';
// //   } else {
// //     // annual أو sick
// //     leaveDayStatus = 'leave_paid';
// //   }
// // }


// const attendedWhileNotWorking =
//   hasAnyValidWork &&
//   (
//     holiday ||
//     // leaveDayStatus ||
//     !isWorkingDay
//   );
// // if (finalDayStatus === 'leave_unpaid') {
// //   absenceSnapshot = {
// //   isAbsent: true,
// //   countedAsUnpaidLeave: true,
// //   salaryDeductionRule: {
// //     type: absence.deductionType || 'daily',
// //     value:
// //       absence.deductionType === 'percentage'
// //         ? (absence.percentage || 100)
// //         : (absence.dayRate || 1)
// //   }
// // };

// //   absenceSnapshot = {
// //     isAbsent: false,
// //     countedAsUnpaidLeave: true,
// //     salaryDeducted: true,
// //     deductionAmount: dailySalary * (attendancePolicy.absence?.dayRate || 1)
// //   };
// // }

// const firstValid = validWorkingRecords[0];
// const isMultiBranch =
//   Array.isArray(user.branches) && user.branches.length > 1;

// // 📜 Attendance Policy
// // =======================
// const attendancePolicy = await getEffectiveAttendancePolicy({
//   userId,
//   role: user.role,
//   // branchId: firstValid?.branch || user.branch,
//     branchId: isMultiBranch ? null : user.branch,

//   date: dayStart
// });


// // =======================
// // 🎯 FINAL DECISION (SOURCE OF TRUTH)
// // =======================

// // =======================
// // 🎯 FINAL DECISION (SOURCE OF TRUTH)
// // =======================

// // if (holiday || !isWorkingDay) {
// //   decisionType = 'NON_WORKING_DAY';
// //   finalDayStatus = holiday ? 'holiday' : 'non_working_day';
// //   effectiveWorkingDay = false;

// // } else if (approvedLeave) {
// //   if (approvedLeave.leaveType === 'unpaid') {
// //     decisionType = 'LEAVE_UNPAID';
// //     finalDayStatus = 'leave_unpaid';
// //   } else {
// //     decisionType = 'LEAVE_PAID';
// //     finalDayStatus = 'leave_paid';
// //   }
// //   effectiveWorkingDay = false;

// // =======================
// // 🎯 FINAL DECISION (SOURCE OF TRUTH)
// // =======================

// if (!isInsideEmployment) {
//   // الموظف مش شغال أصلًا في اليوم ده
//   decisionType = 'NO_DATA';
//   finalDayStatus = 'no_data';
//   effectiveWorkingDay = false;

// } else if (holiday) {
//   // 🔴 holiday يكسب أي leave
//   decisionType = 'NON_WORKING_DAY';
//   finalDayStatus = 'holiday';
//   effectiveWorkingDay = false;

// } else if (approvedLeave) {
//   // leave على يوم عمل فقط
//   decisionType =
//     approvedLeave.leaveType === 'unpaid'
//       ? 'LEAVE_UNPAID'
//       : 'LEAVE_PAID';

//   finalDayStatus =
//     approvedLeave.leaveType === 'unpaid'
//       ? 'leave_unpaid'
//       : 'leave_paid';

//   effectiveWorkingDay = false;

// } else if (!isWorkingDay) {
//   decisionType = 'NON_WORKING_DAY';
//   finalDayStatus = 'non_working_day';
//   effectiveWorkingDay = false;

// } else if (validWorkingRecords.length === 0) {
//   decisionType = 'ABSENT_NO_PERMISSION';
//   finalDayStatus = 'absent';
//   effectiveWorkingDay = true;

// } else {
//   decisionType = 'WORKING_DAY';
//   finalDayStatus = 'working';
//   effectiveWorkingDay = true;
// }

// //2
// // if (approvedLeave) {
// //   decisionType =
// //     approvedLeave.leaveType === 'unpaid'
// //       ? 'LEAVE_UNPAID'
// //       : 'LEAVE_PAID';

// //   finalDayStatus =
// //     approvedLeave.leaveType === 'unpaid'
// //       ? 'leave_unpaid'
// //       : 'leave_paid';

// //   effectiveWorkingDay = false;

// // } else if (holiday || !isWorkingDay) {
// //   decisionType = 'NON_WORKING_DAY';
// //   finalDayStatus = holiday ? 'holiday' : 'non_working_day';
// //   effectiveWorkingDay = false;

// // } else if (validWorkingRecords.length === 0) {
// //   // 🔥 الحالة المهمة جدًا
// //   decisionType = 'ABSENT_NO_PERMISSION';
// //   finalDayStatus = 'absent';
// //   effectiveWorkingDay = true;

// // } else {
// //   decisionType = 'WORKING_DAY';
// //   finalDayStatus = 'working';
// //   effectiveWorkingDay = true;
// // }



// // 🔴// ALL INVALID OVERRIDE
// if (
//   allInvalid &&
//   decisionType === 'WORKING_DAY' &&  !approvedLeave
// ) {
//   decisionType = 'ABSENT_NO_PERMISSION';
//   finalDayStatus = 'absent';
//   effectiveWorkingDay = true;
// }

// // ABSENCE SNAPSHOT

// absenceSnapshot = null;

// if (decisionType === 'ABSENT_NO_PERMISSION') {
//   // const absence = attendancePolicy.absence || {};
//   // const dailySalary = attendancePolicy?.dailySalarySnapshot || 0;

//   // let deductionAmount = 0;
//   // if (absence.deductSalary) {
//   //   if (absence.deductionType === 'percentage') {
//   //     deductionAmount = dailySalary * ((absence.percentage || 100) / 100);
//   //   } else {
//   //     deductionAmount = dailySalary * (absence.dayRate || 1);
//   //   }
//   // }

//   absenceSnapshot = {
//     type: 'absent',
//     reason: 'ABSENT_NO_PERMISSION',
//     //     salaryDeducted: attendancePolicy.absence?.deductSalary === true,
//     //      rule: attendancePolicy.absence?.deductSalary
//     // ? {
//     //     type: attendancePolicy.absence.deductionType || 'percentage',
//     //     value:
//     //       attendancePolicy.absence.deductionType === 'percentage'
//     //         ? (attendancePolicy.absence.percentage ?? 100)
//     //         : (attendancePolicy.absence.dayRate ?? 1)
//     //   }
//     // : null
//      deductSalary: attendancePolicy.absence?.deductSalary === true,
//   paid: attendancePolicy.absence?.paid === true,
//   dayRate: attendancePolicy.absence?.deductSalary
//     ? (attendancePolicy.absence.dayRate ?? 1)
//     : 0
//     // salaryDeducted: absence.deductSalary === true,
//     // deductionAmount
//   };
// }

// if (decisionType === 'LEAVE_UNPAID') {
//   // const dailySalary = attendancePolicy?.dailySalarySnapshot || 0;

//   absenceSnapshot = {
//     type: 'leave_unpaid',
//     reason: 'approved_unpaid_leave',
//      deductSalary: true,
//   paid: false,
//   dayRate: attendancePolicy.absence?.dayRate ?? 1
//     // salaryDeducted: true,
//   //    rule: {
//   //   type: 'daily',
//   //   value: attendancePolicy.absence?.dayRate ?? 1
//   // }
//     // deductionAmount: dailySalary
//   };
// }





// // if (finalDayStatus === 'leave_unpaid') {
// //   absenceSnapshot = {
// //     type: 'leave_unpaid',
// //         reason: 'approved_unpaid_leave',
// //     countedAsUnpaidLeave: true,
// //     salaryDeducted: true,
// //     rule: {
// //       type: 'daily',
// //       value: attendancePolicy.absence?.dayRate || 1
// //     }
// //   };
// // }
// // }

// if (
//     finalDayStatus === 'absent' &&
//     attendancePolicy.absence?.markDayAbsent
//   ) {
//     totalTransitDeductionMinutes = 0; // مفيش Transit
  
// } 
// // else if (hasAnyValidWork) {
// //   // حضر في يوم عمل
// //   finalDayStatus = 'working';

// // } else {
// //   // fallback
// //   finalDayStatus = 'holiday';
// // }

// // =======================
// // 🧮 هل اليوم يدخل في الحسابات؟
// // =======================

// // effectiveWorkingDay =
// //   hasAnyValidWork &&
// //   isWorkingDay &&
// //   !holiday ;
//   // &&
//   // !leave;
// // !leaveDayStatus;



// // =======================


//   // 🕒 تجهيز حدود الشيفت (Start / End) مع دعم الشيفت الليلي
//   let shiftStart = null;
//   let shiftEnd = null;

//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);

//     shiftStart = new Date(dayStart);
//     shiftStart.setHours(sh || 0, sm || 0, 0, 0);

//     shiftEnd = new Date(dayStart);
//     shiftEnd.setHours(eh || 0, em || 0, 0, 0);

//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes = eh * 60 + (em || 0);

//     // ⏱️ لو شيفت ليلي (بين يومين)
//     if (user.isNightShift && endMinutes <= startMinutes) {
//       // نهاية الشيفت على اليوم اللي بعده
//       shiftEnd.setDate(shiftEnd.getDate() + 1);
//     }
//   }

//   // 🔁 نرتب السجلات الصالحة من جديد (تأكيد)
//   validWorkingRecords.sort((a, b) => {
//     return new Date(a.checkInTime) - new Date(b.checkInTime);
//   });

//   // 🕳️ هل في overlap فعلي مع الشيفت؟ (وليس فقط قبل بدايته)
//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true; // لو مفيش تعريف شيفت، نعتبره عامل
//     const inTime = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) <
//            Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);

//   // ========================
//   // 1️⃣ حساب التأخير Late
//   // ========================

//   // let totalLateMinutes = 0;
// // if (!effectiveWorkingDay)
//   if (decisionType !== 'WORKING_DAY')
//   {
//   // مفيش أي حسابات
// } else {

//   if (
//     // effectiveWorkingDay  
//     decisionType == 'WORKING_DAY'&& shiftStart && shiftEnd && anyOverlapWithShift) {
//     const firstRec = validWorkingRecords[0];
//     const firstIn = new Date(firstRec.checkInTime);

//     if (firstIn > shiftStart) {
//   const rawLate = Math.floor((firstIn - shiftStart) / 60000);

//   const grace = attendancePolicy.grace?.lateMinutes || 0;
//   const effectiveLate = Math.max(rawLate - grace, 0);

//   firstRec.lateMinutes = effectiveLate;
//   totalLateMinutes = effectiveLate;

//   firstRec.metadata = {
//     ...(firstRec.metadata || {}),
//     attendancePolicy: {
//       graceApplied: grace,
//       rate: attendancePolicy.rates?.latePerMinute || 0
//     }
//   };
// }

//   }

//   // ==============================
//   // 2️⃣ حساب الانصراف المبكر Early
//   // ==============================

//   // let totalEarlyLeaveMinutes = 0;

//   if (
//     // effectiveWorkingDay 
//   decisionType == 'WORKING_DAY'
//     && shiftStart && shiftEnd && anyOverlapWithShift) {
//     // نختار آخر سجل صالح بناءً على checkOutTime
//     const lastRec = validWorkingRecords.reduce((acc, cur) => {
//       if (!acc) return cur;
//       if (!cur.checkOutTime) return acc;
//       if (!acc.checkOutTime) return cur;
//       return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//     }, null);

//     if (lastRec && lastRec.checkOutTime) {
//       const outTime = new Date(lastRec.checkOutTime);

//       // لو انصرف قبل نهاية الشيفت بس بعد بدأه → نحسب Early
    
//       if (outTime > shiftStart && outTime < shiftEnd) {
//   const rawEarly = Math.floor((shiftEnd - outTime) / 60000);

//   const grace = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//   const effectiveEarly = Math.max(rawEarly - grace, 0);

//   lastRec.earlyLeaveMinutes = effectiveEarly;
//   totalEarlyLeaveMinutes = effectiveEarly;

//   lastRec.metadata = {
//     ...(lastRec.metadata || {}),
//     attendancePolicy: {
//       graceApplied: grace,
//       rate: attendancePolicy.rates?.earlyLeavePerMinute || 0
//     }
//   };
// }

//     }
//   }
//  earlyArrivalMinutes = 0;
//  lateDepartureMinutes = 0;

// if (
//   // effectiveWorkingDay
//   // 
// decisionType == 'WORKING_DAY' &&
//   shiftStart &&
//   shiftEnd &&
//   validWorkingRecords.length
// ) {
//   const firstRec = validWorkingRecords[0];
//   const lastRec = validWorkingRecords[validWorkingRecords.length - 1];

//   // 🟢 حضر بدري
//   if (firstRec.checkInTime) {
//     const inTime = new Date(firstRec.checkInTime);
//     if (inTime < shiftStart) {
//       earlyArrivalMinutes = Math.floor(
//         (shiftStart - inTime) / 60000
//       );
//           firstRec.earlyArrivalMinutes = earlyArrivalMinutes;

//     }
//   }

//   // 🟢 انصرف متأخر
//   if (lastRec.checkOutTime) {
//     const outTime = new Date(lastRec.checkOutTime);
//     if (outTime > shiftEnd) {
//       lateDepartureMinutes = Math.floor(
//         (outTime - shiftEnd) / 60000
//       );
//           lastRec.lateDepartureMinutes = lateDepartureMinutes;

//     }
//   }
// }

//   // let totalTransitDeductionMinutes = 0;

//   // ===========================
//   // 3️⃣ حساب التنقل بين الفروع
//   // ===========================
  


// // if (
// //   // effectiveWorkingDay
// // decisionType == 'WORKING_DAY'


// //  ) {
//   // 🏬 نجيب بيانات الفروع المستخدمة مرة واحدة
//   const branchIds = [
//     ...new Set(
//       validWorkingRecords
//         .map((r) => (r.branch ? String(r.branch) : null))
//         .filter(Boolean)
//     )
//   ];

//   const branches = await Branch.find({ _id: { $in: branchIds } }).session(session);
//   const branchMap = new Map();
//   for (const b of branches) {
//     branchMap.set(String(b._id), b);
//   }

//   // helper: نجيب threshold للتنقل من الأولويات:
//   // 1) user.allowedTransitMinutes
//   // 2) prevBranch.transitThresholdMinutes
//   // 3) currentBranch.transitThresholdMinutes
//   // 4) GLOBAL_TRANSIT_DEFAULT (من الـ env)
//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit =
//       typeof userDoc.allowedTransitMinutes === 'number' &&
//       userDoc.allowedTransitMinutes > 0
//         ? Number(userDoc.allowedTransitMinutes)
//         : null;

//     const prevBranchTransit =
//       prevBranchDoc &&
//       typeof prevBranchDoc.transitThresholdMinutes === 'number' &&
//       prevBranchDoc.transitThresholdMinutes != null
//         ? Number(prevBranchDoc.transitThresholdMinutes)
//         : null;

//     const currBranchTransit =
//       currBranchDoc &&
//       typeof currBranchDoc.transitThresholdMinutes === 'number' &&
//       currBranchDoc.transitThresholdMinutes != null
//         ? Number(currBranchDoc.transitThresholdMinutes)
//         : null;

//     return (
//       userTransit ??
//       prevBranchTransit ??
//       currBranchTransit ??
//       GLOBAL_TRANSIT_DEFAULT
//     );
//   }


//   // نحسب التنقل بين كل سجل صالح والسجل اللي بعده
//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];

 

//     // لو واحد منهم ملوش branch نطنّش
//     if (!prev.branch || !curr.branch) continue;

//     const prevOut = new Date(prev.checkOutTime);
//     const currIn = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;

//     // الفرق بالدقايق
//     const gapMinutes = Math.max(
//       0,
//       Math.floor((currIn.getTime() - prevOut.getTime()) / 60000)
//     );

//     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;

//     const threshold = getTransitThreshold(user, prevBranchDoc, currBranchDoc);


//        const affectsPayroll =
//   decisionType === 'WORKING_DAY' &&
//   // !prev.invalidated &&
//   // !curr.invalidated &&
//   overlapsShift(prev) &&
//   overlapsShift(curr);


//     // const isPaid = gapMinutes <= threshold;
//     // const deductionMinutes = isPaid ? 0 : gapMinutes - threshold;
// const deductionMinutes = affectsPayroll
//   ? Math.max(0, gapMinutes - threshold)
//   : 0;
//     // ❗ حسب القاعدة: التنقل يتكتب على السجل اللاحق (curr)
//     curr.transitFromBranch = prev.branch;
//     curr.transitGapMinutes = gapMinutes;
//     // curr.transitPaid = isPaid;
//       curr.transitPaid = deductionMinutes === 0;

//     curr.transitDeductionMinutes = deductionMinutes;


//     transits.push({
//   fromBranch: prev.branch,
//   fromBranchName: prevBranchDoc?.name,
//   toBranch: curr.branch,
//   toBranchName: currBranchDoc?.name,
//   gapMinutes,
//   threshold,
//   deductionMinutes,
//   paid: deductionMinutes === 0,
//   affectsPayroll
// });

// //     transits.push({
// //   fromBranch: prev.branch,
// //   fromBranchName: prevBranchDoc?.name,
// //   toBranch: curr.branch,
// //   toBranchName: currBranchDoc?.name,
// //   gapMinutes,
// //   threshold,
// //   deductionMinutes,
// //   paid: isPaid
// // });
 
//     totalTransitDeductionMinutes += deductionMinutes;
//   }
// }

// // const firstCheckInTime = hasCheckIn
// //   ? dayAttendances
// //       .filter(r => r.checkInTime)
// //       .sort((a,b) => a.checkInTime - b.checkInTime)[0].checkInTime
// //   : null;

// // const lastCheckOutTime = hasCheckOut
// //   ? dayAttendances
// //       .filter(r => r.checkOutTime)
// //       .sort((a,b) => b.checkOutTime - a.checkOutTime)[0].checkOutTime
// //   : null;
// const firstCheckInTime =
//   validWorkingRecords.length > 0
//     ? validWorkingRecords
//         .map(r => new Date(r.checkInTime))
//         .sort((a, b) => a - b)[0]
//     : null;

// const lastCheckOutTime =
//   validWorkingRecords.length > 0
//     ? validWorkingRecords
//         .map(r => new Date(r.checkOutTime))
//         .sort((a, b) => b - a)[0]
//     : null;

// // if (allInvalid && finalDayStatus === 'working') {
// //   effectiveWorkingDay = false;
// // }


// const hasConflict =
//   (approvedLeave && hasAnyValidWork) ||
//   (finalDayStatus === 'absent' && hasCheckIn);

// let adminNote = null;

// if (allInvalid && hasCheckIn && !isWorkingDay) {
//   adminNote = 'Attendance on non-working day (all records invalidated)';

// } else if (allInvalid && hasCheckIn) {
//   adminNote = 'All attendance records invalidated by system/admin';

// // } else if ((holiday || leaveDayStatus) && hasCheckIn) {
// //   adminNote = 'Attended on holiday/leave – not counted in calculations';


// } else if (!isWorkingDay && hasCheckIn) {
//   adminNote = 'Attended on non-working day – not counted';
// }
// if (attendedWhileNotWorking) {
//   adminNote =
//     'Employee attended on a non-working day / leave. Attendance recorded for admin review.';
// }

// const adminNotes = [];

// if (adminNote) adminNotes.push(adminNote);

// if (decisionType === 'LEAVE_PAID')
//   adminNotes.push('Approved paid leave');

// if (decisionType === 'LEAVE_UNPAID')
//   adminNotes.push('Approved unpaid leave');


// if (holiday && approvedLeave) {
//   adminNotes.push(
//     'Leave approved on holiday (no balance or salary impact)'
//   );
// }

// console.log('🟡 CALC MINUTES', {
//   late: totalLateMinutes,
//   early: totalEarlyLeaveMinutes,
//   transit: totalTransitDeductionMinutes
// });


//   // ===========================
//   // 4️⃣ حفظ كل السجلات بعد التعديل
//   // ===========================

//   await Promise.all(dayAttendances.map((a) => a.save({ session })));
  

// const nonWorkingReason = holiday
//   ? 'HOLIDAY'
//   : (!isWorkingDay ? 'WEEKLY_OFF' : null);

// const calculatedData = {
//   user: userId,
//   branch: firstValid?.branch || user.branch || null,
//   decisionType,
// // nonWorkingReason: holiday ? 'HOLIDAY' : (!isWorkingDay ? 'WEEKLY_OFF' : null),
// nonWorkingReason:
//   decisionType === 'NON_WORKING_DAY'
//     ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF')
//     : null,

//   branchesVisited,
//   date: dayStart,
//   isWorkingDay,
//   isHoliday: !!holiday,
// effectiveWorkingDay: effectiveWorkingDay,
//  hasCheckIn,
//   hasCheckOut,

//   firstCheckInTime,
//   lastCheckOutTime,
// // payrollLocked: false,

//   attendanceCount: dayAttendances.length,
//   workingRecordsCount: validWorkingRecords.length,
// // attendancePolicySnapshot: {
// //   grace: attendancePolicy.grace,
// //   rates: attendancePolicy.rates,
// //   absence: attendancePolicy.absence,
// //     version: attendancePolicy.version,
// //     dailySalarySnapshot: attendancePolicy.dailySalarySnapshot

// // }
// attendancePolicySnapshot: {
//   grace: { ...attendancePolicy.grace },
//   rates: { ...attendancePolicy.rates },
//   absence: { ...attendancePolicy.absence },
//   version: attendancePolicy.version || 1,
 
//   policyId: attendancePolicy.policyId,
// scope: attendancePolicy.scope,

//   capturedAt: new Date()
// }

// ,
// absenceSnapshot
// ,
//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//   lateDepartureMinutes,
// allInvalid,
//   dayStatus: finalDayStatus,
//     attendedWhileNotWorking,
//   attendanceInfo: attendedWhileNotWorking
//     ? {
//         checkIn: firstCheckInTime,
//         checkOut: lastCheckOutTime,
// reason: holiday
//   ? 'holiday'
//   : nonWorkingReason === 'WEEKLY_OFF'
//     ? 'weekly_off'
//     : 'non_working_day'
//         // reason:
//         //   holiday
//         //     ? 'holiday'
//         //     : leaveDayStatus
//         //     ? 'leave'
//         //     : 'non_working_day'
//       }
//     : null,
// hasConflict,
// // adminNotes: adminNote ? [adminNote] : [],
// adminNotes: adminNotes
// ,
//   records: dayAttendances.map(r => r._id),
//  transits,
//   updatedAt: new Date()
// };
// console.log('🟢 SUMMARY SAVE', {
//   decisionType,
//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes
// });
// console.log(
//   '🧪 PAYROLL RATES SNAPSHOT',
//   calculatedData.attendancePolicySnapshot
// );


// await DailyAttendanceSummary.updateOne(
//   {
//     user: userId,
//     date: dayStart
//   },
//   {
//     $set: calculatedData
//   },
//   { upsert: true, session }
// );

// console.log('🟣 POLICY', {
//   date: dayStart.toISOString().slice(0,10),
//   rates: attendancePolicy.rates,
//   grace: attendancePolicy.grace
// });



// return calculatedData;
  
// };

///////////////////////////////////////////////


//2

// helpers/recalculateDayForUser.js

// const mongoose = require('mongoose');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const Branch = require('../models/Branch');
// const getEffectiveAttendancePolicy =
//   require('../helpers/getEffectiveAttendancePolicy');
// const Leave = require('../models/leave.model');
// const PayrollRun = require('../models/PayrollRun');

// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const normalizeDay = require('./normalizeDay');

// const GLOBAL_TRANSIT_DEFAULT =
//   Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);
// const isHoliday = require('../helpers/isHoliday');


// //helper
// async function isPayrollLocked(userId, date) {
//   const year  = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();

//   return !!run;
// }


// // ===============================
// /**
//  * 🔄 recalculateDayForUser
//  *
//  * تعيد حساب:
//  * - التأخير Late
//  * - الانصراف المبكر Early Leave
//  * - التنقل بين الفروع Transit (gap + threshold + deduction)
//  *
//  * * ⛔ لا تغيّر:
//  * - invalidated في Attendance
//  *
//  * ✅ يحسب:
//  * - dayStatus النهائي لليوم (في DailyAttendanceSummary)

//  * ✅ الفانكشن دي هي "عقل" اليوم:
//  *   تُستخدم بعد أي تعديل أدمن على سجلات الحضور لليوم ده،
//  *   عشان كل الخصومات تبقى ماشية مع القواعد الجديدة.
//  *
//  * @param {String|mongoose.Types.ObjectId} userId
//  * @param {Date|String} date - اليوم اللي عايزين نعيد حسابه (أي فورمات مقبول للـ Date)
//  * @param {mongoose.ClientSession} [session] - اختياري، لو بتستدعيها جوه Transaction
//  *
//  * @returns {Promise<Object>} summary
//  */
// /**
//  * decisionType = SOURCE OF TRUTH
//  * Payroll / UI / Analytics MUST rely on decisionType only
//  * dayStatus = UI label (derived)
//  * effectiveWorkingDay = UI / analytics flag ONLY
//  */

// // ⚠️ effectiveWorkingDay is a UI / Analytics flag
// // ⚠️ Payroll calculations MUST rely on decisionType only

// module.exports = async function recalculateDayForUser(userId, date, session = null,options = {}) {
//    const { dryRun = false } = options;
//   if (!userId) {
//     throw new Error('recalculateDayForUser: userId is required');
//   }

 

//   // ✅ نحدد بداية ونهاية اليوم (00:00 - 23:59)
  
//   const dayStart = normalizeDay(date);

// const locked = await isPayrollLocked(userId, dayStart);

// if (locked) {
//   throw new Error('Payroll approved for this period. Recalculation is locked.');
// }



//   const today = new Date();
// today.setHours(0, 0, 0, 0);

// if (dayStart > today) {
//   return {
//     skipped: true,
//     reason: 'future_day'
//   };
// }


//   // 🧑‍💼 نجيب بيانات المستخدم
//   const user = await User.findById(userId).session(session);

// if (!user) {
//   console.warn(
//     '[recalculateDayForUser] user not found',
//     userId?.toString()
//   );
//   return null;
// }

// const approvedLeave = await Leave.findOne({
//   user: userId,
//   status: 'approved',
//   startDate: { $lte: dayStart },
//   endDate: { $gte: dayStart }
// }).session(session);



// //Leave,Holiday,Absence كلهم مالهمش كلمة بعد قرار الأدمن
// const existingSummary = await DailyAttendanceSummary.findOne({
//   user: userId,
//   date: dayStart
// }).session(session);

// if (
//   existingSummary?.adminOverride?.applied &&
//   existingSummary.adminOverride.decision === 'keep_leave'
// ) {
//   return existingSummary;
// }





// // ===============================
// // 🧑‍💼 Employment Period (SOURCE OF TRUTH)
// // ===============================

// function getEmploymentPeriods(user) {
//   // 🔹 موظفين جدد (عندهم employmentHistory)
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start: new Date(h.startDate),
//         end: h.endDate ? new Date(h.endDate) : null,
//         status: h.status
//       }));
//   }

//   // 🔹 موظفين قدام (fallback)
//   return [{
//     start: new Date(user.createdAt),
//     end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null,
//     status: 'active'
//   }];
// }


//     const employmentPeriods = getEmploymentPeriods(user);



// const dayTs = dayStart.getTime();

// const isInsideEmployment = employmentPeriods.some(p => {
//   const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//   const endTs = p.end
//     ? new Date(p.end).setHours(0, 0, 0, 0)
//     : Infinity;

//   return (
//     p.status === 'active' &&
//     dayTs >= startTs &&
//     dayTs <= endTs
//   );
// });

// // ===============================
// // 🛑 Outside Employment Guard
// // ===============================


//   // 🔤 اسم اليوم (Sunday, Monday, ...)
//   const weekdayName = dayStart.toLocaleString('en-US', { weekday: 'long' });

//   // 🗓️ هل اليوم ده من أيام العمل الفعلية؟
//   // لو مفيش workingDaysNames، نعتبر كل الأيام أيام عمل (ممكن تغيري القاعدة لو حابة)
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;


//   const isWorkingDay = hasWorkingDaysList
//     ? user.workingDaysNames.includes(weekdayName)
//     : false;

// const holiday = await isHoliday(dayStart, user.branch);


// // ===============================
// // 🎯 EARLY DAY DECISION (SOURCE OF TRUTH)
// // ===============================

// let decisionType = null;
// let finalDayStatus = null;
// let effectiveWorkingDay = false;

// // 1️⃣ خارج فترة التعيين
// if (!isInsideEmployment) {
//   decisionType = 'NO_DATA';
//   finalDayStatus = 'no_data';
  
// }

// // 2️⃣ Holiday
// else if (holiday) {
//   decisionType = 'NON_WORKING_DAY';
//   finalDayStatus = 'holiday';
// }

// // 3️⃣ Weekly Off
// else if (!isWorkingDay) {
//   decisionType = 'NON_WORKING_DAY';
//   finalDayStatus = 'non_working_day';
// }

// // 4️⃣ Approved Leave
// else if (approvedLeave) {
//   decisionType =
//     approvedLeave.leaveType === 'unpaid'
//       ? 'LEAVE_UNPAID'
//       : 'LEAVE_PAID';

//   finalDayStatus =
//     approvedLeave.leaveType === 'unpaid'
//       ? 'leave_unpaid'
//       : 'leave_paid';
// }

// // 5️⃣ Working Day (مبدئيًا)
// else {
//   decisionType = 'WORKING_DAY';
//   finalDayStatus = 'working';
//   effectiveWorkingDay = true;
// }
//   // =======================
// // 🛑 HARD GUARD (FINAL)
// // =======================
// // 🛑 FINAL HARD EXIT
// // =======================
// if (decisionType === 'NON_WORKING_DAY' || decisionType === 'NO_DATA') {

//   const calculatedData = {
//     user: userId,
//     date: dayStart,
//     branch: user.branch || null,

//     decisionType,
//     dayStatus: finalDayStatus,

//     isWorkingDay,
//     isHoliday: !!holiday,
//     effectiveWorkingDay: false,

//     attendanceCount:  0,
//     workingRecordsCount: 0,

//     hasCheckIn: false,
//     hasCheckOut: false,

//     totalLateMinutes: 0,
//     totalEarlyLeaveMinutes: 0,
//     totalTransitDeductionMinutes: 0,
//     earlyArrivalMinutes: 0,
//     lateDepartureMinutes: 0,

//     absenceSnapshot: null,
//     attendancePolicySnapshot: null,

//     nonWorkingReason:
//       decisionType === 'NON_WORKING_DAY'
//         ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF')
//         : null,

//     records: [],
//     transits: [],
//     adminNotes: [],
//     updatedAt: new Date()
//   };

//   if (!dryRun) {
//     await DailyAttendanceSummary.updateOne(
//       { user: userId, date: dayStart },
//       { $set: calculatedData },
//       { upsert: true, session }
//     );
//   }

//   return calculatedData;
// }


// // =======================


// // const isEffectiveWorkingDay =
// //   isWorkingDay && !holiday;
//   // const dayEnd = new Date(targetDay);
//   const dayEnd = new Date(dayStart);

//   dayEnd.setHours(23, 59, 59, 999);
//   // 🧾 نجيب كل سجلات الحضور لليوم ده (سواء valid أو invalid)

 
// const dayAttendances = await Attendance.find({
//   user: userId,
//   $or: [
//     { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//     // { createdAt: { $gte: dayStart, $lte: dayEnd } }
//   ]
// })
// .sort({ checkInTime: 1 })
// .session(session);



//     // =======================
// // 🟢 Step 2.1 – flags أساسية لليوم
// // =======================

// const hasCheckIn = dayAttendances.some(r => !!r.checkInTime);
// const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);

// const allInvalid =
//   dayAttendances.length > 0 &&
//   dayAttendances.every(r => r.invalidated === true);
// // =======================
// // 🏢 Branches visited (DISPLAY + INVALID FLAG)
// // =======================
// const branchesVisitedMap = new Map();

// dayAttendances.forEach(rec => {
//   if (!rec.branch) return;

//   const key = String(rec.branch);

//   if (!branchesVisitedMap.has(key)) {
//     branchesVisitedMap.set(key, {
//       branch: rec.branch,
//       hasInvalid: false
//     });
//   }

//   if (rec.invalidated === true) {
//     branchesVisitedMap.get(key).hasInvalid = true;
//   }
// });

// const branchDocsVisited = await Branch.find({
//   _id: { $in: [...branchesVisitedMap.keys()] }
// }).session(session);

// const branchesVisited = branchDocsVisited.map(b => ({
//   branch: b._id,
//   name: b.name,
//   hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false
// }));

// // =======================
// // 🎯 Summary base values
// // =======================
// // let finalDayStatus = 'working';
// let totalLateMinutes = 0;
// let totalEarlyLeaveMinutes = 0;
// let totalTransitDeductionMinutes = 0;
// let earlyArrivalMinutes = 0;
// let lateDepartureMinutes = 0;
// let absenceSnapshot = null;



// let transits = [];
// let workingRecordsCount = 0;

// // =======================


//   // ✅ أول حاجة: نصفر كل حاجات اليوتيلتي في كل سجلات اليوم
//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0;
//     rec.earlyLeaveMinutes = 0;

//     rec.transitFromBranch = null;
//     rec.transitGapMinutes = 0;
//     rec.transitPaid = false;
//     rec.transitDeductionMinutes = 0;
//   }

//   // 🧮 نحدد السجلات "الصـالحة" للحسابات:
//   // - مش invalidated
//   // - فيها checkOutTime (اللي مالوش انصراف = مش محسوب في الخصومات)
//   const validWorkingRecords = dayAttendances.filter((a) => {
//     if (a.invalidated === true) return false;
//     if (!a.checkInTime || !a.checkOutTime) return false;
//     // نعتبر أي dayStatus مش "invalidated" ممكن يدخل في الحساب
//     // لو عاوزاه working بس:
//     // return a.dayStatus === 'working';
//     return true;
//   });



// workingRecordsCount = validWorkingRecords.length;
// const hasAnyValidWork = validWorkingRecords.length > 0;





// const attendedWhileNotWorking =
//   hasAnyValidWork &&
//   (
//     holiday ||
//     !isWorkingDay
//   );


// const firstValid = validWorkingRecords[0];
// const isMultiBranch =
//   Array.isArray(user.branches) && user.branches.length > 1;

// // 📜 Attendance Policy
// // =======================

// const attendancePolicy =
//   decisionType === 'WORKING_DAY'
//     ? await getEffectiveAttendancePolicy({
//         userId,
//         role: user.role,
//         branchId: isMultiBranch ? null : user.branch,
//         date: dayStart
//       })
//     : null;

// // // 🔴 
// if (
//   decisionType === 'WORKING_DAY' &&
//   isWorkingDay === true &&
//   validWorkingRecords.length === 0
// ) {
//   decisionType = 'ABSENT_NO_PERMISSION';
//   finalDayStatus = 'absent';
//   effectiveWorkingDay = true;
// }



// // 🔴// ALL INVALID OVERRIDE
// if (
//   decisionType === 'WORKING_DAY' &&
//   isWorkingDay === true &&
//   allInvalid
// ) {
//   decisionType = 'ABSENT_NO_PERMISSION';
//   finalDayStatus = 'absent';
//   effectiveWorkingDay = true;
// }



// // ABSENCE SNAPSHOT

// absenceSnapshot = null;

// if (decisionType === 'ABSENT_NO_PERMISSION'&&
//   attendancePolicy) {
  
//   absenceSnapshot = {
//     type: 'absent',
//     reason: 'ABSENT_NO_PERMISSION',
    
//      deductSalary: attendancePolicy.absence?.deductSalary === true,
//   paid: attendancePolicy.absence?.paid === true,
//   dayRate: attendancePolicy.absence?.deductSalary
//     ? (attendancePolicy.absence.dayRate ?? 1)
//     : 0
 
//   };
// }

// if (decisionType === 'LEAVE_UNPAID') {


//   absenceSnapshot = {
//     type: 'leave_unpaid',
//     reason: 'approved_unpaid_leave',
//      deductSalary: true,
//   paid: false,
//   dayRate: attendancePolicy.absence?.dayRate ?? 1
  
//   };
// }



// // =======================
// if (
//     finalDayStatus === 'absent' &&
//     attendancePolicy.absence?.markDayAbsent
//   ) {
//     totalTransitDeductionMinutes = 0; // مفيش Transit
  
// } 





// // =======================


//   // 🕒 تجهيز حدود الشيفت (Start / End) مع دعم الشيفت الليلي
//   let shiftStart = null;
//   let shiftEnd = null;

//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);

//     shiftStart = new Date(dayStart);
//     shiftStart.setHours(sh || 0, sm || 0, 0, 0);

//     shiftEnd = new Date(dayStart);
//     shiftEnd.setHours(eh || 0, em || 0, 0, 0);

//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes = eh * 60 + (em || 0);

//     // ⏱️ لو شيفت ليلي (بين يومين)
//     if (user.isNightShift && endMinutes <= startMinutes) {
//       // نهاية الشيفت على اليوم اللي بعده
//       shiftEnd.setDate(shiftEnd.getDate() + 1);
//     }
//   }

//   // 🔁 نرتب السجلات الصالحة من جديد (تأكيد)
//   validWorkingRecords.sort((a, b) => {
//     return new Date(a.checkInTime) - new Date(b.checkInTime);
//   });

//   // 🕳️ هل في overlap فعلي مع الشيفت؟ (وليس فقط قبل بدايته)
//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true; // لو مفيش تعريف شيفت، نعتبره عامل
//     const inTime = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) <
//            Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);

//   // ========================
//   // 1️⃣ حساب التأخير Late
//   // ========================

  
//   if (decisionType !== 'WORKING_DAY')
//   {
//   // مفيش أي حسابات
// } else {

//   if (
//     // effectiveWorkingDay  
//     decisionType == 'WORKING_DAY'&& shiftStart && shiftEnd && anyOverlapWithShift) {
//     const firstRec = validWorkingRecords[0];
//     const firstIn = new Date(firstRec.checkInTime);

//     if (firstIn > shiftStart) {
//   const rawLate = Math.floor((firstIn - shiftStart) / 60000);

//   const grace = attendancePolicy.grace?.lateMinutes || 0;
//   const effectiveLate = Math.max(rawLate - grace, 0);

//   firstRec.lateMinutes = effectiveLate;
//   totalLateMinutes = effectiveLate;

//   firstRec.metadata = {
//     ...(firstRec.metadata || {}),
//     attendancePolicy: {
//       graceApplied: grace,
//       rate: attendancePolicy.rates?.latePerMinute || 0
//     }
//   };
// }

//   }

//   // ==============================
//   // 2️⃣ حساب الانصراف المبكر Early
//   // ==============================

//   // let totalEarlyLeaveMinutes = 0;

//   if (
//     // effectiveWorkingDay 
//   decisionType == 'WORKING_DAY'
//     && shiftStart && shiftEnd && anyOverlapWithShift) {
//     // نختار آخر سجل صالح بناءً على checkOutTime
//     const lastRec = validWorkingRecords.reduce((acc, cur) => {
//       if (!acc) return cur;
//       if (!cur.checkOutTime) return acc;
//       if (!acc.checkOutTime) return cur;
//       return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//     }, null);

//     if (lastRec && lastRec.checkOutTime) {
//       const outTime = new Date(lastRec.checkOutTime);

//       // لو انصرف قبل نهاية الشيفت بس بعد بدأه → نحسب Early
    
//       if (outTime > shiftStart && outTime < shiftEnd) {
//   const rawEarly = Math.floor((shiftEnd - outTime) / 60000);

//   const grace = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//   const effectiveEarly = Math.max(rawEarly - grace, 0);

//   lastRec.earlyLeaveMinutes = effectiveEarly;
//   totalEarlyLeaveMinutes = effectiveEarly;

//   lastRec.metadata = {
//     ...(lastRec.metadata || {}),
//     attendancePolicy: {
//       graceApplied: grace,
//       rate: attendancePolicy.rates?.earlyLeavePerMinute || 0
//     }
//   };
// }

//     }
//   }
//  earlyArrivalMinutes = 0;
//  lateDepartureMinutes = 0;

// if (
//   // effectiveWorkingDay
//   // 
// decisionType == 'WORKING_DAY' &&
//   shiftStart &&
//   shiftEnd &&
//   validWorkingRecords.length
// ) {
//   const firstRec = validWorkingRecords[0];
//   const lastRec = validWorkingRecords[validWorkingRecords.length - 1];

//   // 🟢 حضر بدري
//   if (firstRec.checkInTime) {
//     const inTime = new Date(firstRec.checkInTime);
//     if (inTime < shiftStart) {
//       earlyArrivalMinutes = Math.floor(
//         (shiftStart - inTime) / 60000
//       );
//           firstRec.earlyArrivalMinutes = earlyArrivalMinutes;

//     }
//   }

//   // 🟢 انصرف متأخر
//   if (lastRec.checkOutTime) {
//     const outTime = new Date(lastRec.checkOutTime);
//     if (outTime > shiftEnd) {
//       lateDepartureMinutes = Math.floor(
//         (outTime - shiftEnd) / 60000
//       );
//           lastRec.lateDepartureMinutes = lateDepartureMinutes;

//     }
//   }
// }

//   // let totalTransitDeductionMinutes = 0;

//   // ===========================
//   // 3️⃣ حساب التنقل بين الفروع
//   // ===========================
  


// // if (
// //   // effectiveWorkingDay
// // decisionType == 'WORKING_DAY'


// //  ) {
//   // 🏬 نجيب بيانات الفروع المستخدمة مرة واحدة
//   const branchIds = [
//     ...new Set(
//       validWorkingRecords
//         .map((r) => (r.branch ? String(r.branch) : null))
//         .filter(Boolean)
//     )
//   ];

//   const branches = await Branch.find({ _id: { $in: branchIds } }).session(session);
//   const branchMap = new Map();
//   for (const b of branches) {
//     branchMap.set(String(b._id), b);
//   }

//   // helper: نجيب threshold للتنقل من الأولويات:
//   // 1) user.allowedTransitMinutes
//   // 2) prevBranch.transitThresholdMinutes
//   // 3) currentBranch.transitThresholdMinutes
//   // 4) GLOBAL_TRANSIT_DEFAULT (من الـ env)
//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit =
//       typeof userDoc.allowedTransitMinutes === 'number' &&
//       userDoc.allowedTransitMinutes > 0
//         ? Number(userDoc.allowedTransitMinutes)
//         : null;

//     const prevBranchTransit =
//       prevBranchDoc &&
//       typeof prevBranchDoc.transitThresholdMinutes === 'number' &&
//       prevBranchDoc.transitThresholdMinutes != null
//         ? Number(prevBranchDoc.transitThresholdMinutes)
//         : null;

//     const currBranchTransit =
//       currBranchDoc &&
//       typeof currBranchDoc.transitThresholdMinutes === 'number' &&
//       currBranchDoc.transitThresholdMinutes != null
//         ? Number(currBranchDoc.transitThresholdMinutes)
//         : null;

//     return (
//       userTransit ??
//       prevBranchTransit ??
//       currBranchTransit ??
//       GLOBAL_TRANSIT_DEFAULT
//     );
//   }


//   // نحسب التنقل بين كل سجل صالح والسجل اللي بعده
//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];

 

//     // لو واحد منهم ملوش branch نطنّش
//     if (!prev.branch || !curr.branch) continue;

//     const prevOut = new Date(prev.checkOutTime);
//     const currIn = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;

//     // الفرق بالدقايق
//     const gapMinutes = Math.max(
//       0,
//       Math.floor((currIn.getTime() - prevOut.getTime()) / 60000)
//     );

//     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;

//     const threshold = getTransitThreshold(user, prevBranchDoc, currBranchDoc);


//        const affectsPayroll =
//   decisionType === 'WORKING_DAY' &&
//   // !prev.invalidated &&
//   // !curr.invalidated &&
//   overlapsShift(prev) &&
//   overlapsShift(curr);


//     // const isPaid = gapMinutes <= threshold;
//     // const deductionMinutes = isPaid ? 0 : gapMinutes - threshold;
// const deductionMinutes = affectsPayroll
//   ? Math.max(0, gapMinutes - threshold)
//   : 0;
//     // ❗ حسب القاعدة: التنقل يتكتب على السجل اللاحق (curr)
//     curr.transitFromBranch = prev.branch;
//     curr.transitGapMinutes = gapMinutes;
//     // curr.transitPaid = isPaid;
//       curr.transitPaid = deductionMinutes === 0;

//     curr.transitDeductionMinutes = deductionMinutes;


//     transits.push({
//   fromBranch: prev.branch,
//   fromBranchName: prevBranchDoc?.name,
//   toBranch: curr.branch,
//   toBranchName: currBranchDoc?.name,
//   gapMinutes,
//   threshold,
//   deductionMinutes,
//   paid: deductionMinutes === 0,
//   affectsPayroll
// });

// //     transits.push({
// //   fromBranch: prev.branch,
// //   fromBranchName: prevBranchDoc?.name,
// //   toBranch: curr.branch,
// //   toBranchName: currBranchDoc?.name,
// //   gapMinutes,
// //   threshold,
// //   deductionMinutes,
// //   paid: isPaid
// // });
 
//     totalTransitDeductionMinutes += deductionMinutes;
//   }
// }


// const firstCheckInTime =
//   validWorkingRecords.length > 0
//     ? validWorkingRecords
//         .map(r => new Date(r.checkInTime))
//         .sort((a, b) => a - b)[0]
//     : null;

// const lastCheckOutTime =
//   validWorkingRecords.length > 0
//     ? validWorkingRecords
//         .map(r => new Date(r.checkOutTime))
//         .sort((a, b) => b - a)[0]
//     : null;




// const hasConflict =
//   (approvedLeave && hasAnyValidWork) ||
//   (finalDayStatus === 'absent' && hasCheckIn);

// let adminNote = null;

// if (allInvalid && hasCheckIn && !isWorkingDay) {
//   adminNote = 'Attendance on non-working day (all records invalidated)';

// } else if (allInvalid && hasCheckIn) {
//   adminNote = 'All attendance records invalidated by system/admin';



// } else if (!isWorkingDay && hasCheckIn) {
//   adminNote = 'Attended on non-working day – not counted';
// }
// if (attendedWhileNotWorking) {
//   adminNote =
//     'Employee attended on a non-working day / leave. Attendance recorded for admin review.';
// }

// const adminNotes = [];

// if (adminNote) adminNotes.push(adminNote);

// if (decisionType === 'LEAVE_PAID')
//   adminNotes.push('Approved paid leave');

// if (decisionType === 'LEAVE_UNPAID')
//   adminNotes.push('Approved unpaid leave');


// if (holiday && approvedLeave) {
//   adminNotes.push(
//     'Leave approved on holiday (no balance or salary impact)'
//   );
// }

// console.log('🟡 CALC MINUTES', {
//   late: totalLateMinutes,
//   early: totalEarlyLeaveMinutes,
//   transit: totalTransitDeductionMinutes
// });


//   // ===========================
//   // 4️⃣ حفظ كل السجلات بعد التعديل
//   // ===========================

//   // await Promise.all(dayAttendances.map((a) => a.save({ session })));
//   if (!dryRun) {
//   await Promise.all(dayAttendances.map(a => a.save({ session })));
// }


// const nonWorkingReason = holiday
//   ? 'HOLIDAY'
//   : (!isWorkingDay ? 'WEEKLY_OFF' : null);

// const calculatedData = {
//   user: userId,
//   branch: firstValid?.branch || user.branch || null,
//   decisionType,
// // nonWorkingReason: holiday ? 'HOLIDAY' : (!isWorkingDay ? 'WEEKLY_OFF' : null),
// nonWorkingReason:
//   decisionType === 'NON_WORKING_DAY'
//     ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF')
//     : null,

//   branchesVisited,
//   date: dayStart,
//   isWorkingDay,
//   isHoliday: !!holiday,
// effectiveWorkingDay: effectiveWorkingDay,
//  hasCheckIn,
//   hasCheckOut,

//   firstCheckInTime,
//   lastCheckOutTime,
// // payrollLocked: false,

//   attendanceCount: dayAttendances.length,
//   workingRecordsCount: validWorkingRecords.length,

// attendancePolicySnapshot: attendancePolicy
//     ? {
//   grace: { ...attendancePolicy.grace },
//   rates: { ...attendancePolicy.rates },
//   absence: { ...attendancePolicy.absence },
//   version: attendancePolicy.version || 1,
 
//   policyId: attendancePolicy.policyId,
// scope: attendancePolicy.scope,

//   capturedAt: new Date()
// }
// :null,


// absenceSnapshot
// ,
// nonWorkingReason,

//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//   lateDepartureMinutes,
// allInvalid,
//   dayStatus: finalDayStatus,
//     attendedWhileNotWorking,
//  attendanceInfo: attendedWhileNotWorking
//   ? {
//       checkIn: firstCheckInTime,
//       checkOut: lastCheckOutTime,
//       reason: nonWorkingReason?.toLowerCase()
//     }
//   : null,

// hasConflict,
// adminNotes: adminNotes
// ,
//   records: dayAttendances.map(r => r._id),
//  transits,
//   updatedAt: new Date()
// };
// console.log('🟢 SUMMARY SAVE', {
//   decisionType,
//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes
// });
// console.log(
//   '🧪 PAYROLL RATES SNAPSHOT',
//   calculatedData.attendancePolicySnapshot
// );


// // await DailyAttendanceSummary.updateOne(
// //   {
// //     user: userId,
// //     date: dayStart
// //   },
// //   {
// //     $set: calculatedData
// //   },
// //   { upsert: true, session }
// // );
// if (!dryRun) {
//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart },
//     { $set: calculatedData },
//     { upsert: true, session }
//   );
// }

// if (attendancePolicy) {
//   console.log('🟣 POLICY', {
//     date: dayStart.toISOString().slice(0,10),
//     rates: attendancePolicy.rates,
//     grace: attendancePolicy.grace
//   });
// }




// return calculatedData;
  
// };

//3^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^





// const mongoose = require('mongoose');
// const Attendance = require('../models/Attendance');
// const User = require('../models/User');
// const Branch = require('../models/Branch');
// const {
//   getEffectiveAttendancePolicy,
//   clearPolicyCache
// } = require('../helpers/getEffectiveAttendancePolicy');

// // const getEffectiveAttendancePolicy =
// //   require('../helpers/getEffectiveAttendancePolicy');
// const Leave = require('../models/leave.model');
// const PayrollRun = require('../models/PayrollRun');

// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const OvertimeEntry = require('../models/OvertimeEntry');
// const normalizeDay = require('./normalizeDay');


// const isHoliday = require('../helpers/isHoliday');


// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime = require('../helpers/overtimeBonus/isNightTime');

// const GLOBAL_TRANSIT_DEFAULT =
//   Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);
// //helper
// /* ==============================================
//    🔒 isPayrollLocked
// ============================================== */
// async function isPayrollLocked(userId, date) {
//   const year  = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const run = await PayrollRun.findOne({
//     user: userId,
//     'period.year': year,
//     'period.month': month,
//     status: 'approved'
//   }).lean();

//   return !!run;
// }

// /* ==============================================
//    👔 getEmploymentPeriods
// ============================================== */

// function getEmploymentPeriods(user) {
//   // 🔹 موظفين جدد (عندهم employmentHistory)
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start: new Date(h.startDate),
//         end: h.endDate ? new Date(h.endDate) : null,
//         status: h.status
//       }));
//   }

//   // 🔹 موظفين قدام (fallback)
//   return [{
//     start: new Date(user.createdAt),
//     end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null,
//     status: 'active'
//   }];
// }

// // ===============================
// /**
//  * 🔄 recalculateDayForUser
//  *
//  * تعيد حساب:
//  * - التأخير Late
//  * - الانصراف المبكر Early Leave
//  * - التنقل بين الفروع Transit (gap + threshold + deduction)
//  *
//  * * ⛔ لا تغيّر:
//  * - invalidated في Attendance
//  *
//  * ✅ يحسب:
//  * - dayStatus النهائي لليوم (في DailyAttendanceSummary)

//  * ✅ الفانكشن دي هي "عقل" اليوم:
//  *   تُستخدم بعد أي تعديل أدمن على سجلات الحضور لليوم ده،
//  *   عشان كل الخصومات تبقى ماشية مع القواعد الجديدة.
//  *
//  * @param {String|mongoose.Types.ObjectId} userId
//  * @param {Date|String} date - اليوم اللي عايزين نعيد حسابه (أي فورمات مقبول للـ Date)
//  * @param {mongoose.ClientSession} [session] - اختياري، لو بتستدعيها جوه Transaction
//  *
//  * @returns {Promise<Object>} summary
//  */
// /**
//  * decisionType = SOURCE OF TRUTH
//  * Payroll / UI / Analytics MUST rely on decisionType only
//  * dayStatus = UI label (derived)
//  * effectiveWorkingDay = UI / analytics flag ONLY
//  */

// // ⚠️ effectiveWorkingDay is a UI / Analytics flag
// // ⚠️ Payroll calculations MUST rely on decisionType only

// module.exports = async function recalculateDayForUser(userId, date, session = null) {
//   if (!userId) {
//     throw new Error('recalculateDayForUser: userId is required');
//   }

//   // const targetDay = new Date(date);
//   // if (isNaN(targetDay.getTime())) {
//   //   throw new Error('recalculateDayForUser: invalid date');
//   // }

//   // ✅ نحدد بداية ونهاية اليوم (00:00 - 23:59)
//   // const dayStart = new Date(targetDay);
  
//   const dayStart = normalizeDay(date);
//   // dayStart.setHours(0, 0, 0, 0);



//   // 🔒 Payroll Lock

// const locked = await isPayrollLocked(userId, dayStart);

// if (locked) {
//   throw new Error('Payroll approved for this period. Recalculation is locked.');
// }


// // ⛔ Future day
//   const today = new Date();
// today.setHours(0, 0, 0, 0);

// if (dayStart > today) {
//   return {
//     skipped: true,
//     reason: 'future_day'
//   };
// }


//   // 🧑‍💼 User نجيب بيانات المستخدم
//   // const user = await User.findById(userId).session(session);
 

//   //💼 User نجيب بيانات المستخدم-🏖️ Approved Leave-🔒 Admin Override: keep_leave
//   const [user, approvedLeave, existingSummary] = await Promise.all([
//   User.findById(userId).lean().session(session),

//   Leave.findOne({
//     user: userId,
//     status: 'approved',
//     startDate: { $lte: dayStart },
//     endDate: { $gte: dayStart }
//   }).lean().session(session),

//   DailyAttendanceSummary.findOne({
//     user: userId,
//     date: dayStart
//   }).lean().session(session)
// ]);


// if (!user) {
//   console.warn(
//     '[recalculateDayForUser] user not found',
//     userId?.toString()
//   );
//   return null;
// }
// // 🏖️ Approved Leave
// // const approvedLeave = await Leave.findOne({
// //   user: userId,
// //   status: 'approved',
// //   startDate: { $lte: dayStart },
// //   endDate: { $gte: dayStart }
// // }).session(session);


//   // 🔒 Admin Override: keep_leave

// //Leave,Holiday,Absence كلهم مالهمش كلمة بعد قرار الأدمن
// // const existingSummary = await DailyAttendanceSummary.findOne({
// //   user: userId,
// //   date: dayStart
// // }).session(session);

// if (
//   existingSummary?.adminOverride?.applied &&
//   existingSummary.adminOverride.decision === 'keep_leave'
// ) {
//   return existingSummary;
// }




// // ===============================
// // 🧑‍💼 Employment Period (SOURCE OF TRUTH)
// // ===============================



//   // ===============================
//   // 📅 Employment Period
//   // ===============================
//     const employmentPeriods = getEmploymentPeriods(user);

// const dayTs = dayStart.getTime();

// const isInsideEmployment = employmentPeriods.some(p => {
//   const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//   const endTs = p.end
//     ? new Date(p.end).setHours(0, 0, 0, 0)
//     : Infinity;

//   return (
//     p.status === 'active' &&
//     dayTs >= startTs &&
//     dayTs <= endTs
//   );
// });

// // ===============================
// // 🛑 Outside Employment Guard
// // ===============================
// // if (!isInsideEmployment && !session) {
// //   return { skipped: true };
// // }




//   // 🔤 اسم اليوم (Sunday, Monday, ...)
//   const weekdayName = dayStart.toLocaleString('en-US', { weekday: 'long' });

//   // 🗓️ هل اليوم ده من أيام العمل الفعلية؟
//   // لو مفيش workingDaysNames، نعتبر كل الأيام أيام عمل (ممكن تغيري القاعدة لو حابة)
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay = hasWorkingDaysList
//     ? user.workingDaysNames.includes(weekdayName)
//     : true;



// // ===============================
//   // 🏢 Branch
//   // ===============================
//     const isMultiBranch =
//   Array.isArray(user.branches) && user.branches.length > 1;

// // ✅ استخدم branches[0] لو برانش واحد
//     const effectiveBranchId = isMultiBranch 
//   ? null 
//   : (user.branches?.[0] || null);

// // const holiday = await isHoliday(dayStart, user.branch);


//  // ===============================
//   // 🎌 Holiday
//   // ===============================
// const holiday = await isHoliday(
//   dayStart, 
//   effectiveBranchId,  
//   userId              
// );
// // ===============================
//   // 📋 Attendance Records
//   // ===============================
//   const dayEnd = new Date(dayStart);

//   dayEnd.setHours(23, 59, 59, 999);
//   // 🧾 نجيب كل سجلات الحضور لليوم ده (سواء valid أو invalid)

 
// const dayAttendances = await Attendance.find({
//   user: userId,
//   $or: [
//     { checkInTime: { $gte: dayStart, $lte: dayEnd } },
  
//   ]
// })
// .sort({ checkInTime: 1 })
// .session(session);



//     // =======================
// // 🟢 Basic Flags/ Step 2.1 – flags أساسية لليوم
// // =======================

// const hasCheckIn = dayAttendances.some(r => !!r.checkInTime);
// const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);

// const allInvalid =
//   dayAttendances.length > 0 &&
//   dayAttendances.every(r => r.invalidated === true);
// // =======================
// // 🏢 Branches visited (DISPLAY + INVALID FLAG)
// // =======================
// const branchesVisitedMap = new Map();

// dayAttendances.forEach(rec => {
//   if (!rec.branch) return;

//   const key = String(rec.branch);

//   if (!branchesVisitedMap.has(key)) {
//     branchesVisitedMap.set(key, {
//       branch: rec.branch,
//       hasInvalid: false
//     });
//   }

//   if (rec.invalidated === true) {
//     branchesVisitedMap.get(key).hasInvalid = true;
//   }
// });

// const branchDocsVisited = await Branch.find({
//   _id: { $in: [...branchesVisitedMap.keys()] }
// }).session(session);

// const branchesVisited = branchDocsVisited.map(b => ({
//   branch: b._id,
//   name: b.name,
//   hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false
// }));

// // =======================
// // 🎯 Summary base values
// // =======================
// let finalDayStatus = 'working';
// let totalLateMinutes = 0;
// let totalEarlyLeaveMinutes = 0;
// let totalTransitDeductionMinutes = 0;
// let earlyArrivalMinutes = 0;
// let lateDepartureMinutes = 0;
// let absenceSnapshot = null;
// // let leaveDayStatus = null;
// let decisionType = null;



// let transits = [];
// let workingRecordsCount = 0;
// // let effectiveWorkingDay = isEffectiveWorkingDay;


// // effectiveWorkingDay = true هنا معناها:
// // اليوم داخل في الحسابات والخصومات، مش إن الموظف اشتغل

// let effectiveWorkingDay = false;

// // =======================

//   // 🕒Shift Boundaries/ تجهيز حدود الشيفت (Start / End) مع دعم الشيفت الليلي
//   let shiftStart = null;
//   let shiftEnd = null;

//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);

//     shiftStart = new Date(dayStart);
//     shiftStart.setHours(sh || 0, sm || 0, 0, 0);

//     shiftEnd = new Date(dayStart);
//     shiftEnd.setHours(eh || 0, em || 0, 0, 0);

//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes = eh * 60 + (em || 0);

//     // ⏱️ لو شيفت ليلي (بين يومين)
//     if (user.isNightShift && endMinutes <= startMinutes) {
//       // نهاية الشيفت على اليوم اللي بعده
//       shiftEnd.setDate(shiftEnd.getDate() + 1);
//     }
//   }



//    // ===============================
//   // 🕳️ Overlap with Shift
//   //  هل في overlap فعلي مع الشيفت؟ (وليس فقط قبل بدايته)
//     // ===============================
//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true; // لو مفيش تعريف شيفت، نعتبره عامل
//     const inTime = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) <
//            Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

// // ❗ Auto invalidate records completely outside shift
// for (const rec of dayAttendances) {
//   if (!rec.checkInTime || !rec.checkOutTime) continue;

//   if (!overlapsShift(rec)) {
//     // مهم: ما نكسرش قرار أدمن سابق
//     if (!rec.adminOverride?.applied) {
//       rec.invalidated = true;
//       rec.invalidReason = 'OUTSIDE_SHIFT';
//     }
//   }
// }



// //================================
// // ✅ Reset utility fields

//   // ✅ أول حاجة: نصفر كل حاجات اليوتيلتي في كل سجلات اليوم
//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0;
//     rec.earlyLeaveMinutes = 0;

//     rec.transitFromBranch = null;
//     rec.transitGapMinutes = 0;
//     rec.transitPaid = false;
//     rec.transitDeductionMinutes = 0;
//   }


//  // ===============================
//   // ✅ Valid Working Records
//   // ===============================
//   // 🧮 نحدد السجلات "الصـالحة" للحسابات:
//   // - مش invalidated
//   // - فيها checkOutTime (اللي مالوش انصراف = مش محسوب في الخصومات)
//   const validWorkingRecords = dayAttendances.filter((a) => {
//     if (a.invalidated === true) return false;
//     if (!a.checkInTime || !a.checkOutTime) return false;

//       // ❗ لازم يلمس الشيفت
//   if (shiftStart && shiftEnd) {
//     const inTime = new Date(a.checkInTime);
//     const outTime = new Date(a.checkOutTime);

//     const overlaps =
//       Math.max(inTime.getTime(), shiftStart.getTime()) <
//       Math.min(outTime.getTime(), shiftEnd.getTime());

//     if (!overlaps) return false;
//   }
//     return true;
//   });

//   // 🔁 نرتب السجلات الصالحة من جديد (تأكيد)
//   validWorkingRecords.sort((a, b) => {
//     return new Date(a.checkInTime) - new Date(b.checkInTime);
//   });


//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);


// workingRecordsCount = validWorkingRecords.length;
// const hasAnyValidWork = validWorkingRecords.length > 0;




// const attendedWhileNotWorking =
//   hasAnyValidWork &&
//   (
//     holiday ||
//     // leaveDayStatus ||
//     !isWorkingDay
//   );


// const firstValid = validWorkingRecords[0];
// // const isMultiBranch =
// //   Array.isArray(user.branches) && user.branches.length > 1;


// // ✅ استخدم branches[0] لو برانش واحد
// // const effectiveBranchId = isMultiBranch 
// //   ? null 
// //   : (user.branches?.[0] || null);

// // ✅ أضف Debug Log
// console.log('🔍 BRANCH CHECK:', {
//   userBranches: user.branches?.map(b => b.toString()),
//   isMultiBranch,
//   effectiveBranchId: effectiveBranchId?.toString()
// });
// // 📜 Attendance Policy
// // =======================
// const attendancePolicy = await getEffectiveAttendancePolicy({
//   userId,
//   role: user.role,
//     // branchId: isMultiBranch ? null : user.branch,
//   branchId: effectiveBranchId, 

//   date: dayStart
// });

//  // ===============================
//   // 🔑 Remote Permission
//   // ===============================
// const hasRemotePermission = user.remotePermissions?.some(p => {
//   if (p.revoked) return false;

//   const pDate = normalizeDay(p.date).getTime();
//   const day = dayStart.getTime();

//   const branchMatch =
//     !p.branchId ||
//     !effectiveBranchId ||
//     p.branchId.toString() === effectiveBranchId.toString();

//   return pDate === day && branchMatch;
// });

// // =======================
// // 🎯 FINAL DECISION (SOURCE OF TRUTH)
// // =======================

// if (!isInsideEmployment) {
//   // الموظف مش شغال أصلًا في اليوم ده
//   decisionType = 'NO_DATA';
//   finalDayStatus = 'no_data';
//   effectiveWorkingDay = false;

// } else if (holiday) {
//   // 🔴 holiday يكسب أي leave
//   decisionType = 'NON_WORKING_DAY';
//   finalDayStatus = 'holiday';
//   effectiveWorkingDay = false;

// } else if (!isWorkingDay) {
//   decisionType = 'NON_WORKING_DAY';
//   finalDayStatus = 'non_working_day';
//   effectiveWorkingDay = false;

// } else if (approvedLeave) {
//   // leave على يوم عمل فقط
//   decisionType =
//     approvedLeave.leaveType === 'unpaid'
//       ? 'LEAVE_UNPAID'
//       : 'LEAVE_PAID';

//   finalDayStatus =
//     approvedLeave.leaveType === 'unpaid'
//       ? 'leave_unpaid'
//       : 'leave_paid';

//   effectiveWorkingDay = false;



// } else if (validWorkingRecords.length === 0) {
//   decisionType = 'ABSENT_NO_PERMISSION';
//   finalDayStatus = 'absent';
//   effectiveWorkingDay = true;

// } else {
//   decisionType = 'WORKING_DAY';
//   finalDayStatus = 'working';
//   effectiveWorkingDay = true;
// }


// // workMode
// const workMode =
//   validWorkingRecords.some(r => r.workMode === 'REMOTE')
//     ? 'REMOTE'
//     : 'ONSITE';

// // 🔴 ALL INVALID OVERRIDE
// if (
//   allInvalid &&
//   decisionType === 'WORKING_DAY' &&  !approvedLeave
// ) {
//   decisionType = 'ABSENT_NO_PERMISSION';
//   finalDayStatus = 'absent';
//   effectiveWorkingDay = true;
// }

//  // ===============================
//   // 📸 Absence Snapshot
//   // ===============================

// absenceSnapshot = null;

// if (decisionType === 'ABSENT_NO_PERMISSION') {
//   // const absence = attendancePolicy.absence || {};
//   // const dailySalary = attendancePolicy?.dailySalarySnapshot || 0;

//   // let deductionAmount = 0;
//   // if (absence.deductSalary) {
//   //   if (absence.deductionType === 'percentage') {
//   //     deductionAmount = dailySalary * ((absence.percentage || 100) / 100);
//   //   } else {
//   //     deductionAmount = dailySalary * (absence.dayRate || 1);
//   //   }
//   // }

//   absenceSnapshot = {
//     type: 'absent',
//     reason: 'ABSENT_NO_PERMISSION',
//     //     salaryDeducted: attendancePolicy.absence?.deductSalary === true,
//     //      rule: attendancePolicy.absence?.deductSalary
//     // ? {
//     //     type: attendancePolicy.absence.deductionType || 'percentage',
//     //     value:
//     //       attendancePolicy.absence.deductionType === 'percentage'
//     //         ? (attendancePolicy.absence.percentage ?? 100)
//     //         : (attendancePolicy.absence.dayRate ?? 1)
//     //   }
//     // : null
//      deductSalary: attendancePolicy.absence?.deductSalary === true,
//   paid: attendancePolicy.absence?.paid === true,
//   dayRate: attendancePolicy.absence?.deductSalary
//     ? (attendancePolicy.absence.dayRate ?? 1)
//     : 0
//     // salaryDeducted: absence.deductSalary === true,
//     // deductionAmount
//   };
// }

// if (decisionType === 'LEAVE_UNPAID') {
//   // const dailySalary = attendancePolicy?.dailySalarySnapshot || 0;

//   absenceSnapshot = {
//     type: 'leave_unpaid',
//     reason: 'approved_unpaid_leave',
//      deductSalary: true,
//   paid: false,
//   dayRate: attendancePolicy.absence?.dayRate ?? 1
//     // salaryDeducted: true,
//   //    rule: {
//   //   type: 'daily',
//   //   value: attendancePolicy.absence?.dayRate ?? 1
//   // }
//     // deductionAmount: dailySalary
//   };
// }



// if (
//     finalDayStatus === 'absent' &&
//     attendancePolicy.absence?.markDayAbsent
//   ) {
//     totalTransitDeductionMinutes = 0; // مفيش Transit
  
// } 
// // else if (hasAnyValidWork) {
// //   // حضر في يوم عمل
// //   finalDayStatus = 'working';

// // } else {
// //   // fallback
// //   finalDayStatus = 'holiday';
// // }

// // =======================
// // 🧮 هل اليوم يدخل في الحسابات؟
// // =======================

// // effectiveWorkingDay =
// //   hasAnyValidWork &&
// //   isWorkingDay &&
// //   !holiday ;
//   // &&
//   // !leave;
// // !leaveDayStatus;




// // ===============================
//   // ⏱️ Late / Early / Transit Calc
//   // ===============================

//   // ========================
//   // 1️⃣ حساب التأخير Late
//   // ========================

//   // let totalLateMinutes = 0;
// // if (!effectiveWorkingDay)
//   if (decisionType !== 'WORKING_DAY')
//   {
//   // مفيش أي حسابات
// } else {

//   if (
//     // effectiveWorkingDay  
//     decisionType == 'WORKING_DAY'&& shiftStart && shiftEnd && anyOverlapWithShift) {
//     const firstRec = validWorkingRecords[0];
//     const firstIn = new Date(firstRec.checkInTime);

//     if (firstIn > shiftStart) {
//   const rawLate = Math.floor((firstIn - shiftStart) / 60000);

//   const grace = attendancePolicy.grace?.lateMinutes || 0;
//   const effectiveLate = Math.max(rawLate - grace, 0);

//   firstRec.lateMinutes = effectiveLate;
//   totalLateMinutes = effectiveLate;

//   firstRec.metadata = {
//     ...(firstRec.metadata || {}),
//     attendancePolicy: {
//       graceApplied: grace,
//       rate: attendancePolicy.rates?.latePerMinute || 0
//     }
//   };
// }

//   }

//   // ==============================
//   // 2️⃣ حساب الانصراف المبكر Early
//   // ==============================

//   // let totalEarlyLeaveMinutes = 0;

//   if (
//     // effectiveWorkingDay 
//   decisionType == 'WORKING_DAY'
//     && shiftStart && shiftEnd && anyOverlapWithShift) {
//     // نختار آخر سجل صالح بناءً على checkOutTime
//     const lastRec = validWorkingRecords.reduce((acc, cur) => {
//       if (!acc) return cur;
//       if (!cur.checkOutTime) return acc;
//       if (!acc.checkOutTime) return cur;
//       return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//     }, null);

//     if (lastRec && lastRec.checkOutTime) {
//       const outTime = new Date(lastRec.checkOutTime);

//       // لو انصرف قبل نهاية الشيفت بس بعد بدأه → نحسب Early
    
//       if (outTime > shiftStart && outTime < shiftEnd) {
//   const rawEarly = Math.floor((shiftEnd - outTime) / 60000);

//   const grace = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//   const effectiveEarly = Math.max(rawEarly - grace, 0);

//   lastRec.earlyLeaveMinutes = effectiveEarly;
//   totalEarlyLeaveMinutes = effectiveEarly;

//   lastRec.metadata = {
//     ...(lastRec.metadata || {}),
//     attendancePolicy: {
//       graceApplied: grace,
//       rate: attendancePolicy.rates?.earlyLeavePerMinute || 0
//     }
//   };
// }

//     }
//   }
//   // 3️⃣ Early Arrival & Late Departure (للـ OT)
//  earlyArrivalMinutes = 0;
//  lateDepartureMinutes = 0;

// if (
//   // effectiveWorkingDay
//   // 
// decisionType == 'WORKING_DAY' &&
//   shiftStart &&
//   shiftEnd &&
//   validWorkingRecords.length
// ) {
//   const firstRec = validWorkingRecords[0];
//   // const lastRec = validWorkingRecords[validWorkingRecords.length - 1];
// const lastRec = validWorkingRecords.reduce((acc, cur) => {
//   if (!acc) return cur;
//   return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
// }, null);

//   // 🟢 حضر بدري
//   if (firstRec.checkInTime) {
//     const inTime = new Date(firstRec.checkInTime);
//     if (inTime < shiftStart) {
//       earlyArrivalMinutes = Math.floor(
//         (shiftStart - inTime) / 60000
//       );
//           firstRec.earlyArrivalMinutes = earlyArrivalMinutes;

//     }
//   }

//   // 🟢 انصرف متأخر
//   if (lastRec.checkOutTime) {
//     const outTime = new Date(lastRec.checkOutTime);
//     if (outTime > shiftEnd) {
//       lateDepartureMinutes = Math.floor(
//         (outTime - shiftEnd) / 60000
//       );
//           lastRec.lateDepartureMinutes = lateDepartureMinutes;

//     }
//   }
// }

//   // let totalTransitDeductionMinutes = 0;

//   // ===========================
//   // 4️⃣ Transit حساب التنقل بين الفروع
//   // ===========================
  


// // if (
// //   // effectiveWorkingDay
// // decisionType == 'WORKING_DAY'


// //  ) {
//   // 🏬 نجيب بيانات الفروع المستخدمة مرة واحدة
//   const branchIds = [
//     ...new Set(
//       validWorkingRecords
//         .map((r) => (r.branch ? String(r.branch) : null))
//         .filter(Boolean)
//     )
//   ];

//   const branches = await Branch.find({ _id: { $in: branchIds } }).lean()
// .session(session);
//   const branchMap = new Map();
//   for (const b of branches) {
//     branchMap.set(String(b._id), b);
//   }

//   // helper: نجيب threshold للتنقل من الأولويات:
//   // 1) user.allowedTransitMinutes
//   // 2) prevBranch.transitThresholdMinutes
//   // 3) currentBranch.transitThresholdMinutes
//   // 4) GLOBAL_TRANSIT_DEFAULT (من الـ env)
//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit =
//       typeof userDoc.allowedTransitMinutes === 'number' &&
//       userDoc.allowedTransitMinutes > 0
//         ? Number(userDoc.allowedTransitMinutes)
//         : null;

//     const prevBranchTransit =
//       prevBranchDoc &&
//       typeof prevBranchDoc.transitThresholdMinutes === 'number' &&
//       prevBranchDoc.transitThresholdMinutes != null
//         ? Number(prevBranchDoc.transitThresholdMinutes)
//         : null;

//     const currBranchTransit =
//       currBranchDoc &&
//       typeof currBranchDoc.transitThresholdMinutes === 'number' &&
//       currBranchDoc.transitThresholdMinutes != null
//         ? Number(currBranchDoc.transitThresholdMinutes)
//         : null;

//     return (
//       userTransit ??
//       prevBranchTransit ??
//       currBranchTransit ??
//       GLOBAL_TRANSIT_DEFAULT
//     );
//   }


//   // نحسب التنقل بين كل سجل صالح والسجل اللي بعده
//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];

 

//     // لو واحد منهم ملوش branch نطنّش
//     if (!prev.branch || !curr.branch) continue;

//     const prevOut = new Date(prev.checkOutTime);
//     const currIn = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;

//     // الفرق بالدقايق
//     const gapMinutes = Math.max(
//       0,
//       Math.floor((currIn.getTime() - prevOut.getTime()) / 60000)
//     );

//     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;

//     const threshold = getTransitThreshold(user, prevBranchDoc, currBranchDoc);


//        const affectsPayroll =
//   decisionType === 'WORKING_DAY' &&
//   // !prev.invalidated &&
//   // !curr.invalidated &&
//   overlapsShift(prev) &&
//   overlapsShift(curr);


//     // const isPaid = gapMinutes <= threshold;
//     // const deductionMinutes = isPaid ? 0 : gapMinutes - threshold;
// const deductionMinutes = affectsPayroll
//   ? Math.max(0, gapMinutes - threshold)
//   : 0;
//     // ❗ حسب القاعدة: التنقل يتكتب على السجل اللاحق (curr)
//     curr.transitFromBranch = prev.branch;
//     curr.transitGapMinutes = gapMinutes;
//     // curr.transitPaid = isPaid;
//       curr.transitPaid = deductionMinutes === 0;

//     curr.transitDeductionMinutes = deductionMinutes;


//     transits.push({
//   fromBranch: prev.branch,
//   fromBranchName: prevBranchDoc?.name,
//   toBranch: curr.branch,
//   toBranchName: currBranchDoc?.name,
//   gapMinutes,
//   threshold,
//   deductionMinutes,
//   paid: deductionMinutes === 0,
//   affectsPayroll
// });

 
//     totalTransitDeductionMinutes += deductionMinutes;
//   }
// }

//   // ===============================
//   // ⏱️ First / Last Check
//   // ===============================

// // const firstCheckInTime = hasCheckIn
// //   ? dayAttendances
// //       .filter(r => r.checkInTime)
// //       .sort((a,b) => a.checkInTime - b.checkInTime)[0].checkInTime
// //   : null;

// // const lastCheckOutTime = hasCheckOut
// //   ? dayAttendances
// //       .filter(r => r.checkOutTime)
// //       .sort((a,b) => b.checkOutTime - a.checkOutTime)[0].checkOutTime
// //   : null;
// const firstCheckInTime =
//   validWorkingRecords.length > 0
//     ? validWorkingRecords
//         .map(r => new Date(r.checkInTime))
//         .sort((a, b) => a - b)[0]
//     : null;

// const lastCheckOutTime =
//   validWorkingRecords.length > 0
//     ? validWorkingRecords
//         .map(r => new Date(r.checkOutTime))
//         .sort((a, b) => b - a)[0]
//     : null;

// // if (allInvalid && finalDayStatus === 'working') {
// //   effectiveWorkingDay = false;
// // }

//   // ===============================
//   // 🗒️ Admin Notes
//   // ===============================
// const hasConflict =
//   (approvedLeave && hasAnyValidWork) ||
//   (finalDayStatus === 'absent' && hasCheckIn);

// let adminNote = null;

// if (allInvalid && hasCheckIn && !isWorkingDay) {
//   adminNote = 'Attendance on non-working day (all records invalidated)';

// } else if (allInvalid && hasCheckIn) {
//   adminNote = 'All attendance records invalidated by system/admin';

// // } else if ((holiday || leaveDayStatus) && hasCheckIn) {
// //   adminNote = 'Attended on holiday/leave – not counted in calculations';


// } else if (!isWorkingDay && hasCheckIn) {
//   adminNote = 'Attended on non-working day – not counted';
// }
// if (attendedWhileNotWorking) {
//   adminNote =
//     'Employee attended on a non-working day / leave. Attendance recorded for admin review.';
// }

// const adminNotes = [];

// if (adminNote) adminNotes.push(adminNote);

// if (decisionType === 'LEAVE_PAID')
//   adminNotes.push('Approved paid leave');

// if (decisionType === 'LEAVE_UNPAID')
//   adminNotes.push('Approved unpaid leave');


// if (holiday && approvedLeave) {
//   adminNotes.push(
//     'Leave approved on holiday (no balance or salary impact)'
//   );
// }

// console.log('🟡 CALC MINUTES', {
//   late: totalLateMinutes,
//   early: totalEarlyLeaveMinutes,
//   transit: totalTransitDeductionMinutes
// });


//   // ===========================
//   // 4️⃣ حفظ كل السجلات بعد التعديل
//   // ===========================

//   await Promise.all(dayAttendances.map((a) => a.save({ session })));
//     // ===============================
//   // 🧮 Hourly Salary (للـ OT)
//   // ===============================
//   const baseSalary      = Number(user.salary || 0);
//   const expectedDays    = Number(user.requiredWorkingDays || 22);
//   const workingHoursPerDay = (() => {
//     if (user.workStartTime && user.workEndTime) {
//       const [sh, sm] = user.workStartTime.split(':').map(Number);
//       const [eh, em] = user.workEndTime.split(':').map(Number);
//       let start = sh * 60 + (sm || 0);
//       let end   = eh * 60 + (em || 0);
//       if (user.isNightShift && end <= start) end += 1440;
//       return Math.max(0, (end - start) / 60);
//     }
//     return Number(user.workingHoursPerDay || 8);
//   })();

//   const dailySalary  = expectedDays > 0 ? baseSalary / expectedDays : 0;
//   const hourlySalary = workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

// // ===============================
// // ⏱️ OVERTIME CALCULATION
// // ===============================
// const overtimePolicy = await getEffectiveOvertimePolicy({
//   userId,
//   role:         user.role,
//   departmentId: user.department || null,
//   branchId:     effectiveBranchId,
//   date:         dayStart
// });

// if (overtimePolicy) {
//   const overtimeEntries = [];

//   // ------------------------------------------
//     // 🌅 BEFORE_SHIFT → earlyArrivalMinutes
//     // ------------------------------------------
//   const bsRule = overtimePolicy.rules?.beforeShift;
//   if (
//     bsRule?.enabled &&
//     decisionType === 'WORKING_DAY' &&
//     earlyArrivalMinutes >= (bsRule.minMinutes || 0)
//   ) {
//     const capped = bsRule.maxMinutes
//       ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes)
//       : earlyArrivalMinutes;

//     overtimeEntries.push({
//       type:             'BEFORE_SHIFT',
//       minutes:          earlyArrivalMinutes,
//       cappedMinutes:    capped,
//       rateType:         bsRule.rateType || 'multiplier',
//       multiplier:       bsRule.multiplier || 1.25,
//       fixedRatePerHour: bsRule.fixedRatePerHour || null
//     });
//   }

//     // ------------------------------------------
//     // 🌆🌙 AFTER_SHIFT → lateDepartureMinutes
//     // نهاري أو ليلي بناءً على وقت الانصراف الفعلي
//     // ------------------------------------------
//   if (
//     decisionType === 'WORKING_DAY' &&
//     lateDepartureMinutes > 0 &&
//     lastCheckOutTime
//   ) {
//     const isNight = isNightTime(lastCheckOutTime, overtimePolicy.nightShift);
//     const rule    = isNight
//       ? overtimePolicy.rules?.afterShiftNight
//       : overtimePolicy.rules?.afterShiftDay;

//     if (rule?.enabled && lateDepartureMinutes >= (rule.minMinutes || 0)) {
//       const capped = rule.maxMinutes
//         ? Math.min(lateDepartureMinutes, rule.maxMinutes)
//         : lateDepartureMinutes;

//       overtimeEntries.push({
//         type:             isNight ? 'AFTER_SHIFT_NIGHT' : 'AFTER_SHIFT_DAY',
//         minutes:          lateDepartureMinutes,
//         cappedMinutes:    capped,
//         rateType:         rule.rateType || 'multiplier',
//         multiplier:       rule.multiplier || 1.25,
//         fixedRatePerHour: rule.fixedRatePerHour || null
//       });
//     }
//   }

//    // ------------------------------------------
//     // 📅 WEEKLY_OFF / 🎌 HOLIDAY
//     // حضر في يوم مش يوم عمله
//     // ------------------------------------------
//   if (attendedWhileNotWorking && hasAnyValidWork && firstCheckInTime && lastCheckOutTime) {
//     const isHolidayDay = !!holiday;
//     const rule = isHolidayDay
//       ? overtimePolicy.rules?.holiday
//       : overtimePolicy.rules?.weeklyOff;

//     if (rule?.enabled) {
//       const workedMinutes = Math.floor(
//         (new Date(lastCheckOutTime) - new Date(firstCheckInTime)) / 60000
//       );
//       const capped = rule.maxHours
//         ? Math.min(workedMinutes, rule.maxHours * 60)
//         : workedMinutes;

//       overtimeEntries.push({
//         type:             isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF',
//         minutes:          workedMinutes,
//         cappedMinutes:    capped,
//         rateType:         rule.rateType || 'multiplier',
//         multiplier:       rule.multiplier || 2.0,
//         fixedRatePerHour: rule.fixedRatePerHour || null
//       });
//     }
//   }

//   // 💾 Save OvertimeEntries/ امسح الـ auto القديمة واحفظ الجديدة
//   await OvertimeEntry.deleteMany(
//     { user: userId, date: dayStart, source: 'auto' },
//     { session }
//   );

//   for (const entry of overtimeEntries) {
//     const amount = calcOvertimeAmount(entry, hourlySalary);
//     await OvertimeEntry.create([{
//       ...entry,
//       user:           userId,
//       date:           dayStart,
//       source:         'auto',
//       hourlySalary:   Number(hourlySalary.toFixed(4)),
//       amount,
//       status:         'approved',
//       policySnapshot: {
//         policyId:   overtimePolicy._id,
//         name:       overtimePolicy.name,
//         scope:      overtimePolicy.scope,
//         scopeId:    overtimePolicy.scopeId || null,
//         nightShift: overtimePolicy.nightShift,
//         capturedAt: new Date()
//       },
//       createdAt: new Date(),
//       updatedAt: new Date()
//     }], { session });
//    }

//   // 
//   console.log('🟠 OVERTIME ENTRIES SAVED', {
//     date:    dayStart.toISOString().slice(0, 10),
//     count:   overtimeEntries.length,
//     entries: overtimeEntries.map(e => ({
//       type:   e.type,
//       mins:   e.cappedMinutes,
//       amount: calcOvertimeAmount(e, hourlySalary)
//     }))
//   });

// }

// //
//  const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);


//   // ===============================
//   // 📦 calculatedData
//   // ===============================
// const nonWorkingReason = holiday
//   ? 'HOLIDAY'
//   : (!isWorkingDay ? 'WEEKLY_OFF' : null);

// const calculatedData = {
//   user: userId,
//   branch: firstValid?.branch || user.branch || null,
//   decisionType,
//    workMode, 
// // nonWorkingReason: holiday ? 'HOLIDAY' : (!isWorkingDay ? 'WEEKLY_OFF' : null),
// nonWorkingReason:
//   decisionType === 'NON_WORKING_DAY'
//     ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF')
//     : null,

//   branchesVisited,
//   date: dayStart,
//   isWorkingDay,
//   isHoliday: !!holiday,
// effectiveWorkingDay: effectiveWorkingDay,
//  hasCheckIn,
//   hasCheckOut,

//   firstCheckInTime,
//   lastCheckOutTime,
// // payrollLocked: false,

//   attendanceCount: dayAttendances.length,
//   workingRecordsCount: validWorkingRecords.length,
// // attendancePolicySnapshot: {
// //   grace: attendancePolicy.grace,
// //   rates: attendancePolicy.rates,
// //   absence: attendancePolicy.absence,
// //     version: attendancePolicy.version,
// //     dailySalarySnapshot: attendancePolicy.dailySalarySnapshot

// // }
// attendancePolicySnapshot: {
//   grace: { ...attendancePolicy.grace },
//   rates: { ...attendancePolicy.rates },
//   absence: { ...attendancePolicy.absence },
//   version: attendancePolicy.version || 1,
 
//   policyId: attendancePolicy.policyId,
// scope: attendancePolicy.scope,
// scopeId: attendancePolicy.scopeId || null,
//   role: attendancePolicy.role || null, 
//   capturedAt: new Date()
// }

// ,
// absenceSnapshot
// ,
//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//   lateDepartureMinutes,
// allInvalid,
// hasInvalidRecords: hasAnyInvalidRecord,
//   dayStatus: finalDayStatus,
//     attendedWhileNotWorking,
//   attendanceInfo: attendedWhileNotWorking
//     ? {
//         checkIn: firstCheckInTime,
//         checkOut: lastCheckOutTime,
// reason: holiday
//   ? 'holiday'
//   : nonWorkingReason === 'WEEKLY_OFF'
//     ? 'weekly_off'
//     : 'non_working_day'
//         // reason:
//         //   holiday
//         //     ? 'holiday'
//         //     : leaveDayStatus
//         //     ? 'leave'
//         //     : 'non_working_day'
//       }
//     : null,
// hasConflict,
// // adminNotes: adminNote ? [adminNote] : [],
// adminNotes: adminNotes
// ,
//   records: dayAttendances.map(r => r._id),
//  transits,
//   updatedAt: new Date()
// };
// console.log('🟢 SUMMARY SAVE', {
//   decisionType,
//   totalLateMinutes,
//   totalEarlyLeaveMinutes,
//   totalTransitDeductionMinutes
// });
// console.log(
//   '🧪 PAYROLL RATES SNAPSHOT',
//   calculatedData.attendancePolicySnapshot
// );

//  // ===============================
//   // 💾 Save DailyAttendanceSummary
//   // ===============================
// await DailyAttendanceSummary.updateOne(
//   {
//     user: userId,
//     date: dayStart
//   },
//   {
//     $set: calculatedData
//   },
//   { upsert: true, session }
// );

// console.log('🟣 POLICY', {
//   date: dayStart.toISOString().slice(0,10),
//   rates: attendancePolicy.rates,
//   grace: attendancePolicy.grace
// });



// return calculatedData;
  
// };

//----------------------------------------------------------










































// /* ============================================================
//    helpers/recalculateDayForUser.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const mongoose               = require('mongoose');
// const Attendance             = require('../models/Attendance');
// const User                   = require('../models/User');
// const UserLeaveYear = require('../models/UserLeaveYear');
// const Branch                 = require('../models/Branch');
// const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
// const Leave                  = require('../models/leave.model');
// const PayrollRun             = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const OvertimeEntry          = require('../models/OvertimeEntry');
// const normalizeDay           = require('./normalizeDay');
// const isHoliday              = require('../helpers/isHoliday');
// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime            = require('../helpers/overtimeBonus/isNightTime');

// const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// // ─────────────────────────────────────────────────────────────
// // isPayrollLocked
// // ✅ tenantId في الـ PayrollRun query
// // ─────────────────────────────────────────────────────────────
// async function isPayrollLocked(userId, date, tenantId) {
//   const year  = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
//   if (tenantId) query.tenantId = tenantId;

//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// }

// // ─────────────────────────────────────────────────────────────
// // getEmploymentPeriods
// // ─────────────────────────────────────────────────────────────
// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status }));
//   }
//   return [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, status: 'active' }];
// }

// // ─────────────────────────────────────────────────────────────
// // Main function
// // ✅ tenantId parameter مضاف
// // ─────────────────────────────────────────────────────────────
// module.exports = async function recalculateDayForUser(userId, tenantId, date, session = null) {
//   if (!userId) throw new Error('recalculateDayForUser: userId is required');

//   const dayStart = normalizeDay(date);

//   // 🔒 Payroll Lock — ✅ tenantId ممرر
//   const locked = await isPayrollLocked(userId, dayStart, tenantId);
//   if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

//   // ⛔ Future day
//   const today = new Date(); today.setHours(0, 0, 0, 0);
//   if (dayStart > today) return { skipped: true, reason: 'future_day' };

//   // ✅ tenantId في كل الـ parallel queries

//   if (!tenantId) {
//   throw new Error('tenantId is required');
// }

// const tenantFilter = { tenantId };

//   // const tenantFilter = tenantId ? { tenantId } : {};

//   const [user, approvedLeave, existingSummary] = await Promise.all([
//     // ✅ tenantId في الـ User query
//     User.findOne({ _id: userId, ...tenantFilter }).lean().session(session),

//     // ✅ tenantId في الـ Leave query
//     Leave.findOne({
//       user:      userId,
//       status:    'approved',
//       startDate: { $lte: dayStart },
//       endDate:   { $gte: dayStart },
//       ...tenantFilter,
//     }).lean().session(session),

//     // ✅ tenantId في الـ DailyAttendanceSummary query
//     DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter }).lean().session(session),
//   ]);

//   if (!user) {
//     console.warn('[recalculateDayForUser] user not found', userId?.toString());
//     return null;
//   }

//   // 🔒 Admin Override: keep_leave
//   if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
//     return existingSummary;

//   // Employment periods
//   const employmentPeriods = getEmploymentPeriods(user);
//   const dayTs             = dayStart.getTime();

//   const isInsideEmployment = employmentPeriods.some(p => {
//     const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//     const endTs   = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//     return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
//   });

//   const weekdayName     = dayStart.toLocaleString('en-US', { weekday: 'long' });
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay    = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;

//   const isMultiBranch   = Array.isArray(user.branches) && user.branches.length > 1;
//   const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

//   // ✅ isHoliday — محتاج tenantId لو بيعمل query على الـ DB
//   const holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId);

//   const dayEnd = new Date(dayStart); dayEnd.setHours(23, 59, 59, 999);

//   // ✅ tenantId في الـ Attendance.find
//   const dayAttendances = await Attendance.find({
//     user: userId,
//     $or: [{ checkInTime: { $gte: dayStart, $lte: dayEnd } }],
//     ...tenantFilter,
//   }).sort({ checkInTime: 1 }).session(session);

//   // Basic flags
//   const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
//   const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
//   const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

//   // Branches visited
//   const branchesVisitedMap = new Map();
//   dayAttendances.forEach(rec => {
//     if (!rec.branch) return;
//     const key = String(rec.branch);
//     if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
//     if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
//   });

//   // ✅ tenantId في الـ Branch.find
//   const branchDocsVisited = await Branch.find({ _id: { $in: [...branchesVisitedMap.keys()] }, ...tenantFilter }).session(session);
//   const branchesVisited   = branchDocsVisited.map(b => ({ branch: b._id, name: b.name, hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false }));

//   // Summary base values
//   let finalDayStatus              = 'working';
//   let totalLateMinutes            = 0;
//   let totalEarlyLeaveMinutes      = 0;
//   let totalTransitDeductionMinutes= 0;
//   let earlyArrivalMinutes         = 0;
//   let lateDepartureMinutes        = 0;
//   let absenceSnapshot             = null;
//   let decisionType                = null;
//   let transits                    = [];
//   let workingRecordsCount         = 0;
//   let effectiveWorkingDay         = false;

//   // Shift boundaries
//   let shiftStart = null, shiftEnd = null;
//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);
//     shiftStart = new Date(dayStart); shiftStart.setHours(sh || 0, sm || 0, 0, 0);
//     shiftEnd   = new Date(dayStart); shiftEnd.setHours(eh || 0, em || 0, 0, 0);
//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes   = eh * 60 + (em || 0);
//     if (user.isNightShift && endMinutes <= startMinutes) shiftEnd.setDate(shiftEnd.getDate() + 1);
//   }

//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true;
//     const inTime  = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

//   // Auto invalidate outside shift
//   for (const rec of dayAttendances) {
//     if (!rec.checkInTime || !rec.checkOutTime) continue;
//     if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
//       rec.invalidated  = true;
//       rec.invalidReason = 'OUTSIDE_SHIFT';
//     }
//   }

//   // Reset utility fields
//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0; rec.earlyLeaveMinutes = 0;
//     rec.transitFromBranch = null; rec.transitGapMinutes = 0;
//     rec.transitPaid = false; rec.transitDeductionMinutes = 0;
//   }

//   // Valid working records
//   const validWorkingRecords = dayAttendances.filter(a => {
//     if (a.invalidated === true || !a.checkInTime || !a.checkOutTime) return false;
//     if (shiftStart && shiftEnd) {
//       const inTime  = new Date(a.checkInTime);
//       const outTime = new Date(a.checkOutTime);
//       if (!(Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime()))) return false;
//     }
//     return true;
//   }).sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));

//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);
//   workingRecordsCount       = validWorkingRecords.length;
//   const hasAnyValidWork     = validWorkingRecords.length > 0;
//   const attendedWhileNotWorking = hasAnyValidWork && (holiday || !isWorkingDay);
//   const firstValid          = validWorkingRecords[0];

//   console.log('🔍 BRANCH CHECK:', { userBranches: user.branches?.map(b => b.toString()), isMultiBranch, effectiveBranchId: effectiveBranchId?.toString() });

//   // ✅ tenantId ممرر لـ getEffectiveAttendancePolicy
//   const attendancePolicy = await getEffectiveAttendancePolicy({
//     tenantId,
//     userId, role: user.role, branchId: effectiveBranchId, date: dayStart,
//   });

// const hasRemotePermission = user.remotePermissions?.some(p => {
//   if (p.revoked) return false;
//   const pDate      = normalizeDay(p.date).getTime();
//   const branchMatch = !p.branchId || !effectiveBranchId || p.branchId.toString() === effectiveBranchId.toString();
//   return pDate === dayStart.getTime() && branchMatch;
// });

// // Final decision
// if (!isInsideEmployment) {
//   decisionType = 'NO_DATA'; finalDayStatus = 'no_data'; effectiveWorkingDay = false;
// } else if (holiday) {
//   decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'holiday'; effectiveWorkingDay = false;
// } else if (!isWorkingDay) {
//   decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'non_working_day'; effectiveWorkingDay = false;
// } else if (approvedLeave) {
//   // ✅ وصلنا هنا = confirmed يوم عمل فعلي (مش holiday ومش weekly off)
//   decisionType     = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
//   finalDayStatus   = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
//   effectiveWorkingDay = false;
// } else if (validWorkingRecords.length === 0) {
//   decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
// } else {
//   decisionType = 'WORKING_DAY'; finalDayStatus = 'working'; effectiveWorkingDay = true;
// }

//   const workMode = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';

//   if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   }

//   // Absence snapshot
//   absenceSnapshot = null;
//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     absenceSnapshot = { type: 'absent', reason: 'ABSENT_NO_PERMISSION', deductSalary: attendancePolicy.absence?.deductSalary === true, paid: attendancePolicy.absence?.paid === true, dayRate: attendancePolicy.absence?.deductSalary ? (attendancePolicy.absence.dayRate ?? 1) : 0 };
//   }
//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = { type: 'leave_unpaid', reason: 'approved_unpaid_leave', deductSalary: true, paid: false, dayRate: attendancePolicy.absence?.dayRate ?? 1 };
//   }

//   // Late / Early / Transit
//   if (decisionType === 'WORKING_DAY') {
//     // Late
//     if (shiftStart && shiftEnd && anyOverlapWithShift) {
//       const firstRec = validWorkingRecords[0];
//       const firstIn  = new Date(firstRec.checkInTime);
//       if (firstIn > shiftStart) {
//         const rawLate      = Math.floor((firstIn - shiftStart) / 60000);
//         const grace        = attendancePolicy.grace?.lateMinutes || 0;
//         const effectiveLate = Math.max(rawLate - grace, 0);
//         firstRec.lateMinutes = effectiveLate;
//         totalLateMinutes     = effectiveLate;
//         firstRec.metadata    = { ...(firstRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.latePerMinute || 0 } };
//       }
//     }

//     // Early leave
//     if (shiftStart && shiftEnd && anyOverlapWithShift) {
//       const lastRec = validWorkingRecords.reduce((acc, cur) => (!acc ? cur : !cur.checkOutTime ? acc : !acc.checkOutTime ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc), null);
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > shiftStart && outTime < shiftEnd) {
//           const rawEarly       = Math.floor((shiftEnd - outTime) / 60000);
//           const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//           const effectiveEarly = Math.max(rawEarly - grace, 0);
//           lastRec.earlyLeaveMinutes = effectiveEarly;
//           totalEarlyLeaveMinutes    = effectiveEarly;
//           lastRec.metadata          = { ...(lastRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.earlyLeavePerMinute || 0 } };
//         }
//       }
//     }

//     // Early arrival & late departure
//     if (shiftStart && shiftEnd && validWorkingRecords.length) {
//       const firstRec = validWorkingRecords[0];
//       const lastRec  = validWorkingRecords.reduce((acc, cur) => (!acc ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc), null);
//       if (firstRec.checkInTime) {
//         const inTime = new Date(firstRec.checkInTime);
//         if (inTime < shiftStart) { earlyArrivalMinutes = Math.floor((shiftStart - inTime) / 60000); firstRec.earlyArrivalMinutes = earlyArrivalMinutes; }
//       }
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > shiftEnd) { lateDepartureMinutes = Math.floor((outTime - shiftEnd) / 60000); lastRec.lateDepartureMinutes = lateDepartureMinutes; }
//       }
//     }
//   }

//   // Transit
//   const branchIds = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];

//   // ✅ tenantId في الـ Branch.find
//   const branches  = await Branch.find({ _id: { $in: branchIds }, ...tenantFilter }).lean().session(session);
//   const branchMap = new Map();
//   for (const b of branches) branchMap.set(String(b._id), b);

//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit    = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
//     const prevTransit    = prevBranchDoc && typeof prevBranchDoc.transitThresholdMinutes === 'number' && prevBranchDoc.transitThresholdMinutes != null ? Number(prevBranchDoc.transitThresholdMinutes) : null;
//     const currTransit    = currBranchDoc && typeof currBranchDoc.transitThresholdMinutes === 'number' && currBranchDoc.transitThresholdMinutes != null ? Number(currBranchDoc.transitThresholdMinutes) : null;
//     return userTransit ?? prevTransit ?? currTransit ?? GLOBAL_TRANSIT_DEFAULT;
//   }

//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];
//     if (!prev.branch || !curr.branch) continue;
//     const prevOut = new Date(prev.checkOutTime);
//     const currIn  = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;
//     const gapMinutes    = Math.max(0, Math.floor((currIn.getTime() - prevOut.getTime()) / 60000));
//     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;
//     const threshold     = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
//     const affectsPayroll = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
//     const deductionMinutes = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;
//     curr.transitFromBranch   = prev.branch;
//     curr.transitGapMinutes   = gapMinutes;
//     curr.transitPaid         = deductionMinutes === 0;
//     curr.transitDeductionMinutes = deductionMinutes;
//     transits.push({ fromBranch: prev.branch, fromBranchName: prevBranchDoc?.name, toBranch: curr.branch, toBranchName: currBranchDoc?.name, gapMinutes, threshold, deductionMinutes, paid: deductionMinutes === 0, affectsPayroll });
//     totalTransitDeductionMinutes += deductionMinutes;
//   }

//   // First / Last
//   const firstCheckInTime  = validWorkingRecords.length > 0 ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a, b) => a - b)[0]   : null;
//   const lastCheckOutTime  = validWorkingRecords.length > 0 ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a, b) => b - a)[0]  : null;

//   // Admin notes
//   const hasConflict = (approvedLeave && hasAnyValidWork) || (finalDayStatus === 'absent' && hasCheckIn);
//   let adminNote = null;
//   if (allInvalid && hasCheckIn && !isWorkingDay)  adminNote = 'Attendance on non-working day (all records invalidated)';
//   else if (allInvalid && hasCheckIn)              adminNote = 'All attendance records invalidated by system/admin';
//   else if (!isWorkingDay && hasCheckIn)           adminNote = 'Attended on non-working day – not counted';
//   if (attendedWhileNotWorking)                    adminNote = 'Employee attended on a non-working day / leave. Attendance recorded for admin review.';

//   const adminNotes = [];
//   if (adminNote)                        adminNotes.push(adminNote);
//   if (decisionType === 'LEAVE_PAID')    adminNotes.push('Approved paid leave');
//   if (decisionType === 'LEAVE_UNPAID')  adminNotes.push('Approved unpaid leave');
//   if (holiday && approvedLeave)         adminNotes.push('Leave approved on holiday (no balance or salary impact)');

//   console.log('🟡 CALC MINUTES', { late: totalLateMinutes, early: totalEarlyLeaveMinutes, transit: totalTransitDeductionMinutes });

//   // Save attendance records
//   await Promise.all(dayAttendances.map(a => a.save({ session })));

//   // Hourly salary
//   const baseSalary      = Number(user.salary || 0);
//   const expectedDays    = Number(user.requiredWorkingDays || 22);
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

//   // ✅ tenantId ممرر لـ getEffectiveOvertimePolicy
//   const overtimePolicy = await getEffectiveOvertimePolicy({ tenantId, userId, role: user.role, departmentId: user.department || null, branchId: effectiveBranchId, date: dayStart });



//       const overtimeEntries = [];

//   if (overtimePolicy) {

//     const bsRule = overtimePolicy.rules?.beforeShift;
//     if (bsRule?.enabled && decisionType === 'WORKING_DAY' && earlyArrivalMinutes >= (bsRule.minMinutes || 0)) {
//       const capped = bsRule.maxMinutes ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes) : earlyArrivalMinutes;
//       overtimeEntries.push({ type: 'BEFORE_SHIFT', minutes: earlyArrivalMinutes, cappedMinutes: capped, rateType: bsRule.rateType || 'multiplier', multiplier: bsRule.multiplier || 1.25, fixedRatePerHour: bsRule.fixedRatePerHour || null });
//     }

//     if (decisionType === 'WORKING_DAY' && lateDepartureMinutes > 0 && lastCheckOutTime) {
//       const isNight = isNightTime(lastCheckOutTime, overtimePolicy.nightShift);
//       const rule    = isNight ? overtimePolicy.rules?.afterShiftNight : overtimePolicy.rules?.afterShiftDay;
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

//     // ✅ tenantId في الـ OvertimeEntry queries
//     await OvertimeEntry.deleteMany({ user: userId, date: dayStart, source: 'auto', ...tenantFilter }, { session });

//     for (const entry of overtimeEntries) {
//       const amount = calcOvertimeAmount(entry, hourlySalary);
//       await OvertimeEntry.create([{
//         ...entry,
//         ...tenantFilter,
//         user:        userId, date: dayStart, source: 'auto',
//         hourlySalary: Number(hourlySalary.toFixed(4)),
//         amount, status: 'approved',
//         policySnapshot: { policyId: overtimePolicy._id, name: overtimePolicy.name, scope: overtimePolicy.scope, scopeId: overtimePolicy.scopeId || null, nightShift: overtimePolicy.nightShift, capturedAt: new Date() },
//         createdAt: new Date(), updatedAt: new Date(),
//       }], { session });
//     }



//   }

// let dayOvertimeEntries = await OvertimeEntry.find({
//   user: userId,
//   date: dayStart,
//   status: 'approved',
//   ...tenantFilter
// }).lean();

// let bonusEntries = [];
// let overtimeOnlyEntries = [];

// for (const e of dayOvertimeEntries) {
//   if (e.type === 'EXCEPTIONAL') {
//     bonusEntries.push(e);
//   } else {
//     overtimeOnlyEntries.push(e);
//   }
// }


//   const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
//   const nonWorkingReason    = decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null;

//   // ✅ tenantId في الـ calculatedData
//   const calculatedData = {
//     ...tenantFilter,
//     user:          userId,
//     year: dayStart.getFullYear(),
//     branch:        firstValid?.branch || user.branch || null,
//     decisionType, workMode, nonWorkingReason, branchesVisited,
//     date:          dayStart, isWorkingDay, isHoliday: !!holiday,
//     effectiveWorkingDay, hasCheckIn, hasCheckOut,
//     firstCheckInTime, lastCheckOutTime,
//     attendanceCount:     dayAttendances.length,
//     workingRecordsCount: validWorkingRecords.length,
//     attendancePolicySnapshot: { grace: { ...attendancePolicy.grace }, rates: { ...attendancePolicy.rates }, absence: { ...attendancePolicy.absence }, version: attendancePolicy.version || 1, policyId: attendancePolicy.policyId, scope: attendancePolicy.scope, scopeId: attendancePolicy.scopeId || null, role: attendancePolicy.role || null, capturedAt: new Date() },
//     absenceSnapshot,
// overtime: {
//   total: overtimeOnlyEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
//   entries: overtimeOnlyEntries
// },

// bonus: {
//   total: bonusEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
//   entries: bonusEntries
// },
// hasOvertime: overtimeOnlyEntries.length > 0,
// hasBonus: bonusEntries.length > 0,

//     totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes,
//     earlyArrivalMinutes, lateDepartureMinutes, allInvalid,
//     hasInvalidRecords: hasAnyInvalidRecord,
//     dayStatus: finalDayStatus, attendedWhileNotWorking,
//     attendanceInfo: attendedWhileNotWorking ? { checkIn: firstCheckInTime, checkOut: lastCheckOutTime, reason: holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day' } : null,
//     hasConflict, adminNotes,
//     records:   dayAttendances.map(r => r._id),
//     transits,  updatedAt: new Date(),
//   };

//   console.log('🟢 SUMMARY SAVE', { decisionType, totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes });
//   console.log('🧪 PAYROLL RATES SNAPSHOT', calculatedData.attendancePolicySnapshot);

//   // ✅ tenantId في الـ DailyAttendanceSummary.updateOne
//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart, ...tenantFilter },
//     { $set: calculatedData },
//     { upsert: true, session }
//   );




// // absentCount and unpaidLeaveCount

// const year = dayStart.getFullYear();

// const [absentCount, unpaidLeaveCount] = await Promise.all([
//   DailyAttendanceSummary.countDocuments({
//     ...tenantFilter,
//     user:         userId,
//     year,
//     decisionType: 'ABSENT_NO_PERMISSION',
//   }),
//   DailyAttendanceSummary.countDocuments({
//     ...tenantFilter,
//     user:         userId,
//     year,
//     decisionType: 'LEAVE_UNPAID',
//   }),
// ]);

// await UserLeaveYear.updateOne(
//   { ...tenantFilter, user: userId, year },
//   { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: new Date() } }
// );
// console.log('🔴 COUNTS', { absentCount, unpaidLeaveCount, year, userId: userId.toString(), tenantId: tenantId?.toString() });



//   console.log('🟣 POLICY', { date: dayStart.toISOString().slice(0, 10), rates: attendancePolicy.rates, grace: attendancePolicy.grace });

//   return calculatedData;
// };


























// //------------------------------tz-------------------------------------------------------------🟢  جبنا timezone لكل record
// // ه كل record بقى عنده timezone خاص بيه



// const mongoose               = require('mongoose');
// const Tenant                 = require('../models/Tenant');
// const Attendance             = require('../models/Attendance');
// const User                   = require('../models/User');
// const UserLeaveYear          = require('../models/UserLeaveYear');
// const Branch                 = require('../models/Branch');
// const { getEffectiveAttendancePolicy } = require('../helpers/getEffectiveAttendancePolicy');
// const Leave                  = require('../models/leave.model');
// const PayrollRun             = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const OvertimeEntry          = require('../models/OvertimeEntry');
// const { normalizeDay,getDayBoundaries,resolveTimezone }       = require('./normalizeDay');
// const isHoliday              = require('../helpers/isHoliday');
// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime            = require('../helpers/overtimeBonus/isNightTime');

// const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// // ─────────────────────────────────────────────────────────────
// // isPayrollLocked
// // ─────────────────────────────────────────────────────────────
// async function isPayrollLocked(userId, date, tenantId,tz) {

//   const parts = new Intl.DateTimeFormat('en-CA', {
//   timeZone: tz,
//   year: 'numeric',
//   month: '2-digit'
// }).formatToParts(date);

// const year  = Number(parts.find(p => p.type === 'year').value);
// const month = Number(parts.find(p => p.type === 'month').value);


//   // const year  = date.getUTCFullYear();
//   // const month = date.getUTCMonth() + 1;
//   const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
//   if (tenantId) query.tenantId = tenantId;
//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// }

// // ─────────────────────────────────────────────────────────────
// // getEmploymentPeriods
// // ─────────────────────────────────────────────────────────────
// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status }));
//   }
//   return [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, status: 'active' }];
// }

// // ─────────────────────────────────────────────────────────────
// // Main function
// // ─────────────────────────────────────────────────────────────
// module.exports = async function recalculateDayForUser(userId, tenantId, date, tz, session = null) {
//   if (!userId)   throw new Error('recalculateDayForUser: userId is required');
//   if (!tenantId) throw new Error('tenantId is required');

//   const tenantFilter = { tenantId };

//   // ─── Step 1: جيب الـ tenant timezone أولاً ───────────────
//   // const tenant   = await Tenant.findById(tenantId).select('timezone').lean();
//   // const tenantTz = tenant?.timezone || 'UTC';

//   // ─── Step 2: جيب الـ user عشان نعرف الـ branch ───────────
//   const user = await User.findOne({ _id: userId, ...tenantFilter }).lean().session(session);
//   if (!user) {
//     console.warn('[recalculateDayForUser] user not found', userId?.toString());
//     return null;
//   }

//   // ─── effective branch ───
// const isMultiBranch     = Array.isArray(user.branches) && user.branches.length > 1;
// const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

// // ─── timezone fallback ───
// // if (!tz) {
// //   const tenant   = await Tenant.findById(tenantId).select('timezone').lean();
// //   const tenantTz = tenant?.timezone || 'UTC';

// //   let branchTz = null;

// //   if (effectiveBranchId) {
// //     const branchDoc = await Branch.findOne({ _id: effectiveBranchId, tenantId })
// //       .select('timezone')
// //       .lean();

// //     branchTz = branchDoc?.timezone || null;
// //   }

// //   tz = resolveTimezone(
// //     { timezone: branchTz },
// //     { timezone: tenantTz }
// //   );
// // }

// // ✅ default timezone فقط (fallback)
// if (!tz) {
//   const tenant = await Tenant.findById(tenantId).select('timezone').lean();
//   tz = tenant?.timezone || 'UTC';
// }

//   // ─── Step 3: حدد effectiveBranchId ───────────────────────
// //   const isMultiBranch     = Array.isArray(user.branches) && user.branches.length > 1;
// //   const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

// //   // ─── Step 4: جيب الـ branch timezone ─────────────────────
// //   let branchTz = null;
// //   if (effectiveBranchId) {
// //     const branchDoc = await Branch.findOne({ _id: effectiveBranchId, ...tenantFilter })
// //       .select('timezone').lean();
// //     branchTz = branchDoc?.timezone || null;
// //   }

// //   // ─── Step 5: القاعدة الذهبية ──────────────────────────────
// //   // branch.timezone → tenant.timezone → 'UTC'
// //   // const tz = branchTz || tenantTz || 'UTC';
// // const tz = resolveTimezone(
// //   { timezone: branchTz },
// //   { timezone: tenantTz }
// // );


//   // ─── Step 6: normalize اليوم بـ timezone الصح ────────────
//   // const dayStart = normalizeDay(date, tz);
// //   const safeDate = normalizeDay(date, tz);
// // if (!date) throw new Error('date is required');


//   // const { summaryDate, queryStart, queryEnd } = getDayBoundaries(safeDate, tz);

//   if (!date) throw new Error('date is required');

// const { summaryDate, queryStart, queryEnd } = getDayBoundaries(date, tz);


// const dayStart = summaryDate;

//   // 🔒 Payroll Lock
//   const locked = await isPayrollLocked(userId, dayStart, tenantId,tz);
//   if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

//   //const now = normalizeDay(new Date(), tz);

//   const now = new Date();
//   // ⛔ Future day
//   //const today = normalizeDay(new Date(), tz);
// const { summaryDate: today } = getDayBoundaries(new Date(), tz);


//   if (dayStart > today) return { skipped: true, reason: 'future_day' };

//   const [approvedLeave, existingSummary] = await Promise.all([
//     Leave.findOne({
//       user:      userId,
//       status:    'approved',
//       startDate: { $lte: dayStart },
//       endDate:   { $gte: dayStart },
//       ...tenantFilter,
//     }).lean().session(session),
//     DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter }).lean().session(session),
//   ]);

//   // 🔒 Admin Override: keep_leave
//   if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
//     return existingSummary;

//   // Employment periods
//   const employmentPeriods = getEmploymentPeriods(user);
//   const dayTs             = dayStart.getTime();

//   const isInsideEmployment = employmentPeriods.some(p => {
//     const startTs = normalizeDay(p.start, tz).getTime();
//     const endTs   = p.end ? normalizeDay(p.end, tz).getTime() : Infinity;
//     return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
//   });

//   // ✅ weekday بـ UTC (dayStart جاي من normalizeDay → UTC midnight)

//   // const weekdayName        = dayStart.toLocaleString('en-US', { weekday: 'long', timeZone: tz });

//   const weekdayName = dayStart.toLocaleString('en-US', { 
//   weekday: 'long', 
//   timeZone:tz
// });
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay       = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;


//   // ✅ dayEnd بـ setUTCHours
//   // const dayEnd = new Date(dayStart);
//   // dayEnd.setUTCHours(23, 59, 59, 999);

//   const dayAttendances = await Attendance.find({
//     user: userId,
//    // $or: [{ checkInTime: { $gte: dayStart, $lte: dayEnd } }],


//    // ✅ الصح — لأن queryEnd دلوقتي exclusive (بعد ما شيلنا الـ -1ms)
// checkInTime: { $gte: queryStart, $lt: queryEnd },
//   //  checkInTime: { $gte: queryStart, $lte: queryEnd },

//     ...tenantFilter,
//   }).sort({ checkInTime: 1 }).session(session);

// // ✅ STEP 2 — build branch timezone map
// const branchIdsFromRecords = [
//   ...new Set(dayAttendances.map(r => r.branch?.toString()).filter(Boolean))
// ];

// const branchDocs = await Branch.find({
//   _id: { $in: branchIdsFromRecords },
//   tenantId
// }).select('_id timezone').lean();

// const branchTZMap = new Map();
// branchDocs.forEach(b => {
//   branchTZMap.set(String(b._id), b.timezone);
// });

// // ✅ attach timezone لكل record
// dayAttendances.forEach(rec => {
//   const branchTZ = branchTZMap.get(String(rec.branch));
//   rec._tz = branchTZ || tz;
// });

// //
// // ✅  build shift boundaries for each record (using its timezone or fallback)
// const buildShiftForRecord = (rec) => {
//   const tzRec = rec._tz || tz;

//    const { queryStart: qs } = getDayBoundaries(rec.checkInTime, tzRec);
  
//   const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//   const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

//   let start = new Date(qs.getTime() + (sh * 60 + (sm || 0)) * 60000);
//   let end   = new Date(qs.getTime() + (eh * 60 + (em || 0)) * 60000);

//   if (user.isNightShift && end <= start) {
//     end = new Date(end.getTime() + 86400000);
//   }

//   return { shiftStart: start, shiftEnd: end };
// };
// //
  
//   const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
//   const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
//   const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

//   const branchesVisitedMap = new Map();
//   dayAttendances.forEach(rec => {
//     if (!rec.branch) return;
//     const key = String(rec.branch);
//     if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
//     if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
//   });

//   const branchDocsVisited = await Branch.find({ _id: { $in: [...branchesVisitedMap.keys()] }, ...tenantFilter }).session(session);
//   const branchesVisited   = branchDocsVisited.map(b => ({
//     branch: b._id, name: b.name,
//     hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false
//   }));

//   let finalDayStatus               = 'working';
//   let totalLateMinutes             = 0;
//   let totalEarlyLeaveMinutes       = 0;
//   let totalTransitDeductionMinutes = 0;
//   let earlyArrivalMinutes          = 0;
//   let lateDepartureMinutes         = 0;
//   let absenceSnapshot              = null;
//   let decisionType                 = null;
//   let transits                     = [];
//   let workingRecordsCount          = 0;
//   let effectiveWorkingDay          = false;

//   // ✅ Shift boundaries — setUTCHours بدل setHours
//   let shiftStart = null, shiftEnd = null;
//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

//     // shiftStart = new Date(dayStart);
//     // shiftStart.setUTCHours(sh || 0, sm || 0, 0, 0);

//     // shiftEnd = new Date(dayStart);
//     // shiftEnd.setUTCHours(eh || 0, em || 0, 0, 0);
//  // ✅ ابني الـ shift على queryStart (= 00:00 في الـ timezone)
//   shiftStart = new Date(queryStart.getTime() + (sh * 60 + (sm || 0)) * 60 * 1000);
//   shiftEnd   = new Date(queryStart.getTime() + (eh * 60 + (em || 0)) * 60 * 1000);

//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes   = eh * 60 + (em || 0);

//   //   if (user.isNightShift && endMinutes <= startMinutes)
//   //     shiftEnd.setUTCDate(shiftEnd.getUTCDate() + 1);
//   // }
//   // ✅ night shift
//   if (user.isNightShift && shiftEnd <= shiftStart)
//     shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000);
// }

//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true;
//     const inTime  = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

//   for (const rec of dayAttendances) {
//     if (!rec.checkInTime || !rec.checkOutTime) continue;
//     if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
//       rec.invalidated   = true;
//       rec.invalidReason = 'OUTSIDE_SHIFT';
//     }
//   }

//   for (const rec of dayAttendances) {
//     rec.lateMinutes = 0; rec.earlyLeaveMinutes = 0;
//     rec.transitFromBranch = null; rec.transitGapMinutes = 0;
//     rec.transitPaid = false; rec.transitDeductionMinutes = 0;
//   }

//   const validWorkingRecords = dayAttendances.filter(a => {
//     if (a.invalidated === true || !a.checkInTime || !a.checkOutTime) return false;
//     if (shiftStart && shiftEnd) {
//       const inTime  = new Date(a.checkInTime);
//       const outTime = new Date(a.checkOutTime);
//       if (!(Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime()))) return false;
//     }
//     return true;
//   }).sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));



//   const firstValid = validWorkingRecords[0];
// const dynamicBranchId = firstValid?.branch || effectiveBranchId || null;

//   // const holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId,tz);

//   const holiday = await isHoliday(dayStart, dynamicBranchId, userId, tenantId, tz);


//   const anyOverlapWithShift     = validWorkingRecords.some(overlapsShift);
//   workingRecordsCount           = validWorkingRecords.length;
//   const hasAnyValidWork         = validWorkingRecords.length > 0;
//   const attendedWhileNotWorking = hasAnyValidWork && (holiday || !isWorkingDay);
 

//   console.log('🔍 BRANCH CHECK:', { userBranches: user.branches?.map(b => b.toString()), isMultiBranch, effectiveBranchId: effectiveBranchId?.toString() });

//   const attendancePolicy = await getEffectiveAttendancePolicy({
//     tenantId,
//      userId,
//      role: user.role,
     
//      //branchId: effectiveBranchId,
//      branchId: dynamicBranchId,
//      date: dayStart,
//     timezone: tz 
//   });

//   const hasRemotePermission = user.remotePermissions?.some(p => {
//     if (p.revoked) return false;
//     const pDate       = normalizeDay(p.date, tz).getTime();


//     // const branchMatch = !p.branchId || !effectiveBranchId || p.branchId.toString() === effectiveBranchId.toString();


//     const branchMatch = !p.branchId || !dynamicBranchId || p.branchId.toString() === dynamicBranchId.toString();
//     return pDate === dayStart.getTime() && branchMatch;
//   });

//   if (!isInsideEmployment) {
//     decisionType = 'NO_DATA'; finalDayStatus = 'no_data'; effectiveWorkingDay = false;
//   } else if (holiday) {
//     decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'holiday'; effectiveWorkingDay = false;
//   } else if (!isWorkingDay) {
//     decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'non_working_day'; effectiveWorkingDay = false;
//   } else if (approvedLeave) {
//     decisionType        = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
//     finalDayStatus      = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
//     effectiveWorkingDay = false;
//   } else if (validWorkingRecords.length === 0) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   } else {
//     decisionType = 'WORKING_DAY'; finalDayStatus = 'working'; effectiveWorkingDay = true;
//   }

//   const workMode = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';

//   if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   }

//   absenceSnapshot = null;
//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     absenceSnapshot = { type: 'absent', reason: 'ABSENT_NO_PERMISSION', deductSalary: attendancePolicy.absence?.deductSalary === true, paid: attendancePolicy.absence?.paid === true, dayRate: attendancePolicy.absence?.deductSalary ? (attendancePolicy.absence.dayRate ?? 1) : 0 };
//   }
//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = { type: 'leave_unpaid', reason: 'approved_unpaid_leave', deductSalary: true, paid: false, dayRate: attendancePolicy.absence?.dayRate ?? 1 };
//   }

//   if (decisionType === 'WORKING_DAY') {
//     if (shiftStart && shiftEnd && anyOverlapWithShift) {
//       const firstRec = validWorkingRecords[0];
//       const firstIn  = new Date(firstRec.checkInTime);


      
//       //if (firstIn > shiftStart) {
// const { shiftStart: recShiftStart } = buildShiftForRecord(firstRec);

//         if (firstIn > recShiftStart) {
//         //const rawLate = Math.floor((firstIn - shiftStart) / 60000);

//         const rawLate = Math.floor((firstIn - recShiftStart) / 60000);
//         const grace         = attendancePolicy.grace?.lateMinutes || 0;
//         const effectiveLate = Math.max(rawLate - grace, 0);
//         firstRec.lateMinutes = effectiveLate;
//         totalLateMinutes     = effectiveLate;
//         firstRec.metadata    = { ...(firstRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.latePerMinute || 0 } };
//       }
//     }

//     if (shiftStart && shiftEnd && anyOverlapWithShift) {
//       const lastRec = validWorkingRecords.reduce((acc, cur) => (!acc ? cur : !cur.checkOutTime ? acc : !acc.checkOutTime ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc), null);
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);


//         //if (outTime > shiftStart && outTime < shiftEnd)
          
//           const { shiftStart: recShiftStart, shiftEnd: recShiftEnd } = buildShiftForRecord(lastRec);

// if (outTime > recShiftStart && outTime < recShiftEnd){
//           //const rawEarly       = Math.floor((shiftEnd - outTime) / 60000);
//           const rawEarly = Math.floor((recShiftEnd - outTime) / 60000);

//           const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//           const effectiveEarly = Math.max(rawEarly - grace, 0);
//           lastRec.earlyLeaveMinutes = effectiveEarly;
//           totalEarlyLeaveMinutes    = effectiveEarly;
//           lastRec.metadata          = { ...(lastRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.earlyLeavePerMinute || 0 } };
//         }
//       }
//     }

//     if (shiftStart && shiftEnd && validWorkingRecords.length) {

//       const firstRec = validWorkingRecords[0];


//       const { shiftStart: recShiftStart } = buildShiftForRecord(firstRec);


//       const lastRec  = validWorkingRecords.reduce((acc, cur) => (!acc ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc), null);
//       if (firstRec.checkInTime) {
//         const inTime = new Date(firstRec.checkInTime);


//        // if (inTime < shiftStart)
          
//           const { shiftStart: recShiftStart, shiftEnd: recShiftEnd } = buildShiftForRecord(firstRec);

// if (inTime < recShiftStart){ 
  
//  // earlyArrivalMinutes = Math.floor((shiftStart - inTime) / 60000);
  
//   earlyArrivalMinutes = Math.floor((recShiftStart - inTime) / 60000);


//   firstRec.earlyArrivalMinutes = earlyArrivalMinutes; }
//       }
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         //if (outTime > shiftEnd) 
          
//           if (outTime > recShiftEnd){ 
//             //lateDepartureMinutes = Math.floor((outTime - shiftEnd) / 60000);


//               lateDepartureMinutes = Math.floor((outTime - recShiftEnd) / 60000);

//             lastRec.lateDepartureMinutes = lateDepartureMinutes; }
//       }
//     }
//   }

//   const branchIds = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];
//   const branches  = await Branch.find({ _id: { $in: branchIds }, ...tenantFilter }).lean().session(session);
//   const branchMap = new Map();
//   for (const b of branches) branchMap.set(String(b._id), b);

//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
//     const prevTransit = prevBranchDoc && typeof prevBranchDoc.transitThresholdMinutes === 'number' && prevBranchDoc.transitThresholdMinutes != null ? Number(prevBranchDoc.transitThresholdMinutes) : null;
//     const currTransit = currBranchDoc && typeof currBranchDoc.transitThresholdMinutes === 'number' && currBranchDoc.transitThresholdMinutes != null ? Number(currBranchDoc.transitThresholdMinutes) : null;
//     return userTransit ?? prevTransit ?? currTransit ?? GLOBAL_TRANSIT_DEFAULT;
//   }

//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];
//     if (!prev.branch || !curr.branch) continue;
//     const prevOut = new Date(prev.checkOutTime);
//     const currIn  = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;
//     const gapMinutes       = Math.max(0, Math.floor((currIn.getTime() - prevOut.getTime()) / 60000));
//     const prevBranchDoc    = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc    = branchMap.get(String(curr.branch)) || null;
//     const threshold        = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
//     const affectsPayroll   = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
//     const deductionMinutes = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;
//     curr.transitFromBranch       = prev.branch;
//     curr.transitGapMinutes       = gapMinutes;
//     curr.transitPaid             = deductionMinutes === 0;
//     curr.transitDeductionMinutes = deductionMinutes;
//     transits.push({ fromBranch: prev.branch, fromBranchName: prevBranchDoc?.name, toBranch: curr.branch, toBranchName: currBranchDoc?.name, gapMinutes, threshold, deductionMinutes, paid: deductionMinutes === 0, affectsPayroll });
//     totalTransitDeductionMinutes += deductionMinutes;
//   }

//   const firstCheckInTime = validWorkingRecords.length > 0 ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a, b) => a - b)[0]  : null;
//   const lastCheckOutTime = validWorkingRecords.length > 0 ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a, b) => b - a)[0] : null;

//   const hasConflict = (approvedLeave && hasAnyValidWork) || (finalDayStatus === 'absent' && hasCheckIn);
//   let adminNote = null;
//   if (allInvalid && hasCheckIn && !isWorkingDay)  adminNote = 'Attendance on non-working day (all records invalidated)';
//   else if (allInvalid && hasCheckIn)              adminNote = 'All attendance records invalidated by system/admin';
//   else if (!isWorkingDay && hasCheckIn)           adminNote = 'Attended on non-working day – not counted';
//   if (attendedWhileNotWorking)                    adminNote = 'Employee attended on a non-working day / leave. Attendance recorded for admin review.';

//   const adminNotes = [];
//   if (adminNote)                       adminNotes.push(adminNote);
//   if (decisionType === 'LEAVE_PAID')   adminNotes.push('Approved paid leave');
//   if (decisionType === 'LEAVE_UNPAID') adminNotes.push('Approved unpaid leave');
//   if (holiday && approvedLeave)        adminNotes.push('Leave approved on holiday (no balance or salary impact)');

//   console.log('🟡 CALC MINUTES', { late: totalLateMinutes, early: totalEarlyLeaveMinutes, transit: totalTransitDeductionMinutes });

//   await Promise.all(dayAttendances.map(a => a.save({ session })));

//   const baseSalary         = Number(user.salary || 0);
//   const expectedDays       = Number(user.requiredWorkingDays || 22);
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

//   const overtimePolicy = await getEffectiveOvertimePolicy({
//     tenantId, userId, role: user.role,
//     departmentId: user.department || null,
//     //branchId: effectiveBranchId,
//     branchId: dynamicBranchId,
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
//       const isNight = isNightTime(lastCheckOutTime, overtimePolicy.nightShift);
//       const rule    = isNight ? overtimePolicy.rules?.afterShiftNight : overtimePolicy.rules?.afterShiftDay;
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
//       const amount = calcOvertimeAmount(entry, hourlySalary);
//       await OvertimeEntry.create([{
//         ...entry, ...tenantFilter,
//         user: userId, date: dayStart, source: 'auto',
//         hourlySalary: Number(hourlySalary.toFixed(4)),
//         amount, status: 'approved',
//         policySnapshot: { policyId: overtimePolicy._id, name: overtimePolicy.name, scope: overtimePolicy.scope, scopeId: overtimePolicy.scopeId || null, nightShift: overtimePolicy.nightShift, 
//           capturedAt:now
//            //new Date()
//            },
//         createdAt:now,
//          updatedAt: now,
//       }], { session });
//     }
//   }

//   const dayOvertimeEntries = await OvertimeEntry.find({
//     user: userId, date: dayStart, status: 'approved', ...tenantFilter
//   }).lean();

//   const bonusEntries      = [];
//   const overtimeOnlyEntries = [];
//   for (const e of dayOvertimeEntries) {
//     if (e.type === 'EXCEPTIONAL') bonusEntries.push(e);
//     else overtimeOnlyEntries.push(e);
//   }

//   const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
//   const nonWorkingReason    = decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null;

//   const calculatedData = {
//     ...tenantFilter,
//     user:   userId,
//     year:   dayStart.getUTCFullYear(),
//     branch: firstValid?.branch || user.branch || null,
//     decisionType, workMode, nonWorkingReason, branchesVisited,
//     date:   dayStart, isWorkingDay, isHoliday: !!holiday,
//     effectiveWorkingDay, hasCheckIn, hasCheckOut,
//     firstCheckInTime, lastCheckOutTime,
//     attendanceCount:     dayAttendances.length,
//     workingRecordsCount: validWorkingRecords.length,
//     attendancePolicySnapshot: { grace: { ...attendancePolicy.grace }, rates: { ...attendancePolicy.rates }, absence: { ...attendancePolicy.absence }, version: attendancePolicy.version || 1, policyId: attendancePolicy.policyId, scope: attendancePolicy.scope, scopeId: attendancePolicy.scopeId || null, role: attendancePolicy.role || null, capturedAt:now
//     // new Date() 
//   },
//     absenceSnapshot,
//     overtime: { total: overtimeOnlyEntries.reduce((sum, e) => sum + (e.amount || 0), 0), entries: overtimeOnlyEntries },
//     bonus:    { total: bonusEntries.reduce((sum, e) => sum + (e.amount || 0), 0), entries: bonusEntries },
//     hasOvertime: overtimeOnlyEntries.length > 0,
//     hasBonus:    bonusEntries.length > 0,
//     totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes,
//     earlyArrivalMinutes, lateDepartureMinutes, allInvalid,
//     hasInvalidRecords: hasAnyInvalidRecord,
//     dayStatus: finalDayStatus, attendedWhileNotWorking,
//     attendanceInfo: attendedWhileNotWorking ? { checkIn: firstCheckInTime, checkOut: lastCheckOutTime, reason: holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day' } : null,
//     hasConflict, adminNotes,
//     records:  dayAttendances.map(r => r._id),
//     transits,
//      updatedAt:now,
//       //new Date(),
//   };

//   console.log('🟢 SUMMARY SAVE', { decisionType, totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes });
//   console.log('🧪 PAYROLL RATES SNAPSHOT', calculatedData.attendancePolicySnapshot);

// try {
//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart, ...tenantFilter },
//     { $set: calculatedData },
//     { upsert: true, session }
//   );
// } catch (err) {
//   if (err.code === 11000) {
//     await DailyAttendanceSummary.updateOne(
//       { user: userId, date: dayStart, ...tenantFilter },
//       { $set: calculatedData },
//       { session } 
//     );
//   } else {
//     throw err;
//   }
// }


// console.log("🔥 SAVING DAY:", {
//   user: userId,
//   date: dayStart.toISOString()
// });

//   const year = dayStart.getUTCFullYear();

//   const [absentCount, unpaidLeaveCount] = await Promise.all([
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
//   ]);

//   await UserLeaveYear.updateOne(
//     { ...tenantFilter, user: userId, year },
//     { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount,
//        lastCalculatedAt:now
//         //new Date() 
//       } }
//   );

//   console.log('🔴 COUNTS', { absentCount, unpaidLeaveCount, year, userId: userId.toString(), tenantId: tenantId?.toString() });
//   console.log('🟣 POLICY', { date: dayStart.toISOString().slice(0, 10), rates: attendancePolicy.rates, grace: attendancePolicy.grace });

//   return calculatedData;
// };























//---------------------tz2------------------------------------
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// recalculateDayForUser.js  —  v4 (final)
//
// التغييرات الجوهرية عن v3:
//
//  1. Multi-branch + Holiday:
//     - مفيش حضور خالص              → HOLIDAY (benefit of doubt)
//     - حضر في فرع واخد holiday      → HOLIDAY + overtime holiday
//     - حضر في فرع شغال              → WORKING_DAY (بغض النظر عن أي holiday في فرع تاني)
//
//  2. Check-in بدون Check-out:
//     - السجل invalid دايمًا
//     - لو ده السجل الوحيد → absent
//     - admin note بيتضاف تلقائيًا
//
//  3. Multi-branch policy:
//     - branch scope بيسقط تلقائيًا في الـ helpers (عندك في getEffectiveAttendancePolicy)
//     - dynamicBranchId:
//         ① أول valid record  → branch السجل
//         ② single-branch     → user.branches[0]
//         ③ multi-branch بدون valid records → null
//
//  4. Overtime في Multi-branch holiday:
//     - policy بتتجيب بـ holidayBranchId
//     - type: HOLIDAY
//
//  5. now ثابت من أول السكريبت في كل timestamps
//  6. null-safety شاملة
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// recalculateDayForUser.js  —  v6 (production-grade)
//
// ══════════════════════════════════════════════════════════════════════════════
// القاعدة الذهبية:
//   DB (summaryDate)  = UTC anchor ثابت  ← مفتاح اليوم في الـ DB
//   queryStart/End    = بالـ timezone    ← لجلب سجلات الحضور الصح
//   shiftStart/End    = بالـ timezone    ← للحساب (late/early/overlap)
//   display           = per record _tz  ← للـ UI فقط
//
// مثال:
//   موظف في مصر (UTC+3) يشتغل 11 أبريل:
//   summaryDate = 2026-04-11T00:00:00.000Z  ← ثابت دايمًا
//   queryStart  = 2026-04-10T21:00:00.000Z  ← بداية 11 أبريل بتوقيت مصر بـ UTC
//   queryEnd    = 2026-04-11T21:00:00.000Z  ← نهاية 11 أبريل بتوقيت مصر بـ UTC
//
// ══════════════════════════════════════════════════════════════════════════════
//
// التغييرات عن v5:
//   1. summaryDate = UTC midnight ثابت (مش بيتغير بـ timezone)
//      → يمنع تخزين نفس اليوم بـ dates مختلفة في الـ DB
//      → يمنع collision لو tz اتغير لأي سبب
//   2. queryStart/queryEnd لسه بالـ timezone (لجلب السجلات الصح)
//   3. shiftStart/shiftEnd لسه بالـ timezone (للحسابات الصح)
//   4. isPayrollLocked بيستخدم UTC month/year (consistent)
//   5. باقي اللوجيك محفوظ 100% من v5
// ─────────────────────────────────────────────────────────────────────────────

// const Tenant                     = require('../models/Tenant');
// const Attendance                 = require('../models/Attendance');
// const User                       = require('../models/User');
// const UserLeaveYear              = require('../models/UserLeaveYear');
// const Branch                     = require('../models/Branch');
// const { getEffectiveAttendancePolicy } = require('../helpers/getEffectiveAttendancePolicy');
// const Leave                      = require('../models/leave.model');
// const PayrollRun                 = require('../models/PayrollRun');
// const DailyAttendanceSummary     = require('../models/DailyAttendanceSummary');
// const OvertimeEntry              = require('../models/OvertimeEntry');
// const { normalizeDay, getDayBoundaries } = require('./normalizeDay');
// const isHoliday                  = require('../helpers/isHoliday');
// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount         = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime                = require('../helpers/overtimeBonus/isNightTime');

// const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// // ─────────────────────────────────────────────────────────────────────────────
// // toUTCMidnight
// //
// // يحول أي date لـ UTC midnight بتاع نفس اليوم
// // ده هو الـ DB key — ثابت بغض النظر عن timezone
// //
// // مثال:
// //   input:  2026-04-11T08:30:00+03:00 (مصر)
// //   output: 2026-04-11T00:00:00.000Z
// //
// // ⚠️ مهم: input "date" لازم يكون اليوم المقصود (مش وقت عشوائي)
// // لو الـ date جاي من getDayBoundaries.summaryDate → هو كمان UTC midnight تقريبًا
// // لكن نضمن ده صراحةً هنا
// // ─────────────────────────────────────────────────────────────────────────────
// function toUTCMidnight(date) {
//   const d = new Date(date);
//   return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // toLocalMidnight
// //
// // يرجع تاريخ اليوم بالـ timezone المحدد بدون وقت
// // بيُستخدم لمقارنة التواريخ في الـ business logic
// // ─────────────────────────────────────────────────────────────────────────────
// function toLocalMidnight(date, tz) {
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: tz,
//     year: 'numeric', month: '2-digit', day: '2-digit',
//   }).formatToParts(new Date(date));

//   const year  = Number(parts.find(p => p.type === 'year').value);
//   const month = Number(parts.find(p => p.type === 'month').value) - 1;
//   const day   = Number(parts.find(p => p.type === 'day').value);

//   return new Date(Date.UTC(year, month, day));
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // isPayrollLocked
// // ─────────────────────────────────────────────────────────────────────────────
// async function isPayrollLocked(userId, date, tenantId, tz) {
//   // نستخدم الـ local date بالـ timezone عشان الـ month الصح
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: tz || 'UTC',
//     year: 'numeric', month: '2-digit',
//   }).formatToParts(new Date(date));

//   const year  = Number(parts.find(p => p.type === 'year')?.value);
//   const month = Number(parts.find(p => p.type === 'month')?.value);

//   const query = {
//     user:           userId,
//     'period.year':  year,
//     'period.month': month,
//     status:         'approved',
//   };
//   if (tenantId) query.tenantId = tenantId;

//   return !!(await PayrollRun.findOne(query).lean());
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // getEmploymentPeriods
// // ─────────────────────────────────────────────────────────────────────────────
// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({
//         start:  new Date(h.startDate),
//         end:    h.endDate ? new Date(h.endDate) : null,
//         status: h.status,
//       }));
//   }
//   return [{
//     start:  new Date(user.createdAt),
//     end:    user.employmentEndedAt ? new Date(user.employmentEndedAt) : null,
//     status: 'active',
//   }];
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // resolveMultiBranchHoliday
// // ─────────────────────────────────────────────────────────────────────────────
// async function resolveMultiBranchHoliday({
//   dayStart,
//   userBranches,
//   validCheckInBranchIds,
//   userId,
//   tenantId,
//   tz,
// }) {
//   let anyHoliday              = false;
//   let attendedInHolidayBranch = false;
//   let attendedInWorkingBranch = false;
//   let holidayBranchId         = null;

//   await Promise.all(
//     userBranches.map(async (branchId) => {
//       const h = await isHoliday(dayStart, branchId, userId, tenantId, tz);
//       if (h) {
//         anyHoliday = true;
//         if (!holidayBranchId) holidayBranchId = branchId;
//         if (validCheckInBranchIds.has(String(branchId))) attendedInHolidayBranch = true;
//       } else {
//         if (validCheckInBranchIds.has(String(branchId))) attendedInWorkingBranch = true;
//       }
//     })
//   );

//   return { isHoliday: anyHoliday, attendedInHolidayBranch, attendedInWorkingBranch, holidayBranchId };
// }

// // ─────────────────────────────────────────────────────────────────────────────
// // Main
// // ─────────────────────────────────────────────────────────────────────────────
// module.exports = async function recalculateDayForUser(
//   userId,
//   tenantId,
//   date,
//   tz      = null,
//   session = null,
// ) {
//   if (!userId)   throw new Error('recalculateDayForUser: userId is required');
//   if (!tenantId) throw new Error('recalculateDayForUser: tenantId is required');
//   if (!date)     throw new Error('recalculateDayForUser: date is required');

//   const now          = new Date();
//   const tenantFilter = { tenantId };

//   // ── Step 1: جيب المستخدم ──────────────────────────────────────────────────
//   const user = await User
//     .findOne({ _id: userId, ...tenantFilter })
//     .lean()
//     .session(session);

//   if (!user) {
//     console.warn('[recalculateDayForUser] user not found:', userId?.toString());
//     return null;
//   }

//   // ── Step 2: timezone  (branch → tenant → UTC) ─────────────────────────────
//   // if (!tz) {
//   //   const tenant = await Tenant.findById(tenantId).select('timezone').lean();
//   //   tz = tenant?.timezone || 'UTC';

//   //   if (Array.isArray(user.branches) && user.branches.length === 1) {
//   //     const branchDoc = await Branch
//   //       .findById(user.branches[0])
//   //       .select('timezone')
//   //       .lean()
//   //       .session(session);
//   //     if (branchDoc?.timezone) tz = branchDoc.timezone;
//   //   }
//   // }
// // ❌ احذفي القديم كله

// // ✅ نحدد timezone من أول record مش من tenant


//   // ── Step 3: تحديد اليوم ───────────────────────────────────────────────────
//   //
//   // 🔑 المنطق الأساسي:
//   //
//   //   dayStart (summaryDate) = UTC midnight ← مفتاح ثابت في الـ DB
//   //   queryStart/queryEnd    = بالـ timezone ← لجلب سجلات الحضور الصح
//   //
//   // ليه الفصل ده مهم؟
//   //   - موظف في مصر (UTC+3) شغال 11 أبريل:
//   //     summaryDate = 2026-04-11T00:00:00.000Z  (UTC, ثابت دايمًا)
//   //     queryStart  = 2026-04-10T21:00:00.000Z  (بداية 11 أبريل بتوقيت مصر)
//   //     queryEnd    = 2026-04-11T21:00:00.000Z  (نهاية 11 أبريل بتوقيت مصر)
//   //
//   //   - لو استخدمنا getDayBoundaries.summaryDate كـ DB key:
//   //     مرة بييجي 2026-04-11T00:00:00.000Z
//   //     مرة بييجي 2026-04-10T21:00:00.000Z (لو tz اتغير)
//   //     → collision في الـ DB!
//   // ─────────────────────────────────────────────────────────────────────────

//   // // 1. الـ local date بالـ timezone (لتحديد "أنهي يوم" في نظر الموظف)
//   // const localMidnight = toLocalMidnight(date, tz);

//   // // 2. summaryDate = UTC midnight لنفس اليوم (الـ DB key)
//   // const dayStart = toUTCMidnight(localMidnight);

//   // // 3. queryStart/queryEnd = حدود اليوم الفعلية بالـ timezone (لجلب السجلات)
//   // const { queryStart, queryEnd } = getDayBoundaries(date, tz);

//   // console.log('[recalculateDayForUser] Day boundaries:', {
//   //   dayStart:   dayStart.toISOString(),
//   //   queryStart: queryStart.toISOString(),
//   //   queryEnd:   queryEnd.toISOString(),
//   //   tz,
//   // });

//   // // 🔒 Payroll lock
//   // if (await isPayrollLocked(userId, dayStart, tenantId, tz))
//   //   throw new Error('Payroll approved for this period. Recalculation is locked.');

//   // // ⛔ يوم مستقبلي
//   // const todayLocal = toLocalMidnight(now, tz);
//   // const todayUTC   = toUTCMidnight(todayLocal);
//   // if (dayStart > todayUTC) return { skipped: true, reason: 'future_day' };


//   // ✅ نجيب records الأول
// // const allDayAttendances = await Attendance.find({
// //   user: userId,
// //   tenantId,
// // }).lean();

// // ✅ timezone مش global
// tz = tz || 'UTC';
// // ✅ boundaries
// const { queryStart, queryEnd } = getDayBoundaries(date, tz);

// // ✅ day key ثابت
// const dayStart = new Date(Date.UTC(
//   queryStart.getUTCFullYear(),
//   queryStart.getUTCMonth(),
//   queryStart.getUTCDate()
// ));

// // ✅ جيب سجلات اليوم بس
// const dayAttendances = await Attendance.find({
//   user: userId,
//   tenantId,
//   checkInTime: { $gte: queryStart, $lt: queryEnd }
// }).sort({ checkInTime: 1 });


//   // ── Step 4: إجازة معتمدة + summary موجود ─────────────────────────────────
//   const [approvedLeave, existingSummary] = await Promise.all([
//     Leave.findOne({
//       user:      userId,
//       status:    'approved',
//       startDate: { $lte: dayStart },
//       endDate:   { $gte: dayStart },
//       ...tenantFilter,
//     }).lean().session(session),

//     DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter })
//       .lean().session(session),
//   ]);

//   // 🔒 Admin override: keep_leave
//   if (existingSummary?.adminOverride?.applied &&
//       existingSummary.adminOverride.decision === 'keep_leave')
//     return existingSummary;

//   // ── Step 5: فترات التوظيف ─────────────────────────────────────────────────
//   const employmentPeriods  = getEmploymentPeriods(user);
//   const dayTs              = dayStart.getTime();

//   const isInsideEmployment = employmentPeriods.some(p => {
//     // نحول فترات التوظيف لـ UTC midnight للمقارنة
//     const startTs = toUTCMidnight(toLocalMidnight(p.start, tz)).getTime();
//     const endTs   = p.end ? toUTCMidnight(toLocalMidnight(p.end, tz)).getTime() : Infinity;
//     return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
//   });

//   // ── Step 6: يوم عمل؟ ──────────────────────────────────────────────────────
//   // weekdayName بالـ timezone (عشان نعرف الاسم الصح "Sunday" إلخ)
//   // const weekdayName = new Intl.DateTimeFormat('en-US', {
//   //   weekday:  'long',
//   //   //timeZone: tz,
//   //    timeZone: effectiveTZ,
//   // }).format(queryStart); // queryStart = بداية اليوم بالـ timezone
// const baseRecord = dayAttendances[0];

// const baseTZ = baseRecord?._tz || tz;

// const weekdayName = new Intl.DateTimeFormat('en-US', {
//   weekday: 'long',
//   timeZone: baseTZ
// }).format(dayStart);


//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay       = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;

//   // ── Step 7: سجلات الحضور ─────────────────────────────────────────────────
//   // queryStart/queryEnd = الحدود الصح بالـ timezone
//   // const dayAttendances = await Attendance.find({
//   //   user:        userId,
//   //   checkInTime: { $gte: queryStart, $lt: queryEnd },
//   //   ...tenantFilter,
//   // }).sort({ checkInTime: 1 }).session(session);

// //   const dayAttendances = await Attendance.find({
// //   user: userId,
// //   tenantId,
// //   checkInTime: { $gte: queryStart, $lt: queryEnd }
// // })

//   // ── Step 8: timezone لكل فرع في السجلات (للـ display/audit فقط) ──────────
//   const branchIdsFromRecords = [
//     ...new Set(dayAttendances.map(r => r.branch?.toString()).filter(Boolean)),
//   ];

//   const branchTZDocs = await Branch.find({
//     _id: { $in: branchIdsFromRecords }, tenantId,
//   }).select('_id timezone').lean();

//   const branchTZMap = new Map();
//   branchTZDocs.forEach(b => branchTZMap.set(String(b._id), b.timezone));

//   // attach timezone لكل record (للـ display فقط — مش للحسابات)
//   dayAttendances.forEach(rec => {
//     rec._tz = branchTZMap.get(String(rec.branch))|| null;
//   });

//   // ─────────────────────────────────────────────────────────────────────────
//   // buildShiftForRecord
//   //
//   // ✅ بيستخدم queryStart الثابت (بتاع المستخدم/الـ tenant)
//   //    مش بيتغير بـ timezone الفرع
//   //
//   // وقت الشيفت (09:00 AM) = وقت بتوقيت المستخدم
//   // queryStart = بداية اليوم بتوقيت المستخدم (محسوبة مرة واحدة في Step 3)
//   // ─────────────────────────────────────────────────────────────────────────
//   const buildShiftForRecord = (_rec) => {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

//     let start = new Date(queryStart.getTime() + (sh * 60 + (sm || 0)) * 60_000);
//     let end   = new Date(queryStart.getTime() + (eh * 60 + (em || 0)) * 60_000);

//     if (user.isNightShift && end <= start) end = new Date(end.getTime() + 86_400_000);
//     return { shiftStart: start, shiftEnd: end };
//   };

//   // ── Step 9: Basic flags ───────────────────────────────────────────────────
//   const hasCheckIn          = dayAttendances.some(r => !!r.checkInTime);
//   const hasCheckOut         = dayAttendances.some(r => !!r.checkOutTime);
//   const allInvalid          = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);
//   const hasIncompleteRecord = dayAttendances.some(r => r.checkInTime && !r.checkOutTime);

//   // ── Step 10: Branches visited ─────────────────────────────────────────────
//   const branchesVisitedMap = new Map();
//   dayAttendances.forEach(rec => {
//     if (!rec.branch) return;
//     const key = String(rec.branch);
//     if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
//     if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
//   });

//   const branchDocsVisited = await Branch.find({
//     _id: { $in: [...branchesVisitedMap.keys()] }, ...tenantFilter,
//   }).session(session);

//   const branchesVisited = branchDocsVisited.map(b => ({
//     branch:     b._id,
//     name:       b.name,
//     timezone:   b.timezone,
//     hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false,
//   }));

//   // ── Step 11: حدود الشيفت العامة لليوم ────────────────────────────────────
//   let shiftStart = null;
//   let shiftEnd   = null;

//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

//     shiftStart = new Date(queryStart.getTime() + (sh * 60 + (sm || 0)) * 60_000);
//     shiftEnd   = new Date(queryStart.getTime() + (eh * 60 + (em || 0)) * 60_000);

//     if (user.isNightShift && shiftEnd <= shiftStart)
//       shiftEnd = new Date(shiftEnd.getTime() + 86_400_000);
//   }

//   // ─────────────────────────────────────────────────────────────────────────
//   // overlapsShift
//   // ─────────────────────────────────────────────────────────────────────────
//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd || !rec?.checkInTime || !rec?.checkOutTime) return true;
//     const inTime  = new Date(rec.checkInTime).getTime();
//     const outTime = new Date(rec.checkOutTime).getTime();
//     return Math.max(inTime, shiftStart.getTime()) < Math.min(outTime, shiftEnd.getTime());
//   };

//   // Invalidate خارج الشيفت
//   for (const rec of dayAttendances) {
//     if (!rec.checkInTime || !rec.checkOutTime) continue;
//     if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
//       rec.invalidated   = true;
//       rec.invalidReason = 'OUTSIDE_SHIFT';
//     }
//   }

//   // Reset utility fields
//   for (const rec of dayAttendances) {
//     rec.lateMinutes             = 0;
//     rec.earlyLeaveMinutes       = 0;
//     rec.transitFromBranch       = null;
//     rec.transitGapMinutes       = 0;
//     rec.transitPaid             = false;
//     rec.transitDeductionMinutes = 0;
//   }

//   // ─────────────────────────────────────────────────────────────────────────
//   // Valid working records
//   // ─────────────────────────────────────────────────────────────────────────
//   const validWorkingRecords = dayAttendances
//     .filter(a => {
//       if (!a || a.invalidated === true)      return false;
//       if (!a.checkInTime || !a.checkOutTime) return false;
//       if (shiftStart && shiftEnd)            return overlapsShift(a);
//       return true;
//     })
//     .sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));

//   // ── Step 12: dynamicBranchId ──────────────────────────────────────────────
//  // const firstValid    = validWorkingRecords[0] || null;
//  const firstValid = validWorkingRecords[0] || null;

//   const isMultiBranch = Array.isArray(user.branches) && user.branches.length > 1;

//   const dynamicBranchId = firstValid?.branch
//     || (isMultiBranch ? null : (user.branches?.[0] || null));

//   console.log('🔍 BRANCH CHECK:', {
//     userBranches:    user.branches?.map(b => b.toString()),
//     isMultiBranch,
//     dynamicBranchId: dynamicBranchId?.toString() || 'null',
//   });

//   // ── Step 13: Holiday resolution ───────────────────────────────────────────
//   const validCheckInBranchIds = new Set(
//     validWorkingRecords.map(r => String(r.branch)).filter(Boolean)
//   );

//   let holiday                 = null;
//   let attendedInHolidayBranch = false;
//   let attendedInWorkingBranch = false;
//   let holidayBranchId         = null;

//   if (isMultiBranch && Array.isArray(user.branches) && user.branches.length > 0) {
//     const result = await resolveMultiBranchHoliday({
//       dayStart,
//       userBranches:         user.branches,
//       validCheckInBranchIds,
//       userId,
//       tenantId,
//       tz,
//     });
//     holiday                 = result.isHoliday;
//     attendedInHolidayBranch = result.attendedInHolidayBranch;
//     attendedInWorkingBranch = result.attendedInWorkingBranch;
//     holidayBranchId         = result.holidayBranchId;
//   } else {
//     holiday = await isHoliday(dayStart, dynamicBranchId, userId, tenantId, tz);
//   }

//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);
//   const hasAnyValidWork     = validWorkingRecords.length > 0;

//   const attendedWhileNotWorking = isMultiBranch
//     ? (attendedInHolidayBranch && !attendedInWorkingBranch)
//     : (hasAnyValidWork && (holiday || !isWorkingDay));

//   // ── Step 14: Policy ───────────────────────────────────────────────────────
//   const attendancePolicy = await getEffectiveAttendancePolicy({
//     tenantId,
//     userId,
//     role:     user.role,
//     branchId: dynamicBranchId,
//     date:     dayStart,
//     timezone: tz,
//   });

//   const hasRemotePermission = user.remotePermissions?.some(p => {
//     if (p.revoked) return false;
//     const pDate       = toUTCMidnight(toLocalMidnight(p.date, tz)).getTime();
//     const branchMatch = !p.branchId || !dynamicBranchId ||
//                         p.branchId.toString() === dynamicBranchId.toString();
//     return pDate === dayStart.getTime() && branchMatch;
//   });

//   // ── Step 15: القرار النهائي ───────────────────────────────────────────────
//   let finalDayStatus      = 'working';
//   let decisionType        = null;
//   let effectiveWorkingDay = false;

//   if (!isInsideEmployment) {
//     decisionType        = 'NO_DATA';
//     finalDayStatus      = 'no_data';
//     effectiveWorkingDay = false;

//   } else if (isMultiBranch && attendedInWorkingBranch) {
//     decisionType        = 'WORKING_DAY';
//     finalDayStatus      = 'working';
//     effectiveWorkingDay = true;

//   } else if (holiday || (isMultiBranch && (attendedInHolidayBranch || !hasAnyValidWork))) {
//     decisionType        = 'NON_WORKING_DAY';
//     finalDayStatus      = 'holiday';
//     effectiveWorkingDay = false;

//   } else if (!isWorkingDay) {
//     decisionType        = 'NON_WORKING_DAY';
//     finalDayStatus      = 'non_working_day';
//     effectiveWorkingDay = false;

//   } else if (approvedLeave) {
//     decisionType        = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
//     finalDayStatus      = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
//     effectiveWorkingDay = false;

//   } else if (validWorkingRecords.length === 0) {
//     decisionType        = 'ABSENT_NO_PERMISSION';
//     finalDayStatus      = 'absent';
//     effectiveWorkingDay = true;

//   } else {
//     decisionType        = 'WORKING_DAY';
//     finalDayStatus      = 'working';
//     effectiveWorkingDay = true;
//   }

//   const workMode = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';

//   if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
//     decisionType        = 'ABSENT_NO_PERMISSION';
//     finalDayStatus      = 'absent';
//     effectiveWorkingDay = true;
//   }

//   // ── Step 16: absenceSnapshot ──────────────────────────────────────────────
//   let absenceSnapshot = null;

//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     absenceSnapshot = {
//       type:         'absent',
//       reason:       'ABSENT_NO_PERMISSION',
//       deductSalary: attendancePolicy.absence?.deductSalary === true,
//       paid:         attendancePolicy.absence?.paid === true,
//       dayRate:      attendancePolicy.absence?.deductSalary
//                       ? (attendancePolicy.absence.dayRate ?? 1) : 0,
//     };
//   }
//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = {
//       type:         'leave_unpaid',
//       reason:       'approved_unpaid_leave',
//       deductSalary: true,
//       paid:         false,
//       dayRate:      attendancePolicy.absence?.dayRate ?? 1,
//     };
//   }

//   // ── Step 17: Late / Early / Early Arrival / Late Departure ───────────────
//   let totalLateMinutes             = 0;
//   let totalEarlyLeaveMinutes       = 0;
//   let totalTransitDeductionMinutes = 0;
//   let earlyArrivalMinutes          = 0;
//   let lateDepartureMinutes         = 0;

//   if (decisionType === 'WORKING_DAY' && shiftStart && shiftEnd) {

//     // ── 17-A: Late Arrival ───────────────────────────────────────────────────
//     if (anyOverlapWithShift && firstValid?.checkInTime) {
//       const firstIn = new Date(firstValid.checkInTime);
//       const { shiftStart: recShiftStart } = buildShiftForRecord(firstValid);

//       if (firstIn > recShiftStart) {
//         const rawLate       = Math.floor((firstIn - recShiftStart) / 60_000);
//         const grace         = attendancePolicy.grace?.lateMinutes || 0;
//         const effectiveLate = Math.max(rawLate - grace, 0);

//         firstValid.lateMinutes = effectiveLate;
//         totalLateMinutes       = effectiveLate;
//         firstValid.metadata    = {
//           ...(firstValid.metadata || {}),
//           attendancePolicy: {
//             graceApplied: grace,
//             rate:         attendancePolicy.rates?.latePerMinute || 0,
//           },
//         };
//       }
//     }

//     // ── 17-B: Early Leave ────────────────────────────────────────────────────
//     if (anyOverlapWithShift) {
//       const lastRec = validWorkingRecords.reduce((acc, cur) => {
//         if (!cur?.checkOutTime) return acc;
//         if (!acc?.checkOutTime) return cur;
//         return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//       }, null);

//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         const { shiftEnd: recShiftEnd } = buildShiftForRecord(lastRec);

//         if (outTime < recShiftEnd) {
//           const rawEarly       = Math.floor((recShiftEnd - outTime) / 60_000);
//           const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//           const effectiveEarly = Math.max(rawEarly - grace, 0);

//           lastRec.earlyLeaveMinutes = effectiveEarly;
//           totalEarlyLeaveMinutes    = effectiveEarly;
//           lastRec.metadata          = {
//             ...(lastRec.metadata || {}),
//             attendancePolicy: {
//               graceApplied: grace,
//               rate:         attendancePolicy.rates?.earlyLeavePerMinute || 0,
//             },
//           };
//         }
//       }
//     }

//     // ── 17-C: Early Arrival & Late Departure (overtime) ─────────────────────
//     if (validWorkingRecords.length && firstValid) {
//       const { shiftStart: recShiftStart, shiftEnd: recShiftEnd } = buildShiftForRecord(firstValid);

//       if (firstValid.checkInTime) {
//         const inTime = new Date(firstValid.checkInTime);
//         if (inTime < recShiftStart) {
//           earlyArrivalMinutes            = Math.floor((recShiftStart - inTime) / 60_000);
//           firstValid.earlyArrivalMinutes = earlyArrivalMinutes;
//         }
//       }

//       const lastRec = validWorkingRecords.reduce((acc, cur) => {
//         if (!cur?.checkOutTime) return acc;
//         if (!acc?.checkOutTime) return cur;
//         return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//       }, null);

//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > recShiftEnd) {
//           lateDepartureMinutes         = Math.floor((outTime - recShiftEnd) / 60_000);
//           lastRec.lateDepartureMinutes = lateDepartureMinutes;
//         }
//       }
//     }
//   }

//   // ── Step 18: Transit ──────────────────────────────────────────────────────
//   const transits   = [];
//   const branchIds  = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];
//   const branchDocs = await Branch.find({ _id: { $in: branchIds }, ...tenantFilter }).lean().session(session);
//   const branchMap  = new Map();
//   for (const b of branchDocs) branchMap.set(String(b._id), b);

//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userT = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0
//       ? Number(userDoc.allowedTransitMinutes) : null;
//     const prevT = prevBranchDoc && typeof prevBranchDoc.transitThresholdMinutes === 'number'
//       ? Number(prevBranchDoc.transitThresholdMinutes) : null;
//     const currT = currBranchDoc && typeof currBranchDoc.transitThresholdMinutes === 'number'
//       ? Number(currBranchDoc.transitThresholdMinutes) : null;
//     return userT ?? prevT ?? currT ?? GLOBAL_TRANSIT_DEFAULT;
//   }

//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];
//     if (!prev.branch || !curr.branch || !prev.checkOutTime || !curr.checkInTime) continue;

//     const prevOut        = new Date(prev.checkOutTime);
//     const currIn         = new Date(curr.checkInTime);
//     const gapMinutes     = Math.max(0, Math.floor((currIn.getTime() - prevOut.getTime()) / 60_000));
//     const prevBranchDoc  = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc  = branchMap.get(String(curr.branch)) || null;
//     const threshold      = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
//     const affectsPayroll = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
//     const deductionMin   = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;

//     curr.transitFromBranch       = prev.branch;
//     curr.transitGapMinutes       = gapMinutes;
//     curr.transitPaid             = deductionMin === 0;
//     curr.transitDeductionMinutes = deductionMin;

//     transits.push({
//       fromBranch:       prev.branch,
//       fromBranchName:   prevBranchDoc?.name,
//       toBranch:         curr.branch,
//       toBranchName:     currBranchDoc?.name,
//       gapMinutes,
//       threshold,
//       deductionMinutes: deductionMin,
//       paid:             deductionMin === 0,
//       affectsPayroll,
//     });

//     totalTransitDeductionMinutes += deductionMin;
//   }

//   // ── Step 19: أوقات أول/آخر ───────────────────────────────────────────────
//   const firstCheckInTime = validWorkingRecords.length > 0
//     ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a, b) => a - b)[0]
//     : null;

//   const lastCheckOutTime = validWorkingRecords.length > 0
//     ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a, b) => b - a)[0]
//     : null;

//   // timezone الفرع لأول وآخر record (للـ display/audit)
//   const firstRecord          = validWorkingRecords[0] || null;
//   const lastRecord           = validWorkingRecords.reduce((acc, cur) => {
//     if (!cur?.checkOutTime) return acc;
//     if (!acc?.checkOutTime) return cur;
//     return new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc;
//   }, null);
// const firstCheckInTimezone = firstRecord?._tz || null;
// const lastCheckOutTimezone = lastRecord?._tz  || null;

//   // ── Step 20: Admin notes ──────────────────────────────────────────────────
//   const hasConflict = (approvedLeave && hasAnyValidWork) ||
//                       (finalDayStatus === 'absent' && hasCheckIn);

//   const adminNotes = [];

//   if (allInvalid && hasCheckIn && !isWorkingDay)
//     adminNotes.push('Attendance on non-working day (all records invalidated)');
//   else if (allInvalid && hasCheckIn)
//     adminNotes.push('All attendance records invalidated by system/admin');
//   else if (!isWorkingDay && hasCheckIn)
//     adminNotes.push('Attended on non-working day – not counted');

//   if (attendedWhileNotWorking)
//     adminNotes.push('Employee attended on a non-working day / leave. Attendance recorded for admin review.');

//   if (hasIncompleteRecord)
//     adminNotes.push('One or more attendance records have check-in without check-out and were excluded.');

//   if (decisionType === 'LEAVE_PAID')    adminNotes.push('Approved paid leave');
//   if (decisionType === 'LEAVE_UNPAID')  adminNotes.push('Approved unpaid leave');
//   if (holiday && approvedLeave)         adminNotes.push('Leave approved on holiday (no balance or salary impact)');

//   if (isMultiBranch && attendedInHolidayBranch && !attendedInWorkingBranch)
//     adminNotes.push('Employee attended in a branch that has a holiday — counted as holiday attendance.');
//   if (isMultiBranch && attendedInWorkingBranch)
//     adminNotes.push('Employee attended in a working branch despite holiday in another branch — counted as working day.');

//   console.log('🟡 CALC MINUTES', {
//     late:    totalLateMinutes,
//     early:   totalEarlyLeaveMinutes,
//     transit: totalTransitDeductionMinutes,
//   });

//   // ── Step 21: احفظ سجلات الحضور ───────────────────────────────────────────
//   // await Promise.all(dayAttendances.map(a => a.save({ session })));


//   const bulkOps = [];

// for (const rec of dayAttendances) {
//   if (rec.isModified?.()) {
//     bulkOps.push({
//       updateOne: {
//         filter: { _id: rec._id },
//         update: {
//           $set: {
//             invalidated: rec.invalidated,
//             invalidReason: rec.invalidReason,
//             lateMinutes: rec.lateMinutes,
//             earlyLeaveMinutes: rec.earlyLeaveMinutes,
//           }
//         }
//       }
//     });
//   }
// }

// if (bulkOps.length) {
//   await Attendance.bulkWrite(bulkOps, { session });
// }

//   // ── Step 22: حساب الراتب ─────────────────────────────────────────────────
//   const baseSalary   = Number(user.salary || 0);
//   const expectedDays = Number(user.requiredWorkingDays || 22);

//   const workingHoursPerDay = (() => {
//     if (user.workStartTime && user.workEndTime) {
//       const [sh, sm] = user.workStartTime.split(':').map(Number);
//       const [eh, em] = user.workEndTime.split(':').map(Number);
//       let start = sh * 60 + (sm || 0);
//       let end   = eh * 60 + (em || 0);
//       if (user.isNightShift && end <= start) end += 1440;
//       return Math.max(0, (end - start) / 60);
//     }
//     return Number(user.workingHoursPerDay || 8);
//   })();

//   const dailySalary  = expectedDays > 0 ? baseSalary / expectedDays : 0;
//   const hourlySalary = workingHoursPerDay > 0 ? dailySalary / workingHoursPerDay : 0;

//   // ── Step 23: Overtime ─────────────────────────────────────────────────────
//   const overtimePolicyBranchId = (isMultiBranch && attendedInHolidayBranch && !attendedInWorkingBranch)
//     ? holidayBranchId
//     : dynamicBranchId;

//   const overtimePolicy = await getEffectiveOvertimePolicy({
//     tenantId,
//     userId,
//     role:         user.role,
//     departmentId: user.department || null,
//     branchId:     overtimePolicyBranchId,
//     date:         dayStart,
//   });

//   const overtimeEntries = [];

//   if (overtimePolicy) {
//     const bsRule = overtimePolicy.rules?.beforeShift;
//     if (bsRule?.enabled && decisionType === 'WORKING_DAY' &&
//         earlyArrivalMinutes >= (bsRule.minMinutes || 0)) {
//       const capped = bsRule.maxMinutes
//         ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes)
//         : earlyArrivalMinutes;
//       overtimeEntries.push({
//         type:             'BEFORE_SHIFT',
//         minutes:          earlyArrivalMinutes,
//         cappedMinutes:    capped,
//         rateType:         bsRule.rateType         || 'multiplier',
//         multiplier:       bsRule.multiplier        || 1.25,
//         fixedRatePerHour: bsRule.fixedRatePerHour  || null,
//       });
//     }

//     if (decisionType === 'WORKING_DAY' && lateDepartureMinutes > 0 && lastCheckOutTime) {
//       const isNight = isNightTime(lastCheckOutTime, overtimePolicy.nightShift);
//       const rule    = isNight
//         ? overtimePolicy.rules?.afterShiftNight
//         : overtimePolicy.rules?.afterShiftDay;

//       if (rule?.enabled && lateDepartureMinutes >= (rule.minMinutes || 0)) {
//         const capped = rule.maxMinutes
//           ? Math.min(lateDepartureMinutes, rule.maxMinutes)
//           : lateDepartureMinutes;
//         overtimeEntries.push({
//           type:             isNight ? 'AFTER_SHIFT_NIGHT' : 'AFTER_SHIFT_DAY',
//           minutes:          lateDepartureMinutes,
//           cappedMinutes:    capped,
//           rateType:         rule.rateType         || 'multiplier',
//           multiplier:       rule.multiplier        || 1.25,
//           fixedRatePerHour: rule.fixedRatePerHour  || null,
//         });
//       }
//     }

//     if (attendedWhileNotWorking && hasAnyValidWork && firstCheckInTime && lastCheckOutTime) {
//       const isHolidayDay = isMultiBranch ? attendedInHolidayBranch : !!holiday;
//       const rule = isHolidayDay
//         ? overtimePolicy.rules?.holiday
//         : overtimePolicy.rules?.weeklyOff;

//       if (rule?.enabled) {
//         const workedMinutes = Math.floor(
//           (new Date(lastCheckOutTime) - new Date(firstCheckInTime)) / 60_000
//         );
//         const capped = rule.maxHours
//           ? Math.min(workedMinutes, rule.maxHours * 60)
//           : workedMinutes;
//         overtimeEntries.push({
//           type:             isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF',
//           minutes:          workedMinutes,
//           cappedMinutes:    capped,
//           rateType:         rule.rateType         || 'multiplier',
//           multiplier:       rule.multiplier        || 2.0,
//           fixedRatePerHour: rule.fixedRatePerHour  || null,
//         });
//       }
//     }

//     await OvertimeEntry.deleteMany(
//       { user: userId, date: dayStart, source: 'auto', ...tenantFilter },
//       { session }
//     );

//     for (const entry of overtimeEntries) {
//       const amount = calcOvertimeAmount(entry, hourlySalary);
//       await OvertimeEntry.create([{
//         ...entry,
//         ...tenantFilter,
//         user:         userId,
//         date:         dayStart,
//         source:       'auto',
//         hourlySalary: Number(hourlySalary.toFixed(4)),
//         amount,
//         status:       'approved',
//         policySnapshot: {
//           policyId:   overtimePolicy._id,
//           name:       overtimePolicy.name,
//           scope:      overtimePolicy.scope,
//           scopeId:    overtimePolicy.scopeId || null,
//           nightShift: overtimePolicy.nightShift,
//           capturedAt: now,
//         },
//         createdAt: now,
//         updatedAt: now,
//       }], { session });
//     }
//   }

//   // ── Step 24: overtime entries المعتمدة ───────────────────────────────────
//   const dayOvertimeEntries = await OvertimeEntry.find({
//     user: userId, date: dayStart, status: 'approved', ...tenantFilter,
//   }).lean();

//   const bonusEntries        = [];
//   const overtimeOnlyEntries = [];
//   for (const e of dayOvertimeEntries) {
//     if (e.type === 'EXCEPTIONAL') bonusEntries.push(e);
//     else overtimeOnlyEntries.push(e);
//   }

//   const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
//   const nonWorkingReason    = decisionType === 'NON_WORKING_DAY'
//     ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF')
//     : null;

//   // ── Step 25: calculatedData ───────────────────────────────────────────────
//   const calculatedData = {
//     ...tenantFilter,
//     user:   userId,
//     year:   dayStart.getUTCFullYear(),   // UTC year (consistent مع dayStart)
//     branch: firstValid?.branch || user.branch || null,
//     decisionType,
//     workMode,
//     nonWorkingReason,
//     branchesVisited,
//     date:               dayStart,         // UTC midnight = DB key ثابت
//     isWorkingDay,
//     isHoliday:          !!holiday,
//     effectiveWorkingDay,
//     hasCheckIn,
//     hasCheckOut,
//     firstCheckInTime,
//     lastCheckOutTime,
//     firstCheckInTimezone,
//     lastCheckOutTimezone,
//     attendanceCount:     dayAttendances.length,
//     workingRecordsCount: validWorkingRecords.length,
//     attendancePolicySnapshot: {
//       grace:     { ...attendancePolicy.grace },
//       rates:     { ...attendancePolicy.rates },
//       absence:   { ...attendancePolicy.absence },
//       version:   attendancePolicy.version  || 1,
//       policyId:  attendancePolicy.policyId,
//       scope:     attendancePolicy.scope,
//       scopeId:   attendancePolicy.scopeId  || null,
//       role:      attendancePolicy.role     || null,
//       capturedAt: now,
//     },
//     absenceSnapshot,
//     overtime: {
//       total:   overtimeOnlyEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
//       entries: overtimeOnlyEntries,
//     },
//     bonus: {
//       total:   bonusEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
//       entries: bonusEntries,
//     },
//     hasOvertime:                 overtimeOnlyEntries.length > 0,
//     hasBonus:                    bonusEntries.length > 0,
//     totalLateMinutes,
//     totalEarlyLeaveMinutes,
//     totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//     lateDepartureMinutes,
//     allInvalid,
//     hasInvalidRecords:           hasAnyInvalidRecord,
//     hasIncompleteRecord,
//     dayStatus:                   finalDayStatus,
//     attendedWhileNotWorking,
//     multiBranchHolidayInfo: isMultiBranch ? {
//       attendedInHolidayBranch,
//       attendedInWorkingBranch,
//       holidayBranchId,
//     } : null,
//     attendanceInfo: attendedWhileNotWorking ? {
//       checkIn:          firstCheckInTime,
//       checkOut:         lastCheckOutTime,
//       checkInTimezone:  firstCheckInTimezone,
//       checkOutTimezone: lastCheckOutTimezone,
//       reason: (isMultiBranch && attendedInHolidayBranch)
//                 ? 'holiday_branch'
//                 : holiday ? 'holiday'
//                 : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off'
//                 : 'non_working_day',
//     } : null,
//     hasConflict,
//     adminNotes,
//     records:  dayAttendances.map(r => r._id),
//     transits,
//     updatedAt: now,
//   };

//   console.log('🟢 SUMMARY SAVE', {
//     dayStart:   dayStart.toISOString(),
//     decisionType,
//     totalLateMinutes,
//     totalEarlyLeaveMinutes,
//     totalTransitDeductionMinutes,
//     isMultiBranch,
//     attendedInHolidayBranch,
//     attendedInWorkingBranch,
//   });
//   console.log('🧪 PAYROLL RATES SNAPSHOT', calculatedData.attendancePolicySnapshot);

//   // ── Step 26: احفظ DailyAttendanceSummary ─────────────────────────────────
//   try {
//     await DailyAttendanceSummary.updateOne(
//       { user: userId, date: dayStart, ...tenantFilter },
//       { $set: calculatedData },
//       { upsert: true, session }
//     );
//   } catch (err) {
//     if (err.code === 11000) {
//       await DailyAttendanceSummary.updateOne(
//         { user: userId, date: dayStart, ...tenantFilter },
//         { $set: calculatedData },
//         { session }
//       );
//     } else {
//       throw err;
//     }
//   }

//   console.log('🔥 SAVING DAY:', {
//     user:     userId,
//     date:     dayStart.toISOString(),
//     dayLocal: new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short' }).format(dayStart),
//   });

//   // ── Step 27: حدّث absent / unpaid counts ─────────────────────────────────
//   const year = dayStart.getUTCFullYear();

//   const [absentCount, unpaidLeaveCount] = await Promise.all([
//     DailyAttendanceSummary.countDocuments({
//       ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION',
//     }),
//     DailyAttendanceSummary.countDocuments({
//       ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID',
//     }),
//   ]);

//   await UserLeaveYear.updateOne(
//     { ...tenantFilter, user: userId, year },
//     {
//       $set: {
//         'unpaid.absentDays':      absentCount,
//         'unpaid.unpaidLeaveDays': unpaidLeaveCount,
//         lastCalculatedAt:         now,
//       },
//     }
//   );

//   console.log('🔴 COUNTS', {
//     absentCount, unpaidLeaveCount, year,
//     userId:   userId.toString(),
//     tenantId: tenantId?.toString(),
//   });
//   console.log('🟣 POLICY', {
//     date:  dayStart.toISOString().slice(0, 10),
//     rates: attendancePolicy.rates,
//     grace: attendancePolicy.grace,
//   });

//   return calculatedData;
// };

















// //grok ناقص
// const mongoose               = require('mongoose');
// const Attendance             = require('../models/Attendance');
// const User                   = require('../models/User');
// const UserLeaveYear          = require('../models/UserLeaveYear');
// const Branch                 = require('../models/Branch');
// const Tenant                 = require('../models/Tenant');
// const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
// const Leave                  = require('../models/leave.model');
// const PayrollRun             = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const OvertimeEntry          = require('../models/OvertimeEntry');
// const { normalizeDay, getDayBoundaries } = require('./normalizeDay');
// const isHoliday              = require('../helpers/isHoliday');
// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime            = require('../helpers/overtimeBonus/isNightTime');

// const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// // ─────────────────────────────────────────────────────────────
// // isPayrollLocked — محفوظة كما كانت
// // ─────────────────────────────────────────────────────────────
// async function isPayrollLocked(userId, date, tenantId) {
//   const year  = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const query = { 
//     user: userId, 
//     'period.year': year, 
//     'period.month': month, 
//     status: 'approved' 
//   };
//   if (tenantId) query.tenantId = tenantId;

//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// }

// // ─────────────────────────────────────────────────────────────
// // getEmploymentPeriods — محفوظة كما كانت
// // ─────────────────────────────────────────────────────────────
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
//   return [{ 
//     start: new Date(user.createdAt), 
//     end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, 
//     status: 'active' 
//   }];
// }

// // ─────────────────────────────────────────────────────────────
// // Main Function — النسخة الكاملة مع دعم per-record TZ
// // ─────────────────────────────────────────────────────────────
// module.exports = async function recalculateDayForUser(
//   userId, 
//   tenantId, 
//   inputDate, 
//   tzFromCheck = null, 
//   session = null
// ) {
//   if (!userId || !tenantId || !inputDate) {
//     throw new Error('recalculateDayForUser: userId, tenantId and date are required');
//   }

//   const now = new Date();
//   const tenantFilter = { tenantId };

//   console.log(`[recalculateDayForUser] Called → user: ${userId}, date: ${inputDate}`);

//   // 1. جلب المستخدم
//   const user = await User
//     .findOne({ _id: userId, ...tenantFilter })
//     .lean()
//     .session(session);

//   if (!user) {
//     console.warn(`[recalculateDayForUser] User not found: ${userId}`);
//     return null;
//   }

//   // 2. Tenant TZ فقط — dayStart ثابت (لا يتغير مع الفرع)
//   const tenantDoc = await Tenant.findById(tenantId).select('timezone').lean().session(session);
//   const baseTZ = tenantDoc?.timezone || 'UTC';

//   const { summaryDate: dayStart, queryStart, queryEnd } = getDayBoundaries(inputDate, baseTZ);

//   console.log(`[recalculateDayForUser] Fixed dayStart (baseTZ: ${baseTZ}): ${dayStart.toISOString()}`);

//   // 3. Payroll Lock
//   const locked = await isPayrollLocked(userId, dayStart, tenantId);
//   if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

//   // 4. Future day
//   const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
//   if (dayStart > todayUTC) return { skipped: true, reason: 'future_day' };

//   // 5. Approved Leave + Existing Summary
//   const [approvedLeave, existingSummary] = await Promise.all([
//     Leave.findOne({
//       user: userId,
//       status: 'approved',
//       startDate: { $lte: dayStart },
//       endDate: { $gte: dayStart },
//       ...tenantFilter,
//     }).lean().session(session),

//     DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter })
//       .lean().session(session),
//   ]);

//   if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
//     return existingSummary;

//   // 6. Employment Periods
//   const employmentPeriods = getEmploymentPeriods(user);
//   const dayTs = dayStart.getTime();
//   const isInsideEmployment = employmentPeriods.some(p => {
//     const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//     const endTs = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//     return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
//   });

//   // 7. جلب السجلات
//   const dayAttendances = await Attendance.find({
//     user: userId,
//     checkInTime: { $gte: queryStart, $lt: queryEnd },
//     ...tenantFilter,
//   }).sort({ checkInTime: 1 }).session(session);

//   // 8. إرفاق التايم زون لكل ريكورد (per-record TZ) ← هذا هو المطلوب
//   const branchIds = [...new Set(dayAttendances.map(r => String(r.branch)).filter(Boolean))];
//   const branchDocs = await Branch.find({ _id: { $in: branchIds }, ...tenantFilter })
//     .select('timezone')
//     .lean()
//     .session(session);

//   const branchTZMap = new Map(branchDocs.map(b => [String(b._id), b.timezone]));

//   dayAttendances.forEach(rec => {
//     rec._tz = branchTZMap.get(String(rec.branch)) || baseTZ;
//   });

//   // 9. Basic flags
//   const hasCheckIn = dayAttendances.some(r => !!r.checkInTime);
//   const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
//   const allInvalid = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

//   // Branches visited
//   const branchesVisitedMap = new Map();
//   dayAttendances.forEach(rec => {
//     if (!rec.branch) return;
//     const key = String(rec.branch);
//     if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
//     if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
//   });

//   const branchDocsVisited = await Branch.find({
//     _id: { $in: [...branchesVisitedMap.keys()] },
//     ...tenantFilter,
//   }).session(session);

//   const branchesVisited = branchDocsVisited.map(b => ({
//     branch: b._id,
//     name: b.name,
//     hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false,
//   }));

//   // 10. Shift + Late/Early calculations — per record
//   let totalLateMinutes = 0;
//   let totalEarlyLeaveMinutes = 0;
//   let totalTransitDeductionMinutes = 0;
//   let earlyArrivalMinutes = 0;
//   let lateDepartureMinutes = 0;

//   const validWorkingRecords = [];

//   for (const rec of dayAttendances) {
//     if (rec.invalidated === true || !rec.checkInTime || !rec.checkOutTime) continue;

//     // Shift boundaries per record using its own _tz
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime || '00:00').split(':').map(Number);

//     const workStart = new Date(rec.checkInTime.getTime() - (rec.checkInTime.getTime() % (24*60*60*1000)) + (sh * 60 + sm) * 60 * 1000);
//     let   workEnd   = new Date(rec.checkInTime.getTime() - (rec.checkInTime.getTime() % (24*60*60*1000)) + (eh * 60 + em) * 60 * 1000);

//     if (user.isNightShift && workEnd <= workStart) {
//       workEnd.setUTCDate(workEnd.getUTCDate() + 1);
//     }

//     const inTime = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);

//     const overlaps = Math.max(inTime.getTime(), workStart.getTime()) < Math.min(outTime.getTime(), workEnd.getTime());

//     if (!overlaps) {
//       rec.invalidated = true;
//       rec.invalidReason = 'OUTSIDE_SHIFT';
//       continue;
//     }

//     validWorkingRecords.push(rec);

//     // Late
//     if (inTime > workStart) {
//       const rawLate = Math.floor((inTime - workStart) / 60000);
//       const grace = 0; // يمكنك إضافة grace من attendancePolicy لاحقاً
//       rec.lateMinutes = Math.max(rawLate - grace, 0);
//       totalLateMinutes += rec.lateMinutes;
//     }

//     // Early Leave
//     if (outTime < workEnd) {
//       const rawEarly = Math.floor((workEnd - outTime) / 60000);
//       const grace = 0;
//       rec.earlyLeaveMinutes = Math.max(rawEarly - grace, 0);
//       totalEarlyLeaveMinutes += rec.earlyLeaveMinutes;
//     }
//   }

//   const hasAnyValidWork = validWorkingRecords.length > 0;

//   // 11. Final Decision
//   const isMultiBranch = Array.isArray(user.branches) && user.branches.length > 1;
//   const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

//   const holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId);

//   let decisionType = null;
//   let finalDayStatus = 'working';
//   let effectiveWorkingDay = false;

//   if (!isInsideEmployment) {
//     decisionType = 'NO_DATA'; finalDayStatus = 'no_data';
//   } else if (holiday) {
//     decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'holiday';
//   } else if (validWorkingRecords.length === 0) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent';
//     effectiveWorkingDay = true;
//   } else {
//     decisionType = 'WORKING_DAY'; finalDayStatus = 'working';
//     effectiveWorkingDay = true;
//   }

//   const workMode = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';

//   if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   }

//   // Absence Snapshot
//   let absenceSnapshot = null;
//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     absenceSnapshot = { type: 'absent', reason: 'ABSENT_NO_PERMISSION', deductSalary: true, paid: false, dayRate: 1 };
//   }
//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = { type: 'leave_unpaid', reason: 'approved_unpaid_leave', deductSalary: true, paid: false, dayRate: 1 };
//   }

//   // 12. Save
//   const calculatedData = {
//     ...tenantFilter,
//     user: userId,
//     year: dayStart.getUTCFullYear(),
//     branch: validWorkingRecords[0]?.branch || user.branch || null,
//     decisionType,
//     workMode,
//     nonWorkingReason: decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null,
//     branchesVisited,
//     date: dayStart,
//     isWorkingDay: true,
//     isHoliday: !!holiday,
//     effectiveWorkingDay,
//     hasCheckIn,
//     hasCheckOut,
//     firstCheckInTime: validWorkingRecords[0]?.checkInTime || null,
//     lastCheckOutTime: validWorkingRecords[validWorkingRecords.length-1]?.checkOutTime || null,
//     attendanceCount: dayAttendances.length,
//     workingRecordsCount: validWorkingRecords.length,
//     totalLateMinutes,
//     totalEarlyLeaveMinutes,
//     totalTransitDeductionMinutes: 0,
//     earlyArrivalMinutes: 0,
//     lateDepartureMinutes: 0,
//     allInvalid,
//     hasInvalidRecords: dayAttendances.some(r => r.invalidated === true),
//     hasIncompleteRecord: dayAttendances.some(r => r.checkInTime && !r.checkOutTime),
//     dayStatus: finalDayStatus,
//     attendedWhileNotWorking: false,
//     hasConflict: false,
//     adminNotes: [],
//     records: dayAttendances.map(r => r._id),
//     transits: [],
//     updatedAt: now,
//   };

//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart, ...tenantFilter },
//     { $set: calculatedData },
//     { upsert: true, session }
//   );

//   // Update UserLeaveYear counts
//   const year = dayStart.getUTCFullYear();
//   const [absentCount, unpaidLeaveCount] = await Promise.all([
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
//   ]);

//   await UserLeaveYear.updateOne(
//     { ...tenantFilter, user: userId, year },
//     { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: now } }
//   );

//   console.log(`[recalculateDayForUser] Completed → Decision: ${decisionType} | baseTZ: ${baseTZ}`);

//   return calculatedData;
// };




















// //
// /* ============================================================
//    helpers/recalculateDayForUser.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ Per-record timezone support (من نسخة Grok)
//    ✅ المنطق الأصلي محفوظ 100% (late/early/transit/overtime/bonus/leave)
//    ============================================================ */

// const mongoose               = require('mongoose');
// const Attendance             = require('../models/Attendance');
// const User                   = require('../models/User');
// const UserLeaveYear          = require('../models/UserLeaveYear');
// const Branch                 = require('../models/Branch');
// const Tenant                 = require('../models/Tenant');
// const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
// const Leave                  = require('../models/leave.model');
// const PayrollRun             = require('../models/PayrollRun');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const OvertimeEntry          = require('../models/OvertimeEntry');
// const { normalizeDay, getDayBoundaries } = require('./normalizeDay');
// const isHoliday              = require('../helpers/isHoliday');
// const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
// const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
// const isNightTime            = require('../helpers/overtimeBonus/isNightTime');

// const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// // ─────────────────────────────────────────────────────────────
// // isPayrollLocked
// // ─────────────────────────────────────────────────────────────
// async function isPayrollLocked(userId, date, tenantId) {
//   const year  = date.getFullYear();
//   const month = date.getMonth() + 1;

//   const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
//   if (tenantId) query.tenantId = tenantId;

//   const run = await PayrollRun.findOne(query).lean();
//   return !!run;
// }

// // ─────────────────────────────────────────────────────────────
// // getEmploymentPeriods
// // ─────────────────────────────────────────────────────────────
// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status }));
//   }
//   return [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, status: 'active' }];
// }

// // ─────────────────────────────────────────────────────────────
// // Main Function
// // ─────────────────────────────────────────────────────────────
// module.exports = async function recalculateDayForUser(
//   userId,
//   tenantId,
//   inputDate,
//   tzFromCheck = null,
//   session = null
// ) {
//   if (!userId || !tenantId || !inputDate) {
//     throw new Error('recalculateDayForUser: userId, tenantId and date are required');
//   }

//   const now = new Date();
//   const tenantFilter = { tenantId };

//   console.log(`[recalculateDayForUser] Called → user: ${userId}, date: ${inputDate}`);

//   // ── 1. Tenant TZ — dayStart ثابت (لا يتغير مع الفرع) ──────
//   const tenantDoc = await Tenant.findById(tenantId).select('timezone').lean().session(session);
//   const baseTZ = tenantDoc?.timezone || 'UTC';

//   const { summaryDate: dayStart, queryStart, queryEnd } = getDayBoundaries(inputDate, baseTZ);

//   console.log(`[recalculateDayForUser] Fixed dayStart (baseTZ: ${baseTZ}): ${dayStart.toISOString()}`);





//   // ── 2. Payroll Lock ────────────────────────────────────────
//   const locked = await isPayrollLocked(userId, dayStart, tenantId);
//   if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

//   // ── 3. Future day ─────────────────────────────────────────
//   const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
//   if (dayStart > todayUTC) return { skipped: true, reason: 'future_day' };

//   // ── 4. Parallel: User + Leave + Existing Summary ──────────
//   const [user, approvedLeave, existingSummary] = await Promise.all([
//     User.findOne({ _id: userId, ...tenantFilter }).lean().session(session),

//     Leave.findOne({
//       user:      userId,
//       status:    'approved',
//       startDate: { $lte: dayStart },
//       endDate:   { $gte: dayStart },
//       ...tenantFilter,
//     }).lean().session(session),

//     DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter })
//       .lean().session(session),
//   ]);

//   if (!user) {
//     console.warn(`[recalculateDayForUser] User not found: ${userId}`);
//     return null;
//   }


//   // effectiveBranchId (يعتمد على user)
//     const isMultiBranch     = Array.isArray(user.branches) && user.branches.length > 1;
//   const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

//   console.log('🔍 BRANCH CHECK:', { userBranches: user.branches?.map(b => b.toString()), isMultiBranch, effectiveBranchId: effectiveBranchId?.toString() });


//   //
// // ✅ جيب branch TZ الخاص بالموظف
//   const effectiveBranchDoc = effectiveBranchId
//   ? await Branch.findById(effectiveBranchId).select('timezone').lean()
//   : null;

// const effectiveTZ = effectiveBranchDoc?.timezone || baseTZ; // branch أو tenant fallback

//   // ── 5. Admin Override: keep_leave ─────────────────────────
//   if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
//     return existingSummary;

//   // ── 6. Employment Periods ─────────────────────────────────
//   const employmentPeriods = getEmploymentPeriods(user);
//   const dayTs = dayStart.getTime();

//   const isInsideEmployment = employmentPeriods.some(p => {
//     const startTs = new Date(p.start).setHours(0, 0, 0, 0);
//     const endTs   = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
//     return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
//   });

//   // ── 7. Working Day check ───────────────────────────────────
//   const weekdayName        = dayStart.toLocaleString('en-US', { weekday: 'long' });
//   const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
//   const isWorkingDay       = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;



//   // ── 8. Holiday check ──────────────────────────────────────
//   const holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId,effectiveTZ);

//   // ── 9. Attendance Records (per-record TZ) ─────────────────
//   const dayAttendances = await Attendance.find({
//     user: userId,
//     checkInTime: { $gte: queryStart, $lt: queryEnd },
//     ...tenantFilter,
//   }).sort({ checkInTime: 1 }).session(session);

//   // إرفاق التايم زون لكل ريكورد (per-record TZ)
//   const branchIds = [...new Set(dayAttendances.map(r => String(r.branch)).filter(Boolean))];
//   const branchDocs = await Branch.find({ _id: { $in: branchIds }, ...tenantFilter })
//     .select('timezone')
//     .lean()
//     .session(session);

//   const branchTZMap = new Map(branchDocs.map(b => [String(b._id), b.timezone]));

//   dayAttendances.forEach(rec => {
//     rec._tz = branchTZMap.get(String(rec.branch)) || baseTZ;
//   });

//   // ── 10. Basic flags ───────────────────────────────────────
//   const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
//   const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
//   const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

//   // Branches visited
//   const branchesVisitedMap = new Map();
//   dayAttendances.forEach(rec => {
//     if (!rec.branch) return;
//     const key = String(rec.branch);
//     if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
//     if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
//   });

//   const branchDocsVisited = await Branch.find({
//     _id: { $in: [...branchesVisitedMap.keys()] },
//     ...tenantFilter,
//   }).session(session);

//   const branchesVisited = branchDocsVisited.map(b => ({
//     branch:     b._id,
//     name:       b.name,
//     hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false,
//   }));

//   // ── 11. Shift Boundaries ──────────────────────────────────
//   let shiftStart = null, shiftEnd = null;
//   if (user.workStartTime && user.workEndTime) {
//     const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
//     const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);
//     shiftStart = new Date(dayStart); shiftStart.setHours(sh || 0, sm || 0, 0, 0);
//     shiftEnd   = new Date(dayStart); shiftEnd.setHours(eh || 0, em || 0, 0, 0);
//     const startMinutes = sh * 60 + (sm || 0);
//     const endMinutes   = eh * 60 + (em || 0);
//     if (user.isNightShift && endMinutes <= startMinutes) shiftEnd.setDate(shiftEnd.getDate() + 1);
//   }

//   const overlapsShift = (rec) => {
//     if (!shiftStart || !shiftEnd) return true;
//     const inTime  = new Date(rec.checkInTime);
//     const outTime = new Date(rec.checkOutTime);
//     return Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime());
//   };

//   // ── 12. Auto-invalidate outside shift ─────────────────────
//   for (const rec of dayAttendances) {
//     if (!rec.checkInTime || !rec.checkOutTime) continue;
//     if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
//       rec.invalidated   = true;
//       rec.invalidReason = 'OUTSIDE_SHIFT';
//     }
//   }

//   // Reset utility fields
//   for (const rec of dayAttendances) {
//     rec.lateMinutes          = 0;
//     rec.earlyLeaveMinutes    = 0;
//     rec.transitFromBranch    = null;
//     rec.transitGapMinutes    = 0;
//     rec.transitPaid          = false;
//     rec.transitDeductionMinutes = 0;
//   }

//   // ── 13. Valid Working Records ─────────────────────────────
//   const validWorkingRecords = dayAttendances.filter(a => {
//     if (a.invalidated === true || !a.checkInTime || !a.checkOutTime) return false;
//     if (shiftStart && shiftEnd) {
//       const inTime  = new Date(a.checkInTime);
//       const outTime = new Date(a.checkOutTime);
//       if (!(Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime()))) return false;
//     }
//     return true;
//   }).sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));

//   const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);
//   const workingRecordsCount = validWorkingRecords.length;
//   const hasAnyValidWork     = validWorkingRecords.length > 0;
//   const firstValid          = validWorkingRecords[0];

//   // ── 14. Attendance Policy ─────────────────────────────────
//   const attendancePolicy = await getEffectiveAttendancePolicy({
//     tenantId,
//     userId,
//     role:     user.role,
//     branchId: effectiveBranchId,
//     date:     dayStart,
//   timezone: effectiveTZ,  // ✅ branch TZ أو tenant كـ fallback
   
//   });

//   // Remote Permission
//   const hasRemotePermission = user.remotePermissions?.some(p => {
//     if (p.revoked) return false;
//     const pDate      = normalizeDay(p.date).getTime();
//     const branchMatch = !p.branchId || !effectiveBranchId || p.branchId.toString() === effectiveBranchId.toString();
//     return pDate === dayStart.getTime() && branchMatch;
//   });

//   // ── 15. Final Decision ────────────────────────────────────
//   let decisionType        = null;
//   let finalDayStatus      = 'working';
//   let effectiveWorkingDay = false;

//   if (!isInsideEmployment) {
//     decisionType = 'NO_DATA'; finalDayStatus = 'no_data'; effectiveWorkingDay = false;
//   } else if (holiday) {
//     decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'holiday'; effectiveWorkingDay = false;
//   } else if (!isWorkingDay) {
//     decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'non_working_day'; effectiveWorkingDay = false;
//   } else if (approvedLeave) {
//     decisionType     = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
//     finalDayStatus   = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
//     effectiveWorkingDay = false;
//   } else if (validWorkingRecords.length === 0) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   } else {
//     decisionType = 'WORKING_DAY'; finalDayStatus = 'working'; effectiveWorkingDay = true;
//   }

//   const workMode             = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';
//   const attendedWhileNotWorking = hasAnyValidWork && (holiday || !isWorkingDay);

//   if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
//     decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
//   }

//   // ── 16. Absence Snapshot ──────────────────────────────────
//   let absenceSnapshot = null;
//   if (decisionType === 'ABSENT_NO_PERMISSION') {
//     absenceSnapshot = {
//       type:         'absent',
//       reason:       'ABSENT_NO_PERMISSION',
//       deductSalary: attendancePolicy.absence?.deductSalary === true,
//       paid:         attendancePolicy.absence?.paid === true,
//       dayRate:      attendancePolicy.absence?.deductSalary ? (attendancePolicy.absence.dayRate ?? 1) : 0,
//     };
//   }
//   if (decisionType === 'LEAVE_UNPAID') {
//     absenceSnapshot = {
//       type:         'leave_unpaid',
//       reason:       'approved_unpaid_leave',
//       deductSalary: true,
//       paid:         false,
//       dayRate:      attendancePolicy.absence?.dayRate ?? 1,
//     };
//   }

//   // ── 17. Late / Early Leave / Early Arrival / Late Departure ──
//   let totalLateMinutes            = 0;
//   let totalEarlyLeaveMinutes      = 0;
//   let totalTransitDeductionMinutes = 0;
//   let earlyArrivalMinutes         = 0;
//   let lateDepartureMinutes        = 0;

//   if (decisionType === 'WORKING_DAY') {
//     // Late arrival
//     if (shiftStart && shiftEnd && anyOverlapWithShift) {
//       const firstRec = validWorkingRecords[0];
//       const firstIn  = new Date(firstRec.checkInTime);
//       if (firstIn > shiftStart) {
//         const rawLate       = Math.floor((firstIn - shiftStart) / 60000);
//         const grace         = attendancePolicy.grace?.lateMinutes || 0;
//         const effectiveLate = Math.max(rawLate - grace, 0);
//         firstRec.lateMinutes = effectiveLate;
//         totalLateMinutes     = effectiveLate;
//         firstRec.metadata    = { ...(firstRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.latePerMinute || 0 } };
//       }
//     }

//     // Early leave
//     if (shiftStart && shiftEnd && anyOverlapWithShift) {
//       const lastRec = validWorkingRecords.reduce((acc, cur) => (
//         !acc ? cur : !cur.checkOutTime ? acc : !acc.checkOutTime ? cur :
//         new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc
//       ), null);

//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > shiftStart && outTime < shiftEnd) {
//           const rawEarly       = Math.floor((shiftEnd - outTime) / 60000);
//           const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
//           const effectiveEarly = Math.max(rawEarly - grace, 0);
//           lastRec.earlyLeaveMinutes = effectiveEarly;
//           totalEarlyLeaveMinutes    = effectiveEarly;
//           lastRec.metadata          = { ...(lastRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.earlyLeavePerMinute || 0 } };
//         }
//       }
//     }

//     // Early arrival & late departure
//     if (shiftStart && shiftEnd && validWorkingRecords.length) {
//       const firstRec = validWorkingRecords[0];
//       const lastRec  = validWorkingRecords.reduce((acc, cur) => (
//         !acc ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc
//       ), null);

//       if (firstRec.checkInTime) {
//         const inTime = new Date(firstRec.checkInTime);
//         if (inTime < shiftStart) {
//           earlyArrivalMinutes          = Math.floor((shiftStart - inTime) / 60000);
//           firstRec.earlyArrivalMinutes = earlyArrivalMinutes;
//         }
//       }
//       if (lastRec?.checkOutTime) {
//         const outTime = new Date(lastRec.checkOutTime);
//         if (outTime > shiftEnd) {
//           lateDepartureMinutes          = Math.floor((outTime - shiftEnd) / 60000);
//           lastRec.lateDepartureMinutes  = lateDepartureMinutes;
//         }
//       }
//     }
//   }

//   // ── 18. Transit ───────────────────────────────────────────
//   const transitBranchIds = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];
//   const transitBranches  = await Branch.find({ _id: { $in: transitBranchIds }, ...tenantFilter }).lean().session(session);
//   const branchMap = new Map();
//   for (const b of transitBranches) branchMap.set(String(b._id), b);

//   function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
//     const userTransit = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
//     const prevTransit = prevBranchDoc && typeof prevBranchDoc.transitThresholdMinutes === 'number' && prevBranchDoc.transitThresholdMinutes != null ? Number(prevBranchDoc.transitThresholdMinutes) : null;
//     const currTransit = currBranchDoc && typeof currBranchDoc.transitThresholdMinutes === 'number' && currBranchDoc.transitThresholdMinutes != null ? Number(currBranchDoc.transitThresholdMinutes) : null;
//     return userTransit ?? prevTransit ?? currTransit ?? GLOBAL_TRANSIT_DEFAULT;
//   }

//   const transits = [];
//   for (let i = 1; i < validWorkingRecords.length; i++) {
//     const prev = validWorkingRecords[i - 1];
//     const curr = validWorkingRecords[i];
//     if (!prev.branch || !curr.branch) continue;
//     const prevOut = new Date(prev.checkOutTime);
//     const currIn  = new Date(curr.checkInTime);
//     if (!prevOut || !currIn) continue;
//     const gapMinutes    = Math.max(0, Math.floor((currIn.getTime() - prevOut.getTime()) / 60000));
//     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
//     const currBranchDoc = branchMap.get(String(curr.branch)) || null;
//     const threshold     = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
//     const affectsPayroll = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
//     const deductionMinutes = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;
//     curr.transitFromBranch       = prev.branch;
//     curr.transitGapMinutes       = gapMinutes;
//     curr.transitPaid             = deductionMinutes === 0;
//     curr.transitDeductionMinutes = deductionMinutes;
//     transits.push({
//       fromBranch:      prev.branch,
//       fromBranchName:  prevBranchDoc?.name,
//       toBranch:        curr.branch,
//       toBranchName:    currBranchDoc?.name,
//       gapMinutes, threshold, deductionMinutes,
//       paid:            deductionMinutes === 0,
//       affectsPayroll,
//     });
//     totalTransitDeductionMinutes += deductionMinutes;
//   }

//   // ── 19. First / Last times ────────────────────────────────
//   const firstCheckInTime = validWorkingRecords.length > 0
//     ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a, b) => a - b)[0]
//     : null;
//   const lastCheckOutTime = validWorkingRecords.length > 0
//     ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a, b) => b - a)[0]
//     : null;

//   // ── 20. Admin Notes ───────────────────────────────────────
//   const hasConflict = (approvedLeave && hasAnyValidWork) || (finalDayStatus === 'absent' && hasCheckIn);
//   let adminNote = null;
//   if (allInvalid && hasCheckIn && !isWorkingDay)  adminNote = 'Attendance on non-working day (all records invalidated)';
//   else if (allInvalid && hasCheckIn)              adminNote = 'All attendance records invalidated by system/admin';
//   else if (!isWorkingDay && hasCheckIn)           adminNote = 'Attended on non-working day – not counted';
//   if (attendedWhileNotWorking)                    adminNote = 'Employee attended on a non-working day / leave. Attendance recorded for admin review.';

//   const adminNotes = [];
//   if (adminNote)                        adminNotes.push(adminNote);
//   if (decisionType === 'LEAVE_PAID')    adminNotes.push('Approved paid leave');
//   if (decisionType === 'LEAVE_UNPAID')  adminNotes.push('Approved unpaid leave');
//   if (holiday && approvedLeave)         adminNotes.push('Leave approved on holiday (no balance or salary impact)');

//   console.log('🟡 CALC MINUTES', { late: totalLateMinutes, early: totalEarlyLeaveMinutes, transit: totalTransitDeductionMinutes });

//   // ── 21. Save Attendance Records ───────────────────────────
//   await Promise.all(dayAttendances.map(a => a.save({ session })));

//   // ── 22. Hourly Salary Calculation ─────────────────────────
//   const baseSalary         = Number(user.salary || 0);
//   const expectedDays       = Number(user.requiredWorkingDays || 22);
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

//   // ── 23. Overtime Policy & Entries ─────────────────────────
//   const overtimePolicy = await getEffectiveOvertimePolicy({
//     tenantId,
//     userId,
//     role:         user.role,
//     departmentId: user.departments || null,
//     branchId:     effectiveBranchId,
//     date:         dayStart,
//   });

//   const overtimeEntries = [];

//   if (overtimePolicy) {
//     // Before shift overtime
//     const bsRule = overtimePolicy.rules?.beforeShift;
//     if (bsRule?.enabled && decisionType === 'WORKING_DAY' && earlyArrivalMinutes >= (bsRule.minMinutes || 0)) {
//       const capped = bsRule.maxMinutes ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes) : earlyArrivalMinutes;
//       overtimeEntries.push({
//         type: 'BEFORE_SHIFT', minutes: earlyArrivalMinutes, cappedMinutes: capped,
//         rateType: bsRule.rateType || 'multiplier', multiplier: bsRule.multiplier || 1.25, fixedRatePerHour: bsRule.fixedRatePerHour || null,
//       });
//     }

//     // After shift overtime (day / night)
//     if (decisionType === 'WORKING_DAY' && lateDepartureMinutes > 0 && lastCheckOutTime) {
//       const lastRecord = validWorkingRecords[validWorkingRecords.length - 1];
//       const recordTZ   = lastRecord?._tz || effectiveTZ;
//       const isNight = isNightTime(lastCheckOutTime, overtimePolicy.nightShift,recordTZ);
//       const rule    = isNight ? overtimePolicy.rules?.afterShiftNight : overtimePolicy.rules?.afterShiftDay;
//       if (rule?.enabled && lateDepartureMinutes >= (rule.minMinutes || 0)) {
//         const capped = rule.maxMinutes ? Math.min(lateDepartureMinutes, rule.maxMinutes) : lateDepartureMinutes;
//         overtimeEntries.push({
//           type: isNight ? 'AFTER_SHIFT_NIGHT' : 'AFTER_SHIFT_DAY',
//           minutes: lateDepartureMinutes, cappedMinutes: capped,
//           rateType: rule.rateType || 'multiplier', multiplier: rule.multiplier || 1.25, fixedRatePerHour: rule.fixedRatePerHour || null,
//         });
//       }
//     }

//     // Holiday / Weekly-off overtime
//     if (attendedWhileNotWorking && hasAnyValidWork && firstCheckInTime && lastCheckOutTime) {
//       const isHolidayDay = !!holiday;
//       const rule = isHolidayDay ? overtimePolicy.rules?.holiday : overtimePolicy.rules?.weeklyOff;
//       if (rule?.enabled) {
//         const workedMinutes = Math.floor((new Date(lastCheckOutTime) - new Date(firstCheckInTime)) / 60000);
//         const capped        = rule.maxHours ? Math.min(workedMinutes, rule.maxHours * 60) : workedMinutes;
//         overtimeEntries.push({
//           type: isHolidayDay ? 'HOLIDAY' : 'WEEKLY_OFF',
//           minutes: workedMinutes, cappedMinutes: capped,
//           rateType: rule.rateType || 'multiplier', multiplier: rule.multiplier || 2.0, fixedRatePerHour: rule.fixedRatePerHour || null,
//         });
//       }
//     }

//     // Delete old auto overtime entries and recreate
//     await OvertimeEntry.deleteMany({ user: userId, date: dayStart, source: 'auto', ...tenantFilter }, { session });

//     for (const entry of overtimeEntries) {
//       const amount = calcOvertimeAmount(entry, hourlySalary);
//       await OvertimeEntry.create([{
//         ...entry,
//         ...tenantFilter,
//         user: userId, date: dayStart, source: 'auto',
//         hourlySalary: Number(hourlySalary.toFixed(4)),
//         amount, status: 'approved',
//         policySnapshot: {
//           policyId:    overtimePolicy._id,
//           name:        overtimePolicy.name,
//           scope:       overtimePolicy.scope,
//           scopeId:     overtimePolicy.scopeId || null,
//           nightShift:  overtimePolicy.nightShift,
//           capturedAt:  new Date(),
//         },
//         createdAt: new Date(), updatedAt: new Date(),
//       }], { session });
//     }
//   }

//   // ── 24. Fetch final overtime + bonus entries ──────────────
//   const dayOvertimeEntries = await OvertimeEntry.find({
//     user: userId, date: dayStart, status: 'approved', ...tenantFilter,
//   }).lean();

//   const bonusEntries    = dayOvertimeEntries.filter(e => e.type === 'EXCEPTIONAL');
//   const overtimeOnlyEntries = dayOvertimeEntries.filter(e => e.type !== 'EXCEPTIONAL');

//   // ── 25. Non-working reason ────────────────────────────────
//   const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
//   const nonWorkingReason    = decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null;

//   // ── 26. Build calculatedData ──────────────────────────────
//   const calculatedData = {
//     ...tenantFilter,
//     user: userId,
//     year: dayStart.getUTCFullYear(),
//     branch:       firstValid?.branch || user.branch || null,
//     decisionType, workMode, nonWorkingReason, branchesVisited,
//     date:         dayStart,
//     isWorkingDay,
//     isHoliday:    !!holiday,
//     effectiveWorkingDay,
//     hasCheckIn,
//     hasCheckOut,
//     firstCheckInTime,
//     lastCheckOutTime,
//     attendanceCount:     dayAttendances.length,
//     workingRecordsCount: validWorkingRecords.length,
//     attendancePolicySnapshot: {
//       grace:      { ...attendancePolicy.grace },
//       rates:      { ...attendancePolicy.rates },
//       absence:    { ...attendancePolicy.absence },
//       version:    attendancePolicy.version || 1,
//       policyId:   attendancePolicy.policyId,
//       scope:      attendancePolicy.scope,
//       scopeId:    attendancePolicy.scopeId || null,
//       role:       attendancePolicy.role || null,
//       capturedAt: new Date(),
//     },
//     absenceSnapshot,
//     overtime: {
//       total:   overtimeOnlyEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
//       entries: overtimeOnlyEntries,
//     },
//     bonus: {
//       total:   bonusEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
//       entries: bonusEntries,
//     },
//     hasOvertime: overtimeOnlyEntries.length > 0,
//     hasBonus:    bonusEntries.length > 0,
//     totalLateMinutes,
//     totalEarlyLeaveMinutes,
//     totalTransitDeductionMinutes,
//     earlyArrivalMinutes,
//     lateDepartureMinutes,
//     allInvalid,
//     hasInvalidRecords: hasAnyInvalidRecord,
//     hasIncompleteRecord: dayAttendances.some(r => r.checkInTime && !r.checkOutTime),
//     dayStatus: finalDayStatus,
//     attendedWhileNotWorking,
//     attendanceInfo: attendedWhileNotWorking ? {
//       checkIn:  firstCheckInTime,
//       checkOut: lastCheckOutTime,
//       reason:   holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day',
//     } : null,
//     hasConflict,
//     adminNotes,
//     records:   dayAttendances.map(r => r._id),
//     transits,
//     updatedAt: now,
//   };

//   console.log('🟢 SUMMARY SAVE', { decisionType, totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes });
//   console.log('🧪 PAYROLL RATES SNAPSHOT', calculatedData.attendancePolicySnapshot);

//   // ── 27. Upsert DailyAttendanceSummary ─────────────────────
//   await DailyAttendanceSummary.updateOne(
//     { user: userId, date: dayStart, ...tenantFilter },
//     { $set: calculatedData },
//     { upsert: true, session }
//   );

//   // ── 28. Update UserLeaveYear counts ───────────────────────
//   const year = dayStart.getUTCFullYear();

//   const [absentCount, unpaidLeaveCount] = await Promise.all([
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
//     DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
//   ]);

//   await UserLeaveYear.updateOne(
//     { ...tenantFilter, user: userId, year },
//     { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: now } }
//   );

//   console.log('🔴 COUNTS', { absentCount, unpaidLeaveCount, year, userId: userId.toString(), tenantId: tenantId?.toString() });
//   console.log('🟣 POLICY', { date: dayStart.toISOString().slice(0, 10), rates: attendancePolicy.rates, grace: attendancePolicy.grace });
//   console.log(`[recalculateDayForUser] Completed → Decision: ${decisionType} | baseTZ: ${baseTZ}`);

//   return calculatedData;
// };




















// الحاجة______	تتحسب/تتعرض على أساس مين
// check-in / check-out display 👉	timezone الفرع (record)
// الحسابات (late / early / shift)👉	workTimezone الموظف
// summary day grouping	👉 effectiveTZ


//holiday interpreted by holiday/branch timezone

// الموظف يشوف:
// كل حضور بتوقيت الفرع اللي حضر فيه
// السيستم يحسب:
// كله بتوقيت الموظف (policy)

/**
 * 
 * -The overtime time zone depends on the scope according to the time zone policy and is calculated per record for each attendance record for the entire day.
 * 
 *  -In the case of an employee attending more than one branch on the same day, the overtime for the branch scope and department scope is ignored. */

//recalculateDayForUser.js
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

const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

async function isPayrollLocked(userId, date, tenantId) {
  const year  = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
  if (tenantId) query.tenantId = tenantId;
  const run = await PayrollRun.findOne(query).lean();
  return !!run;
}

// function getEmploymentPeriods(user) {
//   if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
//     return user.employmentHistory
//       .filter(h => h.startDate)
//       .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status ,
//            startTimezoneSnapshot: h.startTimezoneSnapshot || null,   
//         endTimezoneSnapshot:   h.endTimezoneSnapshot   || null,  
//       }));
//   }
//   return [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, status: 'active', startTimezoneSnapshot: null, endTimezoneSnapshot: null  }];
// }

module.exports = async function recalculateDayForUser(userId, tenantId, inputDate, tzFromCheck = null, session = null) {
  if (!userId || !tenantId || !inputDate)
    throw new Error('recalculateDayForUser: userId, tenantId and date are required');

console.log("🔥 RECALC STARTED", {
  userId,
  tenantId,
  inputDate
});
  
  const now          = new Date();
  const tenantFilter = { tenantId };

  // console.log(`[recalculateDayForUser] Called → user: ${userId}, date: ${inputDate}`);

  // ── 1. Tenant ──────────────────────────────────────────────
  const tenantDoc = await Tenant.findById(tenantId).select('timezone').lean().session(session);
  const tenantTZ  = tenantDoc?.timezone || 'UTC';

  // ── 2. User ────────────────────────────────────────────────
  const user = await User.findOne({ _id: userId, ...tenantFilter }).lean().session(session);
  if (!user) { console.warn(`[recalculateDayForUser] User not found: ${userId}`); return null; }

//workforce Participation
  if (user.workforceParticipation === 'VIEW_CONTROL') {
  return { skipped: true, reason: 'view_control_user' };
}

  // ── 3. Branch resolution ───────────────────────────────────
  
  // means isMultiAssignedBranchUser  
  const isMultiBranch     = Array.isArray(user.branches) && user.branches.length > 1;

 

  const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

//    console.log("🚨 effectiveBranchId =", effectiveBranchId);
// console.log("🚨 isValidObjectId =", mongoose.Types.ObjectId.isValid(effectiveBranchId));


if (effectiveBranchId && !mongoose.Types.ObjectId.isValid(effectiveBranchId)) {
  console.error("💥 INVALID BRANCH BEFORE QUERY:", effectiveBranchId);
}

// console.log("🔥 About to query Branch with ID:", effectiveBranchId);

  const effectiveBranchDoc = effectiveBranchId
    ? await Branch.findById(effectiveBranchId).select('timezone').lean().session(session)
    : null;
  const effectiveTZ = effectiveBranchDoc?.timezone || tenantTZ;

  // console.log(`[recalculateDayForUser] effectiveTZ: ${effectiveTZ}, isMultiBranch: ${isMultiBranch}`);

  // ── 4. Day boundaries ─────────────────────────────────────
// const shiftTZ = user.workTimezone || tenantTZ;

// ✅ نفس منطق resolveTimezone الموحّد — لو الموظف في فرع واحد، الأولوية لتوقيت الفرع، بعدين التانينت
const shiftTZ = user.workTimezone || resolveTimezone(effectiveBranchDoc, tenantDoc);
const calcTZ = shiftTZ;

  const { summaryDate: dayStart, queryStart, queryEnd } 
   = getDayBoundaries(inputDate, shiftTZ);
  //= getDayBoundaries(inputDate, effectiveTZ);

  // console.log(`[recalculateDayForUser] dayStart: ${dayStart.toISOString()}`);

  // ── 5. Payroll lock ────────────────────────────────────────
  const locked = await isPayrollLocked(userId, dayStart, tenantId);
  if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

  // ── 6. Future day ──────────────────────────────────────────
  // const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  
  // if (dayStart > todayUTC) return { skipped: true, reason: 'future_day' };
const { summaryDate: todayInShiftTZ } =
  getDayBoundaries(now, shiftTZ);

if (dayStart > todayInShiftTZ) {
  return {
    skipped: true,
    reason: 'future_day'
  };
}
  // ── 7. Leave + existing summary ───────────────────────────

  // const leaveTZ = leave.metadata?.timezoneSnapshot || effectiveTZ;

const leaveDay = normalizeDay(inputDate, effectiveTZ);

 
  const [approvedLeave, existingSummary] = await Promise.all([
    Leave.findOne({ user: userId, status: 'approved',
      //  startDate: { $lte: dayStart }, endDate: { $gte: dayStart },
      startDate: { $lte: leaveDay },
  endDate: { $gte: leaveDay },
      ...tenantFilter }).lean().session(session),
    DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter }).lean().session(session),
  ]);


  const leaveTZ = approvedLeave?.metadata?.timezoneSnapshot || effectiveTZ;

  if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
    return existingSummary;

  // ✅ Historical Import lock — سجل مستورد ومعتمد، ممنوع أي إعادة حساب عليه نهائيًا
  if (existingSummary?.historicalImport?.isHistoricalImport) {
    return existingSummary;
  }
  // ── 8. Employment periods ──────────────────────────────────
  // const employmentPeriods  = getEmploymentPeriods(user);
  // const dayTs              = dayStart.getTime();
  // const isInsideEmployment = employmentPeriods.some(p => {
  //   const startTs = new Date(p.start).setHours(0, 0, 0, 0);
  //   const endTs   = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
  //   return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
  // });

  const employmentPeriods  = getEmploymentPeriods(user);
  const dayTs              = dayStart.getTime();

  // ✅ نفس المنطق بالظبط المستخدم في calcPayrollForUser — مصدر حقيقة واحد
  const isInsideEmployment = checkInsideEmployment(employmentPeriods, dayStart, normalizeDay, shiftTZ);

//   const isInsideEmployment = employmentPeriods.some(p => {
//   // ✅ نستخدم snapshot منفصلة لكل طرف — الـ start ممكن يكون اتسجل بتايم زون مختلف عن الـ end
//   // (لو الموظف اتنقل فرع/تايم زون خلال فترة التوظيف)
//   const startDay = normalizeDay(p.start, p.startTimezoneSnapshot || shiftTZ);
//   const endDay   = p.end ? normalizeDay(p.end, p.endTimezoneSnapshot || shiftTZ) : null;
//   if (!startDay) return false;
//   const startTs = startDay.getTime();
//   const endTs   = endDay ? endDay.getTime() : Infinity;
//   return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
// });
  


  // ── 9. Working day check ───────────────────────────────────
  const weekdayName        = new Intl.DateTimeFormat('en-US', { weekday: 'long',
   timeZone: shiftTZ  
    
   // timeZone: effectiveTZ 
  
  }).format(dayStart);
  const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
  const isWorkingDay       = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;

  // ── 10. Attendance records ─────────────────────────────────
  const dayAttendances = await Attendance.find({
    user: userId,
    checkInTime: { $gte: queryStart, $lt: queryEnd },
    ...tenantFilter,
  }).sort({ checkInTime: 1 }).session(session);

  // per-record TZ map
  const attBranchIds = [...new Set(dayAttendances.map(r => String(r.branch)).filter(Boolean))];
  const attBranchDocs = await Branch.find({ _id: { $in: attBranchIds }, ...tenantFilter })
    .select('timezone name').lean().session(session);
  const branchTZMap = new Map(attBranchDocs.map(b => [String(b._id), b.timezone]));

  const recTZMap = new Map();
  dayAttendances.forEach(rec => {
    recTZMap.set(String(rec._id), branchTZMap.get(String(rec.branch)) || effectiveTZ);
  });

  // ── 11. Basic flags ────────────────────────────────────────
  const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
  const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
  const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

  // branches visited
  const branchesVisitedMap = new Map();
  dayAttendances.forEach(rec => {
    if (!rec.branch) return;
    const key = String(rec.branch);
    if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
    if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
  });
  const branchDocsVisited = await Branch.find({ _id: { $in: [...branchesVisitedMap.keys()] }, ...tenantFilter }).session(session);
  const branchesVisited = branchDocsVisited.map(b => ({
    branch: b._id, name: b.name,
    hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false,
  }));

  // // ── 12. Shift boundaries (workStartTime = local time بتوقيت effectiveTZ) ──
  // let shiftStart = null, shiftEnd = null;
  // if (user.workStartTime && user.workEndTime) {
  //   const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
  //   const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

  //   const offsetMin = getTimezoneOffsetMinutes(dayStart, effectiveTZ);

  //   shiftStart = new Date(dayStart.getTime() + (sh * 60 + sm) * 60000 - offsetMin * 60000);
  //   shiftEnd   = new Date(dayStart.getTime() + (eh * 60 + em) * 60000 - offsetMin * 60000);

  //   if (user.isNightShift && shiftEnd <= shiftStart)
  //     shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000);
  // }

  // const overlapsShift = rec => {
  //   if (!shiftStart || !shiftEnd) return true;
  //   return Math.max(new Date(rec.checkInTime).getTime(), shiftStart.getTime())
  //        < Math.min(new Date(rec.checkOutTime).getTime(), shiftEnd.getTime());
  // };
  // ── 12. Shift Boundaries ──────────────────────────────────
let shiftStart = null, shiftEnd = null;
if (user.workStartTime && user.workEndTime) {
  const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
  const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);

  // TZ الشيفت: workTimezone الموظف → effectiveTZ (branch/tenant) → UTC
  //const shiftTZ   = user.workTimezone || effectiveTZ;

  const offsetMin = getTimezoneOffsetMinutes(dayStart, shiftTZ);

  shiftStart = new Date(dayStart.getTime() + (sh * 60 + sm) * 60000 - offsetMin * 60000);
  shiftEnd   = new Date(dayStart.getTime() + (eh * 60 + em) * 60000 - offsetMin * 60000);

  if (user.isNightShift && shiftEnd <= shiftStart)
    shiftEnd = new Date(shiftEnd.getTime() + 24 * 60 * 60 * 1000);

  // console.log(`[ShiftTZ] shiftTZ: ${shiftTZ}, start: ${shiftStart.toISOString()}, end: ${shiftEnd.toISOString()}`);
}

  const overlapsShift = rec => {
    if (!shiftStart || !shiftEnd) return true;
    if (!rec.checkInTime || !rec.checkOutTime) return false;
    return Math.max(new Date(rec.checkInTime).getTime(), shiftStart.getTime())
         < Math.min(new Date(rec.checkOutTime).getTime(), shiftEnd.getTime());
  };
  // ── 13. Auto-invalidate outside shift ─────────────────────
  for (const rec of dayAttendances) {
    if (!rec.checkInTime || !rec.checkOutTime) continue;
    if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
      rec.invalidated = true; rec.invalidReason = 'OUTSIDE_SHIFT';
    }
  }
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

const isMultiBranchOvertimeDay =
  workedBranchIds.length > 1;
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

    // holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId, calcTZ);


    const tzForHoliday = approvedLeave ? leaveTZ : effectiveTZ;

holiday = await isHoliday(
  dayStart,
  effectiveBranchId,
  userId,
  tenantId,
  tzForHoliday
);

    // holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId, effectiveTZ);


  } else {
    if (hasAnyValidWork) {
      // حضر → نشوف الفروع اللي حضر فيها فعلاً
      const attendedBranchIds = [...new Set(
        validWorkingRecords.map(r => r.branch?.toString()).filter(Boolean)
      )];
      const holidayChecks = await Promise.all(
        attendedBranchIds.map(bId =>

          // isHoliday(dayStart, bId, userId, tenantId, calcTZ)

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
 _id:{ $in:user.branches },
 ...tenantFilter
})
  .select('_id timezone')
  .lean();

  const userBranchTZMap = new Map(
    branchDocs.map(b => [
      String(b._id),
      b.timezone
    ])
  );

  const holidayChecks = await Promise.all(
    user.branches.map(bId =>
      isHoliday(
        dayStart,
        bId,
        userId,
        tenantId,
        userBranchTZMap.get(
          String(bId)
        ) || tenantTZ
      )
    )
  );

  holiday =
    holidayChecks.find(
      h => h !== null
    ) || null;
}
  }

  // ── 16. Attendance policy ──────────────────────────────────

  const attendancePolicy = await getEffectiveAttendancePolicy({
    tenantId,
    userId: user._id,
    role: user.role,
    // branchId: effectiveBranchId,
    branchId:
      user.branches?.length === 1
      ? user.branches[0]
      : null,

    date: dayStart,
    timezone: calcTZ,
    // timezone: effectiveTZ,
  });

  if (!attendancePolicy) {
  console.warn("⚠️ No attendance policy found");
}

  const policyTZ = attendancePolicy.timezone || shiftTZ;


//   console.log("🔥 POLICY INPUT", {
//   tenantId,
//   userBranches: user.branches,
//   branchId:
//     user.branches?.length === 1
//       ? user.branches[0]
//       : null
// });
  // ── 17. Final decision ─────────────────────────────────────
  let decisionType = null, finalDayStatus = 'working', effectiveWorkingDay = false;

  if (!isInsideEmployment) {
    decisionType = 'NO_DATA';              finalDayStatus = 'no_data';         effectiveWorkingDay = false;
  } else if (holiday) {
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
      dayRate: attendancePolicy.absence?.dayRate ?? 1,
    };
  }

  // ── 19. Late / Early / Early arrival / Late departure ──────
  let totalLateMinutes = 0, totalEarlyLeaveMinutes = 0, totalTransitDeductionMinutes = 0;
  let earlyArrivalMinutes = 0, lateDepartureMinutes = 0;



 const transitBranchIds = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];
  const transitBranches  = await Branch.find({ _id: { $in: transitBranchIds }, ...tenantFilter }).lean().session(session);
  const branchMap = new Map(transitBranches.map(b => [String(b._id), b]));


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

// 🟢 حالة انتقال بين فرعين
// if (
//   prevRec &&
//   prevRec.branch &&
//   firstRec.branch &&
//   String(prevRec.branch) !== String(firstRec.branch)
// )
if(isRealTransit) {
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

// ✅ apply
firstRec.lateMinutes = effectiveLate;
totalLateMinutes     = effectiveLate;

      // if (firstIn > shiftStart) {
      //   const rawLate       = Math.floor((firstIn - shiftStart) / 60000);
      //   const grace         = attendancePolicy.grace?.lateMinutes || 0;
      //   const effectiveLate = Math.max(rawLate - grace, 0);
      //   firstRec.lateMinutes = effectiveLate;
      //   totalLateMinutes     = effectiveLate;
      //   firstRec.metadata    = { ...(firstRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.latePerMinute || 0 } };
      // }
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



  // priority(transitThresholdMinutes)>>
  // user->old branch(prevBranch)-> new branch(currBranch) ->GLOBAL_TRANSIT_DEFAULT
  function getTransitThreshold(userDoc, prevB, currB) {
    const u = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
    const p = prevB && typeof prevB.transitThresholdMinutes === 'number' && prevB.transitThresholdMinutes != null ? Number(prevB.transitThresholdMinutes) : null;
    const c = currB && typeof currB.transitThresholdMinutes === 'number' && currB.transitThresholdMinutes != null ? Number(currB.transitThresholdMinutes) : null;
    return u ?? p ?? c ?? GLOBAL_TRANSIT_DEFAULT;
  }

  const transits = [];
  // let totalGapDeductionAmount = 0;


  for (let i = 1; i < validWorkingRecords.length; i++) {
    const prev = validWorkingRecords[i - 1], curr = validWorkingRecords[i];
    if (!prev.branch || !curr.branch) continue;
    const prevOut = new Date(prev.checkOutTime), currIn = new Date(curr.checkInTime);
    const gapMinutes    = Math.max(0, Math.floor((currIn - prevOut) / 60000));


     const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
    const currBranchDoc = branchMap.get(String(curr.branch)) || null;

if (String(prev.branch) === String(curr.branch)) {

          // 🟡 Internal Gap
         // لو نفس الفرع:
        // ✔ اتحسب Gap
       // ✔ اتخصم منه break allowance
      // ✔ اتسجل في gaps array
     // ✔ اتجمع في totalGapMinutes
//✅ السماح يتطبق مرة واحدة على إجمالي اليوم

// const allowedBreak = attendancePolicy.grace?.gapMinutes ?? 0;

const affectsPayroll =
  decisionType === 'WORKING_DAY' &&
  overlapsShift(prev) &&
  overlapsShift(curr);

// const deductionMinutes = affectsPayroll
//   ? Math.max(0, gapMinutes - allowedBreak)
//   : 0;




  gaps.push({
    branch: curr.branch,
    branchName: currBranchDoc?.name,
    gapMinutes,
   // allowedBreak,
   // deductionMinutes,
   deductionMinutes: 0, // 🟡 مؤقت

   // paid: deductionMinutes === 0,
     paid: null,          // مؤقت

    affectsPayroll
  });

  // totalGapMinutes += deductionMinutes;
  // 🟢 نجمع كل الجاب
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

  // console.log('🟡 CALC MINUTES', { late: totalLateMinutes, early: totalEarlyLeaveMinutes, transit: totalTransitDeductionMinutes });

  // ── 23. Save attendance records ────────────────────────────
  await Promise.all(dayAttendances.map(a => a.save({ session })));

  // ── 24. Hourly salary ──────────────────────────────────────
  const baseSalary   = Number(user.salary || 0);
  // const expectedDays = Number(user.requiredWorkingDays || 22);


// const workingDaysNames =
//   Array.isArray(user.workingDaysNames)
//     ? user.workingDaysNames
//     : [];

// let expectedDays = 0;

// const currentYear =
//   dayStart.getUTCFullYear();

// const currentMonth =
//   dayStart.getUTCMonth();

// const daysInMonth = new Date(
//   currentYear,
//   currentMonth + 1,
//   0
// ).getDate();

// for (let d = 1; d <= daysInMonth; d++) {

//   const dayName =
//     normalizeDay(
//       new Date(currentYear, currentMonth, d),
//       shiftTZ
//     ).toLocaleString('en-US', {
//       weekday: 'long',
//       timeZone: shiftTZ
//     });

//   if (
//     workingDaysNames.includes(dayName)
//   ) {
//     expectedDays++;
//   }
// }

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
    // departmentId: user.departments?.[0] || null,

    //branchId: effectiveBranchId,
    
  //   branchId:
  // user.branches?.length === 1
  //   ? user.branches[0]
  //   : null,

  departmentId: isMultiDepartmentUser ? null : (user.departments?.[0] || null),

  branchId:
  isMultiBranchOvertimeDay
    ? null
    : workedBranchIds[0] || null,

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
//       console.log('OT DEBUG', {
//   type: entry.type,
//   minutes: entry.minutes,
//   cappedMinutes: entry.cappedMinutes,
//   multiplier: entry.multiplier,
//   hourlySalary,
// });


const branchovertimePolicy =
  overtimePolicy.scope === 'branch'
    ? await Branch.findById(overtimePolicy.scopeId)
        .select('name')
        .lean()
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

 effectiveFrom:
    overtimePolicy.effectiveFrom || null,

  effectiveTo:
    overtimePolicy.effectiveTo || null,

          timezone:
  overtimePolicy._timezone || 'UTC',

     timezoneSource:
  overtimePolicy._timezoneSource || 'tenant',
          nightShift: overtimePolicy.nightShift, 

rules: {
    beforeShift:
      overtimePolicy.rules?.beforeShift || {},

    afterShiftDay:
      overtimePolicy.rules?.afterShiftDay || {},

    afterShiftNight:
      overtimePolicy.rules?.afterShiftNight || {},

    weeklyOff:
      overtimePolicy.rules?.weeklyOff || {},

    holiday:
      overtimePolicy.rules?.holiday || {},
  },
 monthlyCap:
    overtimePolicy.monthlyCap || {},

          capturedAt: new Date() },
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
  //  branch: firstValid?.branch || effectiveBranchId || null,


   branch:
  branchesVisited.length === 1
    ? branchesVisited[0].branch
    : (user.branches?.length === 1 ? user.branches[0] : null),
   
    decisionType, workMode, nonWorkingReason, branchesVisited,
    date: dayStart, isWorkingDay, isHoliday: !!holiday,
    effectiveWorkingDay, hasCheckIn, hasCheckOut,
    firstCheckInTime, lastCheckOutTime,
     firstCheckInTimezone,   //  TZ أول check-in
    lastCheckOutTimezone, //  TZ آخر check-out
    // shiftTimezone: user.workTimezone || tenantTZ,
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
     //timezone: effectiveTZ,
     timezone: policyTZ,
      // timezone: calcTZ,
      capturedAt: new Date(),
    },
    absenceSnapshot,
    overtime: { total: overtimeOnlyEntries.reduce((s,e)=>s+(e.amount||0),0), entries: overtimeOnlyEntries },
    bonus:    { total: bonusEntries.reduce((s,e)=>s+(e.amount||0),0), entries: bonusEntries },
    hasOvertime: overtimeOnlyEntries.length > 0, hasBonus: bonusEntries.length > 0,
    totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes,
    earlyArrivalMinutes, lateDepartureMinutes, 
    totalGapMinutes: totalGapDeductionMinutes,gaps,
     allInvalid,
    hasInvalidRecords: hasAnyInvalidRecord,
    hasIncompleteRecord: dayAttendances.some(r => r.checkInTime && !r.checkOutTime),
    dayStatus: finalDayStatus, attendedWhileNotWorking,
    attendanceInfo: attendedWhileNotWorking ? {
      checkIn: firstCheckInTime, checkOut: lastCheckOutTime,
      reason: holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day',
    } : null,
    hasConflict, adminNotes,
//     records: dayAttendances.map(r => ({
//   ...r.toObject(),
//   _tz: recTZMap.get(String(r._id)) || effectiveTZ
// })),
    records: dayAttendances.map(r => r._id),// ✅ IDs فقط للـ DB
    transits, updatedAt: now,
    
  };

  // console.log('🟢 SUMMARY SAVE', { decisionType, totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes });

  await DailyAttendanceSummary.updateOne(
    { user: userId, date: dayStart, ...tenantFilter },
    { $set: calculatedData },
    { upsert: true, session }
  );

  // ── 28. UserLeaveYear counts ───────────────────────────────
  const year = dayStart.getUTCFullYear();
  const [absentCount, unpaidLeaveCount] = await Promise.all([
    DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'ABSENT_NO_PERMISSION' }),
    DailyAttendanceSummary.countDocuments({ ...tenantFilter, user: userId, year, decisionType: 'LEAVE_UNPAID' }),
  ]);
  await UserLeaveYear.updateOne(
    { ...tenantFilter, user: userId, year },
    { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: now } }
  );

  // console.log('🔴 COUNTS', { absentCount, unpaidLeaveCount, year, userId: userId.toString() });
  // console.log(`[recalculateDayForUser] Done → ${decisionType} | TZ: ${effectiveTZ}`);

    // ✅ return مع records كاملة + _tz لكل record 
    // (للـ API response فقط،
    //  مش 
    // للـ DB)
console.log("🔥 ABOUT TO RETURN", {
  decisionType,
  finalDayStatus
});
 // return calculatedData;
  return {
    ...calculatedData,
    records: dayAttendances.map(r => ({
      ...r.toObject(),
      _tz: recTZMap.get(String(r._id)) || effectiveTZ,
    })),
  };


};