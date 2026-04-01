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


/* ============================================================
   helpers/recalculateDayForUser.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const Attendance             = require('../models/Attendance');
const User                   = require('../models/User');
const UserLeaveYear = require('../models/UserLeaveYear');
const Branch                 = require('../models/Branch');
const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
const Leave                  = require('../models/leave.model');
const PayrollRun             = require('../models/PayrollRun');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const OvertimeEntry          = require('../models/OvertimeEntry');
const normalizeDay           = require('./normalizeDay');
const isHoliday              = require('../helpers/isHoliday');
const getEffectiveOvertimePolicy = require('../helpers/overtimeBonus/getEffectiveOvertimePolicy');
const calcOvertimeAmount     = require('../helpers/overtimeBonus/calcOvertimeAmount');
const isNightTime            = require('../helpers/overtimeBonus/isNightTime');

const GLOBAL_TRANSIT_DEFAULT = Number(process.env.TRANSIT_PAID_THRESHOLD_MINUTES || 60);

// ─────────────────────────────────────────────────────────────
// isPayrollLocked
// ✅ tenantId في الـ PayrollRun query
// ─────────────────────────────────────────────────────────────
async function isPayrollLocked(userId, date, tenantId) {
  const year  = date.getFullYear();
  const month = date.getMonth() + 1;

  const query = { user: userId, 'period.year': year, 'period.month': month, status: 'approved' };
  if (tenantId) query.tenantId = tenantId;

  const run = await PayrollRun.findOne(query).lean();
  return !!run;
}

// ─────────────────────────────────────────────────────────────
// getEmploymentPeriods
// ─────────────────────────────────────────────────────────────
function getEmploymentPeriods(user) {
  if (Array.isArray(user.employmentHistory) && user.employmentHistory.length) {
    return user.employmentHistory
      .filter(h => h.startDate)
      .map(h => ({ start: new Date(h.startDate), end: h.endDate ? new Date(h.endDate) : null, status: h.status }));
  }
  return [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null, status: 'active' }];
}

// ─────────────────────────────────────────────────────────────
// Main function
// ✅ tenantId parameter مضاف
// ─────────────────────────────────────────────────────────────
module.exports = async function recalculateDayForUser(userId, tenantId, date, session = null) {
  if (!userId) throw new Error('recalculateDayForUser: userId is required');

  const dayStart = normalizeDay(date);

  // 🔒 Payroll Lock — ✅ tenantId ممرر
  const locked = await isPayrollLocked(userId, dayStart, tenantId);
  if (locked) throw new Error('Payroll approved for this period. Recalculation is locked.');

  // ⛔ Future day
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (dayStart > today) return { skipped: true, reason: 'future_day' };

  // ✅ tenantId في كل الـ parallel queries

  if (!tenantId) {
  throw new Error('tenantId is required');
}

const tenantFilter = { tenantId };

  // const tenantFilter = tenantId ? { tenantId } : {};

  const [user, approvedLeave, existingSummary] = await Promise.all([
    // ✅ tenantId في الـ User query
    User.findOne({ _id: userId, ...tenantFilter }).lean().session(session),

    // ✅ tenantId في الـ Leave query
    Leave.findOne({
      user:      userId,
      status:    'approved',
      startDate: { $lte: dayStart },
      endDate:   { $gte: dayStart },
      ...tenantFilter,
    }).lean().session(session),

    // ✅ tenantId في الـ DailyAttendanceSummary query
    DailyAttendanceSummary.findOne({ user: userId, date: dayStart, ...tenantFilter }).lean().session(session),
  ]);

  if (!user) {
    console.warn('[recalculateDayForUser] user not found', userId?.toString());
    return null;
  }

  // 🔒 Admin Override: keep_leave
  if (existingSummary?.adminOverride?.applied && existingSummary.adminOverride.decision === 'keep_leave')
    return existingSummary;

  // Employment periods
  const employmentPeriods = getEmploymentPeriods(user);
  const dayTs             = dayStart.getTime();

  const isInsideEmployment = employmentPeriods.some(p => {
    const startTs = new Date(p.start).setHours(0, 0, 0, 0);
    const endTs   = p.end ? new Date(p.end).setHours(0, 0, 0, 0) : Infinity;
    return p.status === 'active' && dayTs >= startTs && dayTs <= endTs;
  });

  const weekdayName     = dayStart.toLocaleString('en-US', { weekday: 'long' });
  const hasWorkingDaysList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;
  const isWorkingDay    = hasWorkingDaysList ? user.workingDaysNames.includes(weekdayName) : true;

  const isMultiBranch   = Array.isArray(user.branches) && user.branches.length > 1;
  const effectiveBranchId = isMultiBranch ? null : (user.branches?.[0] || null);

  // ✅ isHoliday — محتاج tenantId لو بيعمل query على الـ DB
  const holiday = await isHoliday(dayStart, effectiveBranchId, userId, tenantId);

  const dayEnd = new Date(dayStart); dayEnd.setHours(23, 59, 59, 999);

  // ✅ tenantId في الـ Attendance.find
  const dayAttendances = await Attendance.find({
    user: userId,
    $or: [{ checkInTime: { $gte: dayStart, $lte: dayEnd } }],
    ...tenantFilter,
  }).sort({ checkInTime: 1 }).session(session);

  // Basic flags
  const hasCheckIn  = dayAttendances.some(r => !!r.checkInTime);
  const hasCheckOut = dayAttendances.some(r => !!r.checkOutTime);
  const allInvalid  = dayAttendances.length > 0 && dayAttendances.every(r => r.invalidated === true);

  // Branches visited
  const branchesVisitedMap = new Map();
  dayAttendances.forEach(rec => {
    if (!rec.branch) return;
    const key = String(rec.branch);
    if (!branchesVisitedMap.has(key)) branchesVisitedMap.set(key, { branch: rec.branch, hasInvalid: false });
    if (rec.invalidated === true) branchesVisitedMap.get(key).hasInvalid = true;
  });

  // ✅ tenantId في الـ Branch.find
  const branchDocsVisited = await Branch.find({ _id: { $in: [...branchesVisitedMap.keys()] }, ...tenantFilter }).session(session);
  const branchesVisited   = branchDocsVisited.map(b => ({ branch: b._id, name: b.name, hasInvalid: branchesVisitedMap.get(String(b._id))?.hasInvalid || false }));

  // Summary base values
  let finalDayStatus              = 'working';
  let totalLateMinutes            = 0;
  let totalEarlyLeaveMinutes      = 0;
  let totalTransitDeductionMinutes= 0;
  let earlyArrivalMinutes         = 0;
  let lateDepartureMinutes        = 0;
  let absenceSnapshot             = null;
  let decisionType                = null;
  let transits                    = [];
  let workingRecordsCount         = 0;
  let effectiveWorkingDay         = false;

  // Shift boundaries
  let shiftStart = null, shiftEnd = null;
  if (user.workStartTime && user.workEndTime) {
    const [sh, sm] = (user.workStartTime || '00:00').split(':').map(Number);
    const [eh, em] = (user.workEndTime   || '00:00').split(':').map(Number);
    shiftStart = new Date(dayStart); shiftStart.setHours(sh || 0, sm || 0, 0, 0);
    shiftEnd   = new Date(dayStart); shiftEnd.setHours(eh || 0, em || 0, 0, 0);
    const startMinutes = sh * 60 + (sm || 0);
    const endMinutes   = eh * 60 + (em || 0);
    if (user.isNightShift && endMinutes <= startMinutes) shiftEnd.setDate(shiftEnd.getDate() + 1);
  }

  const overlapsShift = (rec) => {
    if (!shiftStart || !shiftEnd) return true;
    const inTime  = new Date(rec.checkInTime);
    const outTime = new Date(rec.checkOutTime);
    return Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime());
  };

  // Auto invalidate outside shift
  for (const rec of dayAttendances) {
    if (!rec.checkInTime || !rec.checkOutTime) continue;
    if (!overlapsShift(rec) && !rec.adminOverride?.applied) {
      rec.invalidated  = true;
      rec.invalidReason = 'OUTSIDE_SHIFT';
    }
  }

  // Reset utility fields
  for (const rec of dayAttendances) {
    rec.lateMinutes = 0; rec.earlyLeaveMinutes = 0;
    rec.transitFromBranch = null; rec.transitGapMinutes = 0;
    rec.transitPaid = false; rec.transitDeductionMinutes = 0;
  }

  // Valid working records
  const validWorkingRecords = dayAttendances.filter(a => {
    if (a.invalidated === true || !a.checkInTime || !a.checkOutTime) return false;
    if (shiftStart && shiftEnd) {
      const inTime  = new Date(a.checkInTime);
      const outTime = new Date(a.checkOutTime);
      if (!(Math.max(inTime.getTime(), shiftStart.getTime()) < Math.min(outTime.getTime(), shiftEnd.getTime()))) return false;
    }
    return true;
  }).sort((a, b) => new Date(a.checkInTime) - new Date(b.checkInTime));

  const anyOverlapWithShift = validWorkingRecords.some(overlapsShift);
  workingRecordsCount       = validWorkingRecords.length;
  const hasAnyValidWork     = validWorkingRecords.length > 0;
  const attendedWhileNotWorking = hasAnyValidWork && (holiday || !isWorkingDay);
  const firstValid          = validWorkingRecords[0];

  console.log('🔍 BRANCH CHECK:', { userBranches: user.branches?.map(b => b.toString()), isMultiBranch, effectiveBranchId: effectiveBranchId?.toString() });

  // ✅ tenantId ممرر لـ getEffectiveAttendancePolicy
  const attendancePolicy = await getEffectiveAttendancePolicy({
    tenantId,
    userId, role: user.role, branchId: effectiveBranchId, date: dayStart,
  });

const hasRemotePermission = user.remotePermissions?.some(p => {
  if (p.revoked) return false;
  const pDate      = normalizeDay(p.date).getTime();
  const branchMatch = !p.branchId || !effectiveBranchId || p.branchId.toString() === effectiveBranchId.toString();
  return pDate === dayStart.getTime() && branchMatch;
});

// Final decision
if (!isInsideEmployment) {
  decisionType = 'NO_DATA'; finalDayStatus = 'no_data'; effectiveWorkingDay = false;
} else if (holiday) {
  decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'holiday'; effectiveWorkingDay = false;
} else if (!isWorkingDay) {
  decisionType = 'NON_WORKING_DAY'; finalDayStatus = 'non_working_day'; effectiveWorkingDay = false;
} else if (approvedLeave) {
  // ✅ وصلنا هنا = confirmed يوم عمل فعلي (مش holiday ومش weekly off)
  decisionType     = approvedLeave.leaveType === 'unpaid' ? 'LEAVE_UNPAID' : 'LEAVE_PAID';
  finalDayStatus   = approvedLeave.leaveType === 'unpaid' ? 'leave_unpaid' : 'leave_paid';
  effectiveWorkingDay = false;
} else if (validWorkingRecords.length === 0) {
  decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
} else {
  decisionType = 'WORKING_DAY'; finalDayStatus = 'working'; effectiveWorkingDay = true;
}

  const workMode = validWorkingRecords.some(r => r.workMode === 'REMOTE') ? 'REMOTE' : 'ONSITE';

  if (allInvalid && decisionType === 'WORKING_DAY' && !approvedLeave) {
    decisionType = 'ABSENT_NO_PERMISSION'; finalDayStatus = 'absent'; effectiveWorkingDay = true;
  }

  // Absence snapshot
  absenceSnapshot = null;
  if (decisionType === 'ABSENT_NO_PERMISSION') {
    absenceSnapshot = { type: 'absent', reason: 'ABSENT_NO_PERMISSION', deductSalary: attendancePolicy.absence?.deductSalary === true, paid: attendancePolicy.absence?.paid === true, dayRate: attendancePolicy.absence?.deductSalary ? (attendancePolicy.absence.dayRate ?? 1) : 0 };
  }
  if (decisionType === 'LEAVE_UNPAID') {
    absenceSnapshot = { type: 'leave_unpaid', reason: 'approved_unpaid_leave', deductSalary: true, paid: false, dayRate: attendancePolicy.absence?.dayRate ?? 1 };
  }

  // Late / Early / Transit
  if (decisionType === 'WORKING_DAY') {
    // Late
    if (shiftStart && shiftEnd && anyOverlapWithShift) {
      const firstRec = validWorkingRecords[0];
      const firstIn  = new Date(firstRec.checkInTime);
      if (firstIn > shiftStart) {
        const rawLate      = Math.floor((firstIn - shiftStart) / 60000);
        const grace        = attendancePolicy.grace?.lateMinutes || 0;
        const effectiveLate = Math.max(rawLate - grace, 0);
        firstRec.lateMinutes = effectiveLate;
        totalLateMinutes     = effectiveLate;
        firstRec.metadata    = { ...(firstRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.latePerMinute || 0 } };
      }
    }

    // Early leave
    if (shiftStart && shiftEnd && anyOverlapWithShift) {
      const lastRec = validWorkingRecords.reduce((acc, cur) => (!acc ? cur : !cur.checkOutTime ? acc : !acc.checkOutTime ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc), null);
      if (lastRec?.checkOutTime) {
        const outTime = new Date(lastRec.checkOutTime);
        if (outTime > shiftStart && outTime < shiftEnd) {
          const rawEarly       = Math.floor((shiftEnd - outTime) / 60000);
          const grace          = attendancePolicy.grace?.earlyLeaveMinutes || 0;
          const effectiveEarly = Math.max(rawEarly - grace, 0);
          lastRec.earlyLeaveMinutes = effectiveEarly;
          totalEarlyLeaveMinutes    = effectiveEarly;
          lastRec.metadata          = { ...(lastRec.metadata || {}), attendancePolicy: { graceApplied: grace, rate: attendancePolicy.rates?.earlyLeavePerMinute || 0 } };
        }
      }
    }

    // Early arrival & late departure
    if (shiftStart && shiftEnd && validWorkingRecords.length) {
      const firstRec = validWorkingRecords[0];
      const lastRec  = validWorkingRecords.reduce((acc, cur) => (!acc ? cur : new Date(cur.checkOutTime) > new Date(acc.checkOutTime) ? cur : acc), null);
      if (firstRec.checkInTime) {
        const inTime = new Date(firstRec.checkInTime);
        if (inTime < shiftStart) { earlyArrivalMinutes = Math.floor((shiftStart - inTime) / 60000); firstRec.earlyArrivalMinutes = earlyArrivalMinutes; }
      }
      if (lastRec?.checkOutTime) {
        const outTime = new Date(lastRec.checkOutTime);
        if (outTime > shiftEnd) { lateDepartureMinutes = Math.floor((outTime - shiftEnd) / 60000); lastRec.lateDepartureMinutes = lateDepartureMinutes; }
      }
    }
  }

  // Transit
  const branchIds = [...new Set(validWorkingRecords.map(r => r.branch ? String(r.branch) : null).filter(Boolean))];

  // ✅ tenantId في الـ Branch.find
  const branches  = await Branch.find({ _id: { $in: branchIds }, ...tenantFilter }).lean().session(session);
  const branchMap = new Map();
  for (const b of branches) branchMap.set(String(b._id), b);

  function getTransitThreshold(userDoc, prevBranchDoc, currBranchDoc) {
    const userTransit    = typeof userDoc.allowedTransitMinutes === 'number' && userDoc.allowedTransitMinutes > 0 ? Number(userDoc.allowedTransitMinutes) : null;
    const prevTransit    = prevBranchDoc && typeof prevBranchDoc.transitThresholdMinutes === 'number' && prevBranchDoc.transitThresholdMinutes != null ? Number(prevBranchDoc.transitThresholdMinutes) : null;
    const currTransit    = currBranchDoc && typeof currBranchDoc.transitThresholdMinutes === 'number' && currBranchDoc.transitThresholdMinutes != null ? Number(currBranchDoc.transitThresholdMinutes) : null;
    return userTransit ?? prevTransit ?? currTransit ?? GLOBAL_TRANSIT_DEFAULT;
  }

  for (let i = 1; i < validWorkingRecords.length; i++) {
    const prev = validWorkingRecords[i - 1];
    const curr = validWorkingRecords[i];
    if (!prev.branch || !curr.branch) continue;
    const prevOut = new Date(prev.checkOutTime);
    const currIn  = new Date(curr.checkInTime);
    if (!prevOut || !currIn) continue;
    const gapMinutes    = Math.max(0, Math.floor((currIn.getTime() - prevOut.getTime()) / 60000));
    const prevBranchDoc = branchMap.get(String(prev.branch)) || null;
    const currBranchDoc = branchMap.get(String(curr.branch)) || null;
    const threshold     = getTransitThreshold(user, prevBranchDoc, currBranchDoc);
    const affectsPayroll = decisionType === 'WORKING_DAY' && overlapsShift(prev) && overlapsShift(curr);
    const deductionMinutes = affectsPayroll ? Math.max(0, gapMinutes - threshold) : 0;
    curr.transitFromBranch   = prev.branch;
    curr.transitGapMinutes   = gapMinutes;
    curr.transitPaid         = deductionMinutes === 0;
    curr.transitDeductionMinutes = deductionMinutes;
    transits.push({ fromBranch: prev.branch, fromBranchName: prevBranchDoc?.name, toBranch: curr.branch, toBranchName: currBranchDoc?.name, gapMinutes, threshold, deductionMinutes, paid: deductionMinutes === 0, affectsPayroll });
    totalTransitDeductionMinutes += deductionMinutes;
  }

  // First / Last
  const firstCheckInTime  = validWorkingRecords.length > 0 ? validWorkingRecords.map(r => new Date(r.checkInTime)).sort((a, b) => a - b)[0]   : null;
  const lastCheckOutTime  = validWorkingRecords.length > 0 ? validWorkingRecords.map(r => new Date(r.checkOutTime)).sort((a, b) => b - a)[0]  : null;

  // Admin notes
  const hasConflict = (approvedLeave && hasAnyValidWork) || (finalDayStatus === 'absent' && hasCheckIn);
  let adminNote = null;
  if (allInvalid && hasCheckIn && !isWorkingDay)  adminNote = 'Attendance on non-working day (all records invalidated)';
  else if (allInvalid && hasCheckIn)              adminNote = 'All attendance records invalidated by system/admin';
  else if (!isWorkingDay && hasCheckIn)           adminNote = 'Attended on non-working day – not counted';
  if (attendedWhileNotWorking)                    adminNote = 'Employee attended on a non-working day / leave. Attendance recorded for admin review.';

  const adminNotes = [];
  if (adminNote)                        adminNotes.push(adminNote);
  if (decisionType === 'LEAVE_PAID')    adminNotes.push('Approved paid leave');
  if (decisionType === 'LEAVE_UNPAID')  adminNotes.push('Approved unpaid leave');
  if (holiday && approvedLeave)         adminNotes.push('Leave approved on holiday (no balance or salary impact)');

  console.log('🟡 CALC MINUTES', { late: totalLateMinutes, early: totalEarlyLeaveMinutes, transit: totalTransitDeductionMinutes });

  // Save attendance records
  await Promise.all(dayAttendances.map(a => a.save({ session })));

  // Hourly salary
  const baseSalary      = Number(user.salary || 0);
  const expectedDays    = Number(user.requiredWorkingDays || 22);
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

  // ✅ tenantId ممرر لـ getEffectiveOvertimePolicy
  const overtimePolicy = await getEffectiveOvertimePolicy({ tenantId, userId, role: user.role, departmentId: user.department || null, branchId: effectiveBranchId, date: dayStart });



      const overtimeEntries = [];

  if (overtimePolicy) {

    const bsRule = overtimePolicy.rules?.beforeShift;
    if (bsRule?.enabled && decisionType === 'WORKING_DAY' && earlyArrivalMinutes >= (bsRule.minMinutes || 0)) {
      const capped = bsRule.maxMinutes ? Math.min(earlyArrivalMinutes, bsRule.maxMinutes) : earlyArrivalMinutes;
      overtimeEntries.push({ type: 'BEFORE_SHIFT', minutes: earlyArrivalMinutes, cappedMinutes: capped, rateType: bsRule.rateType || 'multiplier', multiplier: bsRule.multiplier || 1.25, fixedRatePerHour: bsRule.fixedRatePerHour || null });
    }

    if (decisionType === 'WORKING_DAY' && lateDepartureMinutes > 0 && lastCheckOutTime) {
      const isNight = isNightTime(lastCheckOutTime, overtimePolicy.nightShift);
      const rule    = isNight ? overtimePolicy.rules?.afterShiftNight : overtimePolicy.rules?.afterShiftDay;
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

    // ✅ tenantId في الـ OvertimeEntry queries
    await OvertimeEntry.deleteMany({ user: userId, date: dayStart, source: 'auto', ...tenantFilter }, { session });

    for (const entry of overtimeEntries) {
      const amount = calcOvertimeAmount(entry, hourlySalary);
      await OvertimeEntry.create([{
        ...entry,
        ...tenantFilter,
        user:        userId, date: dayStart, source: 'auto',
        hourlySalary: Number(hourlySalary.toFixed(4)),
        amount, status: 'approved',
        policySnapshot: { policyId: overtimePolicy._id, name: overtimePolicy.name, scope: overtimePolicy.scope, scopeId: overtimePolicy.scopeId || null, nightShift: overtimePolicy.nightShift, capturedAt: new Date() },
        createdAt: new Date(), updatedAt: new Date(),
      }], { session });
    }



  }

let dayOvertimeEntries = await OvertimeEntry.find({
  user: userId,
  date: dayStart,
  status: 'approved',
  ...tenantFilter
}).lean();

let bonusEntries = [];
let overtimeOnlyEntries = [];

for (const e of dayOvertimeEntries) {
  if (e.type === 'EXCEPTIONAL') {
    bonusEntries.push(e);
  } else {
    overtimeOnlyEntries.push(e);
  }
}


  const hasAnyInvalidRecord = dayAttendances.some(r => r.invalidated === true);
  const nonWorkingReason    = decisionType === 'NON_WORKING_DAY' ? (holiday ? 'HOLIDAY' : 'WEEKLY_OFF') : null;

  // ✅ tenantId في الـ calculatedData
  const calculatedData = {
    ...tenantFilter,
    user:          userId,
    year: dayStart.getFullYear(),
    branch:        firstValid?.branch || user.branch || null,
    decisionType, workMode, nonWorkingReason, branchesVisited,
    date:          dayStart, isWorkingDay, isHoliday: !!holiday,
    effectiveWorkingDay, hasCheckIn, hasCheckOut,
    firstCheckInTime, lastCheckOutTime,
    attendanceCount:     dayAttendances.length,
    workingRecordsCount: validWorkingRecords.length,
    attendancePolicySnapshot: { grace: { ...attendancePolicy.grace }, rates: { ...attendancePolicy.rates }, absence: { ...attendancePolicy.absence }, version: attendancePolicy.version || 1, policyId: attendancePolicy.policyId, scope: attendancePolicy.scope, scopeId: attendancePolicy.scopeId || null, role: attendancePolicy.role || null, capturedAt: new Date() },
    absenceSnapshot,
overtime: {
  total: overtimeOnlyEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
  entries: overtimeOnlyEntries
},

bonus: {
  total: bonusEntries.reduce((sum, e) => sum + (e.amount || 0), 0),
  entries: bonusEntries
},
hasOvertime: overtimeOnlyEntries.length > 0,
hasBonus: bonusEntries.length > 0,

    totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes,
    earlyArrivalMinutes, lateDepartureMinutes, allInvalid,
    hasInvalidRecords: hasAnyInvalidRecord,
    dayStatus: finalDayStatus, attendedWhileNotWorking,
    attendanceInfo: attendedWhileNotWorking ? { checkIn: firstCheckInTime, checkOut: lastCheckOutTime, reason: holiday ? 'holiday' : nonWorkingReason === 'WEEKLY_OFF' ? 'weekly_off' : 'non_working_day' } : null,
    hasConflict, adminNotes,
    records:   dayAttendances.map(r => r._id),
    transits,  updatedAt: new Date(),
  };

  console.log('🟢 SUMMARY SAVE', { decisionType, totalLateMinutes, totalEarlyLeaveMinutes, totalTransitDeductionMinutes });
  console.log('🧪 PAYROLL RATES SNAPSHOT', calculatedData.attendancePolicySnapshot);

  // ✅ tenantId في الـ DailyAttendanceSummary.updateOne
  await DailyAttendanceSummary.updateOne(
    { user: userId, date: dayStart, ...tenantFilter },
    { $set: calculatedData },
    { upsert: true, session }
  );




// absentCount and unpaidLeaveCount

const year = dayStart.getFullYear();

const [absentCount, unpaidLeaveCount] = await Promise.all([
  DailyAttendanceSummary.countDocuments({
    ...tenantFilter,
    user:         userId,
    year,
    decisionType: 'ABSENT_NO_PERMISSION',
  }),
  DailyAttendanceSummary.countDocuments({
    ...tenantFilter,
    user:         userId,
    year,
    decisionType: 'LEAVE_UNPAID',
  }),
]);

await UserLeaveYear.updateOne(
  { ...tenantFilter, user: userId, year },
  { $set: { 'unpaid.absentDays': absentCount, 'unpaid.unpaidLeaveDays': unpaidLeaveCount, lastCalculatedAt: new Date() } }
);
console.log('🔴 COUNTS', { absentCount, unpaidLeaveCount, year, userId: userId.toString(), tenantId: tenantId?.toString() });



  console.log('🟣 POLICY', { date: dayStart.toISOString().slice(0, 10), rates: attendancePolicy.rates, grace: attendancePolicy.grace });

  return calculatedData;
};
