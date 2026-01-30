// // ============================================
// // controllers/remotePermissionController.js
// // ============================================
// const mongoose = require('mongoose');

// const User = require('../models/User');
// const Branch = require('../models/Branch');
// const Log = require('../models/Log');
// const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');

// const normalizeDay = require('../helpers/normalizeDay');

// const { sendAlert } = require("../config/nodemailer");

// /**
//  * ✅ منح إذن عمل عن بُعد لموظف واحد
//  * الباك إند يتحقق من كل شيء - الفرونت بيرسل البيانات فقط
//  */
// exports.grantRemotePermission = async (req, res) => {
//   try {
//     const { userId, branchId, date, reason } = req.body;
//     const adminId = req.user.userId || req.user.id;

//     // 1️⃣ التحقق من صحة البيانات (الباك بيفكر)
//     const validation = validateRemotePermissionInput({
//       userId,
//       date,
//       branchId,
//       isSingle: true
//     });

//     if (!validation.valid) {
//       return res.status(400).json({ 
//         message: validation.message,
//         field: validation.field 
//       });
//     }

//     // 2️⃣ التحقق من وجود المستخدم
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'الموظف غير موجود' });
//     }

//     // 3️⃣ التحقق من حالة التوظيف
//     if (user.employmentStatus !== 'active') {
//       return res.status(403).json({ 
//         message: 'لا يمكن منح إذن لموظف غير نشط',
//         employmentStatus: user.employmentStatus
//       });
//     }

//     // 4️⃣ التحقق من الفرع (إذا كان محدداً)
//     if (branchId) {
//       const branch = await Branch.findById(branchId);
//       if (!branch) {
//         return res.status(404).json({ message: 'الفرع غير موجود' });
//       }

//       // التحقق من أن الموظف معين لهذا الفرع
//       const isAssignedToBranch = user.branches.some(
//         b => b.toString() === branchId
//       );

//       if (!isAssignedToBranch) {
//         return res.status(400).json({ 
//           message: 'الموظف غير معين لهذا الفرع',
//           userName: user.name,
//           branchName: branch.name
//         });
//       }
//     }

//     // 5️⃣ التحقق من التاريخ
//     const targetDate = new Date(date);
//     targetDate.setHours(0, 0, 0, 0);

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     if (targetDate < today) {
//       return res.status(400).json({ 
//         message: 'لا يمكن منح إذن لتاريخ في الماضي'
//       });
//     }

//     // 6️⃣ التحقق من وجود إذن سابق لنفس اليوم
//     const existingPermission = user.remotePermissions?.find(p => {
//       const pDate = new Date(p.date);
//       pDate.setHours(0, 0, 0, 0);
      
//       const branchMatches = !branchId || 
//         !p.branchId || 
//         p.branchId.toString() === branchId;

//       return pDate.getTime() === targetDate.getTime() && branchMatches;
//     });

//     if (existingPermission) {
//       return res.status(409).json({ 
//         message: 'يوجد إذن مسبق لهذا الموظف في نفس التاريخ',
//         existingPermission: {
//           date: existingPermission.date,
//           grantedAt: existingPermission.grantedAt,
//           reason: existingPermission.reason
//         }
//       });
//     }

//     // 7️⃣ منح الإذن
//     if (!user.remotePermissions) {
//       user.remotePermissions = [];
//     }

//     user.remotePermissions.push({
//       branchId: branchId || null,
//       date: targetDate,
//       grantedBy: adminId,
//       grantedAt: new Date(),
//       reason: reason || 'إذن عمل عن بُعد'
//     });

//     await user.save();
// // 📧 Notify employee (fire-and-forget)
// if (user.email) {
//   (async () => {
//     try {
//       const branchName = branchId
//         ? (await Branch.findById(branchId).select('name'))?.name
//         : 'كل الفروع';

//       const dateStr = targetDate.toLocaleDateString('ar-EG');

//       await sendAlert(
//         user.email,
//         'إذن عمل عن بُعد',
//         `
// مرحبًا ${user.name}،

// تم منحك إذن عمل عن بُعد.

// 📅 التاريخ: ${dateStr}
// 🏢 الفرع: ${branchName}
// 📝 السبب: ${reason || 'إذن عمل عن بُعد'}

// ⚠️ تنبيه مهم:
// إذن العمل عن بُعد لا يُعتبر تسجيل حضور.
// في حالة عدم عمل Check-in و Check-out سيتم احتساب اليوم غيابًا طبقًا للسياسة.

// بالتوفيق،
// إدارة الموارد البشرية
//         `
//       );
//     } catch (e) {
//       Log.create({
//         userId: adminId,
//         action: 'remotePermissionEmail',
//         status: 'warning',
//         reason: `Failed to send email to ${user.email}: ${e.message}`
//       }).catch(() => {});
//     }
//   })();
// }

//     // 8️⃣ تسجيل في اللوج
//     await Log.create({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       targetUserId: userId,
//       branchId: branchId || null,
//       status: 'success',
//       reason: `منح إذن عمل عن بُعد لـ ${user.name} بتاريخ ${date}`,
//       metadata: {
//         targetDate: date,
//         branchId,
//         reason
//       }
//     });

//     return res.json({
//       message: `تم منح إذن العمل عن بُعد لـ ${user.name} بنجاح`,
//       permission: {
//         userId: user._id,
//         userName: user.name,
//         date: targetDate,
//         branchId,
//         reason: reason || 'إذن عمل عن بُعد'
//       }
//     });

//   } catch (err) {
//     console.error('Error in grantRemotePermission:', err);
    
//     // تسجيل الخطأ في اللوج
//     await Log.create({
//       userId: req.user?.userId || req.user?.id,
//       action: 'grantRemotePermission',
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});

//     return res.status(500).json({ 
//       message: 'فشل منح الإذن',
//       error: err.message 
//     });
//   }
// };

// /**
//  * ✅ منح أذونات جماعية
//  */
// exports.bulkGrantRemotePermission = async (req, res) => {
//   try {
//     const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;
//     const adminId = req.user.userId || req.user.id;

//     // 1️⃣ التحقق من صحة البيانات
//     const validation = validateRemotePermissionInput({
//       userIds,
//       branchId,
//       date,
//       dateFrom,
//       dateTo,
//       isBulk: true
//     });

//     if (!validation.valid) {
//       return res.status(400).json({ 
//         message: validation.message,
//         field: validation.field 
//       });
//     }

//     // 2️⃣ تحديد قائمة المستخدمين
//     let users = [];

//     if (userIds && Array.isArray(userIds) && userIds.length > 0) {
//       // وضع: موظفين محددين
//       users = await User.find({ 
//         _id: { $in: userIds },
//         employmentStatus: 'active'
//       });

//       if (users.length === 0) {
//         return res.status(404).json({ 
//           message: 'لم يتم العثور على موظفين نشطين'
//         });
//       }

//       if (users.length < userIds.length) {
//         const foundIds = users.map(u => u._id.toString());
//         const notFoundIds = userIds.filter(id => !foundIds.includes(id));
        
//         return res.status(400).json({ 
//           message: 'بعض الموظفين غير موجودين أو غير نشطين',
//           notFoundCount: notFoundIds.length
//         });
//       }

//     } else if (branchId) {
//       // وضع: كل موظفين فرع
//       const branch = await Branch.findById(branchId);
//       if (!branch) {
//         return res.status(404).json({ message: 'الفرع غير موجود' });
//       }

//       users = await User.find({ 
//         branches: branchId,
//         employmentStatus: 'active'
//       });

//       if (users.length === 0) {
//         return res.status(404).json({ 
//           message: `لا يوجد موظفين نشطين في فرع ${branch.name}`
//         });
//       }

//     } else {
//       return res.status(400).json({ 
//         message: 'يجب تحديد موظفين أو فرع'
//       });
//     }

//     // 3️⃣ تحديد التواريخ
//     const targetDates = [];
    
//     if (date) {
//       // يوم واحد
//       const d = new Date(date);
//       d.setHours(0, 0, 0, 0);
//       targetDates.push(d);
//     } else if (dateFrom) {
//       // فترة
//       const from = new Date(dateFrom);
//       from.setHours(0, 0, 0, 0);
      
//       const to = dateTo ? new Date(dateTo) : new Date(dateFrom);
//       to.setHours(0, 0, 0, 0);

//       // حد أقصى 30 يوم
//       const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
//       if (diffDays > 30) {
//         return res.status(400).json({ 
//           message: 'لا يمكن منح أذونات لأكثر من 30 يوم مرة واحدة'
//         });
//       }

//       for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
//         targetDates.push(new Date(d));
//       }
//     }

//     // 4️⃣ منح الأذونات
//     let successCount = 0;
//     let skippedCount = 0;
//     const results = [];

//     for (const user of users) {
//       if (!user.remotePermissions) {
//         user.remotePermissions = [];
//       }

//       // 📧 Notify employees (bulk – fire-and-forget)
// (async () => {
//   for (const user of users) {
//     if (!user.email) continue;

//     try {
//       const branchName = branchId
//         ? (await Branch.findById(branchId).select('name'))?.name
//         : 'كل الفروع';

//       const fromStr = targetDates[0].toLocaleDateString('ar-EG');
//       const toStr =
//         targetDates[targetDates.length - 1].toLocaleDateString('ar-EG');

//       await sendAlert(
//         user.email,
//         'إذن عمل عن بُعد',
//         `
// مرحبًا ${user.name}،

// تم منحك إذن عمل عن بُعد.

// 📅 الفترة: من ${fromStr} إلى ${toStr}
// 🏢 الفرع: ${branchName}
// 📝 السبب: ${reason || 'إذن جماعي للعمل عن بُعد'}

// ⚠️ تنبيه مهم:
// إذن العمل عن بُعد لا يُعتبر تسجيل حضور.
// عدم تسجيل Check-in و Check-out يؤدي لاحتساب اليوم غيابًا طبقًا للسياسة.

// إدارة الموارد البشرية
//         `
//       );
//     } catch (e) {
//       Log.create({
//         userId: adminId,
//         action: 'bulkRemotePermissionEmail',
//         status: 'warning',
//         reason: `Failed to send email to ${user.email}: ${e.message}`
//       }).catch(() => {});
//     }
//   }
// })();

//       for (const targetDate of targetDates) {
//         // التحقق من عدم وجود إذن سابق
//         const exists = user.remotePermissions.some(p => {
//           const pDate = new Date(p.date);
//           pDate.setHours(0, 0, 0, 0);
          
//           const branchMatches = !branchId || 
//             !p.branchId || 
//             p.branchId.toString() === branchId;

//           return pDate.getTime() === targetDate.getTime() && branchMatches;
//         });

//         if (!exists) {
//           user.remotePermissions.push({
//             branchId: branchId || null,
//             date: new Date(targetDate),
//             grantedBy: adminId,
//             grantedAt: new Date(),
//             reason: reason || 'إذن جماعي للعمل عن بُعد'
//           });
//           successCount++;
//         } else {
//           skippedCount++;
//         }
//       }

//       await user.save();
//       results.push({
//         userId: user._id,
//         userName: user.name,
//         permissionsAdded: targetDates.length
//       });
//     }

//     // 5️⃣ تسجيل في اللوج
//     await Log.create({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       branchId: branchId || null,
//       status: 'success',
//       reason: `منح أذونات جماعية لـ ${users.length} موظف، ${targetDates.length} أيام`,
//       metadata: {
//         usersCount: users.length,
//         datesCount: targetDates.length,
//         successCount,
//         skippedCount,
//         dateRange: {
//           from: targetDates[0],
//           to: targetDates[targetDates.length - 1]
//         }
//       }
//     });

//     return res.json({
//       message: `تم منح الأذونات بنجاح`,
//       usersCount: users.length,
//       datesCount: targetDates.length,
//       successCount,
//       skippedCount,
//       results
//     });

//   } catch (err) {
//     console.error('Error in bulkGrantRemotePermission:', err);
    
//     await Log.create({
//       userId: req.user?.userId || req.user?.id,
//       action: 'bulkGrantRemotePermission',
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});

//     return res.status(500).json({ 
//       message: 'فشل منح الأذونات',
//       error: err.message 
//     });
//   }
// };
// /**
//  * 📋 Get all remote permissions with pagination
//  * Query params: page, limit, branchId, userId, status, search, dateFrom, dateTo
//  */
// exports.getRemotePermissions = async (req, res) => {
//   try {
//     const {
//       page = 1,
//       limit = 20,
//       branchId,
//       userId,
//       status = 'active', // active, expired, all
//       search,
//       dateFrom,
//       dateTo,
//       sortBy = 'date',
//       sortOrder = 'desc'
//     } = req.query;

//     const pageNum = parseInt(page);
//     const limitNum = parseInt(limit);
//     const skip = (pageNum - 1) * limitNum;

//     // 1️⃣ بناء الـ aggregation pipeline
//     const pipeline = [];

//     // Match users
//     const userMatch = {};
//     if (userId) {
//       userMatch._id = mongoose.Types.ObjectId(userId);
//     }

//     pipeline.push({
//       $match: userMatch
//     });

//     // Unwind permissions
//     pipeline.push({
//       $unwind: {
//         path: '$remotePermissions',
//         preserveNullAndEmptyArrays: false
//       }
//     });

//     // Match permissions
//     const permissionMatch = {};

//     // Filter by branch
//     if (branchId && branchId !== 'all') {
//       permissionMatch.$or = [
//         { 'remotePermissions.branchId': mongoose.Types.ObjectId(branchId) },
//         { 'remotePermissions.branchId': null }
//       ];
//     }

//     // Filter by date range
//     if (dateFrom || dateTo) {
//       permissionMatch['remotePermissions.date'] = {};
//       if (dateFrom) {
//         permissionMatch['remotePermissions.date'].$gte = new Date(dateFrom);
//       }
//       if (dateTo) {
//         const endDate = new Date(dateTo);
//         endDate.setHours(23, 59, 59, 999);
//         permissionMatch['remotePermissions.date'].$lte = endDate;
//       }
//     }

//     // Filter by status
//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     if (status === 'active') {
//       permissionMatch['remotePermissions.date'] = {
//         ...permissionMatch['remotePermissions.date'],
//         $gte: today
//       };
//       permissionMatch['remotePermissions.revoked'] = { $ne: true };
//     } else if (status === 'expired') {
//       permissionMatch['remotePermissions.date'] = {
//         ...permissionMatch['remotePermissions.date'],
//         $lt: today
//       };
//     } else if (status === 'revoked') {
//       permissionMatch['remotePermissions.revoked'] = true;
//     }

//     if (Object.keys(permissionMatch).length > 0) {
//       pipeline.push({ $match: permissionMatch });
//     }

//     // Lookup branch info
//     pipeline.push({
//       $lookup: {
//         from: 'branches',
//         localField: 'remotePermissions.branchId',
//         foreignField: '_id',
//         as: 'branchInfo'
//       }
//     });

//     // Lookup granted by user
//     pipeline.push({
//       $lookup: {
//         from: 'users',
//         localField: 'remotePermissions.grantedBy',
//         foreignField: '_id',
//         as: 'grantedByInfo'
//       }
//     });

//     // Project fields
//     pipeline.push({
//       $project: {
//         userId: '$_id',
//         userName: '$name',
//         userEmail: '$email',
//         permission: {
//           _id: '$remotePermissions._id',
//           date: '$remotePermissions.date',
//           branchId: '$remotePermissions.branchId',
//           branchName: { $arrayElemAt: ['$branchInfo.name', 0] },
//           grantedBy: '$remotePermissions.grantedBy',
//           grantedByName: { $arrayElemAt: ['$grantedByInfo.name', 0] },
//           grantedAt: '$remotePermissions.grantedAt',
//           reason: '$remotePermissions.reason',
//           revoked: '$remotePermissions.revoked',
//           revokedAt: '$remotePermissions.revokedAt',
//           revokedBy: '$remotePermissions.revokedBy',
//           revokedReason: '$remotePermissions.revokedReason'
//         }
//       }
//     });

//     // Search filter
//     if (search) {
//       pipeline.push({
//         $match: {
//           $or: [
//             { userName: { $regex: search, $options: 'i' } },
//             { userEmail: { $regex: search, $options: 'i' } },
//             { 'permission.branchName': { $regex: search, $options: 'i' } }
//           ]
//         }
//       });
//     }

//     // Count total
//     const countPipeline = [...pipeline, { $count: 'total' }];
//     const countResult = await User.aggregate(countPipeline);
//     const total = countResult[0]?.total || 0;

//     // Sort
//     const sortField = sortBy === 'date' ? 'permission.date' : 'userName';
//     pipeline.push({
//       $sort: { [sortField]: sortOrder === 'asc' ? 1 : -1 }
//     });

//     // Pagination
//     pipeline.push({ $skip: skip });
//     pipeline.push({ $limit: limitNum });

//     // Execute
//     const permissions = await User.aggregate(pipeline);

//     return res.json({
//       permissions,
//       pagination: {
//         page: pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('Error fetching permissions:', err);
//     return res.status(500).json({
//       message: 'فشل جلب الأذونات',
//       error: err.message
//     });
//   }
// };

// /**
//  * ❌ Revoke remote permission
//  */
// exports.revokeRemotePermission = async (req, res) => {
//   try {
//     const { userId, permissionId } = req.params;
//     const { reason } = req.body;
//     const adminId = req.user.userId || req.user.id;

//     // Find user
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'المستخدم غير موجود' });
//     }

//     // Find permission
//     const permission = user.remotePermissions.id(permissionId);
//     if (!permission) {
//       return res.status(404).json({ message: 'الإذن غير موجود' });
//     }

//     // Check if already revoked
//     if (permission.revoked) {
//       return res.status(400).json({
//         message: 'هذا الإذن ملغي بالفعل',
//         revokedAt: permission.revokedAt
//       });
//     }

//     // Revoke
//     permission.revoked = true;
//     permission.revokedAt = new Date();
//     permission.revokedBy = adminId;
//     permission.revokedReason = reason || 'تم الإلغاء من قبل الإدارة';

//     await user.save();

//     // Log
//     await Log.create({
//       userId: adminId,
//       action: 'revokeRemotePermission',
//       targetUserId: userId,
//       status: 'success',
//       reason: `إلغاء إذن عمل عن بُعد لـ ${user.name} بتاريخ ${permission.date}`,
//       metadata: {
//         permissionId,
//         date: permission.date,
//         reason: reason || 'تم الإلغاء من قبل الإدارة'
//       }
//     });

//     return res.json({
//       message: 'تم إلغاء الإذن بنجاح',
//       permission
//     });

//   } catch (err) {
//     console.error('Error revoking permission:', err);
//     return res.status(500).json({
//       message: 'فشل إلغاء الإذن',
//       error: err.message
//     });
//   }
// };

// /**
//  * 📊 Get permissions statistics
//  */
// exports.getPermissionsStats = async (req, res) => {
//   try {
//     const { branchId, dateFrom, dateTo } = req.query;

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     const pipeline = [
//       { $unwind: '$remotePermissions' },
//       {
//         $match: {
//           'remotePermissions.revoked': { $ne: true }
//         }
//       }
//     ];

//     // Filter by branch
//     if (branchId && branchId !== 'all') {
//       pipeline.push({
//         $match: {
//           $or: [
//             { 'remotePermissions.branchId': mongoose.Types.ObjectId(branchId) },
//             { 'remotePermissions.branchId': null }
//           ]
//         }
//       });
//     }

//     // Filter by date range
//     if (dateFrom || dateTo) {
//       const dateMatch = {};
//       if (dateFrom) {
//         dateMatch.$gte = new Date(dateFrom);
//       }
//       if (dateTo) {
//         const endDate = new Date(dateTo);
//         endDate.setHours(23, 59, 59, 999);
//         dateMatch.$lte = endDate;
//       }
//       pipeline.push({
//         $match: { 'remotePermissions.date': dateMatch }
//       });
//     }

//     pipeline.push({
//       $group: {
//         _id: null,
//         total: { $sum: 1 },
//         active: {
//           $sum: {
//             $cond: [
//               { $gte: ['$remotePermissions.date', today] },
//               1,
//               0
//             ]
//           }
//         },
//         expired: {
//           $sum: {
//             $cond: [
//               { $lt: ['$remotePermissions.date', today] },
//               1,
//               0
//             ]
//           }
//         },
//         uniqueUsers: { $addToSet: '$_id' }
//       }
//     });

//     pipeline.push({
//       $project: {
//         _id: 0,
//         total: 1,
//         active: 1,
//         expired: 1,
//         uniqueUsers: { $size: '$uniqueUsers' }
//       }
//     });

//     const result = await User.aggregate(pipeline);

//     return res.json(
//       result[0] || {
//         total: 0,
//         active: 0,
//         expired: 0,
//         uniqueUsers: 0
//       }
//     );

//   } catch (err) {
//     console.error('Error getting stats:', err);
//     return res.status(500).json({
//       message: 'فشل جلب الإحصائيات',
//       error: err.message
//     });
//   }
// };


// ============================================
// controllers/remotePermissionController.js
// ============================================
const mongoose = require('mongoose');

const User = require('../models/User');
const Branch = require('../models/Branch');
const Log = require('../models/Log');
const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');

const normalizeDay = require('../helpers/normalizeDay');

const { sendAlert } = require("../config/nodemailer");

/**
 * ✅ Grant remote work permission (single employee)
 * Backend validates everything – frontend only sends data
 */
exports.grantRemotePermission = async (req, res) => {
  try {
    const { userId, branchId, date, reason } = req.body;
    const adminId = req.user.userId || req.user.id;

    // 1️⃣ Validate input
    const validation = validateRemotePermissionInput({
      userId,
      date,
      branchId,
      isSingle: true
    });

    if (!validation.valid) {
      return res.status(400).json({
    code: validation.code,
        field: validation.field
      });
    }

    // 2️⃣ Check user existence
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // 3️⃣ Check employment status
    if (user.employmentStatus !== 'active') {
      return res.status(403).json({
        message: 'Cannot grant permission to an inactive employee',
        employmentStatus: user.employmentStatus
      });
    }

    // 4️⃣ Validate branch (if provided)
    if (branchId) {
      const branch = await Branch.findById(branchId);
      if (!branch) {
        return res.status(404).json({ message: 'Branch not found' });
      }

      const isAssignedToBranch = user.branches.some(
        b => b.toString() === branchId
      );

      if (!isAssignedToBranch) {
        return res.status(400).json({
          message: 'Employee is not assigned to this branch',
          userName: user.name,
          branchName: branch.name
        });
      }
    }

    // 5️⃣ Validate date
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (targetDate < today) {
      return res.status(400).json({
        message: 'Cannot grant permission for a past date'
      });
    }

    // 6️⃣ Check for existing permission on the same date
 const existingPermission = user.remotePermissions?.find(p => {
  // تجاهل أي إذن متلغى
  if (p.revoked) return false;

  const pDate = new Date(p.date);
  pDate.setHours(0, 0, 0, 0);

  const branchMatches =
    !branchId ||
    !p.branchId ||
    p.branchId.toString() === branchId;

  return (
    pDate.getTime() === targetDate.getTime() &&
    branchMatches
  );
});


    if (existingPermission) {
      return res.status(409).json({
        message: 'A remote work permission already exists for this employee on the same date',
        existingPermission: {
          date: existingPermission.date,
          grantedAt: existingPermission.grantedAt,
          reason: existingPermission.reason
        }
      });
    }

    // 7️⃣ Grant permission
    if (!user.remotePermissions) {
      user.remotePermissions = [];
    }

    user.remotePermissions.push({
      branchId: branchId || null,
      date: targetDate,
      grantedBy: adminId,
      grantedAt: new Date(),
      reason: reason || 'Remote work permission'
    });

    await user.save();

    // 📧 Notify employee (fire-and-forget)
    if (user.email) {
      (async () => {
        try {
          const branchName = branchId
            ? (await Branch.findById(branchId).select('name'))?.name
            : 'All branches';

          const dateStr = targetDate.toLocaleDateString('en-GB');

          await sendAlert(
            user.email,
            'Remote Work Permission Granted',
            `
Hello ${user.name},

You have been granted a remote work permission.

📅 Date: ${dateStr}
🏢 Branch: ${branchName}
📝 Reason: ${reason || 'Remote work permission'}

⚠️ Important Notice:
Remote work permission does NOT count as attendance.
If you do not perform check-in and check-out, the day will be considered absent according to company policy.

Best regards,
Human Resources Department
            `
          );
        } catch (e) {
          Log.create({
            userId: adminId,
            action: 'remotePermissionEmail',
            status: 'warning',
            reason: `Failed to send email to ${user.email}: ${e.message}`
          }).catch(() => {});
        }
      })();
    }

    // 8️⃣ Log action
    await Log.create({
      userId: adminId,
      action: 'grantRemotePermission',
      targetUserId: userId,
      branchId: branchId || null,
      status: 'success',
      reason: `Granted remote work permission to ${user.name} on ${date}`,
      metadata: {
        targetDate: date,
        branchId,
        reason
      }
    });

    return res.json({
      message: `Remote work permission granted successfully for ${user.name}`,
      permission: {
        userId: user._id,
        userName: user.name,
        date: targetDate,
        branchId,
        reason: reason || 'Remote work permission'
      }
    });

  } catch (err) {
    console.error('Error in grantRemotePermission:', err);

    await Log.create({
      userId: req.user?.userId || req.user?.id,
      action: 'grantRemotePermission',
      status: 'error',
      reason: err.message
    }).catch(() => {});

    return res.status(500).json({
      message: 'Failed to grant remote work permission',
      error: err.message
    });
  }
};

/**
 * ✅ Bulk grant remote work permissions
 */
exports.bulkGrantRemotePermission = async (req, res) => {
  try {
    const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;
    const adminId = req.user.userId || req.user.id;

    // 1️⃣ Validate input
    const validation = validateRemotePermissionInput({
      userIds,
      branchId,
      date,
      dateFrom,
      dateTo,
      isBulk: true
    });

    if (!validation.valid) {
      return res.status(400).json({
    code: validation.code,
        field: validation.field
      });
    }

    // 2️⃣ Resolve users list
    let users = [];

    if (userIds && Array.isArray(userIds) && userIds.length > 0) {
      users = await User.find({
        _id: { $in: userIds },
        employmentStatus: 'active'
      });

      if (users.length === 0) {
        return res.status(404).json({
          message: 'No active employees found'
        });
      }

      if (users.length < userIds.length) {
        return res.status(400).json({
          message: 'Some employees were not found or are inactive'
        });
      }

    } else if (branchId) {
      const branch = await Branch.findById(branchId);
      if (!branch) {
        return res.status(404).json({ message: 'Branch not found' });
      }

      users = await User.find({
        branches: branchId,
        employmentStatus: 'active'
      });

      if (users.length === 0) {
        return res.status(404).json({
          message: `No active employees found in branch ${branch.name}`
        });
      }

    } else {
      return res.status(400).json({
        message: 'You must specify employees or a branch'
      });
    }

    // 3️⃣ Resolve dates
    const targetDates = [];

    if (date) {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      targetDates.push(d);
    } else if (dateFrom) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);

      const to = dateTo ? new Date(dateTo) : new Date(dateFrom);
      to.setHours(0, 0, 0, 0);

      const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
      if (diffDays > 30) {
        return res.status(400).json({
          message: 'Cannot grant permissions for more than 30 days at once'
        });
      }

      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
        targetDates.push(new Date(d));
      }
    }

    // 4️⃣ Grant permissions
    let successCount = 0;
    let skippedCount = 0;
    const results = [];

    for (const user of users) {
      if (!user.remotePermissions) {
        user.remotePermissions = [];
      }

      // 📧 Bulk notify (fire-and-forget)
      (async () => {
        for (const u of users) {
          if (!u.email) continue;

          try {
            const branchName = branchId
              ? (await Branch.findById(branchId).select('name'))?.name
              : 'All branches';

            const fromStr = targetDates[0].toLocaleDateString('en-GB');
            const toStr = targetDates[targetDates.length - 1].toLocaleDateString('en-GB');

            await sendAlert(
              u.email,
              'Remote Work Permission Granted',
              `
Hello ${u.name},

You have been granted a remote work permission.

📅 Period: ${fromStr} to ${toStr}
🏢 Branch: ${branchName}
📝 Reason: ${reason || 'Bulk remote work permission'}

⚠️ Important Notice:
Remote work permission does NOT count as attendance.
Failure to check in and check out may result in absence deductions according to company policy.

Human Resources Department
              `
            );
          } catch (e) {
            Log.create({
              userId: adminId,
              action: 'bulkRemotePermissionEmail',
              status: 'warning',
              reason: `Failed to send email to ${u.email}: ${e.message}`
            }).catch(() => {});
          }
        }
      })();

      for (const targetDate of targetDates) {
        // const exists = user.remotePermissions.some(p => {
        //   const pDate = new Date(p.date);
        //   pDate.setHours(0, 0, 0, 0);

        //   const branchMatches =
        //     !branchId ||
        //     !p.branchId ||
        //     p.branchId.toString() === branchId;

        //   return pDate.getTime() === targetDate.getTime() && branchMatches;
        // });
const exists = user.remotePermissions.some(p => {
  if (p.revoked) return false;

  const pDate = new Date(p.date);
  pDate.setHours(0, 0, 0, 0);

  const branchMatches =
    !branchId ||
    !p.branchId ||
    p.branchId.toString() === branchId;

  return (
    pDate.getTime() === targetDate.getTime() &&
    branchMatches
  );
});

        if (!exists) {
          user.remotePermissions.push({
            branchId: branchId || null,
            date: new Date(targetDate),
            grantedBy: adminId,
            grantedAt: new Date(),
            reason: reason || 'Bulk remote work permission'
          });
          successCount++;
        } else {
          skippedCount++;
        }
      }

      await user.save();
      results.push({
        userId: user._id,
        userName: user.name,
        permissionsAdded: targetDates.length
      });
    }

    // 5️⃣ Log action
    await Log.create({
      userId: adminId,
      action: 'bulkGrantRemotePermission',
      branchId: branchId || null,
      status: 'success',
      reason: `Bulk remote permissions granted to ${users.length} employees for ${targetDates.length} days`,
      metadata: {
        usersCount: users.length,
        datesCount: targetDates.length,
        successCount,
        skippedCount
      }
    });

    return res.json({
      message: 'Remote permissions granted successfully',
      usersCount: users.length,
      datesCount: targetDates.length,
      successCount,
      skippedCount,
      results
    });

  } catch (err) {
    console.error('Error in bulkGrantRemotePermission:', err);

    await Log.create({
      userId: req.user?.userId || req.user?.id,
      action: 'bulkGrantRemotePermission',
      status: 'error',
      reason: err.message
    }).catch(() => {});

    return res.status(500).json({
      message: 'Failed to grant remote permissions',
      error: err.message
    });
  }
};

/**
 * 📋 Get all remote permissions with pagination
 */
// exports.getRemotePermissions = async (req, res) => {
//   try {
//     const {
//       page = 1,
//       limit = 20,
//       branchId,
//       userId,
//       status = 'active',
//       search,
//       dateFrom,
//       dateTo,
//       sortBy = 'date',
//       sortOrder = 'desc'
//     } = req.query;

//     const pageNum = parseInt(page);
//     const limitNum = parseInt(limit);
//     const skip = (pageNum - 1) * limitNum;

//     const pipeline = [];

//     const userMatch = {};
//     if (userId) {
//       userMatch._id = mongoose.Types.ObjectId(userId);
//     }

//     pipeline.push({ $match: userMatch });

//     pipeline.push({
//       $unwind: {
//         path: '$remotePermissions',
//         preserveNullAndEmptyArrays: false
//       }
//     });

//     const permissionMatch = {};

//     if (branchId && branchId !== 'all') {
//       permissionMatch.$or = [
//         { 'remotePermissions.branchId': mongoose.Types.ObjectId(branchId) },
//         { 'remotePermissions.branchId': null }
//       ];
//     }

//     if (dateFrom || dateTo) {
//       permissionMatch['remotePermissions.date'] = {};
//       if (dateFrom) permissionMatch['remotePermissions.date'].$gte = new Date(dateFrom);
//       if (dateTo) {
//         const endDate = new Date(dateTo);
//         endDate.setHours(23, 59, 59, 999);
//         permissionMatch['remotePermissions.date'].$lte = endDate;
//       }
//     }

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     if (status === 'active') {
//       permissionMatch['remotePermissions.date'] = {
//         ...permissionMatch['remotePermissions.date'],
//         $gte: today
//       };
//       permissionMatch['remotePermissions.revoked'] = { $ne: true };
//     } else if (status === 'expired') {
//       permissionMatch['remotePermissions.date'] = {
//         ...permissionMatch['remotePermissions.date'],
//         $lt: today
//       };
//     } else if (status === 'revoked') {
//       permissionMatch['remotePermissions.revoked'] = true;
//     }

//     if (Object.keys(permissionMatch).length) {
//       pipeline.push({ $match: permissionMatch });
//     }

//     pipeline.push({
//       $lookup: {
//         from: 'branches',
//         localField: 'remotePermissions.branchId',
//         foreignField: '_id',
//         as: 'branchInfo'
//       }
//     });

//     pipeline.push({
//       $lookup: {
//         from: 'users',
//         localField: 'remotePermissions.grantedBy',
//         foreignField: '_id',
//         as: 'grantedByInfo'
//       }
//     });

//     pipeline.push({
//       $project: {
//         userId: '$_id',
//         userName: '$name',
//         userEmail: '$email',
//         permission: {
//           _id: '$remotePermissions._id',
//           date: '$remotePermissions.date',
//           branchId: '$remotePermissions.branchId',
//           branchName: { $arrayElemAt: ['$branchInfo.name', 0] },
//           grantedBy: '$remotePermissions.grantedBy',
//           grantedByName: { $arrayElemAt: ['$grantedByInfo.name', 0] },
//           grantedAt: '$remotePermissions.grantedAt',
//           reason: '$remotePermissions.reason',
//           revoked: '$remotePermissions.revoked',
//           revokedAt: '$remotePermissions.revokedAt',
//           revokedBy: '$remotePermissions.revokedBy',
//           revokedReason: '$remotePermissions.revokedReason'
//         }
//       }
//     });

//     if (search) {
//       pipeline.push({
//         $match: {
//           $or: [
//             { userName: { $regex: search, $options: 'i' } },
//             { userEmail: { $regex: search, $options: 'i' } },
//             { 'permission.branchName': { $regex: search, $options: 'i' } }
//           ]
//         }
//       });
//     }

//     const countPipeline = [...pipeline, { $count: 'total' }];
//     const countResult = await User.aggregate(countPipeline);
//     const total = countResult[0]?.total || 0;

//     const sortField = sortBy === 'date' ? 'permission.date' : 'userName';
//     pipeline.push({ $sort: { [sortField]: sortOrder === 'asc' ? 1 : -1 } });
//     pipeline.push({ $skip: skip });
//     pipeline.push({ $limit: limitNum });

//     const permissions = await User.aggregate(pipeline);

//     return res.json({
//       permissions,
//       pagination: {
//         page: pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('Error fetching permissions:', err);
//     return res.status(500).json({
//       message: 'Failed to fetch permissions',
//       error: err.message
//     });
//   }
// };
exports.getRemotePermissions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      branchId,
      userId,
      status = 'active', // active | expired | revoked | all
      search,
      dateFrom,
      dateTo,
      sortBy = 'date',
      sortOrder = 'desc'
    } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const pipeline = [];

    /* =======================
       1️⃣ Match user (optional)
       ======================= */
    const userMatch = {};
    if (userId) {
      userMatch._id = new mongoose.Types.ObjectId(userId);
    }
    pipeline.push({ $match: userMatch });

    /* =======================
       2️⃣ Unwind permissions
       ======================= */
    pipeline.push({
      $unwind: {
        path: '$remotePermissions',
        preserveNullAndEmptyArrays: false
      }
    });

    /* =======================
       3️⃣ Build permission match
       ======================= */
    const permissionMatch = {};

    // 🔹 Branch filter (STRICT – no null mixing)
    if (branchId && branchId !== 'all') {
      permissionMatch['remotePermissions.branchId'] =
        new mongoose.Types.ObjectId(branchId);
    }

    // 🔹 Date filter (single source of truth)
    const dateFilter = {};

    if (dateFrom) {
      dateFilter.$gte = new Date(dateFrom);
    }

    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      dateFilter.$lte = endDate;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 🔹 Status logic
    if (status === 'active') {
      dateFilter.$gte = dateFilter.$gte
        ? new Date(Math.max(dateFilter.$gte.getTime(), today.getTime()))
        : today;

      permissionMatch['remotePermissions.revoked'] = { $ne: true };
    }

    if (status === 'expired') {
      dateFilter.$lt = today;
    }

    if (status === 'revoked') {
      permissionMatch['remotePermissions.revoked'] = true;
    }

    if (Object.keys(dateFilter).length) {
      permissionMatch['remotePermissions.date'] = dateFilter;
    }

    if (Object.keys(permissionMatch).length) {
      pipeline.push({ $match: permissionMatch });
    }

    /* =======================
       4️⃣ Lookups
       ======================= */
    pipeline.push({
      $lookup: {
        from: 'branches',
        localField: 'remotePermissions.branchId',
        foreignField: '_id',
        as: 'branchInfo'
      }
    });

    pipeline.push({
      $lookup: {
        from: 'users',
        localField: 'remotePermissions.grantedBy',
        foreignField: '_id',
        as: 'grantedByInfo'
      }
    });

    /* =======================
       5️⃣ Projection
       ======================= */
    pipeline.push({
      $project: {
        userId: '$_id',
        userName: '$name',
        userEmail: '$email',
        permission: {
          _id: '$remotePermissions._id',
          date: '$remotePermissions.date',
          branchId: '$remotePermissions.branchId',
          branchName: { $arrayElemAt: ['$branchInfo.name', 0] },
          grantedBy: '$remotePermissions.grantedBy',
          grantedByName: { $arrayElemAt: ['$grantedByInfo.name', 0] },
          grantedAt: '$remotePermissions.grantedAt',
          reason: '$remotePermissions.reason',
          revoked: '$remotePermissions.revoked',
          revokedAt: '$remotePermissions.revokedAt',
          revokedBy: '$remotePermissions.revokedBy',
          revokedReason: '$remotePermissions.revokedReason'
        }
      }
    });

    /* =======================
       6️⃣ Search
       ======================= */
    if (search) {
      pipeline.push({
        $match: {
          $or: [
            { userName: { $regex: search, $options: 'i' } },
            { userEmail: { $regex: search, $options: 'i' } },
            { 'permission.branchName': { $regex: search, $options: 'i' } }
          ]
        }
      });
    }

    /* =======================
       7️⃣ Count
       ======================= */
    const countPipeline = [...pipeline, { $count: 'total' }];
    const countResult = await User.aggregate(countPipeline);
    const total = countResult[0]?.total || 0;

    /* =======================
       8️⃣ Sort + pagination
       ======================= */
    const sortField = sortBy === 'date' ? 'permission.date' : 'userName';
    pipeline.push({ $sort: { [sortField]: sortOrder === 'asc' ? 1 : -1 } });
    pipeline.push({ $skip: skip });
    pipeline.push({ $limit: limitNum });

    const permissions = await User.aggregate(pipeline);

    return res.json({
      permissions,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });

  } catch (err) {
    console.error('Error fetching permissions:', err);
    return res.status(500).json({
      message: 'Failed to fetch permissions',
      error: err.message
    });
  }
};


/**
 * ❌ Revoke remote permission
 */
// exports.revokeRemotePermission = async (req, res) => {
//   try {
//     const { userId, permissionId } = req.params;
//     const { reason } = req.body;
//     const adminId = req.user.userId || req.user.id;

//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const permission = user.remotePermissions.id(permissionId);
//     if (!permission) {
//       return res.status(404).json({ message: 'Permission not found' });
//     }

//     if (permission.revoked) {
//       return res.status(400).json({
//         message: 'This permission is already revoked',
//         revokedAt: permission.revokedAt
//       });
//     }

//     permission.revoked = true;
//     permission.revokedAt = new Date();
//     permission.revokedBy = adminId;
//     permission.revokedReason = reason || 'Revoked by admin';

//     await user.save();

//     await Log.create({
//       userId: adminId,
//       action: 'revokeRemotePermission',
//       targetUserId: userId,
//       status: 'success',
//       reason: `Remote work permission revoked for ${user.name} on ${permission.date}`,
//       metadata: {
//         permissionId,
//         date: permission.date,
//         reason: reason || 'Revoked by admin'
//       }
//     });

//     return res.json({
//       message: 'Remote permission revoked successfully',
//       permission
//     });

//   } catch (err) {
//     console.error('Error revoking permission:', err);
//     return res.status(500).json({
//       message: 'Failed to revoke permission',
//       error: err.message
//     });
//   }
// };
exports.revokeRemotePermission = async (req, res) => {
  try {
    const { userId, permissionId } = req.params;
    const { reason } = req.body || {};
    const adminId = req.user.userId || req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const permission = user.remotePermissions.id(permissionId);
    if (!permission) {
      return res.status(404).json({ message: 'Permission not found' });
    }

    // 🔴 NEW: block expired permissions
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const permissionDate = new Date(permission.date);
    permissionDate.setHours(0, 0, 0, 0);

    if (permissionDate < today) {
      return res.status(400).json({
        message: 'Expired permissions cannot be revoked'
      });
    }

    if (permission.revoked) {
      return res.status(400).json({
        message: 'This permission is already revoked'
      });
    }

    permission.revoked = true;
    permission.revokedAt = new Date();
    permission.revokedBy = adminId;
    permission.revokedReason = reason || 'Revoked by admin';

    await user.save();

    return res.json({
      message: 'Remote permission revoked successfully',
      permission
    });

  } catch (err) {
    console.error('Error revoking permission:', err);
    return res.status(500).json({
      message: 'Failed to revoke permission',
      error: err.message
    });
  }
};

/**
 * 📊 Get permissions statistics
 */
// exports.getPermissionsStats = async (req, res) => {
//   try {
//     const { branchId, dateFrom, dateTo } = req.query;

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     const pipeline = [
//       { $unwind: '$remotePermissions' },
//       { $match: { 'remotePermissions.revoked': { $ne: true } } }
//     ];

//     if (branchId && branchId !== 'all') {
//       pipeline.push({
//         $match: {
//           $or: [
//             { 'remotePermissions.branchId': mongoose.Types.ObjectId(branchId) },
//             { 'remotePermissions.branchId': null }
//           ]
//         }
//       });
//     }

//     if (dateFrom || dateTo) {
//       const dateMatch = {};
//       if (dateFrom) dateMatch.$gte = new Date(dateFrom);
//       if (dateTo) {
//         const endDate = new Date(dateTo);
//         endDate.setHours(23, 59, 59, 999);
//         dateMatch.$lte = endDate;
//       }
//       pipeline.push({ $match: { 'remotePermissions.date': dateMatch } });
//     }

//     pipeline.push({
//       $group: {
//         _id: null,
//         total: { $sum: 1 },
//         active: {
//           $sum: {
//             $cond: [{ $gte: ['$remotePermissions.date', today] }, 1, 0]
//           }
//         },
//         expired: {
//           $sum: {
//             $cond: [{ $lt: ['$remotePermissions.date', today] }, 1, 0]
//           }
//         },
//         uniqueUsers: { $addToSet: '$_id' }
//       }
//     });

//     pipeline.push({
//       $project: {
//         _id: 0,
//         total: 1,
//         active: 1,
//         expired: 1,
//         uniqueUsers: { $size: '$uniqueUsers' }
//       }
//     });

//     const result = await User.aggregate(pipeline);

//     return res.json(
//       result[0] || { total: 0, active: 0, expired: 0, uniqueUsers: 0 }
//     );

//   } catch (err) {
//     console.error('Error getting stats:', err);
//     return res.status(500).json({
//       message: 'Failed to get statistics',
//       error: err.message
//     });
//   }
// };
exports.getPermissionsStats = async (req, res) => {
  try {
    const { branchId, dateFrom, dateTo } = req.query;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const pipeline = [
      { $unwind: '$remotePermissions' },
      { $match: { 'remotePermissions.revoked': { $ne: true } } }
    ];

    /* =======================
       Branch filter
       ======================= */
    if (branchId && branchId !== 'all') {
      pipeline.push({
        $match: {
          'remotePermissions.branchId':
            new mongoose.Types.ObjectId(branchId)
        }
      });
    }

    /* =======================
       Date filter
       ======================= */
    const dateMatch = {};

    if (dateFrom) {
      dateMatch.$gte = new Date(dateFrom);
    }

    if (dateTo) {
      const endDate = new Date(dateTo);
      endDate.setHours(23, 59, 59, 999);
      dateMatch.$lte = endDate;
    }

    if (Object.keys(dateMatch).length) {
      pipeline.push({
        $match: { 'remotePermissions.date': dateMatch }
      });
    }

    /* =======================
       Group stats
       ======================= */
    pipeline.push({
      $group: {
        _id: null,
        total: { $sum: 1 },
        active: {
          $sum: {
            $cond: [{ $gte: ['$remotePermissions.date', today] }, 1, 0]
          }
        },
        expired: {
          $sum: {
            $cond: [{ $lt: ['$remotePermissions.date', today] }, 1, 0]
          }
        },
        uniqueUsers: { $addToSet: '$_id' }
      }
    });

    pipeline.push({
      $project: {
        _id: 0,
        total: 1,
        active: 1,
        expired: 1,
        uniqueUsers: { $size: '$uniqueUsers' }
      }
    });

    const result = await User.aggregate(pipeline);

    return res.json(
      result[0] || {
        total: 0,
        active: 0,
        expired: 0,
        uniqueUsers: 0
      }
    );

  } catch (err) {
    console.error('Error getting stats:', err);
    return res.status(500).json({
      message: 'Failed to get statistics',
      error: err.message
    });
  }
};
