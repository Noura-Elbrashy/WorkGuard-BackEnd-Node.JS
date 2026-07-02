// const mongoose = require("mongoose");

// const Attendance = require('../models/Attendance');
// const Branch = require('../models/Branch');
// const User = require('../models/User');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const getWeekRange = require('../helpers/getWeekRange');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const scopeGuard =require('../security/scopeGuard');
// const normalizeDay = require('../helpers/normalizeDay');

// exports.getAllAttendance = async (req, res) => {
  
//   try {
//     let {
//       page = 1,
//       limit = 20,
//       branch,        // ممكن تيجي باسم branch
//       branchId,      // أو باسم branchId
//       userId,        // لو عايزة تصفي على موظف معيّن
//       name,          // بحث بالاسم
//       status,        // working,absent,leave,invalidated (ممكن أكتر من واحدة مفصولة بـ ,)
//       invalidated,   // true / false
//       absenceType,   // لو عندك أنواع غياب في الموديل
//       from,          // yyyy-mm-dd
//       to,            // yyyy-mm-dd
//       period,        // week | month
//       date           // yyyy-mm-dd (تاريخ مرجعي للأسبوع/الشهر)
//     } = req.query;

//     page = Number(page) || 1;
//     limit = Number(limit) || 20;

//     // نختار اسم واحد للفرع
//     const effectiveBranchId = branchId || branch;

//     // const query = {};
// const query = {
//   ...req.scopeFilter
// };
// const andConditions = [];

//     // فرع معيّن
//     // if (effectiveBranchId && effectiveBranchId !== 'all') {
//     //   query.branch = effectiveBranchId;
//     // }
//     if (effectiveBranchId && effectiveBranchId !== 'all') {

//   if (!await scopeGuard.canAccessBranch(req.user, effectiveBranchId)){
//      return res.status(403).json({
//        message:'Branch outside your scope'
//      });
//   }

//   query.branch = effectiveBranchId;
// }

// // if (req.scopeFilter?.branch && effectiveBranchId && effectiveBranchId !== 'all') {
// //   if (!req.scopeFilter.branch.$in.includes(effectiveBranchId)) {
// //     return res.status(403).json({ message: 'Branch outside your scope' });
// //   }
// // }

//     // موظف معيّن
//     // if (userId) {
//     //   query.user = userId;
//     // }
// if (userId) {

//   if (!await scopeGuard.canAccessUser(req.user, userId)){
//     return res.status(403).json({
//       message:'User outside your scope'
//     });
//   }

//   query.user = userId;
// }

//     // invalidated فلترة
//     if (invalidated === 'true') {
//       query.invalidated = true;
//     } else if (invalidated === 'false') {
//       // query.$or = [
//       //   { invalidated: { $exists: false } },
//       //   { invalidated: false }
//       // ];
//   andConditions.push({
//     $or: [
//       { invalidated: { $exists: false } },
//       { invalidated: false }
//     ]
//   })

//     }
//     // لو invalidated مش مبعوت → يجيب الاتنين (صالح + مبطل)


//     // ⚠️ NOTE:
// // getAllAttendance returns RAW attendance logs ONLY
// // dayStatus / absence decisions come from DailyAttendanceSummary

//     // الحالة (dayStatus)
//     // if (status) {
//     //   const statuses = status
//     //     .split(',')
//     //     .map(s => s.trim())
//     //     .filter(Boolean);
//     //   if (statuses.length) {
//     //     query.dayStatus = { $in: statuses };
//     //   }
//     // }

//     // // absenceType لو موجود في الموديل
//     // if (absenceType) {
//     //   query.absenceType = absenceType;
//     // }

//     // بحث بالاسم → نجيب userIds الأول
//     if (name) {
//       const users = await User.find({
//         name: { $regex: name, $options: 'i' }
//       }).select('_id');

//       const userIds = users.map(u => u._id);

//       if (!userIds.length) {
//         // مفيش حد بالاسم ده → نرجع نتيجة فاضية على طول
//         return res.json({
//           page,
//           limit,
//           total: 0,
//           pages: 0,
//           data: []
//         });
//       }

//       if (query.user) {
//         // لو فيه userId في الفلتر كمان → نتاكد إنهم متطابقين
//         if (!userIds.map(String).includes(String(query.user))) {
//           return res.json({
//             page,
//             limit,
//             total: 0,
//             pages: 0,
//             data: []
//           });
//         }
//       } else {
//         query.user = { $in: userIds };
//       }
//     }

//     // فلترة بالتاريخ
//     let startDate = null;
//     let endDate = null;

//     // 1) from / to مباشرة
//     if (from || to) {
//       if (from) {
//         startDate = new Date(from);
//         startDate.setHours(0, 0, 0, 0);
//       }
//       if (to) {
//         endDate = new Date(to);
//         endDate.setHours(23, 59, 59, 999);
//       }
//     }
//     // 2) period = week | month مع date مرجعي
//     else if (period && date) {
//       const ref = new Date(date);
//       ref.setHours(0, 0, 0, 0);

//       if (period === 'week') {
//         // نعتبر بداية الأسبوع الإثنين (ممكن تغيريها)
//         const day = ref.getDay(); // 0 الأحد - 6 السبت
//         const diffToMonday = (day + 6) % 7;
//         startDate = new Date(ref);
//         startDate.setDate(ref.getDate() - diffToMonday);
//         startDate.setHours(0, 0, 0, 0);

//         endDate = new Date(startDate);
//         endDate.setDate(startDate.getDate() + 6);
//         endDate.setHours(23, 59, 59, 999);
//       } else if (period === 'month') {
//         startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//         endDate = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//       }
//     }

   
// // if (startDate || endDate) {
// //   query.$expr = {
// //     $and: [
// //       startDate
// //         ? {
// //             $gte: [
// //               { $ifNull: ['$checkInTime', '$createdAt'] },
// //               startDate
// //             ]
// //           }
// //         : {},
// //       endDate
// //         ? {
// //             $lte: [
// //               { $ifNull: ['$checkInTime', '$createdAt'] },
// //               endDate
// //             ]
// //           }
// //         : {}
// //     ]
// //   };
// // }
// if (startDate || endDate) {
//   andConditions.push({
//     $or: [
//       {
//         checkInTime: {
//           ...(startDate && { $gte: startDate }),
//           ...(endDate && { $lte: endDate })
//         }
//       },
//       {
//         checkInTime: { $exists: false },
//         createdAt: {
//           ...(startDate && { $gte: startDate }),
//           ...(endDate && { $lte: endDate })
//         }
//       }
//     ]
//   });
// }


//     const skip = (page - 1) * limit;

// const isDayDetails = req.query.mode === 'dayDetails';
// const limitValue = isDayDetails ? 500 : limit;
// const skipValue  = isDayDetails ? 0 : skip;


// if (andConditions.length) {
//   query.$and = andConditions;
// }
//     // 1️⃣ نجيب السجلات اللي هنعرضها في الجدول (بنفس الـ paginate الحالي)
//  const attendance = await Attendance.find(query)
//   .populate('user', 'name email')
//   .populate('branch', 'name')
//   .sort({ checkInTime: -1 })
//   .skip(skipValue)
//   .limit(limitValue)
//   .lean();



//     // 2️⃣ نحسب إجمالي "الأيام" الفعلية (user+day) على مستوى كل الداتا المتفلترة
//     // const allForCount = await Attendance.find(query)
//     //   .select('user checkInTime createdAt')
//     //   .lean();

//     // const uniqueKeys = new Set();

//     // allForCount.forEach((r) => {
//     //   if (!r.user) return;
//     //   const baseDate = r.checkInTime || r.createdAt;
//     //   if (!baseDate) return;
//     //   const d = new Date(baseDate);
//     //   const dateKey = d.toISOString().slice(0, 10); // yyyy-mm-dd
//     //   uniqueKeys.add(`${r.user.toString()}-${dateKey}`);
//     // });

//     // // const totalDays = uniqueKeys.size;
//     // const total = uniqueKeys.size;

// const countPipeline = [
//   { $match: query },
//   {
//     $project: {
//       user: 1,
//       day: {
//         $dateToString: {
//           format: '%Y-%m-%d',
//           date: { $ifNull: ['$checkInTime', '$createdAt'] }
//         }
//       }
//     }
//   },
//   {
//     $group: {
//       _id: { user: '$user', day: '$day' }
//     }
//   },
//   {
//     $count: 'total'
//   }
// ];

// const countResult = await Attendance.aggregate(countPipeline);
// const total = countResult[0]?.total || 0;



//     // const pages = totalDays > 0 ? Math.ceil(totalDays / limit) : 0;
// const pages = Math.ceil(total / limit);
//     return res.json({
//       page,
//       limit,
//       total,   // day count
//       pages,
//       data: attendance    // ✅ لسه بنبعت الداتا الخام عشان الفرونت يجمعها user+day
//     });

//   } catch (err) {
//     console.error('Error in getAllAttendance:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance'
//       // , error: err.message
//      });
//   }
// };

// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;
//     console.log('day-details called:', { userId, date, user: req.user?._id });

//     if (!userId || !date) {
//       return res.status(400).json({
//         message: 'userId and date are required'
//       });
//     }



//   const authUserId = req.user._id;
//   // req.user?.userId || req.user?.id;

// const isAdmin = req.user?.role === 'admin';
// const isOwner = String(authUserId) === String(userId);

//     if (!isAdmin && !isOwner) {
//       return res.status(403).json({
//         message: 'Not allowed'
//       });
//     }

//     const dayStart = new Date(date);
//     dayStart.setHours(0, 0, 0, 0);

//     const dayEnd = new Date(date);
//     dayEnd.setHours(23, 59, 59, 999);

//     const user = await User.findById(userId).lean();
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

// // ✅ Branch scope check
//         if (isAdmin && req.scopeFilter?.branch) {
//   const allowed = user.branches?.some(b =>
//     req.scopeFilter.branch.$in
//       .map(String)
//       .includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({
//       message: 'User outside your scope'
//     });
//   }
// }
//     const records = await Attendance.find({
//       user: userId,
//       $or: [
//         { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//         { createdAt: { $gte: dayStart, $lte: dayEnd } }
//       ]
//     })
//       .populate('branch')
//       .sort({ checkInTime: 1 })
//       .lean();

//   const dateKey = dayStart.toISOString().slice(0, 10);

// let summary = await DailyAttendanceSummary.findOne({
//   user: userId,
//   date: { $gte: dayStart, $lte: dayEnd }
// }).lean();

// if (!summary) {
//   summary = await recalculateDayForUser(userId, dayStart);
// }

//     return res.json({
//       user: {
//         _id: user._id,
//         name: user.name,
//         email: user.email
//       },
//       date,
//       dayStatus: summary?.dayStatus || 'working',
//       invalidated: summary?.allInvalid || false,
//       invalidatedBy: summary?.invalidatedBy || null,

//       firstBranch: summary?.firstBranch || null,
//       lastBranch: summary?.lastBranch || null,

//       totalLateMinutes: summary?.totalLateMinutes || 0,
//       totalEarlyLeaveMinutes: summary?.totalEarlyLeaveMinutes || 0,
//       earlyArrivalMinutes: summary?.earlyArrivalMinutes || 0,
//       lateDepartureMinutes: summary?.lateDepartureMinutes || 0,
//       totalTransitDeductionMinutes:
//         summary?.totalTransitDeductionMinutes || 0,

//       notes: summary?.notes || '',

//       records: records.map((rec) => ({
//         _id: rec._id,
//         branch: rec.branch
//           ? { _id: rec.branch._id, name: rec.branch.name }
//           : null,
//         checkInTime: rec.checkInTime,
//         checkOutTime: rec.checkOutTime,
//         lateMinutes: rec.lateMinutes || 0,
//         earlyLeaveMinutes: rec.earlyLeaveMinutes || 0,
//         invalidated: rec.invalidated || false,
//         notes: rec.notes || null
//       })),

//       transits:
//         summary?.transits?.map((tr) => ({
//           fromBranchName: tr.fromBranchName,
//           toBranchName: tr.toBranchName,
//           gapMinutes: tr.gapMinutes,
//           deductionMinutes: tr.deductionMinutes || 0
//         })) || [],

//       canEdit: isAdmin 
//     });
//   } catch (err) {
    
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };



// // exports.getAttendanceSummary = async (req, res) => {
// //   try {

// //     /* ===============================
// //        Security Guard (Defense Layer)
// //     =============================== */

// //     if (!req.user) {
// //       return res.status(401).json({
// //         message: 'Unauthorized'
// //       });
// //     }

// //     if (!await scopeGuard.canAccessAnyBranch(req.user)) {
// //       return res.status(403).json({
// //         message: 'No branch access'
// //       });
// //     }


// //     /* ===============================
// //        Query Params
// //     =============================== */

// //     let {
// //       page = 1,
// //       limit = 10,
// //       branchId,
// //       name,
// //       status,
// //       from,
// //       to,
// //       invalidated
// //     } = req.query;

// //     page = Math.max(1, Number(page) || 1);
// //     limit = Math.min(100, Number(limit) || 10); // 🔥 protect DB
// //     const skip = (page - 1) * limit;


// //     /* ===============================
// //        Build Scoped Query (Explicit Security)
// //     =============================== */

// //     const summaryQuery = {};


// //     // ✅ apply scope safely
// //     // if (req.scopeFilter?.branch) {
// //     //   summaryQuery.branch = req.scopeFilter.branch;
// //     // }

// // let allowedUserIds = null;

// // if (!scopeGuard.isGlobalAdmin(req.user)) {

// //   const users = await User.find({
// //     branches: { $in: req.user.adminScope.branches }
// //   }).select('_id');

// //   allowedUserIds = users.map(u => u._id);

// //   if (!allowedUserIds.length) {
// //     return res.json({ data: [], page: 1, pages: 0, total: 0 });
// //   }

// //   summaryQuery.user = { $in: allowedUserIds };
// // }

// //     /* ===============================
// //        Branch Filter
// //     =============================== */

// //     if (branchId && branchId !== 'all') {

// //       const allowed = await scopeGuard.canAccessBranch(req.user, branchId);

// //       if (!allowed) {
// //         return res.status(403).json({
// //           message: 'Branch outside your scope'
// //         });
// //       }

// //       summaryQuery.branch = branchId;
// //     }


// //     /* ===============================
// //        Status Filters
// //     =============================== */

// //     if (status) {
// //       const statuses = status
// //         .split(',')
// //         .map(s => s.trim())
// //         .filter(Boolean);

// //       if (statuses.length) {
// //         summaryQuery.dayStatus = { $in: statuses };
// //       }
// //     }

// //     if (invalidated === 'true') {
// //       summaryQuery.allInvalid = true;
// //     }


// //     /* ===============================
// //        Name Search (NO N+1 🔥)
// //     =============================== */

// //     if (name) {

// //       const users = await User.find({
// //         name: { $regex: name, $options: 'i' }
// //       })
// //       .select('_id branches')
// //       .lean();

// //       if (!users.length) {
// //         return res.json({ data: [], page, pages: 0, total: 0 });
// //       }

// //       // 🔥 filter in memory instead of DB loops
// //       const allowedUsers = users
// //         .filter(u => scopeGuard.userWithinScope(req.user, u))
// //         .map(u => u._id);

// //       if (!allowedUsers.length) {
// //         return res.json({ data: [], page, pages: 0, total: 0 });
// //       }

// //       summaryQuery.user = { $in: allowedUsers };
// //     }


// //     /* ===============================
// //        Date Filter
// //     =============================== */

// //     if (from || to) {

// //       summaryQuery.date = {};

// //       if (from) {
// //         const start = new Date(from);
// //         start.setHours(0, 0, 0, 0);
// //         summaryQuery.date.$gte = start;
// //       }

// //       if (to) {
// //         const end = new Date(to);
// //         end.setHours(23, 59, 59, 999);
// //         summaryQuery.date.$lte = end;
// //       }
// //     }



// //     /* ===============================
// //        Fetch Data
// //     =============================== */

// //     const [summaryRows, total] = await Promise.all([

// //       DailyAttendanceSummary.find(summaryQuery)
// //         .populate({
// //           path: 'user',
// //           select: 'name email isDeleted',
// //           options: { strictPopulate: false }
// //         })
// //         .sort({ date: -1 })
// //         .skip(skip)
// //         .limit(limit)
// //         .lean(),

// //       DailyAttendanceSummary.countDocuments(summaryQuery)

// //     ]);



// //     /* ===============================
// //        Enrich Rows
// //     =============================== */

// //     const enrichedRows = await Promise.all(
// //       summaryRows.map(async (row) => {

// //         const dayStart = new Date(row.date);
// //         dayStart.setHours(0, 0, 0, 0);

// //         const dayEnd = new Date(dayStart);
// //         dayEnd.setHours(23, 59, 59, 999);

// //         const userId = row.user?._id || row.userId || row.user;

// //         const rawRecords = await Attendance.find({
// //           user: userId,
// //           checkInTime: { $gte: dayStart, $lte: dayEnd }
// //         })
// //           .populate('branch', 'name')
// //           .sort({ checkInTime: 1 })
// //           .lean();


// //         /* ---------- Transits ---------- */

// //         const validRecords = rawRecords.filter(
// //           r => r.checkOutTime && !r.invalidated
// //         );

// //         const transits = [];

// //         for (let i = 1; i < validRecords.length; i++) {

// //           const prev = validRecords[i - 1];
// //           const curr = validRecords[i];

// //           const gapMinutes = Math.floor(
// //             (new Date(curr.checkInTime) - new Date(prev.checkOutTime)) / 60000
// //           );

// //           if (gapMinutes > 0) {
// //             transits.push({
// //               fromBranchName: prev.branch?.name || 'Unknown',
// //               toBranchName: curr.branch?.name || 'Unknown',
// //               gapMinutes,
// //               deductionMinutes: curr.transitDeductionMinutes || 0
// //             });
// //           }
// //         }


// //         /* ---------- Safe User ---------- */

// //         const userInfo = row.user
// //           ? {
// //               _id: row.user._id,
// //               name: row.user.name,
// //               email: row.user.email,
// //               isDeleted: row.user.isDeleted || false
// //             }
// //           : {
// //               _id: null,
// //               name: 'Deleted employee',
// //               email: '—',
// //               isDeleted: true
// //             };


// //         return {
// //           ...row,
// //           user: userInfo,
// //           records: rawRecords,
// //           transits
// //         };

// //       })
// //     );



// //     /* ===============================
// //        Response
// //     =============================== */

// //     res.json({
// //       data: enrichedRows,
// //       page,
// //       pages: Math.ceil(total / limit),
// //       total
// //     });

// //   } catch (err) {

// //     console.error('Error in getAttendanceSummary:', err);

// //     res.status(500).json({
// //       message: 'Failed to fetch attendance summary',
// //       error: err.message
// //     });
// //   }
// // };
// exports.getAttendanceSummary = async (req, res) => {
//   try {

//     /* ===============================
//        Security
//     =============================== */

//     if (!req.user)
//       return res.status(401).json({ message: 'Unauthorized' });

//     if (!await scopeGuard.canAccessAnyBranch(req.user))
//       return res.status(403).json({ message: 'No branch access' });


//     /* ===============================
//        Params
//     =============================== */

//     let {
//       page = 1,
//       limit = 10,
//       branchId,
//       name,
//       status,
//       from,
//       to,
//       invalidated
//     } = req.query;

//     page = Math.max(1, Number(page));
//     limit = Math.min(100, Number(limit));
//     const skip = (page - 1) * limit;


//     /* ===============================
//        Base Query (Scope First 🔥)
//     =============================== */

//     // const summaryQuery = {
//     //   ...req.scopeFilter
//     // };
// const summaryQuery = {}; 

//     /* ===============================
//        USER SCOPE (CRITICAL)
//     =============================== */

//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);

//     if (scopedUserIds) {
//       if (!scopedUserIds.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });

//       summaryQuery.user = { $in: scopedUserIds };
//     }


//     /* ===============================
//        Branch Filter
//     =============================== */

//     if (branchId && branchId !== 'all') {

//       if (!await scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({
//           message: 'Branch outside your scope'
//         });
//       }

//       summaryQuery.branch = branchId;
//     }


//     /* ===============================
//        Filters
//     =============================== */

//     if (status) {
//       summaryQuery.dayStatus = {
//         $in: status.split(',').map(s => s.trim())
//       };
//     }

//     if (invalidated === 'true') {
//       summaryQuery.allInvalid = true;
//     }


//     /* ===============================
//        Name Search (SAFE 🔥)
//     =============================== */

//     if (name) {

//       const users = await User.find({
//         name: { $regex: name, $options: 'i' }
//       })
//       .select('_id branches')
//       .lean();

//       const allowedUsers = users
//         .filter(u => scopeGuard.userWithinScope(req.user, u))
//         .map(u => u._id);

//       if (!allowedUsers.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });

//       summaryQuery.user = { $in: allowedUsers };
//     }


//     /* ===============================
//        Date Filter
//     =============================== */

//     if (from || to) {

//       summaryQuery.date = {};

//       if (from) {
//         const start = new Date(from);
//         start.setHours(0,0,0,0);
//         summaryQuery.date.$gte = start;
//       }

//       if (to) {
//         const end = new Date(to);
//         end.setHours(23,59,59,999);
//         summaryQuery.date.$lte = end;
//       }
//     }


//     /* ===============================
//        Fetch Summary
//     =============================== */

//     const [summaryRows, total] = await Promise.all([

//       DailyAttendanceSummary.find(summaryQuery)
//         .populate('user', 'name email isDeleted')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),

//       DailyAttendanceSummary.countDocuments(summaryQuery)

//     ]);



//     /* ==================================================
//        🚀 KILL N+1 QUERY HERE
//     ================================================== */

//     if (!summaryRows.length) {
//       return res.json({ data: [], page, pages: 0, total: 0 });
//     }

//     const userIds = summaryRows
//       .map(r => r.user?._id)
//       .filter(Boolean);

//     const dates = summaryRows.map(r => new Date(r.date));

//     const minDate = new Date(Math.min(...dates));
//     minDate.setHours(0,0,0,0);

//     const maxDate = new Date(Math.max(...dates));
//     maxDate.setHours(23,59,59,999);


//     const records = await Attendance.find({
//       user: { $in: userIds },
//       checkInTime: { $gte: minDate, $lte: maxDate }
//     })
//     .populate('branch', 'name')
//     .lean();


//     /* ===============================
//        Map Records in Memory 🔥
//     =============================== */

//     const recordsMap = new Map();

//     for (const rec of records) {

//       const key =
//         rec.user.toString() +
//         new Date(rec.checkInTime).toISOString().slice(0,10);

//       if (!recordsMap.has(key))
//         recordsMap.set(key, []);

//       recordsMap.get(key).push(rec);
//     }



//     /* ===============================
//        Build Response
//     =============================== */

//     const enrichedRows = summaryRows.map(row => {

//       const dayKey =
//         row.user?._id?.toString() +
//         new Date(row.date).toISOString().slice(0,10);

//       const rawRecords = recordsMap.get(dayKey) || [];

//       const validRecords = rawRecords.filter(
//         r => r.checkOutTime && !r.invalidated
//       );

//       const transits = [];

//       for (let i = 1; i < validRecords.length; i++) {

//         const prev = validRecords[i-1];
//         const curr = validRecords[i];

//         const gapMinutes = Math.floor(
//           (new Date(curr.checkInTime) - new Date(prev.checkOutTime)) / 60000
//         );

//         if (gapMinutes > 0) {
//           transits.push({
//             fromBranchName: prev.branch?.name || 'Unknown',
//             toBranchName: curr.branch?.name || 'Unknown',
//             gapMinutes,
//             deductionMinutes: curr.transitDeductionMinutes || 0
//           });
//         }
//       }

//       return {
//         ...row,
//         records: rawRecords,
//         transits,
//         user: row.user || {
//           _id: null,
//           name: 'Deleted employee',
//           email: '—',
//           isDeleted: true
//         }
//       };
//     });



//     /* ===============================
//        Response
//     =============================== */

//     res.json({
//       data: enrichedRows,
//       page,
//       pages: Math.ceil(total / limit),
//       total
//     });

//   } catch (err) {

//     console.error('Error in getAttendanceSummary:', err);

//     res.status(500).json({
//       message: 'Failed to fetch attendance summary'
//       //, error: err.message
//     });
//   }
// };

// exports.getAdminWeeklyAttendance = async (req, res) => {
//   try {
//     /* ===============================
//        1️⃣ Params Validation
//     =============================== */
//     const { userId } = req.params;
//     const { year, month, week } = req.query;

//     if (!userId || !year || !month || !week) {
//       return res.status(400).json({
//         message: 'userId, year, month and week are required'
//       });
//     }

//     /* ===============================
//        2️⃣ Load User
//     =============================== */
//     const user = await User.findById(userId).lean();
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     if (req.scopeFilter?.branch) {
//   const allowed = user.branches.some(b =>
//     req.scopeFilter.branch.$in
//       .map(String)
//       .includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({ message: 'User outside your scope' });
//   }
// }

//     /* ===============================
//        3️⃣ Resolve Week Range
//     =============================== */
//     let range;
//     try {
//       range = getWeekRange(+year, +month, +week);
//     } catch (err) {
//       return res.status(400).json({ message: err.message });
//     }

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     const startDate = new Date(range.start);
//     const endDate = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         user: { _id: user._id, name: user.name },
//         period: { year, month, week, from: startDate, to: startDate },
//         days: []
//       });
//     }

//     /* ===============================
//        4️⃣ Employment Periods
//     =============================== */
//     const employmentPeriods = Array.isArray(user.employmentHistory) &&
//       user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end: p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{
//           start: new Date(user.createdAt),
//           end: user.employmentEndedAt
//             ? new Date(user.employmentEndedAt)
//             : null
//         }];

//     const isInsideEmployment = (date) =>
//       employmentPeriods.some(p =>
//         date >= p.start && (!p.end || date <= p.end)
//       );

//     /* ===============================
//        5️⃣ Load Existing Summaries
//     =============================== */
//     const summaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(
//       summaries.map(s => [s.date.toISOString().slice(0, 10), s])
//     );

//     /* ===============================
//        6️⃣ Build Days
//     =============================== */
//     const days = [];

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d);
//       day.setHours(0, 0, 0, 0);

//       if (!isInsideEmployment(day)) continue;

//       const key = day.toISOString().slice(0, 10);
//       let summary = summaryMap.get(key);

//       if (!summary) {
//         summary = await recalculateDayForUser(userId, day);
//       }

//       if (summary) {
//         days.push(summary);
//       }
//     }

//     days.sort((a, b) => new Date(b.date) - new Date(a.date));

//     return res.json({
//       user: {
//         _id: user._id,
//         name: user.name
//       },
//       period: {
//         year: Number(year),
//         month: Number(month),
//         week: Number(week),
//         from: startDate,
//         to: endDate
//       },
//       days
//     });

//   } catch (err) {
//     console.error('getAdminWeeklyAttendance error:', err);
//     return res.status(500).json({
//       message: 'Failed to load weekly attendance'
//       //, error: err.message
//     });
//   }
// };


// exports.getAttendanceByUser = async (req, res) => {
//   try {
//     const userId = req.params.id;

//     let {
//       page = 1,
//       limit = 20,
//       status,
//       invalidated,
//       branchId,
//       absenceType,
//       from,
//       to,
//       period,
//       date
//     } = req.query;

//     page = Number(page) || 1;
//     limit = Number(limit) || 20;

//     const query = { user: userId };

//     if (req.scopeFilter?.branch) {
//   const user = await User.findById(userId).select('branches');
//   const allowed = user.branches.some(b =>
//     req.scopeFilter.branch.$in
//       .map(String)
//       .includes(String(b))
//   );

//   if (!allowed) {
//     return res.status(403).json({ message: 'User outside your scope' });
//   }
// }

//     if (invalidated === 'true') {
//       query.invalidated = true;
//     } else if (invalidated === 'false') {
//       query.$or = [
//         { invalidated: { $exists: false } },
//         { invalidated: false }
//       ];
//     }

//     // if (status) {
//     //   const statuses = status
//     //     .split(',')
//     //     .map(s => s.trim())
//     //     .filter(Boolean);
//     //   if (statuses.length) {
//     //     query.dayStatus = { $in: statuses };
//     //   }
//     // }

//     if (branchId && branchId !== 'all') {
//       query.branch = branchId;
//     }

//     // if (absenceType) {
//     //   query.absenceType = absenceType;
//     // }

//     let startDate = null;
//     let endDate = null;

//     if (from || to) {
//       if (from) {
//         startDate = new Date(from);
//         startDate.setHours(0, 0, 0, 0);
//       }
//       if (to) {
//         endDate = new Date(to);
//         endDate.setHours(23, 59, 59, 999);
//       }
//     } else if (period && date) {
//       const ref = new Date(date);
//       ref.setHours(0, 0, 0, 0);

//       if (period === 'week') {
//         const day = ref.getDay();
//         const diffToMonday = (day + 6) % 7;
//         startDate = new Date(ref);
//         startDate.setDate(ref.getDate() - diffToMonday);
//         startDate.setHours(0, 0, 0, 0);

//         endDate = new Date(startDate);
//         endDate.setDate(startDate.getDate() + 6);
//         endDate.setHours(23, 59, 59, 999);
//       } else if (period === 'month') {
//         startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
//         endDate = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//       }
//     }

//     if (startDate || endDate) {
//       query.checkInTime = {};
//       if (startDate) query.checkInTime.$gte = startDate;
//       if (endDate) query.checkInTime.$lte = endDate;
//     }

//     const skip = (page - 1) * limit;

//     const [attendance, total] = await Promise.all([
//       Attendance.find(query)
//         .populate('user', 'name email')
//         .populate('branch', 'name')
//         .sort({ checkInTime: -1 })
//         .skip(skip)
//         .limit(limit),
//       Attendance.countDocuments(query)
//     ]);

//     return res.json({
//       page,
//       limit,
//       total,
//       pages: Math.ceil(total / limit),
//       data: attendance
//     });

//   } catch (err) {
//     console.error('Error in getAttendanceByUser:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance'
//       // , error: err.message
//      });
//   }
// };
// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query; // month 1-12
//   if (req.user.role !== 'admin') {
//       if (String (req.user._id)
//         // (req.user.id)
//          !== String(userId)) {
//         return res.status(403).json({ message: 'Forbidden' });
//       } else {
//   // admin → check scope
//   const allowed = await scopeGuard.canAccessUser(req.user, userId);
//   if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// }
//     }
//     const report = await recalculateMonthForUser(userId, Number(year), Number(month));

//     return res.json({ report });
//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     return res.status(500).json({ message: 'Failed to build report'
//       // , error: err.message
//      });
//   }
// };


// exports.getTotalSalaries = async (req, res) => {
//   try {
//     const { year, month, branchId } = req.query;
//     const y = Number(year);
//     const m = Number(month);

//     // let usersQuery = {};
// let usersQuery = {
//   ...req.scopeFilter
// };

// if (branchId) {
//   usersQuery.branches = branchId;
// }
//     // if (branchId) usersQuery = { branches: branchId };

//     const users = await User.find(usersQuery).populate('branches');

//     let totalSalaries = 0;
//     let branchTotals = {};
//     let employeeDetails = [];

//     for (const user of users) {
//       // calc for this user
//       const payroll = await calcPayrollForUser(user._id, y, m);
//       totalSalaries += payroll.netSalary;

//       // prepare employee detail similar to القديم
//       const detail = {
//         employeeId: user._id,
//         name: user.name,
//         email: user.email,
//         baseSalary: user.salary,
//         expectedWorkingDays: payroll.expectedWorkingDays,
//         // actualWorkingDays: payroll.expectedWorkingDays - payroll.details.absencesFromAttendance,
//         actualWorkingDays: payroll.actualWorkingDays,

//         absentDays: payroll.payrollUnpaidDays,
//         lateHours: Math.round((payroll.details.totalLateMinutes/60) * 100) / 100,
//         earlyLeaveHours: Math.round((payroll.details.totalEarlyMinutes/60) * 100) / 100,
//           transitMinutes: payroll.details.totalTransitDeductionMinutes,      
//   transitHours: Math.round((payroll.details.totalTransitDeductionMinutes/60) * 100) / 100,
//         deductions: {
//           absence: payroll.absenceDeduction,
//           late: payroll.lateDeduction,
//           early: payroll.earlyDeduction,
//             transit: payroll.transitDeduction,
//           total: payroll.totalDeductions
//         },
//         netSalary: payroll.netSalary,
//         branches: user.branches.map(b => ({ id: b._id, name: b.name }))
//       };
//       employeeDetails.push(detail);

//       // branch totals
//       user.branches.forEach(branch => {
//         if (!branchTotals[branch._id]) {
//           branchTotals[branch._id] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
//         }
//         const branchShare = payroll.netSalary / user.branches.length;
//         branchTotals[branch._id].totalSalary += branchShare;
//         branchTotals[branch._id].employeeCount += 1 / user.branches.length;
//         branchTotals[branch._id].employees.push({ name: user.name, share: Math.round(branchShare * 100) / 100 });
//       });
//     }

//     // round branch totals
//     Object.keys(branchTotals).forEach(branchId => {
//       branchTotals[branchId].totalSalary = Math.round(branchTotals[branchId].totalSalary * 100) / 100;
//       branchTotals[branchId].employeeCount = Math.round(branchTotals[branchId].employeeCount);
//     });

//     res.json({
//       period: { year: y, month: m },
//       totalSalaries: Math.round(totalSalaries * 100) / 100,
//       branchTotals,
//       employeeDetails,
//       summary: {
//         totalEmployees: users.length,
//         totalExpectedWorkingDays: employeeDetails.reduce((s, e) => s + e.expectedWorkingDays, 0),
//         totalActualWorkingDays: employeeDetails.reduce((s, e) => s + e.actualWorkingDays, 0),
//         totalAbsentDays: employeeDetails.reduce((s, e) => s + e.absentDays, 0),
//         totalDeductions: Math.round(employeeDetails.reduce((s, e) => s + e.deductions.total, 0) * 100) / 100,
//           totalTransitDeduction: Math.round(
//     employeeDetails.reduce((s, e) => s + (e.deductions.transit || 0), 0) * 100
//   ) / 100
      
//       }
//     });

//   } catch (err) {
//     console.error('Error calculating total salaries:', err);
//     res.status(500).json({ message: 'Failed to calculate total salaries'
//       // , error: err.message 
//     });
//   }
// };

// exports.getYearlySalaries = async (req, res) => {
//   try {
//     const { year, branchId } = req.query;
//     const y = Number(year);
//     if (!y || !Number.isInteger(y)) {
//       return res.status(400).json({ message: 'Year is required and must be integer' });
//     }

//     // فلترة المستخدمين حسب الفرع لو مبعوت
//     // let usersQuery = {};

//     let usersQuery = {
//   ...req.scopeFilter
// };

//     if (branchId) {
//       usersQuery.branches = branchId;
//     }

//     const users = await User.find(usersQuery).populate('branches');
//     if (!users.length) {
//       return res.json({
//         period: { year: y },
//         totalSalaries: 0,
//         months: [],
//         employeeDetails: [],
//         summary: { totalEmployees: 0 }
//       });
//     }

//     const monthsSummary = [];     // لكل شهر
//     const employeeDetails = [];   // تلخيص سنوي لكل موظف
//     let totalYearSalaries = 0;

//     // نجهز أوبچكت فاضي لكل موظف
//     const perUser = new Map(); // userId -> { ... }

//     for (const user of users) {
//       perUser.set(String(user._id), {
//         employeeId: user._id,
//         name: user.name,
//         email: user.email,
//         baseSalary: Number(user.salary || 0),
//         yearlyNetSalary: 0,
//         yearlyDeductions: 0,
//         yearlyAbsentDays: 0,
//         yearlyLateMinutes: 0,
//         yearlyEarlyMinutes: 0,
//         yearlyTransitMinutes: 0,
//         months: {} // m: { netSalary, deductions, absentDays, ... }
//       });
//     }

//     // نحسب لكل شهر من 1 لـ 12
//     for (let m = 1; m <= 12; m++) {
//       let monthTotal = 0;

//       for (const user of users) {
//         const uKey = String(user._id);
//         const holder = perUser.get(uKey);

//         // نحاول نحسب البايرول للشهر دا
//         let payroll;
//         try {
//           payroll = await calcPayrollForUser(user._id, y, m);
//         } catch (e) {
//           // لو حصل خطأ (مثلا مفيش بيانات) نكمّل
//           continue;
//         }

//         monthTotal += payroll.netSalary;
//         totalYearSalaries += payroll.netSalary;

//         const absences = payroll.payrollUnpaidDays || 0;
//         const lateMin = payroll.details?.totalLateMinutes || 0;
//         const earlyMin = payroll.details?.totalEarlyMinutes || 0;
//         const transitMin = payroll.details?.totalTransitDeductionMinutes || 0;

//         holder.yearlyNetSalary += payroll.netSalary;
//         holder.yearlyDeductions += payroll.totalDeductions || 0;
//         holder.yearlyAbsentDays += absences;
//         holder.yearlyLateMinutes += lateMin;
//         holder.yearlyEarlyMinutes += earlyMin;
//         holder.yearlyTransitMinutes += transitMin;

//         holder.months[m] = {
//           netSalary: payroll.netSalary,
//           totalDeductions: payroll.totalDeductions,
//           unpaidDays: absences,
//           lateMinutes: lateMin,
//           earlyLeaveMinutes: earlyMin,
//           transitMinutes: transitMin
//         };
//       }

//       monthsSummary.push({
//         month: m,
//         totalNetSalary: Math.round(monthTotal * 100) / 100
//       });
//     }

//     // نحول الـ map لـ array
//     for (const value of perUser.values()) {
//       employeeDetails.push({
//         ...value,
//         yearlyNetSalary: Math.round(value.yearlyNetSalary * 100) / 100,
//         yearlyDeductions: Math.round(value.yearlyDeductions * 100) / 100,
//         yearlyLateHours: Math.round((value.yearlyLateMinutes / 60) * 100) / 100,
//         yearlyEarlyLeaveHours: Math.round((value.yearlyEarlyMinutes / 60) * 100) / 100,
//         yearlyTransitHours: Math.round((value.yearlyTransitMinutes / 60) * 100) / 100
//       });
//     }

//     res.json({
//       period: { year: y },
//       totalSalaries: Math.round(totalYearSalaries * 100) / 100,
//       months: monthsSummary,
//       employeeDetails,
//       summary: {
//         totalEmployees: users.length
//       }
//     });

//   } catch (err) {
//     console.error('Error calculating yearly salaries:', err);
//     res.status(500).json({ message: 'Failed to calculate yearly salaries'
//       // , error: err.message 
//     });
//   }
// };



// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();

//   try {
//     const {
//       userId,
//       branchId,
//       date,
//       checkInTime,
//       checkOutTime,
//       invalidated = false,
//       notes = ''
//     } = req.body;

//     if (!userId || !branchId || !date) {
//       throw new Error('Missing required fields');
//     }
// // ✅ الـ check لازم يتعمل دايماً بغض النظر عن scopeFilter
// const canBranch = await scopeGuard.canAccessBranch(req.user, branchId);
// if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });

// const canUser = await scopeGuard.canAccessUser(req.user, userId);
// if (!canUser) return res.status(403).json({ message: 'Cannot manage this user' });

// //     if (req.scopeFilter?.branch) {
// //       if (!await scopeGuard.canAccessBranch(req.user, branchId)){
// //    return res.status(403).json({
// //      message:'Outside your scope'
// //    });
// // }

// // if (!await scopeGuard.canAccessUser(req.user, userId)){
// //    return res.status(403).json({
// //      message:'Cannot manage this user'
// //    });
// // }

// //   // if (!req.scopeFilter.branch.$in.map(String).includes(String(branchId))) {
// //   //   return res.status(403).json({
// //   //     message: 'Cannot create attendance outside your branch scope'
// //   //   });
// //   // }
// // }

//     const inTime = checkInTime ? new Date(checkInTime) : null;
//     const outTime = checkOutTime ? new Date(checkOutTime) : null;

//     if (inTime && isNaN(inTime.getTime())) {
//       throw new Error('Invalid checkInTime');
//     }
//     if (outTime && isNaN(outTime.getTime())) {
//       throw new Error('Invalid checkOutTime');
//     }

//     await session.withTransaction(async () => {
//       const user = await User.findById(userId).session(session);
//       if (!user) throw new Error('User not found');

//       const branch = await Branch.findById(branchId).session(session);
//       if (!branch) throw new Error('Branch not found');

//       const attendanceDocs = await Attendance.create(
//         [
//           {
//             user: userId,
//             branch: branchId,
//             checkInTime: inTime,
//             checkOutTime: outTime,
//             invalidated,
//             notes,
//             createdByAdmin: true
//           }
//         ],
//         { session }
//       );

//       res.__attendance = attendanceDocs[0];
//     });

//     // ✅ Recalculate day OUTSIDE transaction
//     const baseDate = normalizeDay(
//       res.__attendance.checkInTime || date
//     );

//     const summary = await recalculateDayForUser(
//       userId,
//       baseDate
//     );

//     return res.status(201).json({
//       message: 'Attendance created & day recalculated',
//       attendance: res.__attendance,
//       summary
//     });

//   } catch (err) {
//     console.error('createManualAttendance error:', err);
//     return res.status(500).json({
//       message: 'Failed to create attendance',
//       // error: err.message
//     });
//   } finally {
//     await session.endSession();
//   }
// };

// // exports.createManualAttendance = async (req, res) => {
// //   const session = await mongoose.startSession();
// // // Attendance created as RAW log
// // // Final decision will be resolved by recalculateDayForUser

// //   try {
// //     const {
// //       userId,
// //       branchId,
// //       date,
// //       checkInTime,
// //       checkOutTime,
// //       invalidated = false,
// //       notes = ''
// //     } = req.body;

// //     if (!userId || !branchId || !date) {
// //       throw new Error('Missing required fields');
// //     }

// //     session.startTransaction();

// //     const user = await User.findById(userId).session(session);
// //     if (!user) throw new Error('User not found');

// //     const branch = await Branch.findById(branchId).session(session);
// //     if (!branch) throw new Error('Branch not found');

// //     const attendanceDocs = await Attendance.create(
// //       [{
// //         user: userId,
// //         branch: branchId,
// //         checkInTime: new Date(checkInTime),
// //         checkOutTime: new Date(checkOutTime),
// //         invalidated,
// //         notes,
// //         createdByAdmin: true
// //       }],
// //       { session }
// //     );

// //     // ✅ 1) اقفلي الترانزاكشن
// //     await session.commitTransaction();
// //     session.endSession();

// //     // ✅ 2) احسبي اليوم OUTSIDE transaction
// //    const baseDate = new Date(attendanceDocs[0].checkInTime);

// //     const summary = await recalculateDayForUser(
// //   userId,
// //   baseDate
// // );


// //     return res.status(201).json({
// //       message: 'Attendance created & recalculated',
// //       attendance: attendanceDocs[0],
// //       summary
// //     });

// //   } catch (err) {
// //     await session.abortTransaction();
// //     session.endSession();

// //     console.error('createManualAttendance error:', err);
// //     return res.status(500).json({
// //       message: 'Failed to create attendance',
// //       error: err.message
// //     });
// //   }
// // };

// exports.getAdminDevices = async (req, res) => {
//   console.log('QUERY FROM FRONT:', req.query);

//   try {
//     const {
//       page = 1,
//       limit = 10,
//       status = 'all',
//       search = ''
//     } = req.query;

//     const skip = (Number(page) - 1) * Number(limit);

//     // const users = await User.find({})
//     //   .select('name email registeredDevices')
//     //   .lean();
// const users = await User.find({
//   ...req.scopeFilter
// })
// .select('name email registeredDevices')
// .lean();

//     let devices = [];

//     users.forEach(user => {
//       if (!Array.isArray(user.registeredDevices)) return;

//       user.registeredDevices.forEach(device => {
//         if (!device.deviceId) return;

//         const deviceStatus =
//           !device.approved
//             ? 'pending'
//             : device.isActive
//             ? 'approved'
//             : 'disabled';

//         // 🔍 Status filter
//         if (status !== 'all' && status !== deviceStatus) return;

//         // 🔍 Search filter (name OR email OR userAgent)
//         if (search) {
//           const s = search.toLowerCase();
//           const match =
//             user.name?.toLowerCase().includes(s) ||
//             user.email?.toLowerCase().includes(s) ||
//             device.userAgent?.toLowerCase().includes(s);

//           if (!match) return;
//         }

//         devices.push({
//           userId: user._id.toString(),
//           deviceId: device.deviceId,
//           userName: user.name,
//           userEmail: user.email,
//           userAgent: device.userAgent,
//           approved: device.approved,
//           isActive: device.isActive,
//           registeredAt: device.registeredAt,
//           lastUsed: device.lastUsed,
//           status: deviceStatus
//         });
//       });
//     });

//     const total = devices.length;
//     const paginated = devices.slice(skip, skip + Number(limit));

//     res.json({
//       data: paginated,
//       pagination: {
//         total,
//         page: Number(page),
//         limit: Number(limit),
//         pages: Math.ceil(total / limit)
//       }
//     });

//   } catch (err) {
//     console.error('getAdminDevices error:', err);
//     res.status(500).json({ message: 'Failed to load devices' });
//   }
// };

// exports.getSelfAttendanceSummary = async (req, res) => {
//   try {
//     const userId =req.user._id;
    
//     //req.user.id;
//      // self only - آمن 100%

//     // نستخدم نفس الكود بتاع getAttendanceSummary بس مع userId ثابت
//     req.query.userId = userId; // نضيف userId للـ query
//     await getAttendanceSummary(req, res); // نستدعي نفس الفانكشن بتاع الأدمن
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// exports.getSelfDayDetails = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     // req.user.id;
//     req.query.userId = userId;
//     await getAttendanceDayDetails(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

//=======================================================================================================================2تحسين اداء

// //=========================
// // controllers/attendanceController.js
// // ════════════════════════════════════════════════════════════════
// // ARCHITECTURE DECISIONS
// // ════════════════════════════════════════════════════════════════
// //
// // ✅ DailyAttendanceSummary = مصدر الحقيقة الوحيد
// //    - كل query للعرض يمشي على DailyAttendanceSummary
// //    - السامري فيها: dayStatus, decisionType, totalLateMinutes,
// //      totalEarlyLeaveMinutes, transits, firstCheckInTime, ...
// //    - الـ Attendance الخام = يتجاب فقط في dayDetails (عرض السجلات الفردية)
// //
// // ✅ Promise.all في كل مكان (zero sequential awaits)
// // ✅ scopeGuard بدل req.scopeFilter?.branch
// // ✅ getUserMonthlyReport logic مصلّحة
// // ✅ getSelf* يستدعي exports.* بدل crash
// // ✅ getTotalSalaries / getYearlySalaries → parallel matrix
// // ✅ getAdminDevices → aggregate pipeline (zero JS filter)
// // ════════════════════════════════════════════════════════════════

// 'use strict';

// const mongoose = require('mongoose');

// const Attendance             = require('../models/Attendance');
// const Branch                 = require('../models/Branch');
// const User                   = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// const calcPayrollForUser      = require('../helpers/calcPayrollForUser');
// const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');
// const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
// const getWeekRange            = require('../helpers/getWeekRange');
// const normalizeDay            = require('../helpers/normalizeDay');
// const scopeGuard              = require('../security/scopeGuard');

// // ─── helpers ────────────────────────────────────────────────────
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// /**
//  * buildDateRange – يحوّل from/to أو period+date لـ startDate/endDate
//  */
// function buildDateRange ({ from, to, period, date } = {}) {
//   let startDate = null;
//   let endDate   = null;

//   if (from || to) {
//     if (from) { startDate = new Date(from); startDate.setHours(0,  0,  0,   0); }
//     if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }

//   } else if (period && date) {
//     const ref = new Date(date); ref.setHours(0,0,0,0);

//     if (period === 'week') {
//       const diff = (ref.getDay() + 6) % 7;           // Monday = 0
//       startDate  = new Date(ref);
//       startDate.setDate(ref.getDate() - diff);
//       startDate.setHours(0, 0, 0, 0);
//       endDate = new Date(startDate);
//       endDate.setDate(startDate.getDate() + 6);
//       endDate.setHours(23, 59, 59, 999);

//     } else if (period === 'month') {
//       startDate = new Date(ref.getFullYear(), ref.getMonth(),     1,  0,  0,  0,   0);
//       endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//     }
//   }
//   return { startDate, endDate };
// }

// /**
//  * applyDateToQuery – يضيف date filter على summaryQuery.date
//  */
// function applyDateToQuery (query, startDate, endDate) {
//   if (!startDate && !endDate) return;
//   query.date = {};
//   if (startDate) query.date.$gte = startDate;
//   if (endDate)   query.date.$lte = endDate;
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ALL ATTENDANCE
// //  ► DailyAttendanceSummary (1 doc per user per day)
// //  ► يدعم: status, dayStatus, decisionType, invalidated, branch,
// //    userId, name, date range, period
// // ════════════════════════════════════════════════════════════════
// exports.getAllAttendance = async (req, res) => {
//   try {
//     let {
//       page, limit,
//       branch, branchId, userId, name,
//       status,           // dayStatus filter
//       decisionType,     // WORKING_DAY | ABSENT_NO_PERMISSION | ...
//       invalidated,      // true | false
//       from, to, period, date
//     } = req.query;

//     page  = Math.max(Number(page)  || 1,  1);
//     limit = Math.min(Number(limit) || 20, 200);
//     const skip = (page - 1) * limit;

//     const effectiveBranchId = branchId || branch;

//     // ── 1. User scope ────────────────────────────────────────────
//     const query = {};
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       if (!scopedUserIds.length)
//         return res.json({ page, limit, total: 0, pages: 0, data: [] });
//       query.user = { $in: scopedUserIds };
//     }

//     // ── 2. Branch scope ──────────────────────────────────────────
//     if (effectiveBranchId && effectiveBranchId !== 'all') {
//       if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       query.branch = effectiveBranchId;
//     }

//     // ── 3. Single user filter ────────────────────────────────────
//     if (userId) {
//       if (!isValidId(userId)) return res.sendStatus(400);
//       if (!(await scopeGuard.canAccessUser(req.user, userId)))
//         return res.status(403).json({ message: 'User outside your scope' });
//       query.user = userId;         // override scope array → single user
//     }

//     // ── 4. dayStatus filter ──────────────────────────────────────
//     if (status) {
//       query.dayStatus = {
//         $in: status.split(',').map(s => s.trim()).filter(Boolean)
//       };
//     }

//     // ── 5. decisionType filter ───────────────────────────────────
//     if (decisionType) {
//       query.decisionType = {
//         $in: decisionType.split(',').map(s => s.trim()).filter(Boolean)
//       };
//     }

//     // ── 6. Invalidated filter ────────────────────────────────────
//     if (invalidated === 'true')  query.allInvalid = true;
//     if (invalidated === 'false') query.allInvalid = { $ne: true };

//     // ── 7. Name search (scope-aware) ─────────────────────────────
//     if (name) {
//       const nameUsers = await User.find({
//         name: { $regex: name, $options: 'i' }
//       }).select('_id').lean();

//       if (!nameUsers.length)
//         return res.json({ page, limit, total: 0, pages: 0, data: [] });

//       const nameIds = nameUsers.map(u => String(u._id));

//       if (query.user && !query.user.$in) {
//         // already filtered to single userId → check match
//         if (!nameIds.includes(String(query.user)))
//           return res.json({ page, limit, total: 0, pages: 0, data: [] });
//       } else {
//         // intersect with scope
//         const scopeSet  = scopedUserIds
//           ? new Set(scopedUserIds.map(String))
//           : null;
//         const filtered  = nameIds.filter(id => !scopeSet || scopeSet.has(id));
//         if (!filtered.length)
//           return res.json({ page, limit, total: 0, pages: 0, data: [] });
//         query.user = { $in: filtered };
//       }
//     }

//     // ── 8. Date range ────────────────────────────────────────────
//     const { startDate, endDate } = buildDateRange({ from, to, period, date });
//     applyDateToQuery(query, startDate, endDate);

//     // ── 9. Fetch – data + count in parallel ──────────────────────
//     const [summaries, total] = await Promise.all([
//       DailyAttendanceSummary.find(query)
//         .populate('user',   'name email')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot') // خف الـ payload
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     return res.json({
//       page, limit,
//       total,
//       pages: Math.ceil(total / limit),
//       data:  summaries
//     });

//   } catch (err) {
//     console.error('getAllAttendance error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE DAY DETAILS
// //  ► DailyAttendanceSummary (summary + policy snapshot)
// //  ► Attendance الخام هنا ضروري (عرض كل check-in/out في اليوم)
// //  ► Promise.all للثلاث queries
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;

//     if (!userId || !date)
//       return res.status(400).json({ message: 'userId and date are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Not allowed' });

//     // ✅ scope check BEFORE any DB query
//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const dayStart = new Date(date); dayStart.setHours(0,  0,  0,   0);
//     const dayEnd   = new Date(date); dayEnd.setHours(23, 59, 59, 999);

//     // ✅ 3 queries بالتوازي
//     const [user, existingSummary, rawRecords] = await Promise.all([
//       User.findById(userId).select('name email branches').lean(),

//       DailyAttendanceSummary.findOne({
//         user: userId,
//         date: { $gte: dayStart, $lte: dayEnd }
//       }).lean(),

//       // الخام هنا بس (عرض السجلات الفردية)
//       Attendance.find({
//         user: userId,
//         $or: [
//           { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//           { checkInTime: { $exists: false }, createdAt: { $gte: dayStart, $lte: dayEnd } }
//         ]
//       })
//       .populate('branch', 'name')
//       .select('branch checkInTime checkOutTime lateMinutes earlyLeaveMinutes invalidated notes workMode')
//       .sort({ checkInTime: 1 })
//       .lean()
//     ]);

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // حسّب السامري لو مش موجودة
//     const summary = existingSummary || await recalculateDayForUser(userId, dayStart);

//     return res.json({
//       user:     { _id: user._id, name: user.name, email: user.email },
//       date,

//       // ─── قرارات اليوم (من السامري) ───────────────────────────
//       dayStatus:    summary?.dayStatus    || 'working',
//       decisionType: summary?.decisionType || 'NO_DATA',
//       workMode:     summary?.workMode     || 'ONSITE',
//       invalidated:  summary?.allInvalid   || false,
//       invalidatedBy: summary?.invalidatedBy || null,
//       hasConflict:  summary?.hasConflict  || false,
//       payrollLocked: summary?.payrollLocked || false,

//       // ─── فروع ────────────────────────────────────────────────
//       branch:           summary?.branch          || null,
//       branchesVisited:  summary?.branchesVisited  || [],
//       firstCheckInTime: summary?.firstCheckInTime || null,
//       lastCheckOutTime: summary?.lastCheckOutTime || null,

//       // ─── دقائق ───────────────────────────────────────────────
//       totalLateMinutes:             summary?.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       summary?.totalEarlyLeaveMinutes       || 0,
//       earlyArrivalMinutes:          summary?.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         summary?.lateDepartureMinutes         || 0,
//       totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,
//       attendanceCount:              summary?.attendanceCount              || 0,

//       // ─── transits (من السامري - مش محسوبة من الخام) ──────────
//       transits: (summary?.transits || []).map(tr => ({
//         fromBranchName:   tr.fromBranchName,
//         toBranchName:     tr.toBranchName,
//         gapMinutes:       tr.gapMinutes,
//         threshold:        tr.threshold       || 0,
//         deductionMinutes: tr.deductionMinutes || 0,
//         paid:             tr.paid            ?? true
//       })),

//       // ─── adminOverride ────────────────────────────────────────
//       adminOverride: summary?.adminOverride || null,
//       adminNotes:    summary?.adminNotes    || [],
//       notes:         summary?.notes         || '',

//       // ─── absenceSnapshot ──────────────────────────────────────
//       absenceSnapshot: summary?.absenceSnapshot || null,

//       // ─── السجلات الخام (الـ check-in/out الفردية) ─────────────
//       records: rawRecords.map(rec => ({
//         _id:               rec._id,
//         branch:            rec.branch ? { _id: rec.branch._id, name: rec.branch.name } : null,
//         checkInTime:       rec.checkInTime,
//         checkOutTime:      rec.checkOutTime,
//         lateMinutes:       rec.lateMinutes       || 0,
//         earlyLeaveMinutes: rec.earlyLeaveMinutes || 0,
//         invalidated:       rec.invalidated       || false,
//         workMode:          rec.workMode          || 'ONSITE',
//         notes:             rec.notes             || null
//       })),

//       canEdit: isAdmin
//     });

//   } catch (err) {
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE SUMMARY
// //  ► DailyAttendanceSummary فقط (لا Attendance خام هنا)
// //  ► السامري فيها كل البيانات المطلوبة للعرض
// //  ► Promise.all للـ data + count
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceSummary = async (req, res) => {
//   try {
//     if (!req.user)
//       return res.status(401).json({ message: 'Unauthorized' });

//     if (!await scopeGuard.canAccessAnyBranch(req.user))
//       return res.status(403).json({ message: 'No branch access' });

//     let { page = 1, limit = 10, branchId, name, status, decisionType, from, to, invalidated } = req.query;
//     page  = Math.max(1,   Number(page));
//     limit = Math.min(100, Number(limit));
//     const skip = (page - 1) * limit;

//     const summaryQuery = {};

//     // ── User scope ───────────────────────────────────────────────
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       if (!scopedUserIds.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: scopedUserIds };
//     }

//     // ── Branch filter ────────────────────────────────────────────
//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       summaryQuery.branch = branchId;
//     }

//     // ── Status / decisionType ────────────────────────────────────
//     if (status)       summaryQuery.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType) summaryQuery.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  summaryQuery.allInvalid = true;
//     if (invalidated === 'false') summaryQuery.allInvalid = { $ne: true };

//     // ── Name search ──────────────────────────────────────────────
//     if (name) {
//       const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//         .select('_id branches').lean();

//       const allowed = nameUsers
//         .filter(u => scopeGuard.userWithinScope(req.user, u))
//         .map(u => u._id);

//       if (!allowed.length) return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: allowed };
//     }

//     // ── Date range ───────────────────────────────────────────────
//     const { startDate, endDate } = buildDateRange(req.query);
//     applyDateToQuery(summaryQuery, startDate, endDate);

//     // ✅ Promise.all – data + count بالتوازي
//     const [summaryRows, total] = await Promise.all([
//       DailyAttendanceSummary.find(summaryQuery)
//         .populate('user',   'name email isDeleted')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot') // خف الـ payload
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(summaryQuery)
//     ]);

//     // ── Safe user fallback ───────────────────────────────────────
//     const data = summaryRows.map(row => ({
//       ...row,
//       user: row.user || { _id: null, name: 'Deleted employee', email: '—', isDeleted: true }
//     }));

//     res.json({ data, page, pages: Math.ceil(total / limit), total });

//   } catch (err) {
//     console.error('getAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN WEEKLY ATTENDANCE
// //  ► DailyAttendanceSummary فقط
// //  ► Parallel recalculation للأيام الناقصة
// //  ► scopeGuard بدل req.scopeFilter
// // ════════════════════════════════════════════════════════════════
// exports.getAdminWeeklyAttendance = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, month, week } = req.query;

//     if (!userId || !year || !month || !week)
//       return res.status(400).json({ message: 'userId, year, month and week are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     // ✅ scope BEFORE DB
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const user = await User.findById(userId).select('name employmentHistory createdAt employmentEndedAt').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     try   { range = getWeekRange(+year, +month, +week); }
//     catch (e) { return res.status(400).json({ message: e.message }); }

//     const today     = new Date(); today.setHours(0, 0, 0, 0);
//     const startDate = new Date(range.start);
//     const endDate   = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         user: { _id: user._id, name: user.name },
//         period: { year: +year, month: +month, week: +week, from: startDate, to: startDate },
//         days: []
//       });
//     }

//     // ── Employment periods ────────────────────────────────────────
//     const employmentPeriods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end:   p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (d) =>
//       employmentPeriods.some(p => d >= p.start && (!p.end || d <= p.end));

//     // ── Load existing summaries ───────────────────────────────────
//     const existingSummaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(existingSummaries.map(s => [s.date.toISOString().slice(0, 10), s]));

//     // ── Classify days ─────────────────────────────────────────────
//     const present   = [];     // already in DB
//     const toCalc    = [];     // need recalculate

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d); day.setHours(0, 0, 0, 0);
//       if (!isInsideEmployment(day)) continue;
//       const key = day.toISOString().slice(0, 10);
//       summaryMap.has(key) ? present.push(summaryMap.get(key)) : toCalc.push(new Date(day));
//     }

//     // ✅ Parallel recalculation
//     const recalculated = await Promise.all(toCalc.map(d => recalculateDayForUser(userId, d)));

//     const days = [...present, ...recalculated.filter(Boolean)]
//       .sort((a, b) => new Date(b.date) - new Date(a.date));

//     return res.json({
//       user:   { _id: user._id, name: user.name },
//       period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
//       days
//     });

//   } catch (err) {
//     console.error('getAdminWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE BY USER
// //  ► DailyAttendanceSummary (1 row per day)
// //  ► scopeGuard بدل req.scopeFilter
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceByUser = async (req, res) => {
//   try {
//     const userId = req.params.id;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     // ✅ scope BEFORE DB
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     let { page = 1, limit = 20, status, decisionType, invalidated, branchId, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const skip = (page - 1) * limit;

//     const query = { user: userId };

//     if (status)       query.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType) query.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  query.allInvalid = true;
//     if (invalidated === 'false') query.allInvalid = { $ne: true };
//     if (branchId && branchId !== 'all') query.branch = branchId;

//     const { startDate, endDate } = buildDateRange({ from, to, period, date });
//     applyDateToQuery(query, startDate, endDate);

//     // ✅ Promise.all
//     const [summaries, total] = await Promise.all([
//       DailyAttendanceSummary.find(query)
//         .populate('user',   'name email')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     return res.json({
//       page, limit, total,
//       pages: Math.ceil(total / limit),
//       data:  summaries
//     });

//   } catch (err) {
//     console.error('getAttendanceByUser error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET USER MONTHLY REPORT
// //  ✅ Logic مصلّحة:
// //     staff → must be owner
// //     admin → must pass scope check
// // ════════════════════════════════════════════════════════════════
// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     // staff → owner check
//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     // admin → scope check
//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const report = await recalculateMonthForUser(userId, Number(year), Number(month));
//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET TOTAL SALARIES
// //  ✅ Promise.all – all users in parallel
// // ════════════════════════════════════════════════════════════════
// exports.getTotalSalaries = async (req, res) => {
//   try {
//     const { year, month, branchId } = req.query;
//     const y = Number(year);
//     const m = Number(month);

//     if (!y || !m)
//       return res.status(400).json({ message: 'year and month are required' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();

//     if (!users.length) {
//       return res.json({
//         period: { year: y, month: m },
//         totalSalaries: 0, branchTotals: {}, employeeDetails: [],
//         summary: {
//           totalEmployees: 0, totalExpectedWorkingDays: 0,
//           totalActualWorkingDays: 0, totalAbsentDays: 0,
//           totalDeductions: 0, totalTransitDeduction: 0
//         }
//       });
//     }

//     // ✅ Parallel – كل users في نفس الوقت
//     const payrolls = await Promise.all(
//       users.map(u => calcPayrollForUser(u._id, y, m))
//     );

//     let   totalSalaries   = 0;
//     const branchTotals    = {};
//     const employeeDetails = [];

//     users.forEach((user, i) => {
//       const p = payrolls[i];
//       totalSalaries += p.netSalary;

//       employeeDetails.push({
//         employeeId:          user._id,
//         name:                user.name,
//         email:               user.email,
//         baseSalary:          user.salary,
//         expectedWorkingDays: p.expectedWorkingDays,
//         actualWorkingDays:   p.actualWorkingDays,
//         absentDays:          p.payrollUnpaidDays,
//         lateHours:           Math.round((p.details.totalLateMinutes   / 60) * 100) / 100,
//         earlyLeaveHours:     Math.round((p.details.totalEarlyMinutes  / 60) * 100) / 100,
//         transitMinutes:      p.details.totalTransitDeductionMinutes,
//         transitHours:        Math.round((p.details.totalTransitDeductionMinutes / 60) * 100) / 100,
//         deductions: {
//           absence: p.absenceDeduction,
//           late:    p.lateDeduction,
//           early:   p.earlyDeduction,
//           transit: p.transitDeduction,
//           total:   p.totalDeductions
//         },
//         netSalary: p.netSalary,
//         branches:  user.branches.map(b => ({ id: b._id, name: b.name }))
//       });

//       user.branches.forEach(branch => {
//         const bid = String(branch._id);
//         if (!branchTotals[bid])
//           branchTotals[bid] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
//         const share = p.netSalary / user.branches.length;
//         branchTotals[bid].totalSalary   += share;
//         branchTotals[bid].employeeCount += 1 / user.branches.length;
//         branchTotals[bid].employees.push({ name: user.name, share: Math.round(share * 100) / 100 });
//       });
//     });

//     Object.values(branchTotals).forEach(b => {
//       b.totalSalary   = Math.round(b.totalSalary   * 100) / 100;
//       b.employeeCount = Math.round(b.employeeCount);
//     });

//     res.json({
//       period:        { year: y, month: m },
//       totalSalaries: Math.round(totalSalaries * 100) / 100,
//       branchTotals,
//       employeeDetails,
//       summary: {
//         totalEmployees:           users.length,
//         totalExpectedWorkingDays: employeeDetails.reduce((s, e) => s + e.expectedWorkingDays, 0),
//         totalActualWorkingDays:   employeeDetails.reduce((s, e) => s + e.actualWorkingDays,   0),
//         totalAbsentDays:          employeeDetails.reduce((s, e) => s + e.absentDays,           0),
//         totalDeductions:          Math.round(employeeDetails.reduce((s, e) => s + e.deductions.total,            0) * 100) / 100,
//         totalTransitDeduction:    Math.round(employeeDetails.reduce((s, e) => s + (e.deductions.transit || 0),  0) * 100) / 100
//       }
//     });

//   } catch (err) {
//     console.error('getTotalSalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate total salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET YEARLY SALARIES
// //  ✅ Matrix Promise.all: 12 months × N users كلها بالتوازي
// // ════════════════════════════════════════════════════════════════
// exports.getYearlySalaries = async (req, res) => {
//   try {
//     const { year, branchId } = req.query;
//     const y = Number(year);

//     if (!y || !Number.isInteger(y))
//       return res.status(400).json({ message: 'Year is required and must be integer' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();

//     if (!users.length) {
//       return res.json({
//         period: { year: y }, totalSalaries: 0,
//         months: [], employeeDetails: [],
//         summary: { totalEmployees: 0 }
//       });
//     }

//     // ✅ 12 × N في نفس الوقت
//     const matrix = await Promise.all(
//       Array.from({ length: 12 }, (_, mi) =>
//         Promise.all(
//           users.map(u => calcPayrollForUser(u._id, y, mi + 1).catch(() => null))
//         )
//       )
//     );

//     let totalYearSalaries = 0;
//     const monthsSummary   = [];
//     const perUser = new Map(users.map(u => [String(u._id), {
//       employeeId: u._id, name: u.name, email: u.email,
//       baseSalary: Number(u.salary || 0),
//       yearlyNetSalary: 0, yearlyDeductions: 0, yearlyAbsentDays: 0,
//       yearlyLateMinutes: 0, yearlyEarlyMinutes: 0, yearlyTransitMinutes: 0,
//       months: {}
//     }]));

//     for (let mi = 0; mi < 12; mi++) {
//       let monthTotal = 0;
//       users.forEach((user, ui) => {
//         const p = matrix[mi][ui];
//         if (!p) return;
//         const h           = perUser.get(String(user._id));
//         monthTotal        += p.netSalary;
//         totalYearSalaries += p.netSalary;
//         h.yearlyNetSalary     += p.netSalary;
//         h.yearlyDeductions    += p.totalDeductions    || 0;
//         h.yearlyAbsentDays    += p.payrollUnpaidDays  || 0;
//         h.yearlyLateMinutes   += p.details?.totalLateMinutes             || 0;
//         h.yearlyEarlyMinutes  += p.details?.totalEarlyMinutes            || 0;
//         h.yearlyTransitMinutes += p.details?.totalTransitDeductionMinutes || 0;
//         h.months[mi + 1] = {
//           netSalary:         p.netSalary,
//           totalDeductions:   p.totalDeductions,
//           unpaidDays:        p.payrollUnpaidDays                         || 0,
//           lateMinutes:       p.details?.totalLateMinutes                 || 0,
//           earlyLeaveMinutes: p.details?.totalEarlyMinutes                || 0,
//           transitMinutes:    p.details?.totalTransitDeductionMinutes     || 0
//         };
//       });
//       monthsSummary.push({ month: mi + 1, totalNetSalary: Math.round(monthTotal * 100) / 100 });
//     }

//     const employeeDetails = [...perUser.values()].map(v => ({
//       ...v,
//       yearlyNetSalary:       Math.round(v.yearlyNetSalary         * 100) / 100,
//       yearlyDeductions:      Math.round(v.yearlyDeductions        * 100) / 100,
//       yearlyLateHours:       Math.round((v.yearlyLateMinutes    / 60) * 100) / 100,
//       yearlyEarlyLeaveHours: Math.round((v.yearlyEarlyMinutes   / 60) * 100) / 100,
//       yearlyTransitHours:    Math.round((v.yearlyTransitMinutes / 60) * 100) / 100
//     }));

//     res.json({
//       period:        { year: y },
//       totalSalaries: Math.round(totalYearSalaries * 100) / 100,
//       months:        monthsSummary,
//       employeeDetails,
//       summary:       { totalEmployees: users.length }
//     });

//   } catch (err) {
//     console.error('getYearlySalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate yearly salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  CREATE MANUAL ATTENDANCE
// //  ✅ Parallel scope checks + parallel user/branch fetch
// // ════════════════════════════════════════════════════════════════
// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
//   try {
//     const {
//       userId, branchId, date,
//       checkInTime, checkOutTime,
//       invalidated = false, notes = ''
//     } = req.body;

//     if (!userId || !branchId || !date)
//       return res.status(400).json({ message: 'Missing required fields' });

//     // ✅ Parallel scope checks
//     const [canBranch, canUser] = await Promise.all([
//       scopeGuard.canAccessBranch(req.user, branchId),
//       scopeGuard.canAccessUser(req.user, userId)
//     ]);
//     if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });
//     if (!canUser)   return res.status(403).json({ message: 'Cannot manage this user' });

//     const inTime  = checkInTime  ? new Date(checkInTime)  : null;
//     const outTime = checkOutTime ? new Date(checkOutTime) : null;

//     if (inTime  && isNaN(inTime.getTime()))  return res.status(400).json({ message: 'Invalid checkInTime' });
//     if (outTime && isNaN(outTime.getTime())) return res.status(400).json({ message: 'Invalid checkOutTime' });

//     let createdAttendance;

//     await session.withTransaction(async () => {
//       // ✅ Parallel inside transaction
//       const [user, branch] = await Promise.all([
//         User.findById(userId).session(session),
//         Branch.findById(branchId).session(session)
//       ]);
//       if (!user)   throw new Error('User not found');
//       if (!branch) throw new Error('Branch not found');

//       const docs = await Attendance.create(
//         [{ user: userId, branch: branchId, checkInTime: inTime, checkOutTime: outTime, invalidated, notes, createdByAdmin: true }],
//         { session }
//       );
//       createdAttendance = docs[0];
//     });

//     // recalculate OUTSIDE transaction
//     const baseDate = normalizeDay(createdAttendance.checkInTime || date);
//     const summary  = await recalculateDayForUser(userId, baseDate);

//     return res.status(201).json({
//       message:    'Attendance created & day recalculated',
//       attendance: createdAttendance,
//       summary
//     });

//   } catch (err) {
//     console.error('createManualAttendance error:', err);
//     res.status(500).json({ message: 'Failed to create attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN DEVICES
// //  ✅ Aggregate pipeline – zero JS filter
// //  ✅ Parallel data + stats pipelines
// // ════════════════════════════════════════════════════════════════
// exports.getAdminDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1,  1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;
//     const status = req.query.status || 'all';
//     const search = (req.query.search || '').trim();

//     // Base match على users في الـ scope
//     const baseMatch = { ...req.scopeFilter };
//     if (search) {
//       const rx = { $regex: search, $options: 'i' };
//       baseMatch.$or = [{ name: rx }, { email: rx }];
//     }

//     // computed status expression (يتشارك بين الـ pipeline)
//     const computedStatus = {
//       $cond: {
//         if:   { $not: ['$device.approved'] },
//         then: 'pending',
//         else: { $cond: { if: '$device.isActive', then: 'approved', else: 'disabled' } }
//       }
//     };

//     // Shared stages بعد unwind
//     const sharedAfterUnwind = [
//       { $project: {
//         _id: 0, userId: '$_id',
//         userName: '$name', userEmail: '$email',
//         device:   '$registeredDevices'
//       }},
//       { $project: {
//         userId:      1,
//         userName:    1,
//         userEmail:   1,
//         deviceId:    '$device.deviceId',
//         userAgent:   '$device.userAgent',
//         approved:    '$device.approved',
//         isActive:    '$device.isActive',
//         registeredAt:'$device.registeredAt',
//         lastUsed:    '$device.lastUsed',
//         status:      computedStatus
//       }},
//       ...(status !== 'all' ? [{ $match: { status } }] : [])
//     ];

//     // ✅ Parallel: data + stats
//     const [dataResult, statsResult] = await Promise.all([
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmpty: false } },
//         ...sharedAfterUnwind,
//         { $sort: { registeredAt: -1 } },
//         { $facet: {
//           data:       [{ $skip: skip }, { $limit: limit }],
//           totalCount: [{ $count: 'count' }]
//         }}
//       ]),
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmpty: false } },
//         { $addFields: {
//           computedStatus: {
//             $cond: {
//               if:   { $not: ['$registeredDevices.approved'] },
//               then: 'pending',
//               else: { $cond: { if: '$registeredDevices.isActive', then: 'approved', else: 'disabled' } }
//             }
//           }
//         }},
//         { $group: {
//           _id:      null,
//           total:    { $sum: 1 },
//           pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
//           approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
//           disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } }
//         }}
//       ])
//     ]);

//     const devices = dataResult[0]?.data                   || [];
//     const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
//     const stats   = statsResult[0] || { total: 0, pending: 0, approved: 0, disabled: 0 };
//     delete stats._id;

//     res.json({
//       data:       devices,
//       pagination: { total, page, limit, pages: Math.ceil(total / limit) },
//       stats
//     });

//   } catch (err) {
//     console.error('getAdminDevices error:', err);
//     res.status(500).json({ message: 'Failed to load devices' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  SELF – employee views own data
// //  ✅ exports.* reference (بدل crash)
// // ════════════════════════════════════════════════════════════════
// exports.getSelfAttendanceSummary = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceSummary(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// exports.getSelfDayDetails = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceDayDetails(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };







//==============================================================================================3 تحسين اداء==========================






// controllers/attendanceController.js
// ════════════════════════════════════════════════════════════════
// SOURCE OF TRUTH MAP
// ════════════════════════════════════════════════════════════════
//
//  ┌─────────────────────────────────┬──────────────────────────────┐
//  │ Function                        │ Source                       │
//  ├─────────────────────────────────┼──────────────────────────────┤
//  │ getAllAttendance (normal)        │ DailyAttendanceSummary ✅    │
//  │ getAllAttendance (mode=dayDetails│ Attendance (raw) ✅          │
//  │ getAttendanceSummary            │ DailyAttendanceSummary ✅    │
//  │ getAttendanceByUser             │ DailyAttendanceSummary ✅    │
//  │ getAttendanceDayDetails         │ Summary + raw Attendance ✅  │
//  │ getAdminWeeklyAttendance        │ DailyAttendanceSummary ✅    │
//  │ getTotalSalaries / Yearly       │ calcPayrollForUser (parallel)│
//  │ getAdminDevices                 │ User.aggregate pipeline ✅   │
//  └─────────────────────────────────┴──────────────────────────────┘
//
//  recalculateDayForUser → مستدعاة فقط، لم يتغير فيها شيء
//
// ════════════════════════════════════════════════════════════════



// const mongoose = require('mongoose');

// const Attendance = require('../models/Attendance');
// const Branch = require('../models/Branch');
// const User   = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// const calcPayrollForUser  = require('../helpers/calcPayrollForUser');
// const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');
// const recalculateDayForUser  = require('../helpers/recalculateDayForUser');
// const getWeekRange = require('../helpers/getWeekRange');
// const normalizeDay  = require('../helpers/normalizeDay');
// const scopeGuard = require('../security/scopeGuard');

// // ─── tiny helpers ────────────────────────────────────────────────
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// /** from/to أو period+date → { startDate, endDate } */
// function buildDateRange ({ from, to, period, date } = {}) {
//   let startDate = null;
//   let endDate   = null;

//   if (from || to) {
//     if (from) { startDate = new Date(from); startDate.setHours(0,  0,  0,   0); }
//     if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }
//   } else if (period && date) {
//     const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//     if (period === 'week') {
//       const diff = (ref.getDay() + 6) % 7;
//       startDate  = new Date(ref);
//       startDate.setDate(ref.getDate() - diff);
//       startDate.setHours(0, 0, 0, 0);
//       endDate = new Date(startDate);
//       endDate.setDate(startDate.getDate() + 6);
//       endDate.setHours(23, 59, 59, 999);
//     } else if (period === 'month') {
//       startDate = new Date(ref.getFullYear(), ref.getMonth(),     1,  0,  0,  0,   0);
//       endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//     }
//   }
//   return { startDate, endDate };
// }

// /** يضيف date range على query.date */
// function applyDateFilter (query, startDate, endDate) {
//   if (!startDate && !endDate) return;
//   query.date = {};
//   if (startDate) query.date.$gte = startDate;
//   if (endDate)   query.date.$lte = endDate;
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ALL ATTENDANCE
// //
// //  mode = normal    → DailyAttendanceSummary (1 row / user / day)
// //                    الجدول الكبير في الداشبورد
// //
// //  mode = dayDetails → Attendance الخام (كل check-in/out)
// //                    لما الفرونت يحتاج raw records للعرض
// // ════════════════════════════════════════════════════════════════
// exports.getAllAttendance = async (req, res) => {
//   try {
//     const isDayDetails = req.query.mode === 'dayDetails';

//     return isDayDetails
//       ? _getAllAttendanceRaw(req, res)
//       : _getAllAttendanceSummary(req, res);

//   } catch (err) {
//     console.error('getAllAttendance error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };

// /* ── mode = normal : DailyAttendanceSummary ─────────────────── */
// async function _getAllAttendanceSummary (req, res) {
//   let { page, limit, branch, branchId, userId, name,
//         status, decisionType, invalidated,
//         from, to, period, date } = req.query;

//   page  = Math.max(Number(page)  || 1,  1);
//   limit = Math.min(Number(limit) || 20, 200);
//   const skip = (page - 1) * limit;

//   const effectiveBranchId = branchId || branch;
//   const query = {};

//   // ── User scope ─────────────────────────────────────────────────
//   const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//   if (scopedUserIds) {
//     if (!scopedUserIds.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: scopedUserIds };
//   }

//   // ── Branch ─────────────────────────────────────────────────────
//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     query.branch = effectiveBranchId,
//         { 'branchesVisited.branch': new mongoose.Types.ObjectId(branchId) };
//   }

//   // ── Single user ────────────────────────────────────────────────
//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   // ── dayStatus ──────────────────────────────────────────────────
//   if (status)
//     query.dayStatus = { $in: status.split(',').map(s => s.trim()).filter(Boolean) };

//   // ── decisionType ───────────────────────────────────────────────
//   if (decisionType)
//     query.decisionType = { $in: decisionType.split(',').map(s => s.trim()).filter(Boolean) };

//   // ── Invalidated ────────────────────────────────────────────────
//   if (invalidated === 'true')  query.allInvalid = true;
//   if (invalidated === 'false') query.allInvalid = { $ne: true };

//   // ── Name search (scope-aware) ──────────────────────────────────
//   if (name) {
//     const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//       .select('_id').lean();
//     if (!nameUsers.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });

//     const nameIds = nameUsers.map(u => String(u._id));
//     const scopeSet = scopedUserIds ? new Set(scopedUserIds.map(String)) : null;
//     const filtered = nameIds.filter(id => !scopeSet || scopeSet.has(id));
//     if (!filtered.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: filtered };
//   }

//   // ── Date range ─────────────────────────────────────────────────
//   const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   applyDateFilter(query, startDate, endDate);

//   // ✅ Promise.all
//   const [summaries, total] = await Promise.all([
//     DailyAttendanceSummary.find(query)
//       .populate('user',   'name email')
//       .populate('branch', 'name')
//       .select('-records -attendancePolicySnapshot')
//       .sort({ date: -1 })
//       .skip(skip)
//       .limit(limit)
//       .lean(),
//     DailyAttendanceSummary.countDocuments(query)
//   ]);

//   return res.json({
//     page, limit, total,
//     pages: Math.ceil(total / limit),
//     data:  summaries
//   });
// }

// /* ── mode = dayDetails : Attendance raw ─────────────────────── */
// async function _getAllAttendanceRaw (req, res) {
//   let { userId, branch, branchId, name, invalidated,
//         from, to, period, date } = req.query;

//   const effectiveBranchId = branchId || branch;

//   // ── scope ──────────────────────────────────────────────────────
//   const query = { ...req.scopeFilter };

//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     query.branch = effectiveBranchId;
//   }

//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   if (invalidated === 'true')  query.invalidated = true;
//   if (invalidated === 'false') {
//     query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];
//   }

//   if (name) {
//     const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//       .select('_id').lean();
//     if (!nameUsers.length)
//       return res.json({ total: 0, data: [] });
//     query.user = { $in: nameUsers.map(u => u._id) };
//   }

//   // ── Date range (checkInTime OR createdAt) ──────────────────────
//   const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   const andConditions = [];
//   if (startDate || endDate) {
//     andConditions.push({
//       $or: [
//         { checkInTime: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
//         { checkInTime: { $exists: false }, createdAt: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } }
//       ]
//     });
//   }
//   if (andConditions.length) query.$and = andConditions;

//   // ✅ Promise.all — raw records (max 500 بدون pagination)
//   const [attendance, total] = await Promise.all([
//     Attendance.find(query)
//       .populate('user',   'name email')
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 })
//       .limit(500)
//       .lean(),
//     Attendance.countDocuments(query)
//   ]);

//   return res.json({ total, data: attendance });
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE SUMMARY  (الجدول الكبير في الداشبورد)
// //  ► DailyAttendanceSummary فقط — 1 row per user per day
// //  ► مفيش Attendance خام هنا — السامري كافية تماماً
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceSummary = async (req, res) => {
//   try {
//     if (!req.user)
//       return res.status(401).json({ message: 'Unauthorized' });
//     if (!await scopeGuard.canAccessAnyBranch(req.user))
//       return res.status(403).json({ message: 'No branch access' });

//     let { page = 1, limit = 10, branchId, name,
//           status, decisionType, from, to, invalidated } = req.query;
//     page  = Math.max(1,   Number(page));
//     limit = Math.min(100, Number(limit));
//     const skip = (page - 1) * limit;

//     const summaryQuery = {};

//     // ── User scope ───────────────────────────────────────────────
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       if (!scopedUserIds.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: scopedUserIds };
//     }

//     // ── Branch ───────────────────────────────────────────────────
//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       summaryQuery.branch = branchId,
//           { 'branchesVisited.branch': new mongoose.Types.ObjectId(branchId) }

//     }

//     // ── Filters ──────────────────────────────────────────────────
//     if (status)
//       summaryQuery.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType)
//       summaryQuery.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  summaryQuery.allInvalid = true;
//     if (invalidated === 'false') summaryQuery.allInvalid = { $ne: true };

//     // ── Name search ──────────────────────────────────────────────
//     if (name) {
//       const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//         .select('_id branches').lean();
//       const allowed = nameUsers
//         .filter(u => scopeGuard.userWithinScope(req.user, u))
//         .map(u => u._id);
//       if (!allowed.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: allowed };
//     }

//     // ── Date range ───────────────────────────────────────────────
//     const { startDate, endDate } = buildDateRange(req.query);
//     applyDateFilter(summaryQuery, startDate, endDate);

//     // ✅ Promise.all
//     const [summaryRows, total] = await Promise.all([
//       DailyAttendanceSummary.find(summaryQuery)
//         .populate('user',   'name email isDeleted')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')  // خف الـ payload
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(summaryQuery)
//     ]);

//     const data = summaryRows.map(row => ({
//       ...row,
//       user: row.user || { _id: null, name: 'Deleted employee', email: '—', isDeleted: true }
//     }));

//     res.json({ data, page, pages: Math.ceil(total / limit), total });

//   } catch (err) {
//     console.error('getAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE DAY DETAILS  (Modal / Popup تفاصيل اليوم)
// //  ► DailyAttendanceSummary  → قرارات + دقائق + transits + policy
// //  ► Attendance الخام         → كل check-in/out الفردية لليوم
// //  ► Promise.all للثلاث queries
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;

//     if (!userId || !date)
//       return res.status(400).json({ message: 'userId and date are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Not allowed' });

//     // ✅ scope BEFORE DB
//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const dayStart = new Date(date); dayStart.setHours(0,  0,  0,   0);
//     const dayEnd   = new Date(date); dayEnd.setHours(23, 59, 59, 999);

//     // ✅ 3 queries بالتوازي
//     const [user, existingSummary, rawRecords] = await Promise.all([
//       User.findById(userId)
//         .select('name email branches role')
//         .lean(),

//       DailyAttendanceSummary.findOne({
//         user: userId,
//         date: { $gte: dayStart, $lte: dayEnd }
//       }).lean(),

//       // الخام ضروري هنا → بيعرض كل check-in/out فردي في الجدول
//       Attendance.find({
//         user: userId,
//         $or: [
//           { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//           { checkInTime: { $exists: false }, createdAt: { $gte: dayStart, $lte: dayEnd } }
//         ]
//       })
//       .populate('branch', 'name')
//       .select('branch checkInTime checkOutTime lateMinutes earlyLeaveMinutes invalidated invalidatedBy invalidatedReason notes workMode transitFromBranch transitGapMinutes transitDeductionMinutes createdByAdmin')
//       .sort({ checkInTime: 1 })
//       .lean()
//     ]);

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // حسّب لو السامري مش موجودة
//     const summary = existingSummary || await recalculateDayForUser(userId, dayStart);

//     return res.json({
//       user:    { _id: user._id, name: user.name, email: user.email },
//       date,

//       // ─── قرار اليوم (SOURCE OF TRUTH = recalculateDayForUser) ──
//       dayStatus:    summary?.dayStatus    || 'working',
//       decisionType: summary?.decisionType || 'NO_DATA',
//       workMode:     summary?.workMode     || 'ONSITE',
//       invalidated:  summary?.allInvalid   || false,
//       hasConflict:  summary?.hasConflict  || false,
//       payrollLocked: summary?.payrollLocked || false,

//       // ─── فروع ─────────────────────────────────────────────────
//       branch:           summary?.branch           || null,
//       branchesVisited:  summary?.branchesVisited  || [],
//       firstCheckInTime: summary?.firstCheckInTime || null,
//       lastCheckOutTime: summary?.lastCheckOutTime || null,
//       attendanceCount:  summary?.attendanceCount  || 0,

//       // ─── دقائق الخصم ──────────────────────────────────────────
//       totalLateMinutes:             summary?.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       summary?.totalEarlyLeaveMinutes       || 0,
//       earlyArrivalMinutes:          summary?.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         summary?.lateDepartureMinutes         || 0,
//       totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,

//       // ─── Transits (محسوبة في recalculateDayForUser) ───────────
//       transits: (summary?.transits || []).map(tr => ({
//         fromBranchName:   tr.fromBranchName,
//         toBranchName:     tr.toBranchName,
//         gapMinutes:       tr.gapMinutes,
//         threshold:        tr.threshold        || 0,
//         deductionMinutes: tr.deductionMinutes || 0,
//         paid:             tr.paid             ?? true,
//         affectsPayroll:   tr.affectsPayroll   ?? true
//       })),

//       // ─── Admin info ────────────────────────────────────────────
//       adminOverride:   summary?.adminOverride  || null,
//       adminNotes:      summary?.adminNotes     || [],
//       absenceSnapshot: summary?.absenceSnapshot || null,

//       // ─── السجلات الخام (كل check-in/out فردي) ─────────────────
//       // هي اللي بيعرضها الجدول الداخلي في الـ modal
//       records: rawRecords.map(rec => ({
//         _id:                   rec._id,
//         branch:                rec.branch
//                                  ? { _id: rec.branch._id, name: rec.branch.name }
//                                  : null,
//         checkInTime:           rec.checkInTime,
//         checkOutTime:          rec.checkOutTime,
//         lateMinutes:           rec.lateMinutes            || 0,
//         earlyLeaveMinutes:     rec.earlyLeaveMinutes      || 0,
//         invalidated:           rec.invalidated            || false,
//         invalidatedBy:         rec.invalidatedBy          || null,
//         invalidatedReason:     rec.invalidatedReason      || null,
//         transitFromBranch:     rec.transitFromBranch      || null,
//         transitGapMinutes:     rec.transitGapMinutes      || 0,
//         transitDeductionMinutes: rec.transitDeductionMinutes || 0,
//         workMode:              rec.workMode               || 'ONSITE',
//         createdByAdmin:        rec.createdByAdmin         || false,
//         notes:                 rec.notes                  || null
//       })),

//       canEdit: isAdmin
//     });

//   } catch (err) {
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE BY USER  (Profile الموظف — جدول خاص به)
// //  ► DailyAttendanceSummary — 1 row per day
// //  ► نفس الفكرة بتاعة getAttendanceSummary بس مفلترة على موظف واحد
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceByUser = async (req, res) => {
//   try {
//     const userId = req.params.id;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     // ✅ scope BEFORE DB
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     let { page = 1, limit = 20, status, decisionType,
//           invalidated, branchId, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const skip = (page - 1) * limit;

//     const query = { user: userId };

//     if (status)
//       query.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType)
//       query.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  query.allInvalid = true;
//     if (invalidated === 'false') query.allInvalid = { $ne: true };
//     if (branchId && branchId !== 'all') query.branch = branchId,    { 'branchesVisited.branch': new mongoose.Types.ObjectId(branchId) }
// ;

//     const { startDate, endDate } = buildDateRange({ from, to, period, date });
//     applyDateFilter(query, startDate, endDate);

//     // ✅ Promise.all
//     const [summaries, total] = await Promise.all([
//       DailyAttendanceSummary.find(query)
//         .populate('user',   'name email')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     return res.json({
//       page, limit, total,
//       pages: Math.ceil(total / limit),
//       data:  summaries
//     });

//   } catch (err) {
//     console.error('getAttendanceByUser error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN WEEKLY ATTENDANCE
// //  ► DailyAttendanceSummary فقط
// //  ► Parallel recalculation للأيام الناقصة
// //  ► scopeGuard بدل req.scopeFilter
// // ════════════════════════════════════════════════════════════════
// exports.getAdminWeeklyAttendance = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, month, week } = req.query;

//     if (!userId || !year || !month || !week)
//       return res.status(400).json({ message: 'userId, year, month and week are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     // ✅ scope BEFORE DB
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const user = await User.findById(userId)
//       .select('name employmentHistory createdAt employmentEndedAt')
//       .lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     try   { range = getWeekRange(+year, +month, +week); }
//     catch (e) { return res.status(400).json({ message: e.message }); }

//     const today     = new Date(); today.setHours(0, 0, 0, 0);
//     const startDate = new Date(range.start);
//     const endDate   = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         user: { _id: user._id, name: user.name },
//         period: { year: +year, month: +month, week: +week, from: startDate, to: startDate },
//         days: []
//       });
//     }

//     // ── Employment periods ────────────────────────────────────────
//     const periods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end:   p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (d) =>
//       periods.some(p => d >= p.start && (!p.end || d <= p.end));

//     // ── Load existing summaries in one query ──────────────────────
//     const existingSummaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(
//       existingSummaries.map(s => [s.date.toISOString().slice(0, 10), s])
//     );

//     // ── Classify days ─────────────────────────────────────────────
//     const present = [];
//     const toCalc  = [];

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d); day.setHours(0, 0, 0, 0);
//       if (!isInsideEmployment(day)) continue;
//       const key = day.toISOString().slice(0, 10);
//       summaryMap.has(key)
//         ? present.push(summaryMap.get(key))
//         : toCalc.push(new Date(day));
//     }

//     // ✅ Parallel recalculation
//     const recalculated = await Promise.all(
//       toCalc.map(d => recalculateDayForUser(userId, d))
//     );

//     const days = [...present, ...recalculated.filter(Boolean)]
//       .sort((a, b) => new Date(b.date) - new Date(a.date));

//     return res.json({
//       user:   { _id: user._id, name: user.name },
//       period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
//       days
//     });

//   } catch (err) {
//     console.error('getAdminWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET USER MONTHLY REPORT
// //  ✅ Logic مصلّحة: staff → owner check | admin → scope check
// // ════════════════════════════════════════════════════════════════
// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const report = await recalculateMonthForUser(userId, Number(year), Number(month));
//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET TOTAL SALARIES
// //  ✅ Promise.all — كل users في نفس الوقت (بدل sequential loop)
// // ════════════════════════════════════════════════════════════════
// exports.getTotalSalaries = async (req, res) => {
//   try {
//     const { year, month, branchId } = req.query;
//     const y = Number(year);
//     const m = Number(month);

//     if (!y || !m)
//       return res.status(400).json({ message: 'year and month are required' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({
//         period: { year: y, month: m },
//         totalSalaries: 0, branchTotals: {}, employeeDetails: [],
//         summary: { totalEmployees: 0, totalExpectedWorkingDays: 0,
//           totalActualWorkingDays: 0, totalAbsentDays: 0,
//           totalDeductions: 0, totalTransitDeduction: 0 }
//       });
//     }

//     // ✅ كل users بالتوازي
//     const payrolls = await Promise.all(
//       users.map(u => calcPayrollForUser(u._id, y, m))
//     );

//     let   totalSalaries   = 0;
//     const branchTotals    = {};
//     const employeeDetails = [];

//     users.forEach((user, i) => {
//       const p = payrolls[i];
//       totalSalaries += p.netSalary;

//       employeeDetails.push({
//         employeeId:          user._id,
//         name:                user.name,
//         email:               user.email,
//         baseSalary:          user.salary,
//         expectedWorkingDays: p.expectedWorkingDays,
//         actualWorkingDays:   p.actualWorkingDays,
//         absentDays:          p.payrollUnpaidDays,
//         lateHours:           Math.round((p.details.totalLateMinutes   / 60) * 100) / 100,
//         earlyLeaveHours:     Math.round((p.details.totalEarlyMinutes  / 60) * 100) / 100,
//         transitMinutes:      p.details.totalTransitDeductionMinutes,
//         transitHours:        Math.round((p.details.totalTransitDeductionMinutes / 60) * 100) / 100,
//         deductions: {
//           absence: p.absenceDeduction,
//           late:    p.lateDeduction,
//           early:   p.earlyDeduction,
//           transit: p.transitDeduction,
//           total:   p.totalDeductions
//         },
//         netSalary: p.netSalary,
//         branches:  user.branches.map(b => ({ id: b._id, name: b.name }))
//       });

//       user.branches.forEach(branch => {
//         const bid = String(branch._id);
//         if (!branchTotals[bid])
//           branchTotals[bid] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
//         const share = p.netSalary / user.branches.length;
//         branchTotals[bid].totalSalary   += share;
//         branchTotals[bid].employeeCount += 1 / user.branches.length;
//         branchTotals[bid].employees.push({ name: user.name, share: Math.round(share * 100) / 100 });
//       });
//     });

//     Object.values(branchTotals).forEach(b => {
//       b.totalSalary   = Math.round(b.totalSalary   * 100) / 100;
//       b.employeeCount = Math.round(b.employeeCount);
//     });

//     res.json({
//       period:        { year: y, month: m },
//       totalSalaries: Math.round(totalSalaries * 100) / 100,
//       branchTotals,
//       employeeDetails,
//       summary: {
//         totalEmployees:           users.length,
//         totalExpectedWorkingDays: employeeDetails.reduce((s, e) => s + e.expectedWorkingDays, 0),
//         totalActualWorkingDays:   employeeDetails.reduce((s, e) => s + e.actualWorkingDays,   0),
//         totalAbsentDays:          employeeDetails.reduce((s, e) => s + e.absentDays,          0),
//         totalDeductions:          Math.round(employeeDetails.reduce((s, e) => s + e.deductions.total,           0) * 100) / 100,
//         totalTransitDeduction:    Math.round(employeeDetails.reduce((s, e) => s + (e.deductions.transit || 0), 0) * 100) / 100
//       }
//     });

//   } catch (err) {
//     console.error('getTotalSalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate total salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET YEARLY SALARIES
// //  ✅ Matrix Promise.all: كل 12 شهر × كل N users بالتوازي
// //     القديم: N×12 sequential → الجديد: 1 Promise.all (matrix)
// // ════════════════════════════════════════════════════════════════
// exports.getYearlySalaries = async (req, res) => {
//   try {
//     const { year, branchId } = req.query;
//     const y = Number(year);

//     if (!y || !Number.isInteger(y))
//       return res.status(400).json({ message: 'Year is required and must be integer' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({
//         period: { year: y }, totalSalaries: 0,
//         months: [], employeeDetails: [],
//         summary: { totalEmployees: 0 }
//       });
//     }

//     // ✅ 12 × N في نفس الوقت
//     const matrix = await Promise.all(
//       Array.from({ length: 12 }, (_, mi) =>
//         Promise.all(
//           users.map(u => calcPayrollForUser(u._id, y, mi + 1).catch(() => null))
//         )
//       )
//     );

//     let   totalYearSalaries = 0;
//     const monthsSummary     = [];
//     const perUser = new Map(users.map(u => [String(u._id), {
//       employeeId: u._id, name: u.name, email: u.email,
//       baseSalary: Number(u.salary || 0),
//       yearlyNetSalary: 0, yearlyDeductions: 0, yearlyAbsentDays: 0,
//       yearlyLateMinutes: 0, yearlyEarlyMinutes: 0, yearlyTransitMinutes: 0,
//       months: {}
//     }]));

//     for (let mi = 0; mi < 12; mi++) {
//       let monthTotal = 0;
//       users.forEach((user, ui) => {
//         const p = matrix[mi][ui];
//         if (!p) return;
//         const h           = perUser.get(String(user._id));
//         monthTotal        += p.netSalary;
//         totalYearSalaries += p.netSalary;
//         h.yearlyNetSalary     += p.netSalary;
//         h.yearlyDeductions    += p.totalDeductions                        || 0;
//         h.yearlyAbsentDays    += p.payrollUnpaidDays                      || 0;
//         h.yearlyLateMinutes   += p.details?.totalLateMinutes              || 0;
//         h.yearlyEarlyMinutes  += p.details?.totalEarlyMinutes             || 0;
//         h.yearlyTransitMinutes += p.details?.totalTransitDeductionMinutes || 0;
//         h.months[mi + 1] = {
//           netSalary:         p.netSalary,
//           totalDeductions:   p.totalDeductions,
//           unpaidDays:        p.payrollUnpaidDays                      || 0,
//           lateMinutes:       p.details?.totalLateMinutes              || 0,
//           earlyLeaveMinutes: p.details?.totalEarlyMinutes             || 0,
//           transitMinutes:    p.details?.totalTransitDeductionMinutes  || 0
//         };
//       });
//       monthsSummary.push({ month: mi + 1, totalNetSalary: Math.round(monthTotal * 100) / 100 });
//     }

//     const employeeDetails = [...perUser.values()].map(v => ({
//       ...v,
//       yearlyNetSalary:       Math.round(v.yearlyNetSalary         * 100) / 100,
//       yearlyDeductions:      Math.round(v.yearlyDeductions        * 100) / 100,
//       yearlyLateHours:       Math.round((v.yearlyLateMinutes    / 60) * 100) / 100,
//       yearlyEarlyLeaveHours: Math.round((v.yearlyEarlyMinutes   / 60) * 100) / 100,
//       yearlyTransitHours:    Math.round((v.yearlyTransitMinutes / 60) * 100) / 100
//     }));

//     res.json({
//       period:        { year: y },
//       totalSalaries: Math.round(totalYearSalaries * 100) / 100,
//       months:        monthsSummary,
//       employeeDetails,
//       summary:       { totalEmployees: users.length }
//     });

//   } catch (err) {
//     console.error('getYearlySalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate yearly salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  CREATE MANUAL ATTENDANCE
// //  ✅ Parallel scope checks + parallel user/branch inside transaction
// // ════════════════════════════════════════════════════════════════
// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
//   try {
//     const {
//       userId, branchId, date,
//       checkInTime, checkOutTime,
//       invalidated = false, notes = ''
//     } = req.body;

//     if (!userId || !branchId || !date)
//       return res.status(400).json({ message: 'Missing required fields' });

//     // ✅ Parallel scope checks
//     const [canBranch, canUser] = await Promise.all([
//       scopeGuard.canAccessBranch(req.user, branchId),
//       scopeGuard.canAccessUser(req.user, userId)
//     ]);
//     if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });
//     if (!canUser)   return res.status(403).json({ message: 'Cannot manage this user' });

//     const inTime  = checkInTime  ? new Date(checkInTime)  : null;
//     const outTime = checkOutTime ? new Date(checkOutTime) : null;

//     if (inTime  && isNaN(inTime.getTime()))  return res.status(400).json({ message: 'Invalid checkInTime' });
//     if (outTime && isNaN(outTime.getTime())) return res.status(400).json({ message: 'Invalid checkOutTime' });

//     let createdAttendance;

//     await session.withTransaction(async () => {
//       // ✅ Parallel inside transaction
//       const [user, branch] = await Promise.all([
//         User.findById(userId).session(session),
//         Branch.findById(branchId).session(session)
//       ]);
//       if (!user)   throw new Error('User not found');
//       if (!branch) throw new Error('Branch not found');

//       const docs = await Attendance.create(
//         [{
//           user: userId, branch: branchId,
//           checkInTime: inTime, checkOutTime: outTime,
//           invalidated, notes, createdByAdmin: true
//         }],
//         { session }
//       );
//       createdAttendance = docs[0];
//     });

//     // recalculate OUTSIDE transaction
//     const baseDate = normalizeDay(createdAttendance.checkInTime || date);
//     const summary  = await recalculateDayForUser(userId, baseDate);

//     return res.status(201).json({
//       message:    'Attendance created & day recalculated',
//       attendance: createdAttendance,
//       summary
//     });

//   } catch (err) {
//     console.error('createManualAttendance error:', err);
//     res.status(500).json({ message: 'Failed to create attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN DEVICES
// //  ✅ Aggregate pipeline — zero JS filter في memory
// //  ✅ Parallel data + stats
// // ════════════════════════════════════════════════════════════════
// exports.getAdminDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1,  1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;
//     const status = req.query.status || 'all';
//     const search = (req.query.search || '').trim();

//     const baseMatch = { ...req.scopeFilter };
//     if (search) {
//       const rx = { $regex: search, $options: 'i' };
//       baseMatch.$or = [{ name: rx }, { email: rx }];
//     }

//     // computed status (shared)
//     const computedStatus = {
//       $cond: {
//         if:   { $not: ['$device.approved'] },
//         then: 'pending',
//         else: { $cond: { if: '$device.isActive', then: 'approved', else: 'disabled' } }
//       }
//     };

//     const afterUnwindStages = [
//       { $project: {
//         _id: 0,
//         userId:    '$_id',
//         userName:  '$name',
//         userEmail: '$email',
//         device:    '$registeredDevices'
//       }},
//       { $project: {
//         userId:       1,
//         userName:     1,
//         userEmail:    1,
//         deviceId:     '$device.deviceId',
//         userAgent:    '$device.userAgent',
//         approved:     '$device.approved',
//         isActive:     '$device.isActive',
//         registeredAt: '$device.registeredAt',
//         lastUsed:     '$device.lastUsed',
//         status:       computedStatus
//       }},
//       ...(status !== 'all' ? [{ $match: { status } }] : [])
//     ];

//     // ✅ Parallel: data pipeline + stats pipeline
//     const [dataResult, statsResult] = await Promise.all([
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmptyArrays: false } },
//         ...afterUnwindStages,
//         { $sort: { registeredAt: -1 } },
//         { $facet: {
//           data:       [{ $skip: skip }, { $limit: limit }],
//           totalCount: [{ $count: 'count' }]
//         }}
//       ]),
//       // Stats pipeline بيحسب الكل (بدون status filter) للإحصائيات الحقيقية
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmptyArrays: false } },
//         { $addFields: {
//           computedStatus: {
//             $cond: {
//               if:   { $not: ['$registeredDevices.approved'] },
//               then: 'pending',
//               else: { $cond: { if: '$registeredDevices.isActive', then: 'approved', else: 'disabled' } }
//             }
//           }
//         }},
//         { $group: {
//           _id:      null,
//           total:    { $sum: 1 },
//           pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
//           approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
//           disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } }
//         }}
//       ])
//     ]);

//     const devices = dataResult[0]?.data                   || [];
//     const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
//     const stats   = statsResult[0]
//       ? { total: statsResult[0].total, pending: statsResult[0].pending,
//           approved: statsResult[0].approved, disabled: statsResult[0].disabled }
//       : { total: 0, pending: 0, approved: 0, disabled: 0 };

//     res.json({
//       data:       devices,
//       pagination: { total, page, limit, pages: Math.ceil(total / limit) },
//       stats
//     });

//   } catch (err) {
//     console.error('getAdminDevices error:', err);
//     res.status(500).json({ message: 'Failed to load devices' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  SELF — employee views own data
// //  ✅ exports.* reference (بدل ReferenceError crash)
// // ════════════════════════════════════════════════════════════════
// exports.getSelfAttendanceSummary = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceSummary(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// exports.getSelfDayDetails = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceDayDetails(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };



//=========================================================================================




// // controllers/adminController.js
// // ════════════════════════════════════════════════════════════════
// // SOURCE OF TRUTH MAP
// // ════════════════════════════════════════════════════════════════
// //
// //  ┌─────────────────────────────────┬──────────────────────────────┐
// //  │ Function                        │ Source                       │
// //  ├─────────────────────────────────┼──────────────────────────────┤
// //  │ getAllAttendance (normal)        │ DailyAttendanceSummary ✅    │
// //  │ getAllAttendance (mode=dayDetails│ Attendance (raw) ✅          │
// //  │ getAttendanceSummary            │ DailyAttendanceSummary ✅    │
// //  │ getAttendanceByUser             │ DailyAttendanceSummary ✅    │
// //  │ getAttendanceDayDetails         │ Summary + raw Attendance ✅  │
// //  │ getAdminWeeklyAttendance        │ DailyAttendanceSummary ✅    │
// //  │ getTotalSalaries / Yearly       │ calcPayrollForUser (parallel)│
// //  │ getAdminDevices                 │ User.aggregate pipeline ✅   │
// //  └─────────────────────────────────┴──────────────────────────────┘
// //
// // ════════════════════════════════════════════════════════════════
// // FIXES IN THIS VERSION
// // ════════════════════════════════════════════════════════════════
// //
// //  ✅ FIX 1 — Branch filter يشمل branchesVisited
// //             أيام NON_WORKING/ABSENT/LEAVE كانت branch=null
// //             → $or: [branch, branchesVisited.branch]
// //
// //  ✅ FIX 2 — nonWorkingReason مبعوت للفرونت
// //             الفرونت يعرف HOLIDAY vs WEEKLY_OFF
// //
// //  ✅ FIX 3 — Redis Cache على getAttendanceSummary + getAttendanceByUser
// //             TTL 60s — Invalidate بعد أي write
// //
// // ════════════════════════════════════════════════════════════════



// const mongoose = require('mongoose');

// const Attendance             = require('../models/Attendance');
// const Branch                 = require('../models/Branch');
// const User                   = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// const calcPayrollForUser      = require('../helpers/calcPayrollForUser');
// const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');
// const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
// const getWeekRange            = require('../helpers/getWeekRange');
// const normalizeDay            = require('../helpers/normalizeDay');
// const scopeGuard              = require('../security/scopeGuard');

// // ✅ Redis Cache
// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');

// // ─── tiny helpers ────────────────────────────────────────────────
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// /** from/to أو period+date → { startDate, endDate } */
// function buildDateRange ({ from, to, period, date } = {}) {
//   let startDate = null;
//   let endDate   = null;

//   if (from || to) {
//     if (from) { startDate = new Date(from); startDate.setHours(0,  0,  0,   0); }
//     if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }
//   } else if (period && date) {
//     const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//     if (period === 'week') {
//       const diff = (ref.getDay() + 6) % 7;
//       startDate  = new Date(ref);
//       startDate.setDate(ref.getDate() - diff);
//       startDate.setHours(0, 0, 0, 0);
//       endDate = new Date(startDate);
//       endDate.setDate(startDate.getDate() + 6);
//       endDate.setHours(23, 59, 59, 999);
//     } else if (period === 'month') {
//       startDate = new Date(ref.getFullYear(), ref.getMonth(),     1,  0,  0,  0,   0);
//       endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//     }
//   }
//   return { startDate, endDate };
// }

// /** يضيف date range على query.date */
// function applyDateFilter (query, startDate, endDate) {
//   if (!startDate && !endDate) return;
//   query.date = {};
//   if (startDate) query.date.$gte = startDate;
//   if (endDate)   query.date.$lte = endDate;
// }

// // ════════════════════════════════════════════════════════════════
// //  ✅ FIX 1 — Branch Filter Helper
// //  أيام NON_WORKING / ABSENT / LEAVE → branch = null في الـ summary
// //  لأن validWorkingRecords = [] → firstValid = undefined
// //  الحل: نفلتر على branch الـ primary أو branchesVisited
// // ════════════════════════════════════════════════════════════════
// function applyBranchFilter (query, branchId) {
//   if (!branchId || branchId === 'all') return;

//   const oid = new mongoose.Types.ObjectId(branchId);

//   // لو في query.$or موجود مسبقاً، نضيف جواه
//   // لو مفيش، نعمل واحد جديد
//   query.$or = [
//     { branch: oid },
//     { 'branchesVisited.branch': oid }
//   ];
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ALL ATTENDANCE
// //
// //  mode = normal    → DailyAttendanceSummary (1 row / user / day)
// //  mode = dayDetails → Attendance الخام (كل check-in/out)
// // ════════════════════════════════════════════════════════════════
// exports.getAllAttendance = async (req, res) => {
//   try {
//     const isDayDetails = req.query.mode === 'dayDetails';
//     return isDayDetails
//       ? _getAllAttendanceRaw(req, res)
//       : _getAllAttendanceSummary(req, res);
//   } catch (err) {
//     console.error('getAllAttendance error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };

// /* ── mode = normal : DailyAttendanceSummary ─────────────────── */
// async function _getAllAttendanceSummary (req, res) {
//   let { page, limit, branch, branchId, userId, name,
//         status, decisionType, invalidated,
//         from, to, period, date } = req.query;

//   page  = Math.max(Number(page)  || 1,  1);
//   limit = Math.min(Number(limit) || 20, 200);
//   const skip = (page - 1) * limit;

//   const effectiveBranchId = branchId || branch;
//   const query = {};

//   // ── User scope ─────────────────────────────────────────────────
//   const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//   if (scopedUserIds) {
//     if (!scopedUserIds.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: scopedUserIds };
//   }

//   // ── Branch ─────────────────────────────────────────────────────
//   // ✅ FIX 1: يشمل branchesVisited
//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     applyBranchFilter(query, effectiveBranchId);
//   }

//   // ── Single user ────────────────────────────────────────────────
//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   // ── dayStatus ──────────────────────────────────────────────────
//   if (status)
//     query.dayStatus = { $in: status.split(',').map(s => s.trim()).filter(Boolean) };

//   // ── decisionType ───────────────────────────────────────────────
//   if (decisionType)
//     query.decisionType = { $in: decisionType.split(',').map(s => s.trim()).filter(Boolean) };

//   // ── Invalidated ────────────────────────────────────────────────
//   if (invalidated === 'true')  query.allInvalid = true;
//   if (invalidated === 'false') query.allInvalid = { $ne: true };

//   // ── Name search (scope-aware) ──────────────────────────────────
//   if (name) {
//     const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//       .select('_id').lean();
//     if (!nameUsers.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });

//     const nameIds = nameUsers.map(u => String(u._id));
//     const scopeSet = scopedUserIds ? new Set(scopedUserIds.map(String)) : null;
//     const filtered = nameIds.filter(id => !scopeSet || scopeSet.has(id));
//     if (!filtered.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: filtered };
//   }

//   // ── Date range ─────────────────────────────────────────────────
//   const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   applyDateFilter(query, startDate, endDate);

//   // ✅ Promise.all
//   const [summaries, total] = await Promise.all([
//     DailyAttendanceSummary.find(query)
//       .populate('user',   'name email')
//       .populate('branch', 'name')
//       .select('-records -attendancePolicySnapshot')
//       .sort({ date: -1 })
//       .skip(skip)
//       .limit(limit)
//       .lean(),
//     DailyAttendanceSummary.countDocuments(query)
//   ]);

//   return res.json({
//     page, limit, total,
//     pages: Math.ceil(total / limit),
//     data:  summaries
//   });
// }

// /* ── mode = dayDetails : Attendance raw ─────────────────────── */
// async function _getAllAttendanceRaw (req, res) {
//   let { userId, branch, branchId, name, invalidated,
//         from, to, period, date } = req.query;

//   const effectiveBranchId = branchId || branch;
//   const query = { ...req.scopeFilter };

//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     query.branch = effectiveBranchId;
//   }

//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   if (invalidated === 'true')  query.invalidated = true;
//   if (invalidated === 'false') {
//     query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];
//   }

//   if (name) {
//     const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//       .select('_id').lean();
//     if (!nameUsers.length)
//       return res.json({ total: 0, data: [] });
//     query.user = { $in: nameUsers.map(u => u._id) };
//   }

//   const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   const andConditions = [];
//   if (startDate || endDate) {
//     andConditions.push({
//       $or: [
//         { checkInTime: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
//         { checkInTime: { $exists: false }, createdAt: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } }
//       ]
//     });
//   }
//   if (andConditions.length) query.$and = andConditions;

//   const [attendance, total] = await Promise.all([
//     Attendance.find(query)
//       .populate('user',   'name email')
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 })
//       .limit(500)
//       .lean(),
//     Attendance.countDocuments(query)
//   ]);

//   return res.json({ total, data: attendance });
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE SUMMARY  (الجدول الكبير في الداشبورد)
// //  ✅ FIX 1 — Branch filter يشمل branchesVisited
// //  ✅ FIX 2 — nonWorkingReason مبعوت للفرونت
// //  ✅ FIX 3 — Redis Cache TTL 60s
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceSummary = async (req, res) => {
//   try {
//     if (!req.user)
//       return res.status(401).json({ message: 'Unauthorized' });
//     if (!await scopeGuard.canAccessAnyBranch(req.user))
//       return res.status(403).json({ message: 'No branch access' });

//     let { page = 1, limit = 10, branchId, name,
//           status, decisionType, from, to, invalidated } = req.query;
//     page  = Math.max(1,   Number(page));
//     limit = Math.min(100, Number(limit));
//     const skip = (page - 1) * limit;

//     // ✅ FIX 3 — Cache check أول حاجة بعد الـ auth
//     const cacheKey = cacheKeys.attSummary(String(req.user._id), req.query);
//     const cached   = await cache.get(cacheKey);
//     if (cached) {
//       console.log('[Cache] HIT:', cacheKey);
//       return res.json(cached);
//     }

//     const summaryQuery = {};

//     // ── User scope ───────────────────────────────────────────────
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       if (!scopedUserIds.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: scopedUserIds };
//     }

//     // ── Branch ───────────────────────────────────────────────────
//     // ✅ FIX 1: يشمل branchesVisited عشان NON_WORKING/ABSENT/LEAVE
//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       applyBranchFilter(summaryQuery, branchId);
//     }

//     // ── Filters ──────────────────────────────────────────────────
//     if (status)
//       summaryQuery.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType)
//       summaryQuery.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  summaryQuery.allInvalid = true;
//     if (invalidated === 'false') summaryQuery.allInvalid = { $ne: true };

//     // ── Name search ──────────────────────────────────────────────
//     if (name) {
//       const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//         .select('_id branches').lean();
//       const allowed = nameUsers
//         .filter(u => scopeGuard.userWithinScope(req.user, u))
//         .map(u => u._id);
//       if (!allowed.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: allowed };
//     }

//     // ── Date range ───────────────────────────────────────────────
//     const { startDate, endDate } = buildDateRange(req.query);
//     applyDateFilter(summaryQuery, startDate, endDate);

//     // ✅ Promise.all
//     const [summaryRows, total] = await Promise.all([
//       DailyAttendanceSummary.find(summaryQuery)
//         .populate('user',   'name email isDeleted')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(summaryQuery)
//     ]);

//     // ✅ FIX 2 — نبعت nonWorkingReason للفرونت عشان يفرق HOLIDAY vs WEEKLY_OFF
//     const data = summaryRows.map(row => ({
//       ...row,
//       user:             row.user || { _id: null, name: 'Deleted employee', email: '—', isDeleted: true },
//       nonWorkingReason: row.nonWorkingReason || null   // 'HOLIDAY' | 'WEEKLY_OFF' | null
//     }));

//     const result = { data, page, pages: Math.ceil(total / limit), total };

//     // ✅ FIX 3 — Cache set بعد الـ query (TTL 60s)
//     await cache.set(cacheKey, result, 60);
//     console.log('[Cache] SET:', cacheKey);

//     res.json(result);

//   } catch (err) {
//     console.error('getAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE DAY DETAILS  (Modal / Popup تفاصيل اليوم)
// //  ✅ FIX 3 — Redis Cache TTL 30s (بيانات حساسة تتجدد أسرع)
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;

//     if (!userId || !date)
//       return res.status(400).json({ message: 'userId and date are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Not allowed' });

//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     // ✅ FIX 3 — Cache check
//     const cacheKey = cacheKeys.attDayDetails(userId, date);
//     const cached   = await cache.get(cacheKey);
//     if (cached) {
//       console.log('[Cache] HIT day-details:', cacheKey);
//       return res.json(cached);
//     }

//     const dayStart = new Date(date); dayStart.setHours(0,  0,  0,   0);
//     const dayEnd   = new Date(date); dayEnd.setHours(23, 59, 59, 999);

//     const [user, existingSummary, rawRecords] = await Promise.all([
//       User.findById(userId).select('name email branches role').lean(),

//       DailyAttendanceSummary.findOne({
//         user: userId,
//         date: { $gte: dayStart, $lte: dayEnd }
//       }).lean(),

//       Attendance.find({
//         user: userId,
//         $or: [
//           { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//           { checkInTime: { $exists: false }, createdAt: { $gte: dayStart, $lte: dayEnd } }
//         ]
//       })
//       .populate('branch', 'name')
//       .select('branch checkInTime checkOutTime lateMinutes earlyLeaveMinutes invalidated invalidatedBy invalidatedReason notes workMode transitFromBranch transitGapMinutes transitDeductionMinutes createdByAdmin')
//       .sort({ checkInTime: 1 })
//       .lean()
//     ]);

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const summary = existingSummary || await recalculateDayForUser(userId, dayStart);

//     const responseData = {
//       user:    { _id: user._id, name: user.name, email: user.email },
//       date,

//       dayStatus:     summary?.dayStatus     || 'working',
//       decisionType:  summary?.decisionType  || 'NO_DATA',
//       // ✅ FIX 2 — nonWorkingReason للـ modal كمان
//       nonWorkingReason: summary?.nonWorkingReason || null,
//       workMode:      summary?.workMode      || 'ONSITE',
//       invalidated:   summary?.allInvalid    || false,
//       hasConflict:   summary?.hasConflict   || false,
//       payrollLocked: summary?.payrollLocked || false,

//       branch:           summary?.branch           || null,
//       branchesVisited:  summary?.branchesVisited  || [],
//       firstCheckInTime: summary?.firstCheckInTime || null,
//       lastCheckOutTime: summary?.lastCheckOutTime || null,
//       attendanceCount:  summary?.attendanceCount  || 0,

//       totalLateMinutes:             summary?.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       summary?.totalEarlyLeaveMinutes       || 0,
//       earlyArrivalMinutes:          summary?.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         summary?.lateDepartureMinutes         || 0,
//       totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,

//       transits: (summary?.transits || []).map(tr => ({
//         fromBranchName:   tr.fromBranchName,
//         toBranchName:     tr.toBranchName,
//         gapMinutes:       tr.gapMinutes,
//         threshold:        tr.threshold        || 0,
//         deductionMinutes: tr.deductionMinutes || 0,
//         paid:             tr.paid             ?? true,
//         affectsPayroll:   tr.affectsPayroll   ?? true
//       })),

//       adminOverride:   summary?.adminOverride   || null,
//       adminNotes:      summary?.adminNotes      || [],
//       absenceSnapshot: summary?.absenceSnapshot || null,

//       records: rawRecords.map(rec => ({
//         _id:                     rec._id,
//         branch:                  rec.branch ? { _id: rec.branch._id, name: rec.branch.name } : null,
//         checkInTime:             rec.checkInTime,
//         checkOutTime:            rec.checkOutTime,
//         lateMinutes:             rec.lateMinutes              || 0,
//         earlyLeaveMinutes:       rec.earlyLeaveMinutes        || 0,
//         invalidated:             rec.invalidated              || false,
//         invalidatedBy:           rec.invalidatedBy            || null,
//         invalidatedReason:       rec.invalidatedReason        || null,
//         transitFromBranch:       rec.transitFromBranch        || null,
//         transitGapMinutes:       rec.transitGapMinutes        || 0,
//         transitDeductionMinutes: rec.transitDeductionMinutes  || 0,
//         workMode:                rec.workMode                 || 'ONSITE',
//         createdByAdmin:          rec.createdByAdmin           || false,
//         notes:                   rec.notes                    || null
//       })),

//       canEdit: isAdmin
//     };

//     // ✅ FIX 3 — Cache set (TTL 30s — modal بيانات تتجدد أسرع)
//     await cache.set(cacheKey, responseData, 30);

//     return res.json(responseData);

//   } catch (err) {
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE BY USER  (Profile الموظف)
// //  ✅ FIX 1 — Branch filter يشمل branchesVisited
// //  ✅ FIX 3 — Redis Cache TTL 60s
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceByUser = async (req, res) => {
//   try {
//     const userId = req.params.id;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     let { page = 1, limit = 20, status, decisionType,
//           invalidated, branchId, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const skip = (page - 1) * limit;

//     // ✅ FIX 3 — Cache check
//     const cacheKey = cacheKeys.attByUser(userId, req.query);
//     const cached   = await cache.get(cacheKey);
//     if (cached) {
//       console.log('[Cache] HIT byUser:', cacheKey);
//       return res.json(cached);
//     }

//     const query = { user: userId };

//     if (status)
//       query.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType)
//       query.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  query.allInvalid = true;
//     if (invalidated === 'false') query.allInvalid = { $ne: true };

//     // ✅ FIX 1: يشمل branchesVisited
//     if (branchId && branchId !== 'all') {
//       applyBranchFilter(query, branchId);
//     }

//     const { startDate, endDate } = buildDateRange({ from, to, period, date });
//     applyDateFilter(query, startDate, endDate);

//     const [summaries, total] = await Promise.all([
//       DailyAttendanceSummary.find(query)
//         .populate('user',   'name email')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     const result = {
//       page, limit, total,
//       pages: Math.ceil(total / limit),
//       data:  summaries
//     };

//     // ✅ FIX 3 — Cache set
//     await cache.set(cacheKey, result, 60);

//     return res.json(result);

//   } catch (err) {
//     console.error('getAttendanceByUser error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN WEEKLY ATTENDANCE
// //  ► DailyAttendanceSummary فقط
// //  ► Parallel recalculation للأيام الناقصة
// // ════════════════════════════════════════════════════════════════
// exports.getAdminWeeklyAttendance = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, month, week } = req.query;

//     if (!userId || !year || !month || !week)
//       return res.status(400).json({ message: 'userId, year, month and week are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const user = await User.findById(userId)
//       .select('name employmentHistory createdAt employmentEndedAt')
//       .lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     try   { range = getWeekRange(+year, +month, +week); }
//     catch (e) { return res.status(400).json({ message: e.message }); }

//     const today     = new Date(); today.setHours(0, 0, 0, 0);
//     const startDate = new Date(range.start);
//     const endDate   = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         user: { _id: user._id, name: user.name },
//         period: { year: +year, month: +month, week: +week, from: startDate, to: startDate },
//         days: []
//       });
//     }

//     const periods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end:   p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (d) =>
//       periods.some(p => d >= p.start && (!p.end || d <= p.end));

//     const existingSummaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(
//       existingSummaries.map(s => [s.date.toISOString().slice(0, 10), s])
//     );

//     const present = [];
//     const toCalc  = [];

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d); day.setHours(0, 0, 0, 0);
//       if (!isInsideEmployment(day)) continue;
//       const key = day.toISOString().slice(0, 10);
//       summaryMap.has(key)
//         ? present.push(summaryMap.get(key))
//         : toCalc.push(new Date(day));
//     }

//     const recalculated = await Promise.all(
//       toCalc.map(d => recalculateDayForUser(userId, d))
//     );

//     const days = [...present, ...recalculated.filter(Boolean)]
//       .sort((a, b) => new Date(b.date) - new Date(a.date));

//     return res.json({
//       user:   { _id: user._id, name: user.name },
//       period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
//       days
//     });

//   } catch (err) {
//     console.error('getAdminWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET USER MONTHLY REPORT
// // ════════════════════════════════════════════════════════════════
// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const report = await recalculateMonthForUser(userId, Number(year), Number(month));
//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET TOTAL SALARIES
// // ════════════════════════════════════════════════════════════════
// exports.getTotalSalaries = async (req, res) => {
//   try {
//     const { year, month, branchId } = req.query;
//     const y = Number(year);
//     const m = Number(month);

//     if (!y || !m)
//       return res.status(400).json({ message: 'year and month are required' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({
//         period: { year: y, month: m },
//         totalSalaries: 0, branchTotals: {}, employeeDetails: [],
//         summary: { totalEmployees: 0, totalExpectedWorkingDays: 0,
//           totalActualWorkingDays: 0, totalAbsentDays: 0,
//           totalDeductions: 0, totalTransitDeduction: 0 }
//       });
//     }

//     const payrolls = await Promise.all(
//       users.map(u => calcPayrollForUser(u._id, y, m))
//     );

//     let   totalSalaries   = 0;
//     const branchTotals    = {};
//     const employeeDetails = [];

//     users.forEach((user, i) => {
//       const p = payrolls[i];
//       totalSalaries += p.netSalary;

//       employeeDetails.push({
//         employeeId:          user._id,
//         name:                user.name,
//         email:               user.email,
//         baseSalary:          user.salary,
//         expectedWorkingDays: p.expectedWorkingDays,
//         actualWorkingDays:   p.actualWorkingDays,
//         absentDays:          p.payrollUnpaidDays,
//         lateHours:           Math.round((p.details.totalLateMinutes   / 60) * 100) / 100,
//         earlyLeaveHours:     Math.round((p.details.totalEarlyMinutes  / 60) * 100) / 100,
//         transitMinutes:      p.details.totalTransitDeductionMinutes,
//         transitHours:        Math.round((p.details.totalTransitDeductionMinutes / 60) * 100) / 100,
//         deductions: {
//           absence: p.absenceDeduction,
//           late:    p.lateDeduction,
//           early:   p.earlyDeduction,
//           transit: p.transitDeduction,
//           total:   p.totalDeductions
//         },
//         netSalary: p.netSalary,
//         branches:  user.branches.map(b => ({ id: b._id, name: b.name }))
//       });

//       user.branches.forEach(branch => {
//         const bid = String(branch._id);
//         if (!branchTotals[bid])
//           branchTotals[bid] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
//         const share = p.netSalary / user.branches.length;
//         branchTotals[bid].totalSalary   += share;
//         branchTotals[bid].employeeCount += 1 / user.branches.length;
//         branchTotals[bid].employees.push({ name: user.name, share: Math.round(share * 100) / 100 });
//       });
//     });

//     Object.values(branchTotals).forEach(b => {
//       b.totalSalary   = Math.round(b.totalSalary   * 100) / 100;
//       b.employeeCount = Math.round(b.employeeCount);
//     });

//     res.json({
//       period:        { year: y, month: m },
//       totalSalaries: Math.round(totalSalaries * 100) / 100,
//       branchTotals,
//       employeeDetails,
//       summary: {
//         totalEmployees:           users.length,
//         totalExpectedWorkingDays: employeeDetails.reduce((s, e) => s + e.expectedWorkingDays, 0),
//         totalActualWorkingDays:   employeeDetails.reduce((s, e) => s + e.actualWorkingDays,   0),
//         totalAbsentDays:          employeeDetails.reduce((s, e) => s + e.absentDays,          0),
//         totalDeductions:          Math.round(employeeDetails.reduce((s, e) => s + e.deductions.total,           0) * 100) / 100,
//         totalTransitDeduction:    Math.round(employeeDetails.reduce((s, e) => s + (e.deductions.transit || 0), 0) * 100) / 100
//       }
//     });

//   } catch (err) {
//     console.error('getTotalSalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate total salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET YEARLY SALARIES
// // ════════════════════════════════════════════════════════════════
// exports.getYearlySalaries = async (req, res) => {
//   try {
//     const { year, branchId } = req.query;
//     const y = Number(year);

//     if (!y || !Number.isInteger(y))
//       return res.status(400).json({ message: 'Year is required and must be integer' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({
//         period: { year: y }, totalSalaries: 0,
//         months: [], employeeDetails: [],
//         summary: { totalEmployees: 0 }
//       });
//     }

//     const matrix = await Promise.all(
//       Array.from({ length: 12 }, (_, mi) =>
//         Promise.all(
//           users.map(u => calcPayrollForUser(u._id, y, mi + 1).catch(() => null))
//         )
//       )
//     );

//     let   totalYearSalaries = 0;
//     const monthsSummary     = [];
//     const perUser = new Map(users.map(u => [String(u._id), {
//       employeeId: u._id, name: u.name, email: u.email,
//       baseSalary: Number(u.salary || 0),
//       yearlyNetSalary: 0, yearlyDeductions: 0, yearlyAbsentDays: 0,
//       yearlyLateMinutes: 0, yearlyEarlyMinutes: 0, yearlyTransitMinutes: 0,
//       months: {}
//     }]));

//     for (let mi = 0; mi < 12; mi++) {
//       let monthTotal = 0;
//       users.forEach((user, ui) => {
//         const p = matrix[mi][ui];
//         if (!p) return;
//         const h           = perUser.get(String(user._id));
//         monthTotal        += p.netSalary;
//         totalYearSalaries += p.netSalary;
//         h.yearlyNetSalary     += p.netSalary;
//         h.yearlyDeductions    += p.totalDeductions                        || 0;
//         h.yearlyAbsentDays    += p.payrollUnpaidDays                      || 0;
//         h.yearlyLateMinutes   += p.details?.totalLateMinutes              || 0;
//         h.yearlyEarlyMinutes  += p.details?.totalEarlyMinutes             || 0;
//         h.yearlyTransitMinutes += p.details?.totalTransitDeductionMinutes || 0;
//         h.months[mi + 1] = {
//           netSalary:         p.netSalary,
//           totalDeductions:   p.totalDeductions,
//           unpaidDays:        p.payrollUnpaidDays                      || 0,
//           lateMinutes:       p.details?.totalLateMinutes              || 0,
//           earlyLeaveMinutes: p.details?.totalEarlyMinutes             || 0,
//           transitMinutes:    p.details?.totalTransitDeductionMinutes  || 0
//         };
//       });
//       monthsSummary.push({ month: mi + 1, totalNetSalary: Math.round(monthTotal * 100) / 100 });
//     }

//     const employeeDetails = [...perUser.values()].map(v => ({
//       ...v,
//       yearlyNetSalary:       Math.round(v.yearlyNetSalary         * 100) / 100,
//       yearlyDeductions:      Math.round(v.yearlyDeductions        * 100) / 100,
//       yearlyLateHours:       Math.round((v.yearlyLateMinutes    / 60) * 100) / 100,
//       yearlyEarlyLeaveHours: Math.round((v.yearlyEarlyMinutes   / 60) * 100) / 100,
//       yearlyTransitHours:    Math.round((v.yearlyTransitMinutes / 60) * 100) / 100
//     }));

//     res.json({
//       period:        { year: y },
//       totalSalaries: Math.round(totalYearSalaries * 100) / 100,
//       months:        monthsSummary,
//       employeeDetails,
//       summary:       { totalEmployees: users.length }
//     });

//   } catch (err) {
//     console.error('getYearlySalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate yearly salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  CREATE MANUAL ATTENDANCE
// //  ✅ FIX 3 — Cache invalidate بعد الـ write
// // ════════════════════════════════════════════════════════════════
// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
//   try {
//     const {
//       userId, branchId, date,
//       checkInTime, checkOutTime,
//       invalidated = false, notes = ''
//     } = req.body;

//     if (!userId || !branchId || !date)
//       return res.status(400).json({ message: 'Missing required fields' });

//     const [canBranch, canUser] = await Promise.all([
//       scopeGuard.canAccessBranch(req.user, branchId),
//       scopeGuard.canAccessUser(req.user, userId)
//     ]);
//     if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });
//     if (!canUser)   return res.status(403).json({ message: 'Cannot manage this user' });

//     const inTime  = checkInTime  ? new Date(checkInTime)  : null;
//     const outTime = checkOutTime ? new Date(checkOutTime) : null;

//     if (inTime  && isNaN(inTime.getTime()))  return res.status(400).json({ message: 'Invalid checkInTime' });
//     if (outTime && isNaN(outTime.getTime())) return res.status(400).json({ message: 'Invalid checkOutTime' });

//     let createdAttendance;

//     await session.withTransaction(async () => {
//       const [user, branch] = await Promise.all([
//         User.findById(userId).session(session),
//         Branch.findById(branchId).session(session)
//       ]);
//       if (!user)   throw new Error('User not found');
//       if (!branch) throw new Error('Branch not found');

//       const docs = await Attendance.create(
//         [{ user: userId, branch: branchId, checkInTime: inTime, checkOutTime: outTime,
//            invalidated, notes, createdByAdmin: true }],
//         { session }
//       );
//       createdAttendance = docs[0];
//     });

//     const baseDate = normalizeDay(createdAttendance.checkInTime || date);
//     const summary  = await recalculateDayForUser(userId, baseDate);

//     // ✅ FIX 3 — Cache invalidate بعد الـ write
//     await Promise.all([
//       cache.delByPattern(cacheKeys.attSummaryPattern(String(req.user._id))),
//       cache.delByPattern(cacheKeys.attByUserPattern(String(userId))),
//       cache.del(cacheKeys.attDayDetails(String(userId),
//         baseDate.toISOString().slice(0, 10)))
//     ]);
//     console.log('[Cache] INVALIDATED after createManualAttendance');

//     return res.status(201).json({
//       message:    'Attendance created & day recalculated',
//       attendance: createdAttendance,
//       summary
//     });

//   } catch (err) {
//     console.error('createManualAttendance error:', err);
//     res.status(500).json({ message: 'Failed to create attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN DEVICES
// // ════════════════════════════════════════════════════════════════
// exports.getAdminDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1,  1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;
//     const status = req.query.status || 'all';
//     const search = (req.query.search || '').trim();

//     const baseMatch = { ...req.scopeFilter };
//     if (search) {
//       const rx = { $regex: search, $options: 'i' };
//       baseMatch.$or = [{ name: rx }, { email: rx }];
//     }

//     const computedStatus = {
//       $cond: {
//         if:   { $not: ['$device.approved'] },
//         then: 'pending',
//         else: { $cond: { if: '$device.isActive', then: 'approved', else: 'disabled' } }
//       }
//     };

//     const afterUnwindStages = [
//       { $project: {
//         _id: 0, userId: '$_id', userName: '$name', userEmail: '$email', device: '$registeredDevices'
//       }},
//       { $project: {
//         userId: 1, userName: 1, userEmail: 1,
//         deviceId: '$device.deviceId', userAgent: '$device.userAgent',
//         approved: '$device.approved', isActive: '$device.isActive',
//         registeredAt: '$device.registeredAt', lastUsed: '$device.lastUsed',
//         status: computedStatus
//       }},
//       ...(status !== 'all' ? [{ $match: { status } }] : [])
//     ];

//     const [dataResult, statsResult] = await Promise.all([
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmptyArrays: false } },
//         ...afterUnwindStages,
//         { $sort: { registeredAt: -1 } },
//         { $facet: {
//           data:       [{ $skip: skip }, { $limit: limit }],
//           totalCount: [{ $count: 'count' }]
//         }}
//       ]),
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmptyArrays: false } },
//         { $addFields: {
//           computedStatus: {
//             $cond: {
//               if:   { $not: ['$registeredDevices.approved'] },
//               then: 'pending',
//               else: { $cond: { if: '$registeredDevices.isActive', then: 'approved', else: 'disabled' } }
//             }
//           }
//         }},
//         { $group: {
//           _id: null,
//           total:    { $sum: 1 },
//           pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
//           approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
//           disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } }
//         }}
//       ])
//     ]);

//     const devices = dataResult[0]?.data                   || [];
//     const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
//     const stats   = statsResult[0]
//       ? { total: statsResult[0].total, pending: statsResult[0].pending,
//           approved: statsResult[0].approved, disabled: statsResult[0].disabled }
//       : { total: 0, pending: 0, approved: 0, disabled: 0 };

//     res.json({
//       data:       devices,
//       pagination: { total, page, limit, pages: Math.ceil(total / limit) },
//       stats
//     });

//   } catch (err) {
//     console.error('getAdminDevices error:', err);
//     res.status(500).json({ message: 'Failed to load devices' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  SELF — employee views own data
// // ════════════════════════════════════════════════════════════════
// exports.getSelfAttendanceSummary = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceSummary(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// exports.getSelfDayDetails = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceDayDetails(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };


// // controllers/adminController.js
// // ════════════════════════════════════════════════════════════════
// // SOURCE OF TRUTH MAP
// // ════════════════════════════════════════════════════════════════
// //
// //  ┌─────────────────────────────────┬──────────────────────────────┐
// //  │ Function                        │ Source                       │
// //  ├─────────────────────────────────┼──────────────────────────────┤
// //  │ getAllAttendance (normal)        │ DailyAttendanceSummary ✅    │
// //  │ getAllAttendance (mode=dayDetails│ Attendance (raw) ✅          │
// //  │ getAttendanceSummary            │ DailyAttendanceSummary ✅    │
// //  │ getAttendanceByUser             │ DailyAttendanceSummary ✅    │
// //  │ getAttendanceDayDetails         │ Summary + raw Attendance ✅  │
// //  │ getAdminWeeklyAttendance        │ DailyAttendanceSummary ✅    │
// //  │ getTotalSalaries / Yearly       │ calcPayrollForUser (parallel)│
// //  │ getAdminDevices                 │ User.aggregate pipeline ✅   │
// //  └─────────────────────────────────┴──────────────────────────────┘
// //
// // ════════════════════════════════════════════════════════════════
// // FIXES IN THIS VERSION
// // ════════════════════════════════════════════════════════════════
// //
// //  ✅ FIX 1 — Branch filter يشمل branchesVisited
// //             أيام NON_WORKING/ABSENT/LEAVE كانت branch=null
// //             → $or: [branch, branchesVisited.branch]
// //
// //  ✅ FIX 2 — nonWorkingReason مبعوت للفرونت
// //             الفرونت يعرف HOLIDAY vs WEEKLY_OFF
// //
// //  ✅ FIX 3 — Redis Cache على getAttendanceSummary + getAttendanceByUser
// //             TTL 60s — Invalidate بعد أي write
// //
// // ════════════════════════════════════════════════════════════════

// 'use strict';

// const mongoose = require('mongoose');

// const Attendance             = require('../models/Attendance');
// const Branch                 = require('../models/Branch');
// const User                   = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// const calcPayrollForUser      = require('../helpers/calcPayrollForUser');
// // const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');

// const { recalculateMonthForUser } = require('../helpers/recalculateMonthForUser');

// const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
// const getWeekRange            = require('../helpers/getWeekRange');
// const normalizeDay            = require('../helpers/normalizeDay');
// const scopeGuard              = require('../security/scopeGuard');

// // ✅ Redis Cache
// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');

// // ─── tiny helpers ────────────────────────────────────────────────
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// /** from/to أو period+date → { startDate, endDate } */
// function buildDateRange ({ from, to, period, date } = {}) {
//   let startDate = null;
//   let endDate   = null;

//   if (from || to) {
//     if (from) { startDate = new Date(from); startDate.setHours(0,  0,  0,   0); }
//     if (to)   { endDate   = new Date(to);   endDate.setHours(23, 59, 59, 999); }
//   } else if (period && date) {
//     const ref = new Date(date); ref.setHours(0, 0, 0, 0);
//     if (period === 'week') {
//       const diff = (ref.getDay() + 6) % 7;
//       startDate  = new Date(ref);
//       startDate.setDate(ref.getDate() - diff);
//       startDate.setHours(0, 0, 0, 0);
//       endDate = new Date(startDate);
//       endDate.setDate(startDate.getDate() + 6);
//       endDate.setHours(23, 59, 59, 999);
//     } else if (period === 'month') {
//       startDate = new Date(ref.getFullYear(), ref.getMonth(),     1,  0,  0,  0,   0);
//       endDate   = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
//     }
//   }
//   return { startDate, endDate };
// }

// /** يضيف date range على query.date */
// function applyDateFilter (query, startDate, endDate) {
//   if (!startDate && !endDate) return;
//   query.date = {};
//   if (startDate) query.date.$gte = startDate;
//   if (endDate)   query.date.$lte = endDate;
// }

// // ════════════════════════════════════════════════════════════════
// //  ✅ FIX 1 — Branch Filter Helper
// //  أيام NON_WORKING / ABSENT / LEAVE → branch = null في الـ summary
// //  لأن validWorkingRecords = [] → firstValid = undefined
// //  الحل: نفلتر على branch الـ primary أو branchesVisited
// // ════════════════════════════════════════════════════════════════
// function applyBranchFilter (query, branchId) {
//   if (!branchId || branchId === 'all') return;

//   const oid = new mongoose.Types.ObjectId(branchId);

//   // لو في query.$or موجود مسبقاً، نضيف جواه
//   // لو مفيش، نعمل واحد جديد
//   query.$or = [
//     { branch: oid },
//     { 'branchesVisited.branch': oid }
//   ];
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ALL ATTENDANCE
// //
// //  mode = normal    → DailyAttendanceSummary (1 row / user / day)
// //  mode = dayDetails → Attendance الخام (كل check-in/out)
// // ════════════════════════════════════════════════════════════════
// exports.getAllAttendance = async (req, res) => {
//   try {
//     const isDayDetails = req.query.mode === 'dayDetails';
//     return isDayDetails
//       ? _getAllAttendanceRaw(req, res)
//       : _getAllAttendanceSummary(req, res);
//   } catch (err) {
//     console.error('getAllAttendance error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };

// /* ── mode = normal : DailyAttendanceSummary ─────────────────── */
// async function _getAllAttendanceSummary (req, res) {
//   let { page, limit, branch, branchId, userId, name,
//         status, decisionType, invalidated,
//         from, to, period, date } = req.query;

//   page  = Math.max(Number(page)  || 1,  1);
//   limit = Math.min(Number(limit) || 20, 200);
//   const skip = (page - 1) * limit;

//   const effectiveBranchId = branchId || branch;
//   const query = {};

//   // ── User scope ─────────────────────────────────────────────────
//   const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//   if (scopedUserIds) {
//     if (!scopedUserIds.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: scopedUserIds };
//   }

//   // ── Branch ─────────────────────────────────────────────────────
//   // ✅ FIX 1: يشمل branchesVisited
//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     applyBranchFilter(query, effectiveBranchId);
//   }

//   // ── Single user ────────────────────────────────────────────────
//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   // ── dayStatus ──────────────────────────────────────────────────
//   if (status)
//     query.dayStatus = { $in: status.split(',').map(s => s.trim()).filter(Boolean) };

//   // ── decisionType ───────────────────────────────────────────────
//   if (decisionType)
//     query.decisionType = { $in: decisionType.split(',').map(s => s.trim()).filter(Boolean) };

//   // ── Invalidated ────────────────────────────────────────────────
//   if (invalidated === 'true')  query.allInvalid = true;
//   if (invalidated === 'false') query.allInvalid = { $ne: true };

//   // ── Name search (scope-aware) ──────────────────────────────────
//   if (name) {
//     const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//       .select('_id').lean();
//     if (!nameUsers.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });

//     const nameIds = nameUsers.map(u => String(u._id));
//     const scopeSet = scopedUserIds ? new Set(scopedUserIds.map(String)) : null;
//     const filtered = nameIds.filter(id => !scopeSet || scopeSet.has(id));
//     if (!filtered.length)
//       return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: filtered };
//   }

//   // ── Date range ─────────────────────────────────────────────────
//   const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   applyDateFilter(query, startDate, endDate);

//   // ✅ Promise.all
//   const [summaries, total] = await Promise.all([
//     DailyAttendanceSummary.find(query)
//       .populate('user',   'name email')
//       .populate('branch', 'name')
//       .select('-records -attendancePolicySnapshot')
//       .sort({ date: -1 })
//       .skip(skip)
//       .limit(limit)
//       .lean(),
//     DailyAttendanceSummary.countDocuments(query)
//   ]);

//   return res.json({
//     page, limit, total,
//     pages: Math.ceil(total / limit),
//     data:  summaries
//   });
// }

// /* ── mode = dayDetails : Attendance raw ─────────────────────── */
// async function _getAllAttendanceRaw (req, res) {
//   let { userId, branch, branchId, name, invalidated,
//         from, to, period, date } = req.query;

//   const effectiveBranchId = branchId || branch;
//   const query = { ...req.scopeFilter };

//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!(await scopeGuard.canAccessBranch(req.user, effectiveBranchId)))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     query.branch = effectiveBranchId;
//   }

//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   if (invalidated === 'true')  query.invalidated = true;
//   if (invalidated === 'false') {
//     query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];
//   }

//   if (name) {
//     const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//       .select('_id').lean();
//     if (!nameUsers.length)
//       return res.json({ total: 0, data: [] });
//     query.user = { $in: nameUsers.map(u => u._id) };
//   }

//   const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   const andConditions = [];
//   if (startDate || endDate) {
//     andConditions.push({
//       $or: [
//         { checkInTime: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
//         { checkInTime: { $exists: false }, createdAt: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } }
//       ]
//     });
//   }
//   if (andConditions.length) query.$and = andConditions;

//   const [attendance, total] = await Promise.all([
//     Attendance.find(query)
//       .populate('user',   'name email')
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 })
//       .limit(500)
//       .lean(),
//     Attendance.countDocuments(query)
//   ]);

//   return res.json({ total, data: attendance });
// }


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE SUMMARY  (الجدول الكبير في الداشبورد)
// //  ✅ FIX 1 — Branch filter يشمل branchesVisited
// //  ✅ FIX 2 — nonWorkingReason مبعوت للفرونت
// //  ✅ FIX 3 — Redis Cache TTL 60s
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceSummary = async (req, res) => {
//   try {
//     if (!req.user)
//       return res.status(401).json({ message: 'Unauthorized' });
//     if (!await scopeGuard.canAccessAnyBranch(req.user))
//       return res.status(403).json({ message: 'No branch access' });

//     let { page = 1, limit = 10, branchId, name,
//           status, decisionType, from, to, invalidated } = req.query;
//     page  = Math.max(1,   Number(page));
//     limit = Math.min(100, Number(limit));
//     const skip = (page - 1) * limit;

//     // ✅ FIX 3 — Cache check أول حاجة بعد الـ auth
//     const cacheKey = cacheKeys.attSummary(String(req.user._id), req.query);
//     const cached   = await cache.get(cacheKey);
//     if (cached) {
//       console.log('[Cache] HIT:', cacheKey);
//       return res.json(cached);
//     }

//     const summaryQuery = {};

//     // ── User scope ───────────────────────────────────────────────
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       if (!scopedUserIds.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: scopedUserIds };
//     }

//     // ── Branch ───────────────────────────────────────────────────
//     // ✅ FIX 1: يشمل branchesVisited عشان NON_WORKING/ABSENT/LEAVE
//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       applyBranchFilter(summaryQuery, branchId);
//     }

//     // ── Filters ──────────────────────────────────────────────────
//     if (status)
//       summaryQuery.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType)
//       summaryQuery.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  summaryQuery.allInvalid = true;
//     if (invalidated === 'false') summaryQuery.allInvalid = { $ne: true };

//     // ── Name search ──────────────────────────────────────────────
//     if (name) {
//       const nameUsers = await User.find({ name: { $regex: name, $options: 'i' } })
//         .select('_id branches').lean();
//       const allowed = nameUsers
//         .filter(u => scopeGuard.userWithinScope(req.user, u))
//         .map(u => u._id);
//       if (!allowed.length)
//         return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: allowed };
//     }

//     // ── Date range ───────────────────────────────────────────────
//     const { startDate, endDate } = buildDateRange(req.query);
//     applyDateFilter(summaryQuery, startDate, endDate);

//     // ✅ Promise.all
//     const [summaryRows, total] = await Promise.all([
//       DailyAttendanceSummary.find(summaryQuery)
//         .populate('user',   'name email isDeleted')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(summaryQuery)
//     ]);

//     // ✅ FIX 2 — نبعت nonWorkingReason للفرونت عشان يفرق HOLIDAY vs WEEKLY_OFF
//     const data = summaryRows.map(row => ({
//       ...row,
//       user:             row.user || { _id: null, name: 'Deleted employee', email: '—', isDeleted: true },
//       nonWorkingReason: row.nonWorkingReason || null   // 'HOLIDAY' | 'WEEKLY_OFF' | null
//     }));

//     const result = { data, page, pages: Math.ceil(total / limit), total };

//     // ✅ FIX 3 — Cache set بعد الـ query (TTL 60s)
//     await cache.set(cacheKey, result, 60);
//     console.log('[Cache] SET:', cacheKey);

//     res.json(result);

//   } catch (err) {
//     console.error('getAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE DAY DETAILS  (Modal / Popup تفاصيل اليوم)
// //  ✅ FIX 3 — Redis Cache TTL 30s (بيانات حساسة تتجدد أسرع)
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;

//     if (!userId || !date)
//       return res.status(400).json({ message: 'userId and date are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Not allowed' });

//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     // ✅ FIX 3 — Cache check
//     const cacheKey = cacheKeys.attDayDetails(userId, date);
//     const cached   = await cache.get(cacheKey);
//     if (cached) {
//       console.log('[Cache] HIT day-details:', cacheKey);
//       return res.json(cached);
//     }

//     const dayStart = new Date(date); dayStart.setHours(0,  0,  0,   0);
//     const dayEnd   = new Date(date); dayEnd.setHours(23, 59, 59, 999);

//     const [user, existingSummary, rawRecords] = await Promise.all([
//       User.findById(userId).select('name email branches role').lean(),

//       DailyAttendanceSummary.findOne({
//         user: userId,
//         date: { $gte: dayStart, $lte: dayEnd }
//       }).lean(),

//       Attendance.find({
//         user: userId,
//         $or: [
//           { checkInTime: { $gte: dayStart, $lte: dayEnd } },
//           { checkInTime: { $exists: false }, createdAt: { $gte: dayStart, $lte: dayEnd } }
//         ]
//       })
//       .populate('branch', 'name')
//       .select('branch checkInTime checkOutTime lateMinutes earlyLeaveMinutes invalidated invalidatedBy invalidatedReason notes workMode transitFromBranch transitGapMinutes transitDeductionMinutes createdByAdmin')
//       .sort({ checkInTime: 1 })
//       .lean()
//     ]);

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const summary = existingSummary || await recalculateDayForUser(userId, dayStart);

//     const responseData = {
//       user:    { _id: user._id, name: user.name, email: user.email },
//       date,

//       dayStatus:     summary?.dayStatus     || 'working',
//       decisionType:  summary?.decisionType  || 'NO_DATA',
//       // ✅ FIX 2 — nonWorkingReason للـ modal كمان
//       nonWorkingReason: summary?.nonWorkingReason || null,
//       workMode:      summary?.workMode      || 'ONSITE',
//       invalidated:   summary?.allInvalid    || false,
//       hasConflict:   summary?.hasConflict   || false,
//       payrollLocked: summary?.payrollLocked || false,

//       branch:           summary?.branch           || null,
//       branchesVisited:  summary?.branchesVisited  || [],
//       firstCheckInTime: summary?.firstCheckInTime || null,
//       lastCheckOutTime: summary?.lastCheckOutTime || null,
//       attendanceCount:  summary?.attendanceCount  || 0,

//       totalLateMinutes:             summary?.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       summary?.totalEarlyLeaveMinutes       || 0,
//       earlyArrivalMinutes:          summary?.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         summary?.lateDepartureMinutes         || 0,
//       totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,

//       transits: (summary?.transits || []).map(tr => ({
//         fromBranchName:   tr.fromBranchName,
//         toBranchName:     tr.toBranchName,
//         gapMinutes:       tr.gapMinutes,
//         threshold:        tr.threshold        || 0,
//         deductionMinutes: tr.deductionMinutes || 0,
//         paid:             tr.paid             ?? true,
//         affectsPayroll:   tr.affectsPayroll   ?? true
//       })),

//       adminOverride:   summary?.adminOverride   || null,
//       adminNotes:      summary?.adminNotes      || [],
//       absenceSnapshot: summary?.absenceSnapshot || null,

//       records: rawRecords.map(rec => ({
//         _id:                     rec._id,
//         branch:                  rec.branch ? { _id: rec.branch._id, name: rec.branch.name } : null,
//         checkInTime:             rec.checkInTime,
//         checkOutTime:            rec.checkOutTime,
//         lateMinutes:             rec.lateMinutes              || 0,
//         earlyLeaveMinutes:       rec.earlyLeaveMinutes        || 0,
//         invalidated:             rec.invalidated              || false,
//         invalidatedBy:           rec.invalidatedBy            || null,
//         invalidatedReason:       rec.invalidatedReason        || null,
//         transitFromBranch:       rec.transitFromBranch        || null,
//         transitGapMinutes:       rec.transitGapMinutes        || 0,
//         transitDeductionMinutes: rec.transitDeductionMinutes  || 0,
//         workMode:                rec.workMode                 || 'ONSITE',
//         createdByAdmin:          rec.createdByAdmin           || false,
//         notes:                   rec.notes                    || null
//       })),

//       canEdit: isAdmin
//     };

//     // ✅ FIX 3 — Cache set (TTL 30s — modal بيانات تتجدد أسرع)
//     await cache.set(cacheKey, responseData, 30);

//     return res.json(responseData);

//   } catch (err) {
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ATTENDANCE BY USER  (Profile الموظف)
// //  ✅ FIX 1 — Branch filter يشمل branchesVisited
// //  ✅ FIX 3 — Redis Cache TTL 60s
// // ════════════════════════════════════════════════════════════════
// exports.getAttendanceByUser = async (req, res) => {
//   try {
//     const userId = req.params.id;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     let { page = 1, limit = 20, status, decisionType,
//           invalidated, branchId, from, to, period, date } = req.query;
//     page  = Number(page)  || 1;
//     limit = Number(limit) || 20;
//     const skip = (page - 1) * limit;

//     // ✅ FIX 3 — Cache check
//     const cacheKey = cacheKeys.attByUser(userId, req.query);
//     const cached   = await cache.get(cacheKey);
//     if (cached) {
//       console.log('[Cache] HIT byUser:', cacheKey);
//       return res.json(cached);
//     }

//     const query = { user: userId };

//     if (status)
//       query.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType)
//       query.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  query.allInvalid = true;
//     if (invalidated === 'false') query.allInvalid = { $ne: true };

//     // ✅ FIX 1: يشمل branchesVisited
//     if (branchId && branchId !== 'all') {
//       applyBranchFilter(query, branchId);
//     }

//     const { startDate, endDate } = buildDateRange({ from, to, period, date });
//     applyDateFilter(query, startDate, endDate);

//     const [summaries, total] = await Promise.all([
//       DailyAttendanceSummary.find(query)
//         .populate('user',   'name email')
//         .populate('branch', 'name')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     const result = {
//       page, limit, total,
//       pages: Math.ceil(total / limit),
//       data:  summaries
//     };

//     // ✅ FIX 3 — Cache set
//     await cache.set(cacheKey, result, 60);

//     return res.json(result);

//   } catch (err) {
//     console.error('getAttendanceByUser error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN WEEKLY ATTENDANCE
// //  ► DailyAttendanceSummary فقط
// //  ► Parallel recalculation للأيام الناقصة
// // ════════════════════════════════════════════════════════════════
// exports.getAdminWeeklyAttendance = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, month, week } = req.query;

//     if (!userId || !year || !month || !week)
//       return res.status(400).json({ message: 'userId, year, month and week are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const user = await User.findById(userId)
//       .select('name employmentHistory createdAt employmentEndedAt')
//       .lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     try   { range = getWeekRange(+year, +month, +week); }
//     catch (e) { return res.status(400).json({ message: e.message }); }

//     const today     = new Date(); today.setHours(0, 0, 0, 0);
//     const startDate = new Date(range.start);
//     const endDate   = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         user: { _id: user._id, name: user.name },
//         period: { year: +year, month: +month, week: +week, from: startDate, to: startDate },
//         days: []
//       });
//     }

//     const periods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end:   p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (d) =>
//       periods.some(p => d >= p.start && (!p.end || d <= p.end));

//     const existingSummaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     // ✅ local date string عشان الـ key يطابق الـ loop تحت
//     const _toLocalKey = (val) => {
//       const d = new Date(val);
//       return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
//     };

//     const summaryMap = new Map(
//       existingSummaries.map(s => [_toLocalKey(s.date), s])
//     );

//     const present = [];
//     const toCalc  = [];

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d); day.setHours(0, 0, 0, 0);
//       if (!isInsideEmployment(day)) continue;
//       const key = _toLocalKey(day);
//       summaryMap.has(key)
//         ? present.push(summaryMap.get(key))
//         : toCalc.push(new Date(day));
//     }

//     const recalculated = await Promise.all(
//       toCalc.map(d => recalculateDayForUser(userId, d))
//     );

//     const days = [...present, ...recalculated.filter(Boolean)]
//       .sort((a, b) => new Date(b.date) - new Date(a.date));

//     return res.json({
//       user:   { _id: user._id, name: user.name },
//       period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
//       days
//     });

//   } catch (err) {
//     console.error('getAdminWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET USER MONTHLY REPORT
// // ════════════════════════════════════════════════════════════════
// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const report = await recalculateMonthForUser(userId, Number(year), Number(month));
//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET TOTAL SALARIES
// // ════════════════════════════════════════════════════════════════
// exports.getTotalSalaries = async (req, res) => {
//   try {
//     const { year, month, branchId } = req.query;
//     const y = Number(year);
//     const m = Number(month);

//     if (!y || !m)
//       return res.status(400).json({ message: 'year and month are required' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({
//         period: { year: y, month: m },
//         totalSalaries: 0, branchTotals: {}, employeeDetails: [],
//         summary: { totalEmployees: 0, totalExpectedWorkingDays: 0,
//           totalActualWorkingDays: 0, totalAbsentDays: 0,
//           totalDeductions: 0, totalTransitDeduction: 0 }
//       });
//     }

//     const payrolls = await Promise.all(
//       users.map(u => calcPayrollForUser(u._id, y, m))
//     );

//     let   totalSalaries   = 0;
//     const branchTotals    = {};
//     const employeeDetails = [];

//     users.forEach((user, i) => {
//       const p = payrolls[i];
//       totalSalaries += p.netSalary;

//       employeeDetails.push({
//         employeeId:          user._id,
//         name:                user.name,
//         email:               user.email,
//         baseSalary:          user.salary,
//         expectedWorkingDays: p.expectedWorkingDays,
//         actualWorkingDays:   p.actualWorkingDays,
//         absentDays:          p.payrollUnpaidDays,
//         lateHours:           Math.round((p.details.totalLateMinutes   / 60) * 100) / 100,
//         earlyLeaveHours:     Math.round((p.details.totalEarlyMinutes  / 60) * 100) / 100,
//         transitMinutes:      p.details.totalTransitDeductionMinutes,
//         transitHours:        Math.round((p.details.totalTransitDeductionMinutes / 60) * 100) / 100,
//         deductions: {
//           absence: p.absenceDeduction,
//           late:    p.lateDeduction,
//           early:   p.earlyDeduction,
//           transit: p.transitDeduction,
//           total:   p.totalDeductions
//         },
//         netSalary: p.netSalary,
//         branches:  user.branches.map(b => ({ id: b._id, name: b.name }))
//       });

//       user.branches.forEach(branch => {
//         const bid = String(branch._id);
//         if (!branchTotals[bid])
//           branchTotals[bid] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
//         const share = p.netSalary / user.branches.length;
//         branchTotals[bid].totalSalary   += share;
//         branchTotals[bid].employeeCount += 1 / user.branches.length;
//         branchTotals[bid].employees.push({ name: user.name, share: Math.round(share * 100) / 100 });
//       });
//     });

//     Object.values(branchTotals).forEach(b => {
//       b.totalSalary   = Math.round(b.totalSalary   * 100) / 100;
//       b.employeeCount = Math.round(b.employeeCount);
//     });

//     res.json({
//       period:        { year: y, month: m },
//       totalSalaries: Math.round(totalSalaries * 100) / 100,
//       branchTotals,
//       employeeDetails,
//       summary: {
//         totalEmployees:           users.length,
//         totalExpectedWorkingDays: employeeDetails.reduce((s, e) => s + e.expectedWorkingDays, 0),
//         totalActualWorkingDays:   employeeDetails.reduce((s, e) => s + e.actualWorkingDays,   0),
//         totalAbsentDays:          employeeDetails.reduce((s, e) => s + e.absentDays,          0),
//         totalDeductions:          Math.round(employeeDetails.reduce((s, e) => s + e.deductions.total,           0) * 100) / 100,
//         totalTransitDeduction:    Math.round(employeeDetails.reduce((s, e) => s + (e.deductions.transit || 0), 0) * 100) / 100
//       }
//     });

//   } catch (err) {
//     console.error('getTotalSalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate total salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET YEARLY SALARIES
// // ════════════════════════════════════════════════════════════════
// exports.getYearlySalaries = async (req, res) => {
//   try {
//     const { year, branchId } = req.query;
//     const y = Number(year);

//     if (!y || !Number.isInteger(y))
//       return res.status(400).json({ message: 'Year is required and must be integer' });

//     const usersQuery = { ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({
//         period: { year: y }, totalSalaries: 0,
//         months: [], employeeDetails: [],
//         summary: { totalEmployees: 0 }
//       });
//     }

//     const matrix = await Promise.all(
//       Array.from({ length: 12 }, (_, mi) =>
//         Promise.all(
//           users.map(u => calcPayrollForUser(u._id, y, mi + 1).catch(() => null))
//         )
//       )
//     );

//     let   totalYearSalaries = 0;
//     const monthsSummary     = [];
//     const perUser = new Map(users.map(u => [String(u._id), {
//       employeeId: u._id, name: u.name, email: u.email,
//       baseSalary: Number(u.salary || 0),
//       yearlyNetSalary: 0, yearlyDeductions: 0, yearlyAbsentDays: 0,
//       yearlyLateMinutes: 0, yearlyEarlyMinutes: 0, yearlyTransitMinutes: 0,
//       months: {}
//     }]));

//     for (let mi = 0; mi < 12; mi++) {
//       let monthTotal = 0;
//       users.forEach((user, ui) => {
//         const p = matrix[mi][ui];
//         if (!p) return;
//         const h           = perUser.get(String(user._id));
//         monthTotal        += p.netSalary;
//         totalYearSalaries += p.netSalary;
//         h.yearlyNetSalary     += p.netSalary;
//         h.yearlyDeductions    += p.totalDeductions                        || 0;
//         h.yearlyAbsentDays    += p.payrollUnpaidDays                      || 0;
//         h.yearlyLateMinutes   += p.details?.totalLateMinutes              || 0;
//         h.yearlyEarlyMinutes  += p.details?.totalEarlyMinutes             || 0;
//         h.yearlyTransitMinutes += p.details?.totalTransitDeductionMinutes || 0;
//         h.months[mi + 1] = {
//           netSalary:         p.netSalary,
//           totalDeductions:   p.totalDeductions,
//           unpaidDays:        p.payrollUnpaidDays                      || 0,
//           lateMinutes:       p.details?.totalLateMinutes              || 0,
//           earlyLeaveMinutes: p.details?.totalEarlyMinutes             || 0,
//           transitMinutes:    p.details?.totalTransitDeductionMinutes  || 0
//         };
//       });
//       monthsSummary.push({ month: mi + 1, totalNetSalary: Math.round(monthTotal * 100) / 100 });
//     }

//     const employeeDetails = [...perUser.values()].map(v => ({
//       ...v,
//       yearlyNetSalary:       Math.round(v.yearlyNetSalary         * 100) / 100,
//       yearlyDeductions:      Math.round(v.yearlyDeductions        * 100) / 100,
//       yearlyLateHours:       Math.round((v.yearlyLateMinutes    / 60) * 100) / 100,
//       yearlyEarlyLeaveHours: Math.round((v.yearlyEarlyMinutes   / 60) * 100) / 100,
//       yearlyTransitHours:    Math.round((v.yearlyTransitMinutes / 60) * 100) / 100
//     }));

//     res.json({
//       period:        { year: y },
//       totalSalaries: Math.round(totalYearSalaries * 100) / 100,
//       months:        monthsSummary,
//       employeeDetails,
//       summary:       { totalEmployees: users.length }
//     });

//   } catch (err) {
//     console.error('getYearlySalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate yearly salaries' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  CREATE MANUAL ATTENDANCE
// //  ✅ FIX 3 — Cache invalidate بعد الـ write
// // ════════════════════════════════════════════════════════════════
// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
//   try {
//     const {
//       userId, branchId, date,
//       checkInTime, checkOutTime,
//       invalidated = false, notes = ''
//     } = req.body;

//     if (!userId || !branchId || !date)
//       return res.status(400).json({ message: 'Missing required fields' });

//     const [canBranch, canUser] = await Promise.all([
//       scopeGuard.canAccessBranch(req.user, branchId),
//       scopeGuard.canAccessUser(req.user, userId)
//     ]);
//     if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });
//     if (!canUser)   return res.status(403).json({ message: 'Cannot manage this user' });

//     const inTime  = checkInTime  ? new Date(checkInTime)  : null;
//     const outTime = checkOutTime ? new Date(checkOutTime) : null;

//     if (inTime  && isNaN(inTime.getTime()))  return res.status(400).json({ message: 'Invalid checkInTime' });
//     if (outTime && isNaN(outTime.getTime())) return res.status(400).json({ message: 'Invalid checkOutTime' });

//     let createdAttendance;

//     await session.withTransaction(async () => {
//       const [user, branch] = await Promise.all([
//         User.findById(userId).session(session),
//         Branch.findById(branchId).session(session)
//       ]);
//       if (!user)   throw new Error('User not found');
//       if (!branch) throw new Error('Branch not found');

//       const docs = await Attendance.create(
//         [{ user: userId, branch: branchId, checkInTime: inTime, checkOutTime: outTime,
//            invalidated, notes, createdByAdmin: true }],
//         { session }
//       );
//       createdAttendance = docs[0];
//     });

//     const baseDate = normalizeDay(createdAttendance.checkInTime || date);
//     const summary  = await recalculateDayForUser(userId, baseDate);

//     // ✅ local date string — يطابق الـ frontend (بدون UTC offset)
//     const _ref = new Date(createdAttendance.checkInTime || date);
//     const localDateStr = [
//       _ref.getFullYear(),
//       String(_ref.getMonth() + 1).padStart(2, '0'),
//       String(_ref.getDate()).padStart(2, '0')
//     ].join('-');

//     await Promise.all([
//       cache.delByPattern(cacheKeys.attSummaryPattern(String(req.user._id))),
//       cache.delByPattern(cacheKeys.attByUserPattern(String(userId))),
//       cache.del(cacheKeys.attDayDetails(String(userId), localDateStr))
//     ]);
//     console.log('[Cache] INVALIDATED after createManualAttendance');

//     return res.status(201).json({
//       message:    'Attendance created & day recalculated',
//       attendance: createdAttendance,
//       summary
//     });

//   } catch (err) {
//     console.error('createManualAttendance error:', err);
//     res.status(500).json({ message: 'Failed to create attendance' });
//   } finally {
//     await session.endSession();
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  GET ADMIN DEVICES
// // ════════════════════════════════════════════════════════════════
// exports.getAdminDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1,  1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;
//     const status = req.query.status || 'all';
//     const search = (req.query.search || '').trim();

//     const baseMatch = { ...req.scopeFilter };
//     if (search) {
//       const rx = { $regex: search, $options: 'i' };
//       baseMatch.$or = [{ name: rx }, { email: rx }];
//     }

//     const computedStatus = {
//       $cond: {
//         if:   { $not: ['$device.approved'] },
//         then: 'pending',
//         else: { $cond: { if: '$device.isActive', then: 'approved', else: 'disabled' } }
//       }
//     };

//     const afterUnwindStages = [
//       { $project: {
//         _id: 0, userId: '$_id', userName: '$name', userEmail: '$email', device: '$registeredDevices'
//       }},
//       { $project: {
//         userId: 1, userName: 1, userEmail: 1,
//         deviceId: '$device.deviceId', userAgent: '$device.userAgent',
//         approved: '$device.approved', isActive: '$device.isActive',
//         registeredAt: '$device.registeredAt', lastUsed: '$device.lastUsed',
//         status: computedStatus
//       }},
//       ...(status !== 'all' ? [{ $match: { status } }] : [])
//     ];

//     const [dataResult, statsResult] = await Promise.all([
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmptyArrays: false } },
//         ...afterUnwindStages,
//         { $sort: { registeredAt: -1 } },
//         { $facet: {
//           data:       [{ $skip: skip }, { $limit: limit }],
//           totalCount: [{ $count: 'count' }]
//         }}
//       ]),
//       User.aggregate([
//         { $match: baseMatch },
//         { $unwind: { path: '$registeredDevices', preserveNullAndEmptyArrays: false } },
//         { $addFields: {
//           computedStatus: {
//             $cond: {
//               if:   { $not: ['$registeredDevices.approved'] },
//               then: 'pending',
//               else: { $cond: { if: '$registeredDevices.isActive', then: 'approved', else: 'disabled' } }
//             }
//           }
//         }},
//         { $group: {
//           _id: null,
//           total:    { $sum: 1 },
//           pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
//           approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
//           disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } }
//         }}
//       ])
//     ]);

//     const devices = dataResult[0]?.data                   || [];
//     const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
//     const stats   = statsResult[0]
//       ? { total: statsResult[0].total, pending: statsResult[0].pending,
//           approved: statsResult[0].approved, disabled: statsResult[0].disabled }
//       : { total: 0, pending: 0, approved: 0, disabled: 0 };

//     res.json({
//       data:       devices,
//       pagination: { total, page, limit, pages: Math.ceil(total / limit) },
//       stats
//     });

//   } catch (err) {
//     console.error('getAdminDevices error:', err);
//     res.status(500).json({ message: 'Failed to load devices' });
//   }
// };


// // ════════════════════════════════════════════════════════════════
// //  SELF — employee views own data
// // ════════════════════════════════════════════════════════════════
// exports.getSelfAttendanceSummary = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceSummary(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

// exports.getSelfDayDetails = async (req, res) => {
//   try {
//     req.query.userId = String(req.user._id);
//     return exports.getAttendanceDayDetails(req, res);
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// };

//---------------------------------------------------------------------





// controllers/adminController.js
// ════════════════════════════════════════════════════════════════
// SOURCE OF TRUTH MAP
// ════════════════════════════════════════════════════════════════
//
//  ┌─────────────────────────────────┬──────────────────────────────┐
//  │ Function                        │ Source                       │
//  ├─────────────────────────────────┼──────────────────────────────┤
//  │ getAllAttendance (normal)        │ DailyAttendanceSummary ✅    │
//  │ getAllAttendance (mode=dayDetails│ Attendance (raw) ✅          │
//  │ getAttendanceSummary            │ DailyAttendanceSummary ✅    │
//  │ getAttendanceByUser             │ DailyAttendanceSummary ✅    │
//  │ getAttendanceDayDetails         │ Summary + raw Attendance ✅  │
//  │ getAdminWeeklyAttendance        │ DailyAttendanceSummary ✅    │
//  │ getTotalSalaries / Yearly       │ calcPayrollForUser (parallel)│
//  │ getAdminDevices                 │ User.aggregate pipeline ✅   │
//  └─────────────────────────────────┴──────────────────────────────┘
//
// ════════════════════════════════════════════════════════════════
// FIXES IN THIS VERSION
// ════════════════════════════════════════════════════════════════
//
//  ✅ FIX 1 — Branch filter يشمل branchesVisited
//             أيام NON_WORKING/ABSENT/LEAVE كانت branch=null
//             → $or: [branch, branchesVisited.branch]
//
//  ✅ FIX 2 — nonWorkingReason مبعوت للفرونت
//             الفرونت يعرف HOLIDAY vs WEEKLY_OFF
//
//  ✅ FIX 3 — Redis Cache على getAttendanceSummary + getAttendanceByUser
//             TTL 60s — Invalidate بعد أي write
//
// ════════════════════════════════════════════════════════════════












































// /* ============================================================
//    controllers/reportsController.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const mongoose               = require('mongoose');
// const Attendance             = require('../models/Attendance');
// const Branch                 = require('../models/Branch');
// const User                   = require('../models/User');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const Device = require('../models/Device');

// const calcPayrollForUser      = require('../helpers/calcPayrollForUser');
// const { recalculateMonthForUser } = require('../helpers/recalculateMonthForUser');
// const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
// const getWeekRange            = require('../helpers/getWeekRange');
// const { normalizeDay, resolveTimezone,getDayBoundaries } = require('../helpers/normalizeDay');
// const { buildDateRange } = require('../helpers/buildDateRange');

// const scopeGuard              = require('../security/scopeGuard');

// const cache     = require('../services/cacheService');
// const cacheKeys = require('../services/cacheKeys');

// // ─── tiny helpers ────────────────────────────────────────────────
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);



// function applyDateFilter(query, startDate, endDate) {
//   if (!startDate && !endDate) return;
//   query.date = {};
//   if (startDate) query.date.$gte = startDate;
//   if (endDate)   query.date.$lte = endDate;
// }

// function applyBranchFilter(query, branchId) {
//   if (!branchId || branchId === 'all') return;
//   const oid  = new mongoose.Types.ObjectId(branchId);
//   query.$or  = [{ branch: oid }, { 'branchesVisited.branch': oid }];
// }


// /* ============================================================
//    GET ALL ATTENDANCE
// ============================================================ */
// exports.getAllAttendance = async (req, res) => {
//   try {
//     const isDayDetails = req.query.mode === 'dayDetails';
//     return isDayDetails
//       ? _getAllAttendanceRaw(req, res)
//       : _getAllAttendanceSummary(req, res);
//   } catch (err) {
//     console.error('getAllAttendance error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };

// async function _getAllAttendanceSummary(req, res) {
//   let { page, limit, branch, branchId, userId, name,
//         status, decisionType, invalidated, from, to, period, date } = req.query;

//   page  = Math.max(Number(page)  || 1,  1);
//   limit = Math.min(Number(limit) || 20, 200);
//   const skip = (page - 1) * limit;
//   const effectiveBranchId = branchId || branch;

//   // ✅ tenantId في الـ query
//   const query = { tenantId: req.tenantId };

//   const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//   if (scopedUserIds) {
//     if (!scopedUserIds.length) return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: scopedUserIds };
//   }

//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!await scopeGuard.canAccessBranch(req.user, effectiveBranchId))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     applyBranchFilter(query, effectiveBranchId);
//   }

//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   if (status)       query.dayStatus    = { $in: status.split(',').map(s => s.trim()).filter(Boolean) };
//   if (decisionType) query.decisionType = { $in: decisionType.split(',').map(s => s.trim()).filter(Boolean) };
//   if (invalidated === 'true')  query.allInvalid = true;
//   if (invalidated === 'false') query.allInvalid = { $ne: true };

//   if (name) {
//     // ✅ tenantId في الـ User.find
//     const nameUsers = await User.find({ tenantId: req.tenantId, name: { $regex: name, $options: 'i' } }).select('_id').lean();
//     if (!nameUsers.length) return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     const nameIds  = nameUsers.map(u => String(u._id));
//     const scopeSet = scopedUserIds ? new Set(scopedUserIds.map(String)) : null;
//     const filtered = nameIds.filter(id => !scopeSet || scopeSet.has(id));
//     if (!filtered.length) return res.json({ page, limit, total: 0, pages: 0, data: [] });
//     query.user = { $in: filtered };
//   }
// //
//   let tz = req.tenantTimezone;

// // if (userId) {
// //   const user = await User.findById(userId).select('branches').lean();

// //   if (user?.branches?.length) {
// //     const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //     tz = resolveTimezone(branch, req.tenant);
// //   }
// // }
//   // const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   const { startDate, endDate } = buildDateRange(
//   { from, to, period, date },
//   tz
// );
//   applyDateFilter(query, startDate, endDate);

//   const [summaries, total] = await Promise.all([
//     DailyAttendanceSummary.find(query)
//       .populate('user', 'name email').populate('branch', 'name timezone')
//       .select('-records -attendancePolicySnapshot')
//       .sort({ date: -1 }).skip(skip).limit(limit).lean(),
//     DailyAttendanceSummary.countDocuments(query),
//   ]);

//   return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: summaries });
// }

// async function _getAllAttendanceRaw(req, res) {
//   let { userId, branch, branchId, name, invalidated, from, to, period, date } = req.query;
//   const effectiveBranchId = branchId || branch;

//   // ✅ tenantId في الـ query
//   const query = { tenantId: req.tenantId, ...req.scopeFilter };

//   if (effectiveBranchId && effectiveBranchId !== 'all') {
//     if (!await scopeGuard.canAccessBranch(req.user, effectiveBranchId))
//       return res.status(403).json({ message: 'Branch outside your scope' });
//     query.branch = effectiveBranchId;
//   }

//   if (userId) {
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });
//     query.user = userId;
//   }

//   if (invalidated === 'true')  query.invalidated = true;
//   if (invalidated === 'false') query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

//   if (name) {
//     // ✅ tenantId في الـ User.find
//     const nameUsers = await User.find({ tenantId: req.tenantId, name: { $regex: name, $options: 'i' } }).select('_id').lean();
//     if (!nameUsers.length) return res.json({ total: 0, data: [] });
//     query.user = { $in: nameUsers.map(u => u._id) };
//   }
// //
//   let tz = req.tenantTimezone;

// // if (userId) {
// //   const user = await User.findById(userId).select('branches').lean();

// //   if (user?.branches?.length) {
// //     const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //     tz = resolveTimezone(branch, req.tenant);
// //   }
// // }

//   // const { startDate, endDate } = buildDateRange({ from, to, period, date });
//   const { startDate, endDate } = buildDateRange(
//   { from, to, period, date },
//   tz
// );
//   const andConditions = [];
//   if (startDate || endDate) {
//     andConditions.push({ $or: [
//       { checkInTime: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
//       { checkInTime: { $exists: false }, createdAt: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
//     ]});
//   }
//   if (andConditions.length) query.$and = andConditions;

//   const [attendance, total] = await Promise.all([
//     Attendance.find(query).populate('user', 'name email').populate('branch', 'name timezone').sort({ checkInTime: -1 }).limit(500).lean(),
//     Attendance.countDocuments(query),
//   ]);

//   return res.json({ total, data: attendance });
// }


// /* ============================================================
//    GET ATTENDANCE SUMMARY
// ============================================================ */
// exports.getAttendanceSummary = async (req, res) => {
//   try {
//     if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
//     if (!await scopeGuard.canAccessAnyBranch(req.user)) return res.status(403).json({ message: 'No branch access' });

//     let { page = 1, limit = 10, branchId, name, status, decisionType, from, to,period, date,invalidated } = req.query;
//     page  = Math.max(1,   Number(page));
//     limit = Math.min(100, Number(limit));
//     const skip = (page - 1) * limit;

//     const cacheKey = cacheKeys.attSummary(String(req.user._id), req.query, req.tenantId);
//     const cached   = await cache.get(cacheKey);
//     if (cached) { console.log('[Cache] HIT:', cacheKey); return res.json(cached); }

//     // ✅ tenantId في الـ query
//     const summaryQuery = { tenantId: req.tenantId };

//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) {
//       if (!scopedUserIds.length) return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: scopedUserIds };
//     }

//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId))
//         return res.status(403).json({ message: 'Branch outside your scope' });
//       applyBranchFilter(summaryQuery, branchId);
//     }

//     if (status)       summaryQuery.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType) summaryQuery.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  summaryQuery.allInvalid = true;
//     if (invalidated === 'false') summaryQuery.allInvalid = { $ne: true };

//     if (name) {
//       // ✅ tenantId في الـ User.find
//       const nameUsers = await User.find({ tenantId: req.tenantId, name: { $regex: name, $options: 'i' } }).select('_id branches').lean();
//       const allowed   = nameUsers.filter(u => scopeGuard.userWithinScope(req.user, u)).map(u => u._id);
//       if (!allowed.length) return res.json({ data: [], page, pages: 0, total: 0 });
//       summaryQuery.user = { $in: allowed };
//     }

//     let tz = req.tenantTimezone;

// if (req.query.userId) {
//   const user = await User.findById(req.query.userId).select('branches').lean();

//   // if (user?.branches?.length) {
//   //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
//   //   tz = resolveTimezone(branch, req.tenant);
//   // }
// }
//     // const { startDate, endDate } = buildDateRange(req.query, req.tenantTimezone);
//     const { startDate, endDate } = buildDateRange(
//   { from, to, period, date },
// tz);
//     applyDateFilter(summaryQuery, startDate, endDate);

//     const [summaryRows, total] = await Promise.all([
//       DailyAttendanceSummary.find(summaryQuery)
//         .populate('user', 'name email isDeleted').populate('branch', 'name timezone')
//         .select('-records -attendancePolicySnapshot')
//         .sort({ date: -1 }).skip(skip).limit(limit).lean(),
//       DailyAttendanceSummary.countDocuments(summaryQuery),
//     ]);

//     const data = summaryRows.map(row => ({
//       ...row,
//       user:             row.user || { _id: null, name: 'Deleted employee', email: '—', isDeleted: true },
//       nonWorkingReason: row.nonWorkingReason || null,
//     }));

//     const result = { data, page, pages: Math.ceil(total / limit), total };
//     await cache.set(cacheKey, result, 60);
//     console.log('[Cache] SET:', cacheKey);

//     res.json(result);

//   } catch (err) {
//     console.error('getAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// /* ============================================================
//    GET ATTENDANCE DAY DETAILS
// ============================================================ */
// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;
//     if (!userId || !date) return res.status(400).json({ message: 'userId and date are required' });
//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);
//     if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Not allowed' });
//     if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const cacheKey = cacheKeys.attDayDetails(userId, date, req.tenantId);
//     const cached   = await cache.get(cacheKey);
//     if (cached) { console.log('[Cache] HIT day-details:', cacheKey); return res.json(cached); }

//     // const dayStart = new Date(date); dayStart.setHours(0,  0,  0,   0);
//     // const dayEnd   = new Date(date); dayEnd.setHours(23, 59, 59, 999);

// //const tz = req.tenantTimezone;

// const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).select('name email branches role').lean();

//  let tz = req.tenantTimezone;


// if (rawRecords.length && rawRecords[0].branch?.timezone) {
//   tz = rawRecords[0].branch.timezone;
// }

// // if (user?.branches?.length) {
// //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //   tz = resolveTimezone(branch, req.tenant);
// // }

// const { summaryDate, queryStart, queryEnd } = getDayBoundaries((date), tz);

// const dayStart = summaryDate;

// // const dayStart = normalizeDay(new Date(date), tz);

// const dayEnd = new Date(dayStart);
// dayEnd.setUTCHours(23, 59, 59, 999);

// // const { queryStart, queryEnd } = getDayBoundaries(new Date(date), tz);


//     const [
//       //user,
//        existingSummary, rawRecords] = await Promise.all([
//       // ✅ tenantId في الـ User query
//       // User.findOne({ _id: userId, tenantId: req.tenantId }).select('name email branches role').lean(),

//       // ✅ tenantId في الـ DailyAttendanceSummary query
//       DailyAttendanceSummary.findOne({ tenantId: req.tenantId,
//          user: userId,
        
//         //date: { $gte: dayStart, $lte: dayEnd }
//       date: dayStart
      
//       }).lean(),

//       // ✅ tenantId في الـ Attendance query
//       Attendance.find({
//         tenantId: req.tenantId,
//         user:     userId,
//         $or: [
//           {
            
//            // checkInTime: { $gte: dayStart, $lte: dayEnd } 
//           checkInTime: { $gte: queryStart, $lt: queryEnd },
//           },


//           { checkInTime: { $exists: false }, createdAt: { $gte: dayStart, $lte: dayEnd } },
//         ],
//       }).populate('branch', 'name timezone')
//         .select('branch checkInTime checkOutTime lateMinutes earlyLeaveMinutes invalidated invalidatedBy invalidatedReason notes workMode transitFromBranch transitGapMinutes transitDeductionMinutes createdByAdmin')
//         .sort({ checkInTime: 1 }).lean(),
//     ]);

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // ✅ tenantId ممرر لـ recalculateDayForUser
//     const summary = existingSummary || await recalculateDayForUser(userId, req.tenantId, dayStart,tz);

//     const responseData = {
//       user: { _id: user._id, name: user.name, email: user.email },
//       date,
//       dayStatus:        summary?.dayStatus        || 'working',
//       decisionType:     summary?.decisionType     || 'NO_DATA',
//       nonWorkingReason: summary?.nonWorkingReason || null,
//       workMode:         summary?.workMode         || 'ONSITE',
//       invalidated:      summary?.allInvalid       || false,
//       hasConflict:      summary?.hasConflict      || false,
//       payrollLocked:    summary?.payrollLocked     || false,
//       branch:           summary?.branch           || null,
//       branchesVisited:  summary?.branchesVisited  || [],
//       firstCheckInTime: summary?.firstCheckInTime || null,
//       lastCheckOutTime: summary?.lastCheckOutTime || null,
//       attendanceCount:  summary?.attendanceCount  || 0,
//       totalLateMinutes:             summary?.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       summary?.totalEarlyLeaveMinutes       || 0,
//       earlyArrivalMinutes:          summary?.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         summary?.lateDepartureMinutes         || 0,
//       totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,
//       transits: (summary?.transits || []).map(tr => ({
//         fromBranchName:   tr.fromBranchName,   toBranchName:     tr.toBranchName,
//         gapMinutes:       tr.gapMinutes,        threshold:        tr.threshold        || 0,
//         deductionMinutes: tr.deductionMinutes || 0, paid:          tr.paid             ?? true,
//         affectsPayroll:   tr.affectsPayroll   ?? true,
//       })),
//       adminOverride:   summary?.adminOverride   || null,
//       adminNotes:      summary?.adminNotes      || [],
//       absenceSnapshot: summary?.absenceSnapshot || null,
//       records: rawRecords.map(rec => ({
//         _id: rec._id,
//         branch: rec.branch ? { _id: rec.branch._id, name: rec.branch.name ,
//       timezone: rec.branch.timezone
//         } : null,
//         checkInTime: rec.checkInTime, checkOutTime: rec.checkOutTime,
//         lateMinutes: rec.lateMinutes || 0, earlyLeaveMinutes: rec.earlyLeaveMinutes || 0,
//         invalidated: rec.invalidated || false, invalidatedBy: rec.invalidatedBy || null,
//         invalidatedReason: rec.invalidatedReason || null,
//         transitFromBranch: rec.transitFromBranch || null, transitGapMinutes: rec.transitGapMinutes || 0,
//         transitDeductionMinutes: rec.transitDeductionMinutes || 0,
//         workMode: rec.workMode || 'ONSITE', createdByAdmin: rec.createdByAdmin || false, notes: rec.notes || null,
//       })),
//       canEdit: isAdmin,
//     };

//     await cache.set(cacheKey, responseData, 30);
//     return res.json(responseData);

//   } catch (err) {
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// /* ============================================================
//    GET ATTENDANCE BY USER
// ============================================================ */
// exports.getAttendanceByUser = async (req, res) => {
//   try {
//     const userId = req.params.id;
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     let { page = 1, limit = 20, status, decisionType, invalidated, branchId, from, to, period, date } = req.query;
//     page = Number(page) || 1; limit = Number(limit) || 20;
//     const skip = (page - 1) * limit;

//     const cacheKey = cacheKeys.attByUser(userId, req.query, req.tenantId);
//     const cached   = await cache.get(cacheKey);
//     if (cached) { console.log('[Cache] HIT byUser:', cacheKey); return res.json(cached); }

//     // ✅ tenantId في الـ query
//     const query = { tenantId: req.tenantId, user: userId };
//     if (status)       query.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
//     if (decisionType) query.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
//     if (invalidated === 'true')  query.allInvalid = true;
//     if (invalidated === 'false') query.allInvalid = { $ne: true };
//     if (branchId && branchId !== 'all') applyBranchFilter(query, branchId);

//     let tz = req.tenantTimezone;

// const user = await User.findById(userId).select('branches').lean();

// // if (user?.branches?.length) {
// //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //   tz = resolveTimezone(branch, req.tenant);
// // }

//     // const { startDate, endDate } = buildDateRange({ from, to, period, date });
//     const { startDate, endDate } = buildDateRange(
//   { from, to, period, date },
//   tz
// );

//     applyDateFilter(query, startDate, endDate);

//     const [summaries, total] = await Promise.all([
//       DailyAttendanceSummary.find(query).populate('user', 'name email').populate('branch', 'name timezone')
//         .select('-records -attendancePolicySnapshot').sort({ date: -1 }).skip(skip).limit(limit).lean(),
//       DailyAttendanceSummary.countDocuments(query),
//     ]);

//     const result = { page, limit, total, pages: Math.ceil(total / limit), data: summaries };
//     await cache.set(cacheKey, result, 60);
//     return res.json(result);

//   } catch (err) {
//     console.error('getAttendanceByUser error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance' });
//   }
// };


// /* ============================================================
//    GET ADMIN WEEKLY ATTENDANCE
// ============================================================ */
// exports.getAdminWeeklyAttendance = async (req, res) => {
//   try {
//     const { userId }          = req.params;
//     const { year, month, week } = req.query;

//     if (!userId || !year || !month || !week)
//       return res.status(400).json({ message: 'userId, year, month and week are required' });
//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     // ✅ tenantId في الـ User query
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('name employmentHistory createdAt employmentEndedAt').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     let tz = req.tenantTimezone;

//     try   { range = getWeekRange(+year, +month, +week,tz); }
//     catch (e) { return res.status(400).json({ message: e.message }); }

//     // const today     = new Date(); today.setHours(0, 0, 0, 0);

// // if (user?.branches?.length) {
// //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //   tz = resolveTimezone(branch, req.tenant);
// // }

//    // const tz = req.tenantTimezone;

// //const today = normalizeDay(new Date(), tz);

//     // const startDate = new Date(range.start);
//     // const endDate   = new Date(range.end > today ? today : range.end);


// //const startDate = normalizeDay(range.start, tz);
// const { summaryDate: today } = getDayBoundaries(new Date(), tz);
// const { summaryDate: startDate } = getDayBoundaries(range.start, tz);



// const rawEnd = range.end > today ? today : range.end;
// // const endDate = new Date(normalizeDay(rawEnd, tz));
// // endDate.setUTCHours(23, 59, 59, 999);


// const { summaryDate: endDateBase } = getDayBoundaries(rawEnd, tz);

// const endDate = new Date(endDateBase);
// endDate.setUTCMilliseconds(-1);

//     if (startDate > today)
//       return res.json({ user: { _id: user._id, name: user.name }, period: { year: +year, month: +month, week: +week, from: startDate, to: startDate }, days: [] });

//     const periods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({ start: new Date(p.startDate), end: p.endDate ? new Date(p.endDate) : null }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (d) => periods.some(p => d >= p.start && (!p.end || d <= p.end));

//     // ✅ tenantId في الـ DailyAttendanceSummary query
//     const existingSummaries = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId, user: userId, date: { $gte: startDate, $lte: endDate },
//     }).lean();

//     // const _toLocalKey = (val) => {
//     //   const d = new Date(val);
//     //   return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
//     // };

//  const _toLocalKey = (val) => {
//   return normalizeDay(val, tz).toISOString().slice(0, 10);
// };

//     const summaryMap = new Map(existingSummaries.map(s => [_toLocalKey(s.date), s]));
//     const present = [], toCalc = [];

// for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
//       // const day = new Date(d); day.setHours(0, 0, 0, 0);


//       // const tz = req.tenantTimezone;

// //const day = normalizeDay(d, tz);
// const { summaryDate: day } = getDayBoundaries(d, tz);

//       if (!isInsideEmployment(day)) continue;
//       const key = _toLocalKey(day);
//       summaryMap.has(key) ? present.push(summaryMap.get(key)) : toCalc.push(new Date(day));
//     }

//     // ✅ tenantId ممرر لـ recalculateDayForUser
//     const recalculated = await Promise.all(toCalc.map(d => recalculateDayForUser(userId, req.tenantId, d,tz)));
//     const days = [...present, ...recalculated.filter(Boolean)].sort((a, b) => new Date(b.date) - new Date(a.date));

//     return res.json({ user: { _id: user._id, name: user.name }, period: { year: +year, month: +month, week: +week, from: startDate, to: endDate }, days });

//   } catch (err) {
//     console.error('getAdminWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// /* ============================================================
//    GET USER MONTHLY REPORT
//    لموظف واحد فقط
// لشهر كامل
// في جدول الحضور في بروفايل الموظف
// ============================================================ */

// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const y = Number(year);
//     const m = Number(month);

//     /* =========================
//        🔑 Cache First
//     ========================= */
//     const cacheKey = `user:monthly:${req.tenantId}:${userId}:${y}:${m}`;
//     const cached = await cache.get(cacheKey);

//     if (cached) {
//       console.log('[Cache] HIT monthly-report:', cacheKey);
//       return res.json(cached);
//     }

//     /* =========================
//        📅 Date Range
//     ========================= */
//     // const startDate = new Date(y, m - 1, 1);
//     // const endDate   = new Date(y, m, 0, 23, 59, 59, 999);

//     let tz = req.tenantTimezone;

// const user = await User.findById(userId).select('branches').lean();

// // if (user?.branches?.length) {
// //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //   tz = resolveTimezone(branch, req.tenant);
// // }

//    // const tz = req.tenantTimezone;

// //const startDate = normalizeDay(new Date(y, m - 1, 1), tz);

// //const endDate = new Date(startDate);

// // const startDate  = new Date(Date.UTC(y, m - 1, 1));
// // const endDate    = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));


// // const startDate = normalizeDay(new Date(Date.UTC(y, m - 1, 1)), tz);

// const { summaryDate: startDate } = getDayBoundaries(
//   new Date(Date.UTC(y, m - 1, 1)),
//   tz
// );

// const { queryEnd } = getDayBoundaries(
//   new Date(Date.UTC(y, m, 0)),
//   tz
// );

// // نخلي endDate = آخر يوم فعلي (UTC midnight)
// // const endDate = new Date(queryEnd.getTime() - 1);

// // endDate.setUTCMonth(startDate.getUTCMonth() + 1);
// // endDate.setUTCDate(0);

// const endDate = new Date(startDate);
// endDate.setUTCMonth(endDate.getUTCMonth() + 1);
// endDate.setUTCMilliseconds(-1);

// //endDate.setUTCHours(23, 59, 59, 999);






//     /* =========================
//        📊 Try DB First (FAST)
//     ========================= */
//     const days = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     let report;

//    // const daysInMonth = new Date(y, m, 0).getDate();

// const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

//     /* =========================
//        🧠 If complete → build report
//     ========================= */
//     if (days.length >= daysInMonth) {

//       const totals = {
//         workingDays: 0,
//         absentDays: 0,
//         paidLeaveDays: 0,
//         unpaidLeaveDays: 0,
//         totalLateMinutes: 0,
//         totalEarlyLeaveMinutes: 0,
//         totalTransitDeductionMinutes: 0,
//         invalidDays: 0
//       };

//       days.forEach(d => {
//         if (d.dayStatus === 'working') totals.workingDays++;
//         if (d.dayStatus === 'absent') totals.absentDays++;
//         if (d.dayStatus === 'leave_paid') totals.paidLeaveDays++;
//         if (d.dayStatus === 'leave_unpaid') totals.unpaidLeaveDays++;
//         if (d.allInvalid) totals.invalidDays++;

//         totals.totalLateMinutes += d.totalLateMinutes || 0;
//         totals.totalEarlyLeaveMinutes += d.totalEarlyLeaveMinutes || 0;
//         totals.totalTransitDeductionMinutes += d.totalTransitDeductionMinutes || 0;
//       });

//       report = {
//         userId,
//         year: y,
//         month: m,
//         days,
//         totals,
//         salary: null // 👈 ممكن تضيفي حساب salary هنا أو تسيبيه service تاني
//       };

//     } else {
//       /* =========================
//          🧨 Fallback → Recalculate
//       ========================= */
//       console.log('[Recalculate] Monthly report');

//       report = await recalculateMonthForUser(userId, y, m, {
//         tenantId: req.tenantId
//       });
//     }

//     /* =========================
//        💾 Cache Result
//     ========================= */
//     await cache.set(cacheKey, { report }, 60); // 1 دقيقة

//     console.log('[Cache] SET monthly-report:', cacheKey);

//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };

// /* ============================================================
//    GET TOTAL SALARIES
// ============================================================ */
// exports.getTotalSalaries = async (req, res) => {
//   try {
//     const { year, month, branchId } = req.query;
//     const y = Number(year), m = Number(month);
//     if (!y || !m) return res.status(400).json({ message: 'year and month are required' });

//     // ✅ tenantId في الـ User query
//     const usersQuery = { tenantId: req.tenantId, ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) {
//       return res.json({ period: { year: y, month: m }, totalSalaries: 0, branchTotals: {}, employeeDetails: [], summary: { totalEmployees: 0, totalExpectedWorkingDays: 0, totalActualWorkingDays: 0, totalAbsentDays: 0, totalDeductions: 0, totalTransitDeduction: 0 } });
//     }

//     // ✅ tenantId ممرر لـ calcPayrollForUser
//     const payrolls = await Promise.all(users.map(u => calcPayrollForUser(u._id, req.tenantId, y, m)));

//     let totalSalaries = 0;
//     const branchTotals = {}, employeeDetails = [];

//     users.forEach((user, i) => {
//       const p = payrolls[i];
//       totalSalaries += p.netSalary;
//       employeeDetails.push({
//         employeeId: user._id, name: user.name, email: user.email, baseSalary: user.salary,
//         expectedWorkingDays: p.expectedWorkingDays, actualWorkingDays: p.actualWorkingDays,
//         absentDays: p.payrollUnpaidDays,
//         lateHours:       Math.round((p.details.totalLateMinutes              / 60) * 100) / 100,
//         earlyLeaveHours: Math.round((p.details.totalEarlyMinutes             / 60) * 100) / 100,
//         transitMinutes:  p.details.totalTransitDeductionMinutes,
//         transitHours:    Math.round((p.details.totalTransitDeductionMinutes  / 60) * 100) / 100,
//         deductions:      { absence: p.absenceDeduction, late: p.lateDeduction, early: p.earlyDeduction, transit: p.transitDeduction, total: p.totalDeductions },
//         netSalary: p.netSalary,
//         branches:  user.branches.map(b => ({ id: b._id, name: b.name })),
//       });
//       user.branches.forEach(branch => {
//         const bid = String(branch._id);
//         if (!branchTotals[bid]) branchTotals[bid] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
//         const share = p.netSalary / user.branches.length;
//         branchTotals[bid].totalSalary   += share;
//         branchTotals[bid].employeeCount += 1 / user.branches.length;
//         branchTotals[bid].employees.push({ name: user.name, share: Math.round(share * 100) / 100 });
//       });
//     });

//     Object.values(branchTotals).forEach(b => { b.totalSalary = Math.round(b.totalSalary * 100) / 100; b.employeeCount = Math.round(b.employeeCount); });

//     res.json({ period: { year: y, month: m }, totalSalaries: Math.round(totalSalaries * 100) / 100, branchTotals, employeeDetails, summary: { totalEmployees: users.length, totalExpectedWorkingDays: employeeDetails.reduce((s,e) => s+e.expectedWorkingDays,0), totalActualWorkingDays: employeeDetails.reduce((s,e) => s+e.actualWorkingDays,0), totalAbsentDays: employeeDetails.reduce((s,e) => s+e.absentDays,0), totalDeductions: Math.round(employeeDetails.reduce((s,e) => s+e.deductions.total,0)*100)/100, totalTransitDeduction: Math.round(employeeDetails.reduce((s,e) => s+(e.deductions.transit||0),0)*100)/100 } });

//   } catch (err) {
//     console.error('getTotalSalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate total salaries' });
//   }
// };


// /* ============================================================
//    GET YEARLY SALARIES
// ============================================================ */
// exports.getYearlySalaries = async (req, res) => {
//   try {
//     const { year, branchId } = req.query;
//     const y = Number(year);
//     if (!y || !Number.isInteger(y)) return res.status(400).json({ message: 'Year is required and must be integer' });

//     // ✅ tenantId في الـ User query
//     const usersQuery = { tenantId: req.tenantId, ...req.scopeFilter };
//     if (branchId) usersQuery.branches = branchId;

//     const users = await User.find(usersQuery).populate('branches').lean();
//     if (!users.length) return res.json({ period: { year: y }, totalSalaries: 0, months: [], employeeDetails: [], summary: { totalEmployees: 0 } });

//     // ✅ tenantId ممرر لـ calcPayrollForUser
//     const matrix = await Promise.all(
//       Array.from({ length: 12 }, (_, mi) =>
//         Promise.all(users.map(u => calcPayrollForUser(u._id, req.tenantId, y, mi + 1).catch(() => null)))
//       )
//     );

//     let totalYearSalaries = 0;
//     const monthsSummary   = [];
//     const perUser = new Map(users.map(u => [String(u._id), { employeeId: u._id, name: u.name, email: u.email, baseSalary: Number(u.salary||0), yearlyNetSalary: 0, yearlyDeductions: 0, yearlyAbsentDays: 0, yearlyLateMinutes: 0, yearlyEarlyMinutes: 0, yearlyTransitMinutes: 0, months: {} }]));

//     for (let mi = 0; mi < 12; mi++) {
//       let monthTotal = 0;
//       users.forEach((user, ui) => {
//         const p = matrix[mi][ui]; if (!p) return;
//         const h = perUser.get(String(user._id));
//         monthTotal += p.netSalary; totalYearSalaries += p.netSalary;
//         h.yearlyNetSalary      += p.netSalary;
//         h.yearlyDeductions     += p.totalDeductions                        || 0;
//         h.yearlyAbsentDays     += p.payrollUnpaidDays                      || 0;
//         h.yearlyLateMinutes    += p.details?.totalLateMinutes              || 0;
//         h.yearlyEarlyMinutes   += p.details?.totalEarlyMinutes             || 0;
//         h.yearlyTransitMinutes += p.details?.totalTransitDeductionMinutes  || 0;
//         h.months[mi+1] = { netSalary: p.netSalary, totalDeductions: p.totalDeductions, unpaidDays: p.payrollUnpaidDays||0, lateMinutes: p.details?.totalLateMinutes||0, earlyLeaveMinutes: p.details?.totalEarlyMinutes||0, transitMinutes: p.details?.totalTransitDeductionMinutes||0 };
//       });
//       monthsSummary.push({ month: mi+1, totalNetSalary: Math.round(monthTotal*100)/100 });
//     }

//     const employeeDetails = [...perUser.values()].map(v => ({ ...v, yearlyNetSalary: Math.round(v.yearlyNetSalary*100)/100, yearlyDeductions: Math.round(v.yearlyDeductions*100)/100, yearlyLateHours: Math.round((v.yearlyLateMinutes/60)*100)/100, yearlyEarlyLeaveHours: Math.round((v.yearlyEarlyMinutes/60)*100)/100, yearlyTransitHours: Math.round((v.yearlyTransitMinutes/60)*100)/100 }));

//     res.json({ period: { year: y }, totalSalaries: Math.round(totalYearSalaries*100)/100, months: monthsSummary, employeeDetails, summary: { totalEmployees: users.length } });

//   } catch (err) {
//     console.error('getYearlySalaries error:', err);
//     res.status(500).json({ message: 'Failed to calculate yearly salaries' });
//   }
// };


// /* ============================================================
//    CREATE MANUAL ATTENDANCE
// ============================================================ */

// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();

//   try {
//     const {
//       userId,
//       branchId,
//       date,
//       checkInTime,
//       checkOutTime,
//       invalidated = false,
//       notes = ''
//     } = req.body;

//     if (!userId || !branchId || !date)
//       return res.status(400).json({ message: 'Missing required fields' });

//     const [canBranch, canUser] = await Promise.all([
//       scopeGuard.canAccessBranch(req.user, branchId),
//       scopeGuard.canAccessUser(req.user, userId),
//     ]);

//     if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });
//     if (!canUser)   return res.status(403).json({ message: 'Cannot manage this user' });

//     const inTime  = checkInTime  ? new Date(checkInTime)  : null;
//     const outTime = checkOutTime ? new Date(checkOutTime) : null;

//     if (inTime && isNaN(inTime.getTime()))
//       return res.status(400).json({ message: 'Invalid checkInTime' });

//     if (outTime && isNaN(outTime.getTime()))
//       return res.status(400).json({ message: 'Invalid checkOutTime' });

//     let createdAttendance;
//     let branchDoc; // ✅ مهم علشان نستخدم timezone

//     await session.withTransaction(async () => {
//       const [user, branch] = await Promise.all([
//         User.findOne({ _id: userId, tenantId: req.tenantId }).session(session),
//         Branch.findOne({ _id: branchId, tenantId: req.tenantId }).session(session),
//       ]);

//       if (!user)   throw new Error('User not found');
//       if (!branch) throw new Error('Branch not found');

//       branchDoc = branch; // ✅ نحفظه بره

//       const docs = await Attendance.create(
//         [{
//           tenantId: req.tenantId,
//           user: userId,
//           branch: branchId,
//           checkInTime: inTime,
//           checkOutTime: outTime,
//           invalidated,
//           notes,
//           createdByAdmin: true
//         }],
//         { session }
//       );

//       createdAttendance = docs[0];
//     });

//     // ✅ مرجع موحد
//     const referenceDate = createdAttendance.checkInTime || date;

//     // ✅ تحديد timezone الصح
//     //const tz = branchDoc?.timezone || req.tenantTimezone;
//     const tz = resolveTimezone(branchDoc, req.tenant);
//     // ✅ normalize اليوم حسب timezone
//     const baseDate = normalizeDay(referenceDate, tz);

//     // ✅ مفتاح اليوم
//     const dayKey = baseDate.toISOString().slice(0, 10);

//     // ✅ إعادة الحساب
//     const summary = await recalculateDayForUser(
//       userId,
//       req.tenantId,
//       baseDate,
//       tz,
//     );

//     // ✅ invalidate cache
//     await Promise.all([
//       cache.delByPattern(cacheKeys.attSummaryPattern(String(req.user._id), req.tenantId)),
//       cache.delByPattern(cacheKeys.attByUserPattern(String(userId), req.tenantId)),
//       cache.del(cacheKeys.attDayDetails(String(userId), dayKey, req.tenantId)),
//     ]);

//     console.log('[Cache] INVALIDATED after createManualAttendance');

//     return res.status(201).json({
//       message: 'Attendance created & day recalculated',
//       attendance: createdAttendance,
//       summary
//     });

//   } catch (err) {
//     console.error('createManualAttendance error:', err);
//     return res.status(500).json({ message: 'Failed to create attendance' });

//   } finally {
//     await session.endSession();
//   }
// };

// /* ============================================================
//    GET ADMIN DEVICES
//    Admin dashboard لكل الأجهزة لكل المستخدمين
// ============================================================ */
// exports.getAdminDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1, 1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;

//     const status = req.query.status || 'all';
//     const search = (req.query.search || '').trim();

//     const match = {
//       tenantId: req.tenantId
//     };

//     // 🔍 search by user
//     if (search) {
//       const users = await User.find({
//         tenantId: req.tenantId,
//         $or: [
//           { name:  { $regex: search, $options: 'i' } },
//           { email: { $regex: search, $options: 'i' } }
//         ]
//       }).select('_id');

//       match.user = { $in: users.map(u => u._id) };
//     }

//     // 🔥 status filter
//     if (status === 'pending') {
//       match.approved = false;
//     } else if (status === 'approved') {
//       match.approved = true;
//       match.isActive = true;
//     } else if (status === 'disabled') {
//       match.approved = true;
//       match.isActive = false;
//     }

//     const [devices, total, stats] = await Promise.all([

//       Device.find(match)
//         .populate('user', 'name email')
//         .sort({ registeredAt: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),

//       Device.countDocuments(match),

//       Device.aggregate([
//         { $match: { tenantId: req.tenantId } },
//         {
//           $group: {
//             _id: null,
//             total:    { $sum: 1 },
//             pending:  { $sum: { $cond: [{ $eq: ['$approved', false] }, 1, 0] } },
//             approved: { $sum: { $cond: [{ $and: ['$approved', '$isActive'] }, 1, 0] } },
//             disabled: { $sum: { $cond: [{ $and: ['$approved', { $eq: ['$isActive', false] }] }, 1, 0] } }
//           }
//         }
//       ])
//     ]);

//     res.json({
//       data: devices,
//       pagination: {
//         total,
//         page,
//         limit,
//         pages: Math.ceil(total / limit)
//       },
//       stats: stats[0] || { total: 0, pending: 0, approved: 0, disabled: 0 }
//     });

//   } catch (err) {
//     console.error('getAdminDevices error:', err);
//     res.status(500).json({ message: 'Failed to load devices' });
//   }
// };


// /* ============================================================
//    SELF — employee views own data
// ============================================================ */
// exports.getSelfAttendanceSummary = async (req, res) => {
//   try { req.query.userId = String(req.user._id); return exports.getAttendanceSummary(req, res); }
//   catch (err) { res.status(500).json({ message: err.message }); }
// };

// exports.getSelfDayDetails = async (req, res) => {
//   try { req.query.userId = String(req.user._id); return exports.getAttendanceDayDetails(req, res); }
//   catch (err) { res.status(500).json({ message: err.message }); }
// };






















//------------------------tz2------------------------------

/* ============================================================
   controllers/adminController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const Tenant = require('../models/Tenant');
const PayrollRun = require('../models/PayrollRun');

const Log =require('../models/Log');


const Attendance             = require('../models/Attendance');
const Branch                 = require('../models/Branch');
const User                   = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const Device = require('../models/Device');

const calcPayrollForUser      = require('../helpers/calcPayrollForUser');
const { recalculateMonthForUser } = require('../helpers/recalculateMonthForUser');
const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
const getWeekRange            = require('../helpers/getWeekRange');
const { normalizeDay, resolveTimezone, getDayBoundaries } = require('../helpers/normalizeDay');
const { buildDateRange } = require('../helpers/buildDateRange');

const scopeGuard              = require('../security/scopeGuard');

const cache     = require('../services/cacheService');
const cacheKeys = require('../services/cacheKeys');

// ─── tiny helpers ────────────────────────────────────────────────
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

function applyDateFilter(query, startDate, endDate) {
  if (!startDate && !endDate) return;
  query.date = {};
  if (startDate) query.date.$gte = startDate;
  if (endDate)   query.date.$lte = endDate;
}

function applyBranchFilter(query, branchId) {
  if (!branchId || branchId === 'all') return;
  const oid  = new mongoose.Types.ObjectId(branchId);
  query.$or  = [{ branch: oid }, { 'branchesVisited.branch': oid }];
}

/* ============================================================
   GET ALL ATTENDANCE
============================================================ */
exports.getAllAttendance = async (req, res) => {
  try {
    const isDayDetails = req.query.mode === 'dayDetails';
    return isDayDetails
      ? _getAllAttendanceRaw(req, res)
      : _getAllAttendanceSummary(req, res);
  } catch (err) {
    console.error('getAllAttendance error:', err);
    res.status(500).json({ message: 'Failed to fetch attendance' });
  }
};

async function _getAllAttendanceSummary(req, res) {
  let { page, limit, branch, branchId, userId, name,
        status, decisionType, invalidated, from, to, period, date } = req.query;

  page  = Math.max(Number(page)  || 1,  1);
  limit = Math.min(Number(limit) || 20, 200);
  const skip = (page - 1) * limit;
  const effectiveBranchId = branchId || branch;

  const query = { tenantId: req.tenantId };

  const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
  if (scopedUserIds) {
    if (!scopedUserIds.length) return res.json({ page, limit, total: 0, pages: 0, data: [] });
    query.user = { $in: scopedUserIds };
  }

  if (effectiveBranchId && effectiveBranchId !== 'all') {
    if (!await scopeGuard.canAccessBranch(req.user, effectiveBranchId))
      return res.status(403).json({ message: 'Branch outside your scope' });
    applyBranchFilter(query, effectiveBranchId);
  }

  if (userId) {
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'User outside your scope' });
    query.user = userId;
  }

  if (status)       query.dayStatus    = { $in: status.split(',').map(s => s.trim()).filter(Boolean) };
  if (decisionType) query.decisionType = { $in: decisionType.split(',').map(s => s.trim()).filter(Boolean) };
  if (invalidated === 'true')  query.allInvalid = true;
  if (invalidated === 'false') query.allInvalid = { $ne: true };

  if (name) {
    const nameUsers = await User.find({ tenantId: req.tenantId, name: { $regex: name, $options: 'i' } }).select('_id').lean();
    if (!nameUsers.length) return res.json({ page, limit, total: 0, pages: 0, data: [] });
    const nameIds  = nameUsers.map(u => String(u._id));
    const scopeSet = scopedUserIds ? new Set(scopedUserIds.map(String)) : null;
    const filtered = nameIds.filter(id => !scopeSet || scopeSet.has(id));
    if (!filtered.length) return res.json({ page, limit, total: 0, pages: 0, data: [] });
    query.user = { $in: filtered };
  }

  let tz = req.tenantTimezone;

  // تحسين: لو في userId محدد، نحاول نأخذ timezone من فرعه
  if (userId) {
    const userDoc = await User.findById(userId).select('branches').lean();
    if (userDoc?.branches?.length) {
      const branchDoc = await Branch.findById(userDoc.branches[0]).select('timezone').lean();
      if (branchDoc?.timezone) tz = branchDoc.timezone;
    }
  }

  const { startDate, endDate } = buildDateRange({ from, to, period, date }, tz);
  applyDateFilter(query, startDate, endDate);

  const [summaries, total] = await Promise.all([
    DailyAttendanceSummary.find(query)
      .populate('user', 'name email').populate('branch', 'name timezone')
      .select('-records -attendancePolicySnapshot')
      .sort({ date: -1 }).skip(skip).limit(limit).lean(),
    DailyAttendanceSummary.countDocuments(query),
  ]);

  return res.json({ page, limit, total, pages: Math.ceil(total / limit), data: summaries });
}

async function _getAllAttendanceRaw(req, res) {
  let { userId, branch, branchId, name, invalidated, from, to, period, date } = req.query;
  const effectiveBranchId = branchId || branch;

  const query = { tenantId: req.tenantId, ...req.scopeFilter };

  if (effectiveBranchId && effectiveBranchId !== 'all') {
    if (!await scopeGuard.canAccessBranch(req.user, effectiveBranchId))
      return res.status(403).json({ message: 'Branch outside your scope' });
    query.branch = effectiveBranchId;
  }

  if (userId) {
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'User outside your scope' });
    query.user = userId;
  }

  if (invalidated === 'true')  query.invalidated = true;
  if (invalidated === 'false') query.$or = [{ invalidated: { $exists: false } }, { invalidated: false }];

  if (name) {
    const nameUsers = await User.find({ tenantId: req.tenantId, name: { $regex: name, $options: 'i' } }).select('_id').lean();
    if (!nameUsers.length) return res.json({ total: 0, data: [] });
    query.user = { $in: nameUsers.map(u => u._id) };
  }

  let tz = req.tenantTimezone;

  if (userId) {
    const userDoc = await User.findById(userId).select('branches').lean();
    if (userDoc?.branches?.length) {
      const branchDoc = await Branch.findById(userDoc.branches[0]).select('timezone').lean();
      if (branchDoc?.timezone) tz = branchDoc.timezone;
    }
  }

  const { startDate, endDate } = buildDateRange({ from, to, period, date }, tz);

  const andConditions = [];
  if (startDate || endDate) {
    andConditions.push({ $or: [
      { checkInTime: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
      { checkInTime: { $exists: false }, createdAt: { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) } },
    ]});
  }
  if (andConditions.length) query.$and = andConditions;

  const [attendance, total] = await Promise.all([
    Attendance.find(query).populate('user', 'name email').populate('branch', 'name timezone').sort({ checkInTime: -1 }).limit(500).lean(),
    Attendance.countDocuments(query),
  ]);

  return res.json({ total, data: attendance });
}

/* ============================================================
   GET ATTENDANCE SUMMARY
============================================================ */


exports.getAttendanceSummary = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
    if (!await scopeGuard.canAccessAnyBranch(req.user)) 
      return res.status(403).json({ message: 'No branch access' });

    let { page = 1, limit = 10, branchId, name, status, decisionType, from, to, period, date, invalidated } = req.query;
    page  = Math.max(1, Number(page));
    limit = Math.min(100, Number(limit));
    const skip = (page - 1) * limit;

    const cacheKey = cacheKeys.attSummary(String(req.user._id), req.query, req.tenantId);
    const cached   = await cache.get(cacheKey);
    if (cached) { 
      // console.log('[Cache] HIT:', cacheKey); 
      return res.json(cached); 
    }

    const summaryQuery = { tenantId: req.tenantId };
const defaultTZ = req.tenant?.timezone || req.tenantTimezone || 'UTC';
    const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
    if (scopedUserIds) {
      if (!scopedUserIds.length) return res.json({ data: [], page, pages: 0, total: 0 });
      summaryQuery.user = { $in: scopedUserIds };
    }

    if (branchId && branchId !== 'all') {
      if (!await scopeGuard.canAccessBranch(req.user, branchId))
        return res.status(403).json({ message: 'Branch outside your scope' });
      applyBranchFilter(summaryQuery, branchId);
    }

    if (status)       summaryQuery.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
    if (decisionType) summaryQuery.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
    if (invalidated === 'true')  summaryQuery.allInvalid = true;
    if (invalidated === 'false') summaryQuery.allInvalid = { $ne: true };

    if (from || to) {

  summaryQuery.date = {};

  if (from) {
    summaryQuery.date.$gte =
      normalizeDay(from, defaultTZ);
  }

  if (to) {

    const end =
      normalizeDay(to, defaultTZ);

    const next =
      new Date(
        end.getTime() +
        24 * 60 * 60 * 1000
      );

    summaryQuery.date.$lt = next;
  }
}

    if (name) {
      const nameUsers = await User.find({ tenantId: req.tenantId, name: { $regex: name, $options: 'i' } }).select('_id branches').lean();
      const allowed   = nameUsers.filter(u => scopeGuard.userWithinScope(req.user, u)).map(u => u._id);
      if (!allowed.length) return res.json({ data: [], page, pages: 0, total: 0 });
      summaryQuery.user = { $in: allowed };
    }

    // ───────────────────────────────────────
    // تحديد الـ default TZ بشكل آمن
    // ───────────────────────────────────────
    // const defaultTZ = req.tenant?.timezone || req.tenantTimezone || 'Africa/Cairo';

    const [summaryRows, total] = await Promise.all([
      DailyAttendanceSummary.find(summaryQuery)
        .populate('user', 'name email isDeleted')
        .populate('branch', 'name timezone')
        .select('-records -attendancePolicySnapshot')
        .sort({ date: -1 }).skip(skip).limit(limit).lean(),
      DailyAttendanceSummary.countDocuments(summaryQuery),
    ]);

    const data = summaryRows.map(row => ({
      ...row,
      
      user: row.user || { 
        _id: null, 
        name: 'Deleted employee', 
        email: '—', 
        isDeleted: true 
      },

      // ✅ التصليح الرئيسي: effectiveTimezone
      // effectiveTimezone: row.branch?.timezone 
      //                 || defaultTZ 
      //                 || 'Africa/Cairo',
effectiveTimezone: row.branch?.timezone 
                || defaultTZ 
                || 'UTC',
      nonWorkingReason: row.nonWorkingReason || null,
    }));

    const result = { 
      data, 
      page, 
      pages: Math.ceil(total / limit), 
      total 
    };

    await cache.set(cacheKey, result, 60);
    // console.log('[Cache] SET:', cacheKey);

    res.json(result);

  } catch (err) {
    console.error('getAttendanceSummary error:', err);
    res.status(500).json({ message: 'Failed to fetch attendance summary' });
  }
};


/* ============================================================
   GET ATTENDANCE DAY DETAILS 
============================================================ */

exports.getAttendanceDayDetails = async (req, res) => {
  try {
    const { userId, date } = req.query;
    if (!userId || !date) {
      return res.status(400).json({ message: 'userId and date are required' });
    }

    const isAdmin = req.user?.role === 'admin';
    const isOwner = String(req.user._id) === String(userId);

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    // Cache
    const cacheKey = cacheKeys.attDayDetails(userId, date, req.tenantId);
    const cached = await cache.get(cacheKey);
    if (cached) {
      // console.log('[Cache] HIT day-details:', cacheKey);
      return res.json(cached);
    }

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('name email branches role')
      .lean();

    if (!user) return res.status(404).json({ message: 'User not found' });

    // Tenant TZ فقط (ثابت للـ Summary والـ dayStart)
    const tenantTZ = req.tenant?.timezone || 'UTC';

    // حساب الحدود بـ Tenant TZ
    const { summaryDate: dayStart, queryStart, queryEnd } = getDayBoundaries(date, tenantTZ);

    // console.log(`[getAttendanceDayDetails] Tenant TZ: ${tenantTZ} | dayStart: ${dayStart.toISOString()}`);

    // جلب السجلات
    const rawRecords = await Attendance.find({
      tenantId: req.tenantId,
      user: userId,
      checkInTime: { $gte: queryStart, $lt: queryEnd }
    })
      .populate('branch', 'name timezone')
      .sort({ checkInTime: 1 })
      .lean();

    // جلب أو إعادة حساب الـ Summary
    let summary = await DailyAttendanceSummary.findOne({
      tenantId: req.tenantId,
      user: userId,
      date: dayStart
    }).lean();

    if (!summary) {
      summary = await recalculateDayForUser(userId, req.tenantId, dayStart, null, null);
    }

    // ─── كل ريكورد يأخذ تايم زونه الخاص فقط ───
    const recordsWithTZ = rawRecords.map(rec => {
      const recordTZ = rec.branch?.timezone || tenantTZ || 'UTC';

      return {
        ...rec,
        _tz: recordTZ,                    // مهم جدًا للفرونت
        displayTimezone: recordTZ,
        // لا نستخدم formatDisplayTime هنا (ده frontend)
        checkInTime: rec.checkInTime,
        checkOutTime: rec.checkOutTime,
      };
    });

    const responseData = {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
      },
      date,
      
      effectiveSummaryTimezone: tenantTZ,
      dayStatus: summary?.dayStatus || 'working',
      decisionType: summary?.decisionType || 'NO_DATA',
      nonWorkingReason: summary?.nonWorkingReason || null,
      workMode: summary?.workMode || 'ONSITE',
      firstCheckInTime: summary?.firstCheckInTime || null,
      lastCheckOutTime: summary?.lastCheckOutTime || null,
      attendanceCount: summary?.attendanceCount || 0,
      totalLateMinutes: summary?.totalLateMinutes || 0,
      totalEarlyLeaveMinutes: summary?.totalEarlyLeaveMinutes || 0,
      totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,
      transits: summary?.transits || [],
      gaps: summary.gaps || [],
totalGapMinutes:
  summary.totalGapMinutes || 0,
  attendancePolicySnapshot:
  summary?.attendancePolicySnapshot || null,
      adminNotes: summary?.adminNotes || [],
      records: recordsWithTZ,           // ← كل ريكورد له _tz خاص به
      canEdit: isAdmin,
    };

    // Save to cache
    await cache.set(cacheKey, responseData, 30);

    return res.json(responseData);

  } catch (err) {
    console.error('getAttendanceDayDetails error:', err);
    return res.status(500).json({ message: err.message || 'Server error' });
  }
};

// exports.getAttendanceDayDetails = async (req, res) => {
//   try {
//     const { userId, date } = req.query;
//     if (!userId || !date) return res.status(400).json({ message: 'userId and date are required' });
//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user?.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);
//     if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Not allowed' });
//     if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const cacheKey = cacheKeys.attDayDetails(userId, date, req.tenantId);
//     const cached   = await cache.get(cacheKey);
//     if (cached) { 
//       console.log('[Cache] HIT day-details:', cacheKey); 
//       return res.json(cached); 
//     }

//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('name email branches role').lean();

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // ─── تحديد الـ timezone بشكل آمن وقوي ───
//     // let tz = req.tenant?.timezone 
//     //       || req.tenantTimezone 
//     //       || 'Africa/Cairo';

//     let tz = req.tenant?.timezone 
//       || req.tenantTimezone 
//       || 'UTC';
      
//     // أولوية 1: أحدث branch في السجلات
//     const sampleRecords = await Attendance.find({
//       tenantId: req.tenantId,
//       user: userId,
//       checkInTime: { $exists: true }
//     }).populate('branch', 'timezone').sort({ checkInTime: -1 }).limit(3).lean();

//     if (sampleRecords.length && sampleRecords[0].branch?.timezone) {
//       tz = sampleRecords[0].branch.timezone;
//     } 
//     // أولوية 2: أول branch عند المستخدم
//     else if (user.branches?.length) {
//       const branchDoc = await Branch.findById(user.branches[0]).select('timezone').lean();
//       if (branchDoc?.timezone) tz = branchDoc.timezone;
//     }

//     console.log(`[getAttendanceDayDetails] Using TZ: ${tz} for user ${userId}, date ${date}`);

//     // حساب الحدود بالتايم زون الصحيح
//     const { summaryDate, queryStart, queryEnd } = getDayBoundaries(date, tz);
//     const dayStart = summaryDate;

//     // جلب الـ Summary + Records
//     const [existingSummary, rawRecords] = await Promise.all([
//       DailyAttendanceSummary.findOne({ 
//         tenantId: req.tenantId, 
//         user: userId, 
//         date: dayStart 
//       }).lean(),

//       Attendance.find({
//         tenantId: req.tenantId,
//         user:     userId,
//         $or: [
//           { checkInTime: { $gte: queryStart, $lt: queryEnd } },
//           { 
//             checkInTime: { $exists: false }, 
//             createdAt: { $gte: dayStart, $lte: queryEnd } 
//           },
//         ],
//       }).populate('branch', 'name timezone')
//         .select('branch checkInTime checkOutTime lateMinutes earlyLeaveMinutes invalidated invalidatedBy invalidatedReason notes workMode transitFromBranch transitGapMinutes transitDeductionMinutes createdByAdmin')
//         .sort({ checkInTime: 1 }).lean(),
//     ]);

//     // إعادة حساب اليوم لو مفيش summary
//     const summary = existingSummary || await recalculateDayForUser(userId, req.tenantId, dayStart, tz);

//     const responseData = {
//       user: { _id: user._id, name: user.name, email: user.email },
//       date,
      
//       // ✅ التصليح المهم
//       effectiveTimezone: tz,

//       dayStatus:        summary?.dayStatus        || 'working',
//       decisionType:     summary?.decisionType     || 'NO_DATA',
//       nonWorkingReason: summary?.nonWorkingReason || null,
//       workMode:         summary?.workMode         || 'ONSITE',
//       invalidated:      summary?.allInvalid       || false,
//       hasConflict:      summary?.hasConflict      || false,
//       payrollLocked:    summary?.payrollLocked    || false,
//       branch:           summary?.branch           || null,
//       branchesVisited:  summary?.branchesVisited  || [],
//       firstCheckInTime: summary?.firstCheckInTime || null,
//       lastCheckOutTime: summary?.lastCheckOutTime || null,
//       attendanceCount:  summary?.attendanceCount  || 0,
//       totalLateMinutes:             summary?.totalLateMinutes             || 0,
//       totalEarlyLeaveMinutes:       summary?.totalEarlyLeaveMinutes       || 0,
//       earlyArrivalMinutes:          summary?.earlyArrivalMinutes          || 0,
//       lateDepartureMinutes:         summary?.lateDepartureMinutes         || 0,
//       totalTransitDeductionMinutes: summary?.totalTransitDeductionMinutes || 0,

//       transits: (summary?.transits || []).map(tr => ({
//         fromBranchName:   tr.fromBranchName,   
//         toBranchName:     tr.toBranchName,
//         gapMinutes:       tr.gapMinutes,        
//         threshold:        tr.threshold || 0,
//         deductionMinutes: tr.deductionMinutes || 0, 
//         paid:             tr.paid ?? true,
//         affectsPayroll:   tr.affectsPayroll ?? true,
//       })),

//       adminOverride:   summary?.adminOverride   || null,
//       adminNotes:      summary?.adminNotes      || [],
//       absenceSnapshot: summary?.absenceSnapshot || null,

//       records: rawRecords.map(rec => ({
//         _id: rec._id,
//         branch: rec.branch ? { 
//           _id: rec.branch._id, 
//           name: rec.branch.name,
//           timezone: rec.branch.timezone 
//         } : null,
//         checkInTime: rec.checkInTime, 
//         checkOutTime: rec.checkOutTime,
//         lateMinutes: rec.lateMinutes || 0, 
//         earlyLeaveMinutes: rec.earlyLeaveMinutes || 0,
//         invalidated: rec.invalidated || false, 
//         invalidatedBy: rec.invalidatedBy || null,
//         invalidatedReason: rec.invalidatedReason || null,
//         transitFromBranch: rec.transitFromBranch || null, 
//         transitGapMinutes: rec.transitGapMinutes || 0,
//         transitDeductionMinutes: rec.transitDeductionMinutes || 0,
//         workMode: rec.workMode || 'ONSITE', 
//         createdByAdmin: rec.createdByAdmin || false, 
//         notes: rec.notes || null,
//       })),
//       canEdit: isAdmin,
//     };

//     await cache.set(cacheKey, responseData, 30);
//     return res.json(responseData);

//   } catch (err) {
//     console.error('getAttendanceDayDetails error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };



/* ============================================================
   GET ATTENDANCE BY USER
============================================================ */
exports.getAttendanceByUser = async (req, res) => {
  try {
    const userId = req.params.id;
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'User outside your scope' });

    let { page = 1, limit = 20, status, decisionType, invalidated, branchId, from, to, period, date } = req.query;
    page = Number(page) || 1; limit = Number(limit) || 20;
    const skip = (page - 1) * limit;

    const cacheKey = cacheKeys.attByUser(userId, req.query, req.tenantId);
    const cached   = await cache.get(cacheKey);
    if (cached) { 
      
      //console.log('[Cache] HIT byUser:', cacheKey);
      
      return res.json(cached); }

    // ✅ tenantId في الـ query
    const query = { tenantId: req.tenantId, user: userId };
    if (status)       query.dayStatus    = { $in: status.split(',').map(s => s.trim()) };
    if (decisionType) query.decisionType = { $in: decisionType.split(',').map(s => s.trim()) };
    if (invalidated === 'true')  query.allInvalid = true;
    if (invalidated === 'false') query.allInvalid = { $ne: true };
    if (branchId && branchId !== 'all') applyBranchFilter(query, branchId);

    let tz = req.tenantTimezone;

const user = await User.findById(userId).select('branches').lean();

// if (user?.branches?.length) {
//   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
//   tz = resolveTimezone(branch, req.tenant);
// }

    // const { startDate, endDate } = buildDateRange({ from, to, period, date });
    const { startDate, endDate } = buildDateRange(
  { from, to, period, date },
  tz
);

    applyDateFilter(query, startDate, endDate);

    const [summaries, total] = await Promise.all([
      DailyAttendanceSummary.find(query).populate('user', 'name email').populate('branch', 'name timezone')
        .select('-records -attendancePolicySnapshot').sort({ date: -1 }).skip(skip).limit(limit).lean(),
      DailyAttendanceSummary.countDocuments(query),
    ]);

    const result = { page, limit, total, pages: Math.ceil(total / limit), data: summaries };
    await cache.set(cacheKey, result, 60);
    return res.json(result);

  } catch (err) {
    console.error('getAttendanceByUser error:', err);
    res.status(500).json({ message: 'Failed to fetch attendance' });
  }
};


/* ============================================================
   GET ADMIN WEEKLY ATTENDANCE
============================================================ */
exports.getAdminWeeklyAttendance = async (req, res) => {
  try {
    const { userId }          = req.params;
    const { year, month, week } = req.query;

    if (!userId || !year || !month || !week)
      return res.status(400).json({ message: 'userId, year, month and week are required' });
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'User outside your scope' });

    // ✅ tenantId في الـ User query
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('name employmentHistory createdAt employmentEndedAt').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    let range;
    let tz = req.tenantTimezone;

    try   { range = getWeekRange(+year, +month, +week,tz); }
    catch (e) { return res.status(400).json({ message: e.message }); }

    // const today     = new Date(); today.setHours(0, 0, 0, 0);

// if (user?.branches?.length) {
//   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
//   tz = resolveTimezone(branch, req.tenant);
// }

   // const tz = req.tenantTimezone;

//const today = normalizeDay(new Date(), tz);

    // const startDate = new Date(range.start);
    // const endDate   = new Date(range.end > today ? today : range.end);


//const startDate = normalizeDay(range.start, tz);
const { summaryDate: today } = getDayBoundaries(new Date(), tz);
const { summaryDate: startDate } = getDayBoundaries(range.start, tz);



const rawEnd = range.end > today ? today : range.end;
// const endDate = new Date(normalizeDay(rawEnd, tz));
// endDate.setUTCHours(23, 59, 59, 999);


const { summaryDate: endDateBase } = getDayBoundaries(rawEnd, tz);

const endDate = new Date(endDateBase);
endDate.setUTCMilliseconds(-1);

    if (startDate > today)
      return res.json({ user: { _id: user._id, name: user.name }, period: { year: +year, month: +month, week: +week, from: startDate, to: startDate }, days: [] });

    const periods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
      ? user.employmentHistory.map(p => ({ start: new Date(p.startDate), end: p.endDate ? new Date(p.endDate) : null }))
      : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

    const isInsideEmployment = (d) => periods.some(p => d >= p.start && (!p.end || d <= p.end));

    // ✅ tenantId في الـ DailyAttendanceSummary query
    const existingSummaries = await DailyAttendanceSummary.find({
      tenantId: req.tenantId, user: userId, date: { $gte: startDate, $lte: endDate },
    }).lean();

    // const _toLocalKey = (val) => {
    //   const d = new Date(val);
    //   return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
    // };

 const _toLocalKey = (val) => {
  return normalizeDay(val, tz).toISOString().slice(0, 10);
};

    const summaryMap = new Map(existingSummaries.map(s => [_toLocalKey(s.date), s]));
    const present = [], toCalc = [];

for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
      // const day = new Date(d); day.setHours(0, 0, 0, 0);


      // const tz = req.tenantTimezone;

//const day = normalizeDay(d, tz);
const { summaryDate: day } = getDayBoundaries(d, tz);

      if (!isInsideEmployment(day)) continue;
      const key = _toLocalKey(day);
      summaryMap.has(key) ? present.push(summaryMap.get(key)) : toCalc.push(new Date(day));
    }

    // ✅ tenantId ممرر لـ recalculateDayForUser
    const recalculated = await Promise.all(toCalc.map(d => recalculateDayForUser(userId, req.tenantId, d,tz)));
    const days = [...present, ...recalculated.filter(Boolean)].sort((a, b) => new Date(b.date) - new Date(a.date));

    return res.json({ user: { _id: user._id, name: user.name }, period: { year: +year, month: +month, week: +week, from: startDate, to: endDate }, days });

  } catch (err) {
    console.error('getAdminWeeklyAttendance error:', err);
    res.status(500).json({ message: 'Failed to load weekly attendance' });
  }
};


/* ============================================================
   GET USER MONTHLY REPORT
   لموظف واحد فقط
لشهر كامل
في جدول الحضور في بروفايل الموظف
============================================================ */

// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const y = Number(year);
//     const m = Number(month);

//     /* =========================
//        🔑 Cache First
//     ========================= */
//     const cacheKey = `user:monthly:${req.tenantId}:${userId}:${y}:${m}`;
//     const cached = await cache.get(cacheKey);

//     if (cached) {
//       console.log('[Cache] HIT monthly-report:', cacheKey);
//       return res.json(cached);
//     }

//     /* =========================
//        📅 Date Range
//     ========================= */
//     // const startDate = new Date(y, m - 1, 1);
//     // const endDate   = new Date(y, m, 0, 23, 59, 59, 999);

//     //let tz = req.tenantTimezone;
// const tz = req.tenant?.timezone || 'UTC';
// const user = await User.findById(userId).select('branches').lean();

// // if (user?.branches?.length) {
// //   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
// //   tz = resolveTimezone(branch, req.tenant);
// // }

//    // const tz = req.tenantTimezone;

// //const startDate = normalizeDay(new Date(y, m - 1, 1), tz);

// //const endDate = new Date(startDate);

// // const startDate  = new Date(Date.UTC(y, m - 1, 1));
// // const endDate    = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));


// // const startDate = normalizeDay(new Date(Date.UTC(y, m - 1, 1)), tz);

// const { summaryDate: startDate } = getDayBoundaries(
//   new Date(Date.UTC(y, m - 1, 1)),
//   tz
// );

// const { queryEnd } = getDayBoundaries(
//   new Date(Date.UTC(y, m, 0)),
//   tz
// );

// // نخلي endDate = آخر يوم فعلي (UTC midnight)
// // const endDate = new Date(queryEnd.getTime() - 1);

// // endDate.setUTCMonth(startDate.getUTCMonth() + 1);
// // endDate.setUTCDate(0);

// const endDate = new Date(startDate);
// endDate.setUTCMonth(endDate.getUTCMonth() + 1);
// endDate.setUTCMilliseconds(-1);

// //endDate.setUTCHours(23, 59, 59, 999);






//     /* =========================
//        📊 Try DB First (FAST)
//     ========================= */
//     const days = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();
// const safeDays = days.map(d => ({
//   ...d,

//   // fallback احترافي
//   firstCheckInTimezone:
//     d.firstCheckInTimezone ||
//     d.branchesVisited?.[0]?.timezone ||
//     req.tenant?.timezone ||
//     'UTC',

//   lastCheckOutTimezone:
//     d.lastCheckOutTimezone ||
//     d.branchesVisited?.[0]?.timezone ||
//     req.tenant?.timezone ||
//     'UTC',
// }));
//     let report;

//    // const daysInMonth = new Date(y, m, 0).getDate();

// const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

//     /* =========================
//        🧠 If complete → build report
//     ========================= */
//     if (days.length >= daysInMonth) {

//       const totals = {
//         workingDays: 0,
//         absentDays: 0,
//         paidLeaveDays: 0,
//         unpaidLeaveDays: 0,
//         totalLateMinutes: 0,
//         totalEarlyLeaveMinutes: 0,
//         totalTransitDeductionMinutes: 0,
//         invalidDays: 0
//       };

//       days.forEach(d => {
//         if (d.dayStatus === 'working') totals.workingDays++;
//         if (d.dayStatus === 'absent') totals.absentDays++;
//         if (d.dayStatus === 'leave_paid') totals.paidLeaveDays++;
//         if (d.dayStatus === 'leave_unpaid') totals.unpaidLeaveDays++;
//         if (d.allInvalid) totals.invalidDays++;

//         totals.totalLateMinutes += d.totalLateMinutes || 0;
//         totals.totalEarlyLeaveMinutes += d.totalEarlyLeaveMinutes || 0;
//         totals.totalTransitDeductionMinutes += d.totalTransitDeductionMinutes || 0;
//       });

//       report = {
//         userId,
//         year: y,
//         month: m,
//         days: safeDays,
//         //days,
//         totals,
//         salary: null // 👈 ممكن تضيفي حساب salary هنا أو تسيبيه service تاني
//       };

//     } else {
//       /* =========================
//          🧨 Fallback → Recalculate
//       ========================= */
//       console.log('[Recalculate] Monthly report');

//       report = await recalculateMonthForUser(userId, y, m, {
//         tenantId: req.tenantId
//       });
//     }

//     /* =========================
//        💾 Cache Result
//     ========================= */
//     await cache.set(cacheKey, { report }, 60); // 1 دقيقة

//     console.log('[Cache] SET monthly-report:', cacheKey);

//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };








exports.getUserMonthlyReport = async (req, res) => {
  try {
    const { userId, year, month } = req.query;

    if (!userId || !year || !month) {
      return res.status(400).json({ message: 'userId, year and month are required' });
    }

    if (!isValidId(userId)) return res.sendStatus(400);

    const isAdmin = req.user.role === 'admin';
    const isOwner = String(req.user._id) === String(userId);

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (isAdmin && !(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const y = Number(year);
    const m = Number(month);

    const cacheKey = `user:monthly:${req.tenantId}:${userId}:${y}:${m}`;
    const cached = await cache.get(cacheKey);

    if (cached) {
      // console.log('[Cache] HIT monthly-report:', cacheKey);
      return res.json(cached);
    }

    // =========================
    // 📅 Date Range
    // =========================
    //const tz = req.tenant?.timezone || 'UTC';
    const tz = req.tenantTimezone || req.tenant?.timezone || 'UTC';
    const { summaryDate: startDate } = getDayBoundaries(
      new Date(Date.UTC(y, m - 1, 1)),
      tz
    );

    const endDate = new Date(startDate);
    endDate.setUTCMonth(endDate.getUTCMonth() + 1);
    endDate.setUTCMilliseconds(-1);

    // =========================
    // 📊 Fetch Days (NO recalculation هنا)
    // =========================
    const days = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user: userId,
      date: { $gte: startDate, $lte: endDate }
    }).lean();

    // =========================
    // 🛡️ Safe Mapping + Timezone fallback
    // =========================
    // const safeDays = days.map(d => ({
    //   ...d,
    //   firstCheckInTimezone:
    //     d.firstCheckInTimezone ||
    //     d.branchesVisited?.find(b => b?.timezone)?.timezone ||
    //     req.tenant?.timezone ||
    //     'UTC',

    //   lastCheckOutTimezone:
    //     d.lastCheckOutTimezone ||
    //     d.branchesVisited?.find(b => b?.timezone)?.timezone ||
    //     req.tenant?.timezone ||
    //     'UTC',
    // }));
const safeDays = days;
if (!days.length) {
  return res.json({
    report: {
      userId,
      year: y,
      month: m,
      days: [],
      totals: {
        workingDays: 0,
        absentDays: 0,
        paidLeaveDays: 0,
        unpaidLeaveDays: 0,
        totalLateMinutes: 0,
        totalEarlyLeaveMinutes: 0,
        totalTransitDeductionMinutes: 0,
        invalidDays: 0
      },
      salary: null
    }
  });
}
    // =========================
    // 📊 Totals Calculation (ONLY aggregation)
    // =========================
    const totals = {
      workingDays: 0,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      totalLateMinutes: 0,
      totalEarlyLeaveMinutes: 0,
      totalTransitDeductionMinutes: 0,
      invalidDays: 0
    };

    for (const d of safeDays) {
      switch (d.dayStatus) {
        case 'working':
          totals.workingDays++;
          break;
        case 'absent':
          totals.absentDays++;
          break;
        case 'leave_paid':
          totals.paidLeaveDays++;
          break;
        case 'leave_unpaid':
          totals.unpaidLeaveDays++;
          break;
      }

      if (d.allInvalid) totals.invalidDays++;

      totals.totalLateMinutes += d.totalLateMinutes || 0;
      totals.totalEarlyLeaveMinutes += d.totalEarlyLeaveMinutes || 0;
      totals.totalTransitDeductionMinutes += d.totalTransitDeductionMinutes || 0;
    }

    // =========================
    // 📦 Final Report
    // =========================
    const report = {
      userId,
      year: y,
      month: m,
      days: safeDays,
      totals,
      salary: null // ممكن تضيفي service بعدين
    };

    // =========================
    // 💾 Cache
    // =========================
    await cache.set(cacheKey, { report }, 60);

    // console.log('[Cache] SET monthly-report:', cacheKey);

    return res.json({ report });

  } catch (err) {
    console.error('getUserMonthlyReport error:', err);
    return res.status(500).json({ message: 'Failed to build report' });
  }
};






// exports.getUserMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.query;

//     if (!userId || !year || !month)
//       return res.status(400).json({ message: 'userId, year and month are required' });

//     if (!isValidId(userId)) return res.sendStatus(400);

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner)
//       return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin && !await scopeGuard.canAccessUser(req.user, userId))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const y = Number(year);
//     const m = Number(month);

//     const cacheKey = `user:monthly:${req.tenantId}:${userId}:${y}:${m}`;
//     const cached = await cache.get(cacheKey);

//     if (cached) {
//       console.log('[Cache] HIT monthly-report:', cacheKey);
//       return res.json(cached);
//     }

//     const tz = req.tenant?.timezone || 'UTC';

//     const { summaryDate: startDate } = getDayBoundaries(
//       new Date(Date.UTC(y, m - 1, 1)),
//       tz
//     );

//     const endDate = new Date(startDate);
//     endDate.setUTCMonth(endDate.getUTCMonth() + 1);
//     endDate.setUTCMilliseconds(-1);

//     const days = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const safeDays = days.map(d => ({
//       ...d,
//       firstCheckInTimezone:
//         d.firstCheckInTimezone ||
//         d.branchesVisited?.find(b => b?.timezone)?.timezone ||
//         req.tenant?.timezone ||
//         'UTC',

//       lastCheckOutTimezone:
//         d.lastCheckOutTimezone ||
//         d.branchesVisited?.find(b => b?.timezone)?.timezone ||
//         req.tenant?.timezone ||
//         'UTC',
//     }));

//     let report;
//     const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

//     if (safeDays.length >= daysInMonth) {
//       const totals = {
//         workingDays: 0,
//         absentDays: 0,
//         paidLeaveDays: 0,
//         unpaidLeaveDays: 0,
//         totalLateMinutes: 0,
//         totalEarlyLeaveMinutes: 0,
//         totalTransitDeductionMinutes: 0,
//         invalidDays: 0
//       };

//       safeDays.forEach(d => {
//         if (d.dayStatus === 'working') totals.workingDays++;
//         if (d.dayStatus === 'absent') totals.absentDays++;
//         if (d.dayStatus === 'leave_paid') totals.paidLeaveDays++;
//         if (d.dayStatus === 'leave_unpaid') totals.unpaidLeaveDays++;
//         if (d.allInvalid) totals.invalidDays++;

//         totals.totalLateMinutes += d.totalLateMinutes || 0;
//         totals.totalEarlyLeaveMinutes += d.totalEarlyLeaveMinutes || 0;
//         totals.totalTransitDeductionMinutes += d.totalTransitDeductionMinutes || 0;
//       });

//       report = {
//         userId,
//         year: y,
//         month: m,
//         days: safeDays,
//         totals,
//         salary: null
//       };
//     } else {
//       console.log('[Recalculate] Monthly report');

//       report = await recalculateMonthForUser(userId, y, m, {
//         tenantId: req.tenantId
//       });
//     }

//     await cache.set(cacheKey, { report }, 60);

//     console.log('[Cache] SET monthly-report:', cacheKey);

//     return res.json({ report });

//   } catch (err) {
//     console.error('getUserMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to build report' });
//   }
// };
/* ============================================================
   GET TOTAL SALARIES
============================================================ */
exports.getTotalSalaries = async (req, res) => {
  try {
    const { year, month, branchId } = req.query;
    const y = Number(year), m = Number(month);
    if (!y || !m) return res.status(400).json({ message: 'year and month are required' });

    // ✅ tenantId في الـ User query
    const usersQuery = { tenantId: req.tenantId, ...req.scopeFilter };
    if (branchId) usersQuery.branches = branchId;

    const users = await User.find(usersQuery).populate('branches').lean();
    if (!users.length) {
      return res.json({ period: { year: y, month: m }, totalSalaries: 0, branchTotals: {}, employeeDetails: [], summary: { totalEmployees: 0, totalExpectedWorkingDays: 0, totalActualWorkingDays: 0, totalAbsentDays: 0, totalDeductions: 0, totalTransitDeduction: 0 } });
    }

    // ✅ tenantId ممرر لـ calcPayrollForUser
    const payrolls = await Promise.all(users.map(u => calcPayrollForUser(u._id, req.tenantId, y, m)));

    let totalSalaries = 0;
    const branchTotals = {}, employeeDetails = [];

    users.forEach((user, i) => {
      const p = payrolls[i];
      totalSalaries += p.netSalary;
      employeeDetails.push({
        employeeId: user._id, name: user.name, email: user.email, baseSalary: user.salary,
        expectedWorkingDays: p.expectedWorkingDays, actualWorkingDays: p.actualWorkingDays,
        absentDays: p.payrollUnpaidDays,
        lateHours:       Math.round((p.details.totalLateMinutes              / 60) * 100) / 100,
        earlyLeaveHours: Math.round((p.details.totalEarlyMinutes             / 60) * 100) / 100,
        transitMinutes:  p.details.totalTransitDeductionMinutes,
        transitHours:    Math.round((p.details.totalTransitDeductionMinutes  / 60) * 100) / 100,
        deductions:      { absence: p.absenceDeduction, late: p.lateDeduction, early: p.earlyDeduction, transit: p.transitDeduction, total: p.totalDeductions },
        netSalary: p.netSalary,
        branches:  user.branches.map(b => ({ id: b._id, name: b.name })),
      });
      user.branches.forEach(branch => {
        const bid = String(branch._id);
        if (!branchTotals[bid]) branchTotals[bid] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
        const share = p.netSalary / user.branches.length;
        branchTotals[bid].totalSalary   += share;
        branchTotals[bid].employeeCount += 1 / user.branches.length;
        branchTotals[bid].employees.push({ name: user.name, share: Math.round(share * 100) / 100 });
      });
    });

    Object.values(branchTotals).forEach(b => { b.totalSalary = Math.round(b.totalSalary * 100) / 100; b.employeeCount = Math.round(b.employeeCount); });

    res.json({ period: { year: y, month: m }, totalSalaries: Math.round(totalSalaries * 100) / 100, branchTotals, employeeDetails, summary: { totalEmployees: users.length, totalExpectedWorkingDays: employeeDetails.reduce((s,e) => s+e.expectedWorkingDays,0), totalActualWorkingDays: employeeDetails.reduce((s,e) => s+e.actualWorkingDays,0), totalAbsentDays: employeeDetails.reduce((s,e) => s+e.absentDays,0), totalDeductions: Math.round(employeeDetails.reduce((s,e) => s+e.deductions.total,0)*100)/100, totalTransitDeduction: Math.round(employeeDetails.reduce((s,e) => s+(e.deductions.transit||0),0)*100)/100 } });

  } catch (err) {
    console.error('getTotalSalaries error:', err);
    res.status(500).json({ message: 'Failed to calculate total salaries' });
  }
};


/* ============================================================
   GET YEARLY SALARIES
============================================================ */
exports.getYearlySalaries = async (req, res) => {
  try {
    const { year, branchId } = req.query;
    const y = Number(year);
    if (!y || !Number.isInteger(y)) return res.status(400).json({ message: 'Year is required and must be integer' });

    // ✅ tenantId في الـ User query
    const usersQuery = { tenantId: req.tenantId, ...req.scopeFilter };
    if (branchId) usersQuery.branches = branchId;

    const users = await User.find(usersQuery).populate('branches').lean();
    if (!users.length) return res.json({ period: { year: y }, totalSalaries: 0, months: [], employeeDetails: [], summary: { totalEmployees: 0 } });

    // ✅ tenantId ممرر لـ calcPayrollForUser
    const matrix = await Promise.all(
      Array.from({ length: 12 }, (_, mi) =>
        Promise.all(users.map(u => calcPayrollForUser(u._id, req.tenantId, y, mi + 1).catch(() => null)))
      )
    );

    let totalYearSalaries = 0;
    const monthsSummary   = [];
    const perUser = new Map(users.map(u => [String(u._id), { employeeId: u._id, name: u.name, email: u.email, baseSalary: Number(u.salary||0), yearlyNetSalary: 0, yearlyDeductions: 0, yearlyAbsentDays: 0, yearlyLateMinutes: 0, yearlyEarlyMinutes: 0, yearlyTransitMinutes: 0, months: {} }]));

    for (let mi = 0; mi < 12; mi++) {
      let monthTotal = 0;
      users.forEach((user, ui) => {
        const p = matrix[mi][ui]; if (!p) return;
        const h = perUser.get(String(user._id));
        monthTotal += p.netSalary; totalYearSalaries += p.netSalary;
        h.yearlyNetSalary      += p.netSalary;
        h.yearlyDeductions     += p.totalDeductions                        || 0;
        h.yearlyAbsentDays     += p.payrollUnpaidDays                      || 0;
        h.yearlyLateMinutes    += p.details?.totalLateMinutes              || 0;
        h.yearlyEarlyMinutes   += p.details?.totalEarlyMinutes             || 0;
        h.yearlyTransitMinutes += p.details?.totalTransitDeductionMinutes  || 0;
        h.months[mi+1] = { netSalary: p.netSalary, totalDeductions: p.totalDeductions, unpaidDays: p.payrollUnpaidDays||0, lateMinutes: p.details?.totalLateMinutes||0, earlyLeaveMinutes: p.details?.totalEarlyMinutes||0, transitMinutes: p.details?.totalTransitDeductionMinutes||0 };
      });
      monthsSummary.push({ month: mi+1, totalNetSalary: Math.round(monthTotal*100)/100 });
    }

    const employeeDetails = [...perUser.values()].map(v => ({ ...v, yearlyNetSalary: Math.round(v.yearlyNetSalary*100)/100, yearlyDeductions: Math.round(v.yearlyDeductions*100)/100, yearlyLateHours: Math.round((v.yearlyLateMinutes/60)*100)/100, yearlyEarlyLeaveHours: Math.round((v.yearlyEarlyMinutes/60)*100)/100, yearlyTransitHours: Math.round((v.yearlyTransitMinutes/60)*100)/100 }));

    res.json({ period: { year: y }, totalSalaries: Math.round(totalYearSalaries*100)/100, months: monthsSummary, employeeDetails, summary: { totalEmployees: users.length } });

  } catch (err) {
    console.error('getYearlySalaries error:', err);
    res.status(500).json({ message: 'Failed to calculate yearly salaries' });
  }
};


/* ============================================================
   CREATE MANUAL ATTENDANCE
============================================================ */

exports.createManualAttendance = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const {
      userId,
      branchId,
      date,
      checkInTime,
      checkOutTime,
      invalidated = false,
      notes = ''
    } = req.body;

    if (!userId || !branchId || !date)
      return res.status(400).json({ message: 'Missing required fields' });

    const [canBranch, canUser] = await Promise.all([
      scopeGuard.canAccessBranch(req.user, branchId),
      scopeGuard.canAccessUser(req.user, userId),
    ]);

    if (!canBranch) return res.status(403).json({ message: 'Outside your scope' });
    if (!canUser)   return res.status(403).json({ message: 'Cannot manage this user' });

    const inTime  = checkInTime  ? new Date(checkInTime)  : null;
    const outTime = checkOutTime ? new Date(checkOutTime) : null;

    if (inTime && isNaN(inTime.getTime()))
      return res.status(400).json({ message: 'Invalid checkInTime' });

    if (outTime && isNaN(outTime.getTime()))
      return res.status(400).json({ message: 'Invalid checkOutTime' });

    let createdAttendance;
    let branchDoc; // ✅ مهم علشان نستخدم timezone
let sessionEnded = false; 

    await session.withTransaction(async () => {
      const [user, branch] = await Promise.all([
        User.findOne({ _id: userId, tenantId: req.tenantId }).session(session),
        Branch.findOne({ _id: branchId, tenantId: req.tenantId }).session(session),
      ]);

      if (!user)   throw new Error('User not found');
      if (!branch) throw new Error('Branch not found');

      branchDoc = branch; // ✅ نحفظه بره

      // const docs = await Attendance.create(
      //   [{
      //     tenantId: req.tenantId,
      //     user: userId,
      //     branch: branchId,
      //     checkInTime: inTime,
      //     checkOutTime: outTime,
      //     invalidated,
      //     notes,
      //     createdByAdmin: true
      //   }],
      //   { session }
      // );
const attendanceData = {
  tenantId: req.tenantId,
  user: userId,
  branch: branchId,
  checkInTime: inTime,
  invalidated,
  notes,
  createdByAdmin: true
};

// ضيف checkOutTime فقط إذا كان موجود
if (outTime) {
  attendanceData.checkOutTime = outTime;
}

const docs = await Attendance.create(
  [attendanceData],
  { session }
);

      createdAttendance = docs[0];
    });
// 2. أغلق الـ session الأول
await session.endSession();
sessionEnded = true;
    // ✅ مرجع موحد
    const referenceDate = createdAttendance.checkInTime || date;

    // ✅ تحديد timezone الصح
    //const tz = branchDoc?.timezone || req.tenantTimezone;
    const tz = resolveTimezone(branchDoc, req.tenant);
    // ✅ normalize اليوم حسب timezone
    const baseDate = normalizeDay(referenceDate, tz);

    // ✅ مفتاح اليوم
    const dayKey = baseDate.toISOString().slice(0, 10);

    // ✅ إعادة الحساب
    const summary = await recalculateDayForUser(
      userId,
      req.tenantId,
      baseDate,
      null,
    );

    // ✅ invalidate cache
    await Promise.all([
      cache.delByPattern(cacheKeys.attSummaryPattern(String(req.user._id), req.tenantId)),
      cache.delByPattern(cacheKeys.attByUserPattern(String(userId), req.tenantId)),
      cache.del(cacheKeys.attDayDetails(String(userId), dayKey, req.tenantId)),
    ]);

    // console.log('[Cache] INVALIDATED after createManualAttendance');

    return res.status(201).json({
      message: 'Attendance created & day recalculated',
      attendance: createdAttendance,
      summary
    });

  } catch (err) {
    console.error('createManualAttendance error:', err);
    return res.status(500).json({ message: 'Failed to create attendance' });

  } finally {
    // await session.endSession();
     if (!sessionEnded) await session.endSession();
  }
};


/* ============================================================
   GET ADMIN DEVICES
   Admin dashboard لكل الأجهزة لكل المستخدمين
============================================================ */
exports.getAdminDevices = async (req, res) => {
  try {
    const page   = Math.max(Number(req.query.page)  || 1, 1);
    const limit  = Math.min(Number(req.query.limit) || 10, 50);
    const skip   = (page - 1) * limit;

    const status = req.query.status || 'all';
    const search = (req.query.search || '').trim();

    const match = {
      tenantId: req.tenantId
    };

    // 🔍 search by user
    if (search) {
      const users = await User.find({
        tenantId: req.tenantId,
        $or: [
          { name:  { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ]
      }).select('_id');

      match.user = { $in: users.map(u => u._id) };
    }

    // 🔥 status filter
    if (status === 'pending') {
      match.approved = false;
    } else if (status === 'approved') {
      match.approved = true;
      match.isActive = true;
    } else if (status === 'disabled') {
      match.approved = true;
      match.isActive = false;
    }

    const [devices, total, stats] = await Promise.all([

      Device.find(match)
        .populate('user', 'name email')
        .sort({ registeredAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Device.countDocuments(match),

      Device.aggregate([
        { $match: { tenantId: req.tenantId } },
        {
          $group: {
            _id: null,
            total:    { $sum: 1 },
            pending:  { $sum: { $cond: [{ $eq: ['$approved', false] }, 1, 0] } },
            approved: { $sum: { $cond: [{ $and: ['$approved', '$isActive'] }, 1, 0] } },
            disabled: { $sum: { $cond: [{ $and: ['$approved', { $eq: ['$isActive', false] }] }, 1, 0] } }
          }
        }
      ])
    ]);

    res.json({
      data: devices,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      },
      stats: stats[0] || { total: 0, pending: 0, approved: 0, disabled: 0 }
    });

  } catch (err) {
    console.error('getAdminDevices error:', err);
    res.status(500).json({ message: 'Failed to load devices' });
  }
};


/* ============================================================
   SELF — employee views own data
============================================================ */
exports.getSelfAttendanceSummary = async (req, res) => {
  try { req.query.userId = String(req.user._id); return exports.getAttendanceSummary(req, res); }
  catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getSelfDayDetails = async (req, res) => {
  try { req.query.userId = String(req.user._id); return exports.getAttendanceDayDetails(req, res); }
  catch (err) { res.status(500).json({ message: err.message }); }
};









// ─────────────────────────────────────────────
// 1. Single Day Recalculate
// POST /admin/attendance/recalculate-day
// body: { userId, date }
// ─────────────────────────────────────────────
exports.adminRecalculateDay = async (req, res) => {
  try {
    const { userId, date } = req.body;

    if (!userId || !date)
      return res.status(400).json({ message: 'userId and date are required' });
    if (!mongoose.Types.ObjectId.isValid(userId))
      return res.status(400).json({ message: 'Invalid userId' });

    const canAccess = await scopeGuard.canAccessUser(req.user, userId);
    if (!canAccess)
      return res.status(403).json({ message: 'Outside your scope' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('branches workTimezone isActive currentEmploymentStatus')
      .lean();
    if (!user)
      return res.status(404).json({ message: 'User not found' });

    const tenant  = await Tenant.findById(req.tenantId).select('timezone').lean();
    const tenantTZ = resolveTimezone(null, tenant);
    const tz  = user.workTimezone || tenantTZ;

    const targetDate = normalizeDay(new Date(date), tz);

    // ── Payroll lock check ──
    const year  = targetDate.getUTCFullYear();
    const month = targetDate.getUTCMonth() + 1;
    const payrollLocked = await PayrollRun.findOne({
      tenantId: req.tenantId,
      user:     userId,
      'period.year':  year,
      'period.month': month,
      status: 'approved',
    }).lean();

    if (payrollLocked)
      return res.status(423).json({
        message: 'Payroll is approved for this period. Recalculation is locked.',
        period: { year, month },
      });

    const summary = await recalculateDayForUser(userId, req.tenantId, targetDate);

    await Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'admin_recalculate_day',
      status:   'success',
      metadata: {
        targetUserId: userId,
        date: targetDate.toISOString().slice(0, 10),
      },
    }).catch(() => {});

    return res.json({
      message: 'Day recalculated successfully',
      date:    targetDate.toISOString().slice(0, 10),
      summary,
    });

  } catch (err) {
    console.error('adminRecalculateDay error:', err);
    return res.status(err.status || 500).json({ message: err.message || 'Recalculation failed' });
  }
};


// ─────────────────────────────────────────────
// 2. Bulk Recalculate
// POST /admin/attendance/recalculate-bulk
// body: { date, branchId?, departmentId? }
// ─────────────────────────────────────────────
exports.adminBulkRecalculateDay = async (req, res) => {
  try {
    const { date, branchId, departmentId } = req.body;

    if (!date)
      return res.status(400).json({ message: 'date is required' });

    if (branchId && !mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'Invalid branchId' });

    if (departmentId && !mongoose.Types.ObjectId.isValid(departmentId))
      return res.status(400).json({ message: 'Invalid departmentId' });

    // ── Scope check ──
    if (branchId) {
      const canAccess = await scopeGuard.canAccessBranch(req.user, branchId);
      if (!canAccess)
        return res.status(403).json({ message: 'Branch outside your scope' });
    }

    // ── جيب الموظفين ──
    const userQuery = {
      tenantId: req.tenantId,
      isActive: true,
      currentEmploymentStatus: 'active',
    };

    if (branchId)     userQuery.branches    = branchId;
    if (departmentId) userQuery.departments = departmentId;

    // لو BRANCH admin — فلتر على فروعه بس
    if (req.user.adminScope?.type === 'BRANCH') {
      userQuery.branches = {
        $in: req.user.adminScope.branches.map(String),
        ...(branchId ? { $eq: branchId } : {}),
      };
    }

    const users = await User.find(userQuery)
      .select('_id branches departments workTimezone currentEmploymentStatus')
      .lean();

    if (!users.length)
      return res.status(404).json({ message: 'No active employees found' });

    const tenant   = await Tenant.findById(req.tenantId).select('timezone').lean();
    const tenantTZ = resolveTimezone(null, tenant);

    const results = {
      total:    users.length,
      success:  [],
      skipped:  [],
      failed:   [],
    };

    for (const user of users) {
      const tz          = user.workTimezone || tenantTZ;
      const targetDate  = normalizeDay(new Date(date), tz);
      const year        = targetDate.getUTCFullYear();
      const month       = targetDate.getUTCMonth() + 1;
      const userId      = String(user._id);

      try {
        // ── Payroll lock check per user ──
        const payrollLocked = await PayrollRun.findOne({
          tenantId: req.tenantId,
          user:     userId,
          'period.year':  year,
          'period.month': month,
          status: 'approved',
        }).lean();

        if (payrollLocked) {
          results.skipped.push({
            userId,
            reason: 'payroll_locked',
            period: { year, month },
          });
          continue;
        }

        await recalculateDayForUser(userId, req.tenantId, targetDate);

        results.success.push({ userId });

      } catch (err) {
        console.error(`[BulkRecalculate] Failed for user ${userId}:`, err.message);
        results.failed.push({ userId, reason: err.message });
      }
    }

    // ── Multi-branch/dept note ──
    const multiAssignedCount = users.filter(u =>
      (u.branches?.length > 1) || (u.departments?.length > 1)
    ).length;

    await Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'admin_bulk_recalculate_day',
      status:   'success',
      metadata: {
        date:     new Date(date).toISOString().slice(0, 10),
        branchId:     branchId     || null,
        departmentId: departmentId || null,
        results,
      },
    }).catch(() => {});

    return res.json({
      message: 'Bulk recalculation completed',
      date:    new Date(date).toISOString().slice(0, 10),
      notes: multiAssignedCount > 0
        ? `${multiAssignedCount} employee(s) assigned to multiple branches/departments — recalculated normally`
        : null,
      results,
    });

  } catch (err) {
    console.error('adminBulkRecalculateDay error:', err);
    return res.status(500).json({ message: err.message || 'Bulk recalculation failed' });
  }
};

// ─────────────────────────────────────────────
// Bulk Close Open Attendances
// POST /admin/attendance/close-open-bulk
// body: { date, branchId?, departmentId?, userId? }
// ─────────────────────────────────────────────

exports.adminBulkCloseOpenAttendances = async (req, res) => {
  try {
    const { date, branchId, departmentId, userId } = req.body;

    if (!date)
      return res.status(400).json({ message: 'date is required' });

    
    if (branchId    && !mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'Invalid branchId' });
    if (departmentId && !mongoose.Types.ObjectId.isValid(departmentId))
      return res.status(400).json({ message: 'Invalid departmentId' });
    if (userId      && !mongoose.Types.ObjectId.isValid(userId))
      return res.status(400).json({ message: 'Invalid userId' });

    if (!userId && !branchId && !departmentId)
  return res.status(400).json({ 
    message: 'At least one of userId, branchId, or departmentId is required' 
  });

    // ── Scope check ──
    if (branchId) {
      const canAccess = await scopeGuard.canAccessBranch(req.user, branchId);
      if (!canAccess)
        return res.status(403).json({ message: 'Branch outside your scope' });
    }
    if (userId) {
      const canAccess = await scopeGuard.canAccessUser(req.user, userId);
      if (!canAccess)
        return res.status(403).json({ message: 'User outside your scope' });
    }

    const tenant   = await Tenant.findById(req.tenantId).select('timezone').lean();
    const tenantTZ = resolveTimezone(null, tenant);

    // ── جيب الموظفين المستهدفين ──
    const userQuery = {
      tenantId: req.tenantId,
      isActive: true,
      currentEmploymentStatus: 'active',
    };
    if (userId)       userQuery._id         = userId;
    if (branchId)     userQuery.branches     = branchId;
    if (departmentId) userQuery.departments  = departmentId;

    if (req.user.adminScope?.type === 'BRANCH') {
      userQuery.branches = {
        $in: req.user.adminScope.branches.map(String),
        ...(branchId ? { $eq: branchId } : {}),
      };
    }

    const users = await User.find(userQuery)
      .select('_id workTimezone workEndTime workStartTime isNightShift branches departments')
      .lean();

    if (!users.length)
      return res.status(404).json({ message: 'No active employees found' });

    const userIds = users.map(u => u._id);
    const userMap = new Map(users.map(u => [String(u._id), u]));

    // ── حدود اليوم المطلوب (UTC) ──
    // const dayStart = new Date(date);
    // dayStart.setUTCHours(0, 0, 0, 0);

const normalizedInputDate =
  normalizeDay(date, tenantTZ);

const dayStart = normalizedInputDate;

    const dayEnd = new Date(dayStart.getTime() + 48 * 60 * 60 * 1000); // +48h عشان night shift

    // ── جيب السجلات المفتوحة ──
    const openAttendances = await Attendance.find({
      tenantId:    req.tenantId,
      user:        { $in: userIds },
      checkInTime: { $gte: dayStart, $lt: dayEnd },
      checkOutTime: { $exists: false },
      invalidated:  { $ne: true },
      ...(branchId ? { branch: branchId } : {}),
    }).lean();

    if (!openAttendances.length)
      return res.json({
        message: 'No open attendance records found for the given criteria',
        results: { total: 0, success: [], skipped: [], failed: [] },
      });

    const now = new Date();
    const results = { total: openAttendances.length, success: [], skipped: [], failed: [] };

    for (const record of openAttendances) {
      const userIdStr = String(record.user);

      try {
        const user = userMap.get(userIdStr);
        if (!user) {
          results.skipped.push({ attendanceId: String(record._id), userId: userIdStr, reason: 'user_not_found' });
          continue;
        }

        // ── Payroll lock check ──
        const branchDoc = record.branch
          ? await Branch.findById(record.branch).select('timezone').lean()
          : null;
        const tz     = resolveTimezone(branchDoc, tenant);
        const shiftTZ = user.workTimezone || tz;

        const { summaryDate: daySt } = getDayBoundaries(record.checkInTime, shiftTZ);
        const year  = daySt.getUTCFullYear();
        const month = daySt.getUTCMonth() + 1;

        const payrollLocked = await PayrollRun.findOne({
          tenantId: req.tenantId,
          user:     userIdStr,
          'period.year':  year,
          'period.month': month,
          status: 'approved',
        }).lean();

        if (payrollLocked) {
          results.skipped.push({
            attendanceId: String(record._id),
            userId: userIdStr,
            reason: 'payroll_locked',
            period: { year, month },
          });
          continue;
        }

        // ── حساب expectedCheckout ──
        const workEndTime   = user.workEndTime   || '18:00';
        const workStartTime = user.workStartTime || '09:00';
        const [endHour, endMinute] = workEndTime.split(':').map(Number);
        const [startHour]          = workStartTime.split(':').map(Number);
        const offsetMin            = getTimezoneOffsetMinutes(daySt, shiftTZ);

        let expectedCheckout = new Date(
          daySt.getTime() + (endHour * 60 + endMinute) * 60000 - offsetMin * 60000
        );
        if (user.isNightShift && endHour <= startHour)
          expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

        // ── Invalidate ──
        await Attendance.updateOne(
          { _id: record._id },
          {
            $set: {
              invalidated:        true,
              invalidatedAt:      now,
              invalidatedBy:      'admin',
              invalidationReason: 'admin_bulk_close',
              autoInvalidated:    false,
              reviewRequired:     true,
              durationMinutes:    record.durationMinutes || 0,
            },
            $push: {
              notes: `[Admin] Bulk closed by ${req.user._id} at ${now.toISOString()}`,
            },
          }
        );

        // ── Recalculate ──
        const targetDate = normalizeDay(record.checkInTime, shiftTZ);
        await recalculateDayForUser(userIdStr, req.tenantId, targetDate);

        results.success.push({
          attendanceId:     String(record._id),
          userId:           userIdStr,
          expectedCheckout: expectedCheckout.toISOString(),
        });

      } catch (err) {
        console.error(`[BulkClose] Failed for attendance ${record._id}:`, err.message);
        results.failed.push({
          attendanceId: String(record._id),
          userId:       userIdStr,
          reason:       err.message,
        });
      }
    }

    await Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'admin_bulk_close_open_attendances',
      status:   'success',
      metadata: {
        date:         new Date(date).toISOString().slice(0, 10),
        branchId:     branchId     || null,
        departmentId: departmentId || null,
        userId:       userId       || null,
        results,
      },
    }).catch(() => {});

    return res.json({
      message: 'Bulk close completed',
      date:    new Date(date).toISOString().slice(0, 10),
      results,
    });

  } catch (err) {
    console.error('adminBulkCloseOpenAttendances error:', err);
    return res.status(500).json({ message: err.message || 'Bulk close failed' });
  }
};



// exports.adminCloseOpenAttendance = async (req, res) => {
//   try {
//     const { attendanceId } = req.body;

//     if (!attendanceId || !mongoose.Types.ObjectId.isValid(attendanceId))
//       return res.status(400).json({ message: 'Invalid attendanceId' });

//     const attendance = await Attendance.findOne({
//       _id:      attendanceId,
//       tenantId: req.tenantId,
//     }).populate('user', 'name email workEndTime workStartTime workTimezone isNightShift branches');

//     if (!attendance)
//       return res.status(404).json({ message: 'Attendance record not found' });

//     if (attendance.checkOutTime)
//       return res.status(400).json({ message: 'Record already has a check-out' });

//     if (attendance.invalidated)
//       return res.status(400).json({ message: 'Record already invalidated' });

//     const canAccess = await scopeGuard.canAccessUser(req.user, String(attendance.user._id));
//     if (!canAccess)
//       return res.status(403).json({ message: 'Outside your scope' });

//     // ── حساب timezone ──
//     const [tenant, branchDoc] = await Promise.all([
//       Tenant.findById(req.tenantId).select('timezone').lean(),
//       attendance.branch
//         ? Branch.findById(attendance.branch).select('timezone').lean()
//         : null,
//     ]);

//     const tenantTZ = resolveTimezone(branchDoc, tenant);
//     const shiftTZ  = attendance.user?.workTimezone || tenantTZ;

//     // ── حساب expectedCheckout زي الـ job بالظبط ──
//     const user        = attendance.user;
//     const workEndTime = user?.workEndTime || '18:00';
//     const [endHour, endMinute] = workEndTime.split(':').map(Number);
//     const [startHour]          = (user?.workStartTime || '09:00').split(':').map(Number);

//     const { summaryDate: dayStart } = getDayBoundaries(attendance.checkInTime, shiftTZ);
//     const offsetMin = getTimezoneOffsetMinutes(dayStart, shiftTZ);

//     let expectedCheckout = new Date(
//       dayStart.getTime() + (endHour * 60 + endMinute) * 60000 - offsetMin * 60000
//     );

//     if (user?.isNightShift && endHour <= startHour)
//       expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

//     const now = new Date();

//     // ── Invalidate ──
//     attendance.invalidated        = true;
//     attendance.invalidatedAt      = now;
//     attendance.invalidatedBy      = 'admin';
//     attendance.invalidationReason = 'admin_manual_close';
//     attendance.autoInvalidated    = false;
//     attendance.reviewRequired     = true;
//     attendance.notes              = (Array.isArray(attendance.notes) ? attendance.notes : [attendance.notes || ''])
//       .concat(`[Admin] Manually closed by ${req.user._id} at ${now.toISOString()}`);
//     attendance.durationMinutes    = attendance.durationMinutes || 0;

//     await attendance.save();

//     // ── Recalculate ──
//     const targetDate = normalizeDay(attendance.checkInTime, shiftTZ);
//     const summary    = await recalculateDayForUser(
//       String(attendance.user._id),
//       req.tenantId,
//       targetDate
//     );

//     await Log.create({
//       tenantId: req.tenantId,
//       userId:   req.user._id,
//       action:   'admin_close_open_attendance',
//       status:   'success',
//       metadata: {
//         attendanceId:     String(attendance._id),
//         targetUserId:     String(attendance.user._id),
//         expectedCheckout: expectedCheckout.toISOString(),
//         closedAt:         now.toISOString(),
//       },
//     }).catch(() => {});

//     return res.json({
//       message:     'Attendance closed and day recalculated',
//       attendance,
//       summary,
//     });

//   } catch (err) {
//     console.error('adminCloseOpenAttendance error:', err);
//     return res.status(500).json({ message: err.message || 'Failed to close attendance' });
//   }
// };


