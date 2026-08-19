
// // ============================================
// // controllers/remotePermissionController.js
// // ============================================
// const mongoose = require('mongoose');
// const RemotePermission = require('../models/RemotePermission');

// const User = require('../models/User');
// const Branch = require('../models/Branch');
// const Log = require('../models/Log');
// const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');
// const scopeGuard =require('../security/scopeGuard');
// const normalizeDay = require('../helpers/normalizeDay');
// const { buildUserScope,buildPermissionReadScope } = require('../security/scopeQueryBuilder');

// const { sendAlert } = require("../config/nodemailer");

// /**
//  * ✅ Grant remote work permission (single employee)
//  * Backend validates everything – frontend only sends data
//  */
// exports.grantRemotePermission = async (req, res) => {
//   try {
//     const { userId, branchId, date, reason } = req.body;
//     const adminId = req.user.userId || req.user.id;

//     // 1️⃣ Validate input
//     const validation = validateRemotePermissionInput({
//       userId,
//       date,
//       branchId,
//       isSingle: true
//     });

//     if (!validation.valid) {
//       return res.status(400).json({
//     code: validation.code,
//         field: validation.field
//       });
//     }

//     // 2️⃣ Check user existence
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//   return res.status(403).json({
//     message: 'You are not allowed to manage this employee'
//   });
// }


//     const user = await User.findById(userId);

//     if (!user) {
//       return res.status(404).json({ message: 'Employee not found' });
//     }

//     // 3️⃣ Check employment status
//     if (user.employmentStatus !== 'active') {
//       return res.status(403).json({
//         message: 'Cannot grant permission to an inactive employee',
//         employmentStatus: user.employmentStatus
//       });
//     }

//     // 4️⃣ Validate branch (if provided)
//     if (branchId) {
//       const branch = await Branch.findById(branchId);
//       if (!branch) {
//         return res.status(404).json({ message: 'Branch not found' });
//       }

//       const isAssignedToBranch = user.branches.some(
//         b => b.toString() === branchId
//       );

//       if (!isAssignedToBranch) {
//         return res.status(400).json({
//           message: 'Employee is not assigned to this branch',
//           userName: user.name,
//           branchName: branch.name
//         });
//       }
//     }


//     let targetBranches = [];

// if (!branchId){

//    // SUPER ADMIN
//    if (req.user.adminScope?.type === 'GLOBAL'){
//        targetBranches = [null]; // true global
//    }

//    else{
//        // Branch admin اختار ALL
//        targetBranches = req.user.adminScope.branches;
//    }

// }else{

//    targetBranches = [branchId];
// }

//     // 5️⃣ Validate date
//     const targetDate = new Date(date);
//     targetDate.setHours(0, 0, 0, 0);

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     if (targetDate < today) {
//       return res.status(400).json({
//         message: 'Cannot grant permission for a past date'
//       });
//     }

//     // 6️⃣ Check for existing permission on the same date
//  const existingPermission = user.remotePermissions?.some(p => 
//   {
//   // تجاهل أي إذن متلغى
//   if (p.revoked) return false;

//   const pDate = new Date(p.date);
//   pDate.setHours(0, 0, 0, 0);

//   // const branchMatches =
//   //   !branchId ||
//   //   !p.branchId ||
//   //   p.branchId.toString() === branchId;

//   return (
//     pDate.getTime() === targetDate.getTime() &&
//     // branchMatches
//     targetBranches.includes(String(p.branchId))

//   );
// });


//     if (existingPermission) {
//       return res.status(409).json({
//         message: 'A remote work permission already exists for this employee on the same date',
//         existingPermission: {
//           date: existingPermission.date,
//           grantedAt: existingPermission.grantedAt,
//           reason: existingPermission.reason
//         }
//       });
//     }

//     // 7️⃣ Grant permission
//     if (!user.remotePermissions) {
//       user.remotePermissions = [];
//     }


//     for(const bId of targetBranches){

//     user.remotePermissions.push({
//       // branchId: branchId || null,
//         branchId: bId,
//       date: targetDate,
//       grantedBy: adminId,
//       grantedAt: new Date(),
//       reason: reason || 'Remote work permission'
//     });
//   }

//     await user.save();

//     // 📧 Notify employee (fire-and-forget)
//     if (user.email) {
//       (async () => {
//         try {
//           const branchName = branchId
//             ? (await Branch.findById(branchId).select('name'))?.name
//             : 'All branches';

//           const dateStr = targetDate.toLocaleDateString('en-GB');

//           await sendAlert(
//             user.email,
//             'Remote Work Permission Granted',
//             `
// Hello ${user.name},

// You have been granted a remote work permission.

// 📅 Date: ${dateStr}
// 🏢 Branch: ${branchName}
// 📝 Reason: ${reason || 'Remote work permission'}

// ⚠️ Important Notice:
// Remote work permission does NOT count as attendance.
// If you do not perform check-in and check-out, the day will be considered absent according to company policy.

// Best regards,
// Human Resources Department
//             `
//           );
//         } catch (e) {
//           Log.create({
//             userId: adminId,
//             action: 'remotePermissionEmail',
//             status: 'warning',
//             reason: `Failed to send email to ${user.email}: ${e.message}`
//           }).catch(() => {});
//         }
//       })();
//     }

//     // 8️⃣ Log action
//     await Log.create({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       targetUserId: userId,
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Granted remote work permission to ${user.name} on ${date}`,
//       metadata: {
//         targetDate: date,
//         branchId,
//         reason
//       }
//     });

//     return res.json({
//       message: `Remote work permission granted successfully for ${user.name}`,
//       permission: {
//         userId: user._id,
//         userName: user.name,
//         date: targetDate,
//         branchId,
//         reason: reason || 'Remote work permission'
//       }
//     });

//   } catch (err) {
//     console.error('Error in grantRemotePermission:', err);

//     await Log.create({
//       userId: req.user?.userId || req.user?.id,
//       action: 'grantRemotePermission',
//       status: 'error',
//       reason: err.message
//     }).catch(() => {});

//     return res.status(500).json({
//       message: 'Failed to grant remote work permission',
//       error: err.message
//     });
//   }
// };

// /**
//  * ✅ Bulk grant remote work permissions
//  */
// exports.bulkGrantRemotePermission = async (req, res) => {
//   try {
//     const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;
//     const adminId = req.user.userId || req.user.id;

//     // 1️⃣ Validate input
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
//     code: validation.code,
//         field: validation.field
//       });
//     }

//     if (
// branchId === null &&
//  req.user.adminScope?.type !== 'GLOBAL'
// ){
//  return res.status(403).json({
//    message: 'Only global admins can modify global permissions'
//  });
// }



// // if (!scopeGuard.canModifyPermission(req.user, permission)){
// //   return res.status(403).json({
// //     message:'You are not allowed to modify this permission'
// //   });
// // }

//     // 2️⃣ Resolve users list
//     let users = [];

//     if (userIds && Array.isArray(userIds) && userIds.length > 0) {
//       const scopeQuery = buildUserScope(req.user);

//       users = await User.find({
//         _id: { $in: userIds },
//         employmentStatus: 'active',
//           ...scopeQuery
//       });

//       if (users.length === 0) {
//         return res.status(404).json({
//           message: 'No active employees found'
//         });
//       }

//       if (users.length < userIds.length) {
//         return res.status(400).json({
//           message: 'Some employees were not found or are inactive'
//         });
//       }

//     } else if (branchId) {
//       const branch = await Branch.findById(branchId);
//       if (!branch) {
//         return res.status(404).json({ message: 'Branch not found' });
//       }
// const scopeQuery = buildUserScope(req.user);

//       users = await User.find({
//           employmentStatus: 'active',
//         branches: branchId,
      
//           ...scopeQuery
//       });

//       if (users.length === 0) {
//         return res.status(404).json({
//           message: `No active employees found in branch ${branch.name}`
//         });
//       }

//     } else {
//       return res.status(400).json({
//         message: 'You must specify employees or a branch'
//       });
//     }

// //

//     let targetBranches = [];

// if (!branchId){

//    // SUPER ADMIN
//    if (req.user.adminScope?.type === 'GLOBAL'){
//        targetBranches = [null]; // true global
//    }

//    else{
//        // Branch admin اختار ALL
//        targetBranches = req.user.adminScope.branches;
//    }

// }else{

//    targetBranches = [branchId];
// }

//     // 3️⃣ Resolve dates
//     const targetDates = [];

//     if (date) {
//       const d = new Date(date);
//       d.setHours(0, 0, 0, 0);
//       targetDates.push(d);
//     } else if (dateFrom) {
//       const from = new Date(dateFrom);
//       from.setHours(0, 0, 0, 0);

//       const to = dateTo ? new Date(dateTo) : new Date(dateFrom);
//       to.setHours(0, 0, 0, 0);

//       const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
//       if (diffDays > 30) {
//         return res.status(400).json({
//           message: 'Cannot grant permissions for more than 30 days at once'
//         });
//       }

//       for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
//         targetDates.push(new Date(d));
//       }
//     }

//     // 4️⃣ Grant permissions
//     let successCount = 0;
//     let skippedCount = 0;
//     const results = [];

//     for (const user of users) {
//       if (!user.remotePermissions) {
//         user.remotePermissions = [];
//       }

//       // 📧 Bulk notify (fire-and-forget)
//       (async () => {
//         for (const u of users) {
//           if (!u.email) continue;

//           try {
//             const branchName = branchId
//               ? (await Branch.findById(branchId).select('name'))?.name
//               : 'All branches';

//             const fromStr = targetDates[0].toLocaleDateString('en-GB');
//             const toStr = targetDates[targetDates.length - 1].toLocaleDateString('en-GB');

//             await sendAlert(
//               u.email,
//               'Remote Work Permission Granted',
//               `
// Hello ${u.name},

// You have been granted a remote work permission.

// 📅 Period: ${fromStr} to ${toStr}
// 🏢 Branch: ${branchName}
// 📝 Reason: ${reason || 'Bulk remote work permission'}

// ⚠️ Important Notice:
// Remote work permission does NOT count as attendance.
// Failure to check in and check out may result in absence deductions according to company policy.

// Human Resources Department
//               `
//             );
//           } catch (e) {
//             Log.create({
//               userId: adminId,
//               action: 'bulkRemotePermissionEmail',
//               status: 'warning',
//               reason: `Failed to send email to ${u.email}: ${e.message}`
//             }).catch(() => {});
//           }
//         }
//       })();

//       for (const targetDate of targetDates) {
//         // const exists = user.remotePermissions.some(p => {
//         //   const pDate = new Date(p.date);
//         //   pDate.setHours(0, 0, 0, 0);

//         //   const branchMatches =
//         //     !branchId ||
//         //     !p.branchId ||
//         //     p.branchId.toString() === branchId;

//         //   return pDate.getTime() === targetDate.getTime() && branchMatches;
//         // });
// const exists = user.remotePermissions.some(p => {
//   if (p.revoked) return false;

//   const pDate = new Date(p.date);
//   pDate.setHours(0, 0, 0, 0);

//   // const branchMatches =
//   //   !branchId ||
//   //   !p.branchId ||
//   //   p.branchId.toString() === branchId;

//   return (
//     pDate.getTime() === targetDate.getTime() &&
//     // branchMatches
//     targetBranches.includes(String(p.branchId))
//   );
// });

//         if (!exists) {

//           for(const bId of targetBranches){

//           user.remotePermissions.push({

//             // branchId: branchId || null,
//                branchId: bId,

//             date: new Date(targetDate),
//             grantedBy: adminId,
//             grantedAt: new Date(),
//             reason: reason || 'Bulk remote work permission'
//           });
//         }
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

//     // 5️⃣ Log action
//     await Log.create({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Bulk remote permissions granted to ${users.length} employees for ${targetDates.length} days`,
//       metadata: {
//         usersCount: users.length,
//         datesCount: targetDates.length,
//         successCount,
//         skippedCount
//       }
//     });

//     return res.json({
//       message: 'Remote permissions granted successfully',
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
//       message: 'Failed to grant remote permissions',
//       error: err.message
//     });
//   }
// };

// /**
//  * 📋 Get all remote permissions with pagination
//  */
// exports.getRemotePermissions = async (req, res) => {
//   try {

    
//     const {
//       page = 1,
//       limit = 20,
//       branchId,
//       userId,
//       status = 'active', // active | expired | revoked | all
//       search,
//       dateFrom,
//       dateTo,
//       sortBy = 'date',
//       sortOrder = 'desc'
//     } = req.query;

//     if (branchId && branchId !== 'all') {

//   if (!scopeGuard.canAccessBranch(req.user, branchId)) {
//     return res.status(403).json({
//       message: 'You are not allowed to access this branch'
//     });
//   }

// }

//     const pageNum = parseInt(page);
//     const limitNum = parseInt(limit);
//     const skip = (pageNum - 1) * limitNum;

//     const pipeline = [];

// // const scopeQuery = buildUserScope(req.user);

// // if (Object.keys(scopeQuery).length) {
// //   pipeline.unshift({ $match: scopeQuery });
// // }

//     /* =======================
//        1️⃣ Match user (optional)
//        ======================= */
//     const userMatch = {};
//     if (userId) {
//       userMatch._id = new mongoose.Types.ObjectId(userId);
//     }
//     pipeline.push({ $match: userMatch });

//     /* =======================
//        2️⃣ Unwind permissions
//        ======================= */
//     pipeline.push({
//       $unwind: {
//         path: '$remotePermissions',
//         preserveNullAndEmptyArrays: false
//       }
//     });

//     // 🔐 CRITICAL SECURITY LAYER
// // if (req.user.adminScope?.type !== 'GLOBAL') {

// //   const allowedBranches =
// //     req.user.adminScope.branches.map(
// //       id => new mongoose.Types.ObjectId(id)
// //     );

// //   pipeline.push({
// //     $match: {
// //       'remotePermissions.branchId': { $in: allowedBranches }
// //     }
// //   });

// // }
// pipeline.push({
//   $match: {
//     ...buildPermissionReadScope(req.user),
//     'remotePermissions.revoked': { $ne: true }
//   }
// });

//     /* =======================
//        3️⃣ Build permission match
//        ======================= */
//     const permissionMatch = {};

//     // 🔹 Branch filter (STRICT – no null mixing)
//     if (branchId && branchId !== 'all') {
//       permissionMatch['remotePermissions.branchId'] =
//         new mongoose.Types.ObjectId(branchId);
//     }

//     // 🔹 Date filter (single source of truth)
//     const dateFilter = {};

//     if (dateFrom) {
//       dateFilter.$gte = new Date(dateFrom);
//     }

//     if (dateTo) {
//       const endDate = new Date(dateTo);
//       endDate.setHours(23, 59, 59, 999);
//       dateFilter.$lte = endDate;
//     }

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     // 🔹 Status logic
//     if (status === 'active') {
//       dateFilter.$gte = dateFilter.$gte
//         ? new Date(Math.max(dateFilter.$gte.getTime(), today.getTime()))
//         : today;

//       permissionMatch['remotePermissions.revoked'] = { $ne: true };
//     }

//     if (status === 'expired') {
//       dateFilter.$lt = today;
//     }

//     if (status === 'revoked') {
//       permissionMatch['remotePermissions.revoked'] = true;
//     }

//     if (Object.keys(dateFilter).length) {
//       permissionMatch['remotePermissions.date'] = dateFilter;
//     }

//     if (Object.keys(permissionMatch).length) {
//       pipeline.push({ $match: permissionMatch });
//     }

//     /* =======================
//        4️⃣ Lookups
//        ======================= */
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

//     /* =======================
//        5️⃣ Projection
//        ======================= */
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

//     /* =======================
//        6️⃣ Search
//        ======================= */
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

//     /* =======================
//        7️⃣ Count
//        ======================= */
//     const countPipeline = [...pipeline, { $count: 'total' }];
//     const countResult = await User.aggregate(countPipeline);
//     const total = countResult[0]?.total || 0;

//     /* =======================
//        8️⃣ Sort + pagination
//        ======================= */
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


// /**
//  * ❌ Revoke remote permission
//  */
// exports.revokeRemotePermission = async (req, res) => {
//   try {
//     const { userId, permissionId } = req.params;
//     const { reason } = req.body || {};
//     const adminId = req.user.userId || req.user.id;

//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//   return res.status(403).json({
//     message: 'You are not allowed to manage this employee'
//   });
// }


//     const user = await User.findById(userId);

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // const permission = user.remotePermissions.id(permissionId);

// const permission = await RemotePermission.findById(permissionId);

//     if (!permission) {
//       return res.status(404).json({ message: 'Permission not found' });
//     }

// //  CHECK AFTER fetching
//     if (
//  permission.branchId === null &&
//  req.user.adminScope?.type !== 'GLOBAL'
// ){
//  return res.status(403).json({
//    message: 'Only global admins can modify global permissions'
//  });
// }

// if (!scopeGuard.canModifyPermission(req.user, permission)){
//   return res.status(403).json({
//     message:'You are not allowed to modify this permission'
//   });
// }

//     // 🔴 NEW: block expired permissions
//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     const permissionDate = new Date(permission.date);
//     permissionDate.setHours(0, 0, 0, 0);

//     if (permissionDate < today) {
//       return res.status(400).json({
//         message: 'Expired permissions cannot be revoked'
//       });
//     }

//     if (permission.revoked) {
//       return res.status(400).json({
//         message: 'This permission is already revoked'
//       });
//     }

//     // permission.revoked = true;
//     permission.isActive = false;
//     permission.revokedAt = new Date();
//     permission.revokedBy = adminId;
//     permission.revokedReason = reason || 'Revoked by admin';

//     // await user.save();

// await permission.save();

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

// exports.getPermissionsStats = async (req, res) => {
//   try {
//     const { branchId, dateFrom, dateTo } = req.query;

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);


//     if (branchId && branchId !== 'all') {

//   if (!scopeGuard.canAccessBranch(req.user, branchId)) {
//     return res.status(403).json({
//       message: 'You are not allowed to access this branch'
//     });
//   }

// }

// // pipeline.unshift({
// //   $match: scopeQuery
// // });


// //     const pipeline = [
// //       { $unwind: '$remotePermissions' },
// //       { $match: { 'remotePermissions.revoked': { $ne: true } } }
// //     ];
    

// // const scopeQuery = buildUserScope(req.user);

// // if (Object.keys(scopeQuery).length) {
// //   pipeline.unshift({ $match: scopeQuery });
// // }

// const pipeline = [];

// const scopeQuery = buildUserScope(req.user);

// if (Object.keys(scopeQuery).length) {
//   pipeline.push({ $match: scopeQuery }


//   );
// }

// // pipeline.push(
// //   { $unwind: '$remotePermissions' },
// //   { $match: { 'remotePermissions.revoked': { $ne: true } } }
// // );



// /* ========================
//    UNWIND
// ======================== */

// pipeline.push({
//   $unwind: '$remotePermissions'
// });

// /* ========================
//    PERMISSION SCOPE 🔥🔥🔥
// ======================== */

// // if (req.user.adminScope?.type !== 'GLOBAL') {

// //   const allowedBranches =
// //     req.user.adminScope.branches.map(
// //       id => new mongoose.Types.ObjectId(id)
// //     );

// //   pipeline.push({
// //     $match: {
// //       'remotePermissions.branchId': { $in: allowedBranches },
// //       'remotePermissions.revoked': { $ne: true }
// //     }
// //   });

// // } else {

// //   pipeline.push({
// //     $match: {
// //       'remotePermissions.revoked': { $ne: true }
// //     }
// //   });

// // }
// pipeline.push({
//   $match: {
//     ...buildPermissionReadScope(req.user),
//     'remotePermissions.revoked': { $ne: true }
//   }
// });

//     /* =======================
//        Branch filter
//        ======================= */
//     if (branchId && branchId !== 'all') {
//       pipeline.push({
//         $match: {
//           'remotePermissions.branchId':
//             new mongoose.Types.ObjectId(branchId)
//         }
//       });
//     }

//     /* =======================
//        Date filter
//        ======================= */
//     const dateMatch = {};

//     if (dateFrom) {
//       dateMatch.$gte = new Date(dateFrom);
//     }

//     if (dateTo) {
//       const endDate = new Date(dateTo);
//       endDate.setHours(23, 59, 59, 999);
//       dateMatch.$lte = endDate;
//     }

//     if (Object.keys(dateMatch).length) {
//       pipeline.push({
//         $match: { 'remotePermissions.date': dateMatch }
//       });
//     }

//     /* =======================
//        Group stats
//        ======================= */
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
//       message: 'Failed to get statistics',
//       error: err.message
//     });
//   }
// };


// //===========================================
// 'use strict';

// /**
//  * RemotePermission Controller
//  * ────────────────────────────────────────────────────────────
//  * Fully migrated to the standalone RemotePermission model.
//  * No more embedded sub-documents on User.
//  * ────────────────────────────────────────────────────────────
//  */

// const mongoose = require('mongoose');

// const RemotePermission = require('../models/RemotePermission');
// const User  = require('../models/User');
// const Branch = require('../models/Branch');
// const Log  = require('../models/Log');
// const normalizeDay = require('../helpers/normalizeDay');
// const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');
// const scopeGuard                        = require('../security/scopeGuard');
// const { buildUserScope, buildPermissionReadScope } = require('../security/scopeQueryBuilder');
// const { sendAlert }                     = require('../config/nodemailer');

// /* ─────────────────────────────────────────────────────────────
//    INTERNAL HELPERS
// ───────────────────────────────────────────────────────────── */

// /** Normalise a Date to midnight UTC+0 */
// const midnight = normalizeDay; 

// /** Resolve which branch IDs to target based on request context */
// const resolveTargetBranches = (reqUser, branchId) => {
//   if (branchId) return [new mongoose.Types.ObjectId(branchId)];
//   if (reqUser.adminScope?.type === 'GLOBAL') return [null];
//   return reqUser.adminScope.branches.map((b) =>
//     b ? new mongoose.Types.ObjectId(b) : null
//   );
// };

// /** Fire-and-forget email – never throws */
// const sendEmailSafe = async (logData, fn) => {
//   try {
//     await fn();
//   } catch (e) {
//     Log.create({ ...logData, status: 'warning', reason: e.message }).catch(() => {});
//   }
// };

// /** Create a success / error audit log */
// const auditLog = (data) => Log.create(data).catch(() => {});

// /* ─────────────────────────────────────────────────────────────
//    1.  GRANT – single employee
// ───────────────────────────────────────────────────────────── */

// exports.grantRemotePermission = async (req, res) => {
//   const adminId = req.user.userId || req.user.id;

//   try {
//     const { userId, branchId, date, reason } = req.body;

//     /* ── Validate input ── */
//     const validation = validateRemotePermissionInput({ userId, date, branchId, isSingle: true });
//     if (!validation.valid) {
//       return res.status(400).json({ code: validation.code, field: validation.field });
//     }

//     /* ── Scope guard ── */
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'You are not allowed to manage this employee' });
//     }

//     /* ── Load user ── */
//     const user = await User.findById(userId).select('name email employmentStatus branches');
//     if (!user) return res.status(404).json({ message: 'Employee not found' });

//     if (user.employmentStatus !== 'active') {
//       return res.status(403).json({
//         message: 'Cannot grant permission to an inactive employee',
//         employmentStatus: user.employmentStatus
//       });
//     }

//     /* ── Validate branch assignment ── */
//     if (branchId) {
//       const branch = await Branch.findById(branchId).select('name').lean();
//       if (!branch) return res.status(404).json({ message: 'Branch not found' });

//       if (!user.branches.some((b) => b.toString() === branchId)) {
//         return res.status(400).json({
//           message: 'Employee is not assigned to this branch',
//           userName: user.name,
//           branchName: branch.name
//         });
//       }
//     }

//     /* ── Validate date ── */
//     const targetDate = midnight(date);
//     const today      = midnight(new Date());

//     if (targetDate < today) {
//       return res.status(400).json({ message: 'Cannot grant permission for a past date' });
//     }

//     /* ── Resolve target branches ── */
//     const targetBranches = resolveTargetBranches(req.user, branchId);

//     /* ── Duplicate check ── */
//     const nextDay = new Date(targetDate);
//     nextDay.setDate(nextDay.getDate() + 1);

//     const existing = await RemotePermission.findOne({
//       user:     userId,
//       branch:   { $in: targetBranches },
//       date:     { $gte: targetDate, $lt: nextDay },
//       isActive: true
//     }).lean();

//     if (existing) {
//       return res.status(409).json({
//         message: 'A remote work permission already exists for this employee on the same date',
//         existingPermission: {
//           date:      existing.date,
//           grantedAt: existing.grantedAt,
//           reason:    existing.reason
//         }
//       });
//     }

//     /* ── Insert permissions (one per branch) ── */
//     const docsToInsert = targetBranches.map((bId) => ({
//       user:      userId,
//       branch:    bId,
//       date:      targetDate,
//       grantedBy: adminId,
//       grantedAt: new Date(),
//       reason:    reason || 'Remote work permission'
//     }));

//     const created = await RemotePermission.insertMany(docsToInsert, { ordered: false });

//     /* ── Email notification (fire-and-forget) ── */
//     if (user.email) {
//       sendEmailSafe(
//         { userId: adminId, action: 'remotePermissionEmail' },
//         async () => {
//           const branchName = branchId
//             ? (await Branch.findById(branchId).select('name').lean())?.name ?? 'Unknown'
//             : 'All branches';

//           await sendAlert(
//             user.email,
//             'Remote Work Permission Granted',
//             `Hello ${user.name},\n\nYou have been granted a remote work permission.\n\n` +
//             `📅 Date: ${targetDate.toLocaleDateString('en-GB')}\n` +
//             `🏢 Branch: ${branchName}\n` +
//             `📝 Reason: ${reason || 'Remote work permission'}\n\n` +
//             `⚠️ Important: Remote work permission does NOT count as attendance.\n` +
//             `Failure to check in/out will result in an absence record.\n\n` +
//             `Human Resources Department`
//           );
//         }
//       );
//     }

//     /* ── Audit log ── */
//     await auditLog({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       targetUserId: userId,
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Granted remote work permission to ${user.name} on ${date}`,
//       metadata: { targetDate: date, branchId, reason }
//     });

//     return res.status(201).json({
//       message: `Remote work permission granted successfully for ${user.name}`,
//       permissions: created.map((p) => ({
//         _id:      p._id,
//         userId:   p.user,
//         userName: user.name,
//         date:     p.date,
//         branch:   p.branch,
//         reason:   p.reason
//       }))
//     });

//   } catch (err) {
//     console.error('[grantRemotePermission]', err);
//     await auditLog({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       status: 'error',
//       reason: err.message
//     });

//     return res.status(500).json({ message: 'Failed to grant remote work permission', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    2.  GRANT – bulk
// ───────────────────────────────────────────────────────────── */

// exports.bulkGrantRemotePermission = async (req, res) => {
//   const adminId = req.user.userId || req.user.id;

//   try {
//     const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;

//     /* ── Validate input ── */
//     const validation = validateRemotePermissionInput({
//       userIds, branchId, date, dateFrom, dateTo, isBulk: true
//     });
//     if (!validation.valid) {
//       return res.status(400).json({ code: validation.code, field: validation.field });
//     }

//     /* ── Global permission guard ── */
//     if (branchId === null && req.user.adminScope?.type !== 'GLOBAL') {
//       return res.status(403).json({ message: 'Only global admins can modify global permissions' });
//     }

//     /* ── Resolve user list ── */
//     const scopeQuery = buildUserScope(req.user);
//     let users = [];

//     if (Array.isArray(userIds) && userIds.length > 0) {
//       users = await User.find({
//         _id: { $in: userIds },
//         employmentStatus: 'active',
//         ...scopeQuery
//       }).select('name email branches').lean();

//       if (users.length === 0) {
//         return res.status(404).json({ message: 'No active employees found' });
//       }
//       if (users.length < userIds.length) {
//         return res.status(400).json({ message: 'Some employees were not found or are inactive' });
//       }

//     } else if (branchId) {
//       const branch = await Branch.findById(branchId).select('name').lean();
//       if (!branch) return res.status(404).json({ message: 'Branch not found' });

//       users = await User.find({
//         employmentStatus: 'active',
//         branches: branchId,
//         ...scopeQuery
//       }).select('name email branches').lean();

//       if (users.length === 0) {
//         return res.status(404).json({ message: `No active employees found in branch ${branch.name}` });
//       }

//     } else {
//       return res.status(400).json({ message: 'You must specify employees or a branch' });
//     }

//     /* ── Resolve target branches ── */
//     const targetBranches = resolveTargetBranches(req.user, branchId);

//     /* ── Build date range ── */
//     const targetDates = [];

//     if (date) {
//       targetDates.push(midnight(date));
//     } else if (dateFrom) {
//       const from = midnight(dateFrom);
//       const to   = dateTo ? midnight(dateTo) : midnight(dateFrom);

//       const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
//       if (diffDays > 30) {
//         return res.status(400).json({ message: 'Cannot grant permissions for more than 30 days at once' });
//       }

//       for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
//         targetDates.push(new Date(d));
//       }
//     }

//     /* ── Load existing permissions (single DB call) ── */
//     const userObjectIds = users.map((u) => u._id);

//     const existingSet = new Set();
//     const existingDocs = await RemotePermission.find({
//       user:     { $in: userObjectIds },
//       branch:   { $in: targetBranches },
//       date:     { $in: targetDates },
//       isActive: true
//     }).select('user branch date').lean();

//     for (const p of existingDocs) {
//       existingSet.add(`${p.user}_${p.branch ?? 'null'}_${midnight(p.date).getTime()}`);
//     }

//     /* ── Build bulk insert array ── */
//     const toInsert = [];

//     for (const user of users) {
//       for (const targetDate of targetDates) {
//         for (const bId of targetBranches) {
//           const key = `${user._id}_${bId ?? 'null'}_${targetDate.getTime()}`;
//           if (!existingSet.has(key)) {
//             toInsert.push({
//               user:      user._id,
//               branch:    bId,
//               date:      new Date(targetDate),
//               grantedBy: adminId,
//               grantedAt: new Date(),
//               reason:    reason || 'Bulk remote work permission'
//             });
//           }
//         }
//       }
//     }

//     const skippedCount = users.length * targetDates.length * targetBranches.length - toInsert.length;

//     let successCount = 0;
//     if (toInsert.length > 0) {
//       const inserted = await RemotePermission.insertMany(toInsert, {
//         ordered: false,
//         rawResult: true
//       });
//       successCount = inserted.insertedCount ?? toInsert.length;
//     }

//     /* ── Email notification (fire-and-forget) ── */
//     sendEmailSafe(
//       { userId: adminId, action: 'bulkRemotePermissionEmail' },
//       async () => {
//         const branchName = branchId
//           ? (await Branch.findById(branchId).select('name').lean())?.name ?? 'Unknown'
//           : 'All branches';

//         const fromStr = targetDates[0].toLocaleDateString('en-GB');
//         const toStr   = targetDates[targetDates.length - 1].toLocaleDateString('en-GB');

//         const emailPromises = users
//           .filter((u) => u.email)
//           .map((u) =>
//             sendAlert(
//               u.email,
//               'Remote Work Permission Granted',
//               `Hello ${u.name},\n\nYou have been granted remote work permission.\n\n` +
//               `📅 Period: ${fromStr} to ${toStr}\n` +
//               `🏢 Branch: ${branchName}\n` +
//               `📝 Reason: ${reason || 'Bulk remote work permission'}\n\n` +
//               `⚠️ Important: Remote work permission does NOT count as attendance.\n` +
//               `Human Resources Department`
//             ).catch((e) => {
//               Log.create({
//                 userId: adminId,
//                 action: 'bulkRemotePermissionEmail',
//                 status: 'warning',
//                 reason: `Failed to send to ${u.email}: ${e.message}`
//               }).catch(() => {});
//             })
//           );

//         await Promise.allSettled(emailPromises);
//       }
//     );

//     /* ── Audit log ── */
//     await auditLog({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Bulk remote permissions granted to ${users.length} employees for ${targetDates.length} days`,
//       metadata: {
//         usersCount:   users.length,
//         datesCount:   targetDates.length,
//         successCount,
//         skippedCount
//       }
//     });

//     return res.status(201).json({
//       message:      'Remote permissions granted successfully',
//       usersCount:   users.length,
//       datesCount:   targetDates.length,
//       successCount,
//       skippedCount,
//       results: users.map((u) => ({
//         userId:           u._id,
//         userName:         u.name,
//         permissionsAdded: targetDates.length
//       }))
//     });

//   } catch (err) {
//     console.error('[bulkGrantRemotePermission]', err);
//     await auditLog({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       status: 'error',
//       reason: err.message
//     });

//     return res.status(500).json({ message: 'Failed to grant remote permissions', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    3.  GET – paginated list
// ───────────────────────────────────────────────────────────── */

// exports.getRemotePermissions = async (req, res) => {
//   try {
//     const {
//       page     = 1,
//       limit    = 20,
//       branchId,
//       userId,
//       status   = 'active',   // active | expired | revoked | all
//       search,
//       dateFrom,
//       dateTo,
//       sortBy    = 'date',
//       sortOrder = 'desc'
//     } = req.query;

//     /* ── Branch scope guard ── */
//     if (branchId && branchId !== 'all') {
//       if (!scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'You are not allowed to access this branch' });
//       }
//     }

//     const pageNum  = Math.max(1, parseInt(page));
//     const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
//     const skip     = (pageNum - 1) * limitNum;

//     /* ── Base filter ── */
//     const filter = {};

//     // Permission read scope (branch-level security)
//     const permScope = buildPermissionReadScope(req.user);
//     if (permScope['remotePermissions.branchId']) {
//       // translate aggregation-style scope to a flat query
//       filter.branch = permScope['remotePermissions.branchId'];
//     }

//     // User filter
//     if (userId) filter.user = new mongoose.Types.ObjectId(userId);

//     // Branch filter
//     if (branchId && branchId !== 'all') {
//       filter.branch = new mongoose.Types.ObjectId(branchId);
//     }

//     // Status filter
//     const today = midnight(new Date());

//     if (status === 'active') {
//       filter.isActive = true;
//       filter.date     = { $gte: dateFrom ? new Date(Math.max(new Date(dateFrom), today)) : today };
//       if (dateTo) filter.date.$lte = (() => { const d = new Date(dateTo); d.setHours(23,59,59,999); return d; })();

//     } else if (status === 'expired') {
//       filter.isActive = true;
//       filter.date     = { $lt: today };
//       if (dateFrom) filter.date.$gte = new Date(dateFrom);

//     } else if (status === 'revoked') {
//       filter.isActive = false;
//       if (dateFrom || dateTo) {
//         filter.date = {};
//         if (dateFrom) filter.date.$gte = new Date(dateFrom);
//         if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
//       }

//     } else {
//       // 'all'
//       if (dateFrom || dateTo) {
//         filter.date = {};
//         if (dateFrom) filter.date.$gte = new Date(dateFrom);
//         if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
//       }
//     }

//     /* ── Aggregation pipeline ── */
//     const pipeline = [
//       { $match: filter },

//       // Lookup user
//       {
//         $lookup: {
//           from:         'users',
//           localField:   'user',
//           foreignField: '_id',
//           as:           '_user',
//           pipeline:     [{ $project: { name: 1, email: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_user', preserveNullAndEmptyArrays: true } },

//       // Lookup branch
//       {
//         $lookup: {
//           from:         'branches',
//           localField:   'branch',
//           foreignField: '_id',
//           as:           '_branch',
//           pipeline:     [{ $project: { name: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_branch', preserveNullAndEmptyArrays: true } },

//       // Lookup grantedBy
//       {
//         $lookup: {
//           from:         'users',
//           localField:   'grantedBy',
//           foreignField: '_id',
//           as:           '_grantedBy',
//           pipeline:     [{ $project: { name: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_grantedBy', preserveNullAndEmptyArrays: true } }
//     ];

//     /* ── Search ── */
//     if (search) {
//       pipeline.push({
//         $match: {
//           $or: [
//             { '_user.name':   { $regex: search, $options: 'i' } },
//             { '_user.email':  { $regex: search, $options: 'i' } },
//             { '_branch.name': { $regex: search, $options: 'i' } }
//           ]
//         }
//       });
//     }

//     /* ── Project ── */
//     pipeline.push({
//       $project: {
//         _id:           1,
//         date:          1,
//         isActive:      1,
//         reason:        1,
//         grantedAt:     1,
//         isUsed:        1,
//         usedAt:        1,
//         notes:         1,
//         revokedAt:     1,
//         revokedReason: 1,
//         userId:        '$_user._id',
//         userName:      '$_user.name',
//         userEmail:     '$_user.email',
//         branchId:      '$_branch._id',
//         branchName:    '$_branch.name',
//         grantedById:   '$_grantedBy._id',
//         grantedByName: '$_grantedBy.name',
//         revokedBy:     1
//       }
//     });

//     /* ── Count (parallel) ── */
//     const countPipeline = [...pipeline, { $count: 'total' }];

//     /* ── Sort + paginate ── */
//     const sortField = sortBy === 'date' ? 'date' : 'userName';
//     pipeline.push(
//       { $sort:  { [sortField]: sortOrder === 'asc' ? 1 : -1 } },
//       { $skip:  skip },
//       { $limit: limitNum }
//     );

//     const [countResult, permissions] = await Promise.all([
//       RemotePermission.aggregate(countPipeline),
//       RemotePermission.aggregate(pipeline)
//     ]);

//     const total = countResult[0]?.total ?? 0;

//     return res.json({
//       permissions,
//       pagination: {
//         page:  pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('[getRemotePermissions]', err);
//     return res.status(500).json({ message: 'Failed to fetch permissions', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    4.  REVOKE – single permission
// ───────────────────────────────────────────────────────────── */

// exports.revokeRemotePermission = async (req, res) => {
//   const adminId = req.user.userId || req.user.id;

//   try {
//     const { userId, permissionId } = req.params;
//     const { reason } = req.body ?? {};

//     /* ── Scope guard ── */
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'You are not allowed to manage this employee' });
//     }

//     /* ── Load permission ── */
//     const permission = await RemotePermission.findOne({
//       _id:  permissionId,
//       user: userId           // ensures the permission actually belongs to this user
//     });

//     if (!permission) {
//       return res.status(404).json({ message: 'Permission not found' });
//     }

//     /* ── Global permission guard ── */
//     if (permission.branch === null && req.user.adminScope?.type !== 'GLOBAL') {
//       return res.status(403).json({ message: 'Only global admins can modify global permissions' });
//     }

//     if (!scopeGuard.canModifyPermission(req.user, permission)) {
//       return res.status(403).json({ message: 'You are not allowed to modify this permission' });
//     }

//     /* ── Business rules ── */
//     if (permission.isExpired) {
//       return res.status(400).json({ message: 'Expired permissions cannot be revoked' });
//     }

//     if (!permission.isActive) {
//       return res.status(400).json({ message: 'This permission is already revoked' });
//     }

//     /* ── Revoke ── */
//     await permission.revoke(adminId, reason);

//     return res.json({
//       message: 'Remote permission revoked successfully',
//       permission
//     });

//   } catch (err) {
//     console.error('[revokeRemotePermission]', err);
//     return res.status(500).json({ message: 'Failed to revoke permission', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    5.  STATS
// ───────────────────────────────────────────────────────────── */

// exports.getPermissionsStats = async (req, res) => {
//   try {
//     const { branchId, dateFrom, dateTo } = req.query;

//     /* ── Branch scope guard ── */
//     if (branchId && branchId !== 'all') {
//       if (!scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'You are not allowed to access this branch' });
//       }
//     }

//     const today = midnight(new Date());

//     /* ── Base filter ── */
//     const filter = { isActive: true };

//     // Permission read scope
//     const permScope = buildPermissionReadScope(req.user);
//     if (permScope['remotePermissions.branchId']) {
//       filter.branch = permScope['remotePermissions.branchId'];
//     }

//     // Branch filter
//     if (branchId && branchId !== 'all') {
//       filter.branch = new mongoose.Types.ObjectId(branchId);
//     }

//     // Date filter
//     if (dateFrom || dateTo) {
//       filter.date = {};
//       if (dateFrom) filter.date.$gte = new Date(dateFrom);
//       if (dateTo) {
//         const d = new Date(dateTo);
//         d.setHours(23, 59, 59, 999);
//         filter.date.$lte = d;
//       }
//     }

//     /* ── Aggregation ── */
//     const [result] = await RemotePermission.aggregate([
//       { $match: filter },
//       {
//         $group: {
//           _id:         null,
//           total:       { $sum: 1 },
//           active:      { $sum: { $cond: [{ $gte: ['$date', today] }, 1, 0] } },
//           expired:     { $sum: { $cond: [{ $lt:  ['$date', today] }, 1, 0] } },
//           uniqueUsers: { $addToSet: '$user' }
//         }
//       },
//       {
//         $project: {
//           _id:         0,
//           total:       1,
//           active:      1,
//           expired:     1,
//           uniqueUsers: { $size: '$uniqueUsers' }
//         }
//       }
//     ]);

//     return res.json(result ?? { total: 0, active: 0, expired: 0, uniqueUsers: 0 });

//   } catch (err) {
//     console.error('[getPermissionsStats]', err);
//     return res.status(500).json({ message: 'Failed to get statistics', error: err.message });
//   }
// };


//===========================================

/**
 * RemotePermission Controller
 * ────────────────────────────────────────────────────────────
 * Fully migrated to the standalone RemotePermission model.
 * No more embedded sub-documents on User.
 * ────────────────────────────────────────────────────────────
 */

// const mongoose = require('mongoose');

// const RemotePermission = require('../models/RemotePermission');
// const User             = require('../models/User');
// const Branch           = require('../models/Branch');
// const Log              = require('../models/Log');

// const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');
// const scopeGuard                        = require('../security/scopeGuard');
// const { buildUserScope, buildPermissionReadScope } = require('../security/scopeQueryBuilder');
// const { sendAlert }                     = require('../config/nodemailer');
// const normalizeDay                      = require('../helpers/normalizeDay');

// /* ─────────────────────────────────────────────────────────────
//    INTERNAL HELPERS
// ───────────────────────────────────────────────────────────── */

// // Use the shared normalizeDay helper — avoid duplication
// const midnight = normalizeDay;

// /** Resolve which branch IDs to target based on request context */
// const resolveTargetBranches = (reqUser, branchId) => {
//   if (branchId) return [new mongoose.Types.ObjectId(branchId)];
//   if (reqUser.adminScope?.type === 'GLOBAL') return [null];
//   return reqUser.adminScope.branches.map((b) =>
//     b ? new mongoose.Types.ObjectId(b) : null
//   );
// };

// /** Fire-and-forget email – never throws */
// const sendEmailSafe = async (logData, fn) => {
//   try {
//     await fn();
//   } catch (e) {
//     Log.create({ ...logData, status: 'warning', reason: e.message }).catch(() => {});
//   }
// };

// /** Create a success / error audit log */
// const auditLog = (data) => Log.create(data).catch(() => {});

// /* ─────────────────────────────────────────────────────────────
//    1.  GRANT – single employee
// ───────────────────────────────────────────────────────────── */

// exports.grantRemotePermission = async (req, res) => {
//   const adminId = req.user.userId || req.user.id;

//   try {
//     const { userId, branchId, date, reason } = req.body;

//     /* ── Validate input ── */
//     const validation = validateRemotePermissionInput({ userId, date, branchId, isSingle: true });
//     if (!validation.valid) {
//       return res.status(400).json({ code: validation.code, field: validation.field });
//     }

//     /* ── Scope guard ── */
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'You are not allowed to manage this employee' });
//     }

//     /* ── Load user ── */
//     const user = await User.findById(userId).select('name email employmentStatus branches');
//     if (!user) return res.status(404).json({ message: 'Employee not found' });

//     if (user.employmentStatus !== 'active') {
//       return res.status(403).json({
//         message: 'Cannot grant permission to an inactive employee',
//         employmentStatus: user.employmentStatus
//       });
//     }

//     /* ── Validate branch assignment ── */
//     if (branchId) {
//       const branch = await Branch.findById(branchId).select('name').lean();
//       if (!branch) return res.status(404).json({ message: 'Branch not found' });

//       if (!user.branches.some((b) => b.toString() === branchId)) {
//         return res.status(400).json({
//           message: 'Employee is not assigned to this branch',
//           userName: user.name,
//           branchName: branch.name
//         });
//       }
//     }

//     /* ── Validate date ── */
//     const targetDate = midnight(date);
//     const today      = midnight(new Date());

//     if (targetDate < today) {
//       return res.status(400).json({ message: 'Cannot grant permission for a past date' });
//     }

//     /* ── Resolve target branches ── */
//     const targetBranches = resolveTargetBranches(req.user, branchId);

//     /* ── Duplicate check ── */
//     const nextDay = new Date(targetDate);
//     nextDay.setDate(nextDay.getDate() + 1);

//     const existing = await RemotePermission.findOne({
//       user:     userId,
//       branch:   { $in: targetBranches },
//       date:     { $gte: targetDate, $lt: nextDay },
//       isActive: true
//     }).lean();

//     if (existing) {
//       return res.status(409).json({
//         message: 'A remote work permission already exists for this employee on the same date',
//         existingPermission: {
//           date:      existing.date,
//           grantedAt: existing.grantedAt,
//           reason:    existing.reason
//         }
//       });
//     }

//     /* ── Insert permissions (one per branch) ── */
//     const docsToInsert = targetBranches.map((bId) => ({
//       user:      userId,
//       branch:    bId,
//       date:      targetDate,
//       grantedBy: adminId,
//       grantedAt: new Date(),
//       reason:    reason || 'Remote work permission'
//     }));

//     const created = await RemotePermission.insertMany(docsToInsert, { ordered: false });

//     /* ── Email notification (fire-and-forget) ── */
//     if (user.email) {
//       sendEmailSafe(
//         { userId: adminId, action: 'remotePermissionEmail' },
//         async () => {
//           const branchName = branchId
//             ? (await Branch.findById(branchId).select('name').lean())?.name ?? 'Unknown'
//             : 'All branches';

//           await sendAlert(
//             user.email,
//             'Remote Work Permission Granted',
//             `Hello ${user.name},\n\nYou have been granted a remote work permission.\n\n` +
//             `📅 Date: ${targetDate.toLocaleDateString('en-GB')}\n` +
//             `🏢 Branch: ${branchName}\n` +
//             `📝 Reason: ${reason || 'Remote work permission'}\n\n` +
//             `⚠️ Important: Remote work permission does NOT count as attendance.\n` +
//             `Failure to check in/out will result in an absence record.\n\n` +
//             `Human Resources Department`
//           );
//         }
//       );
//     }

//     /* ── Audit log ── */
//     await auditLog({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       targetUserId: userId,
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Granted remote work permission to ${user.name} on ${date}`,
//       metadata: { targetDate: date, branchId, reason }
//     });

//     return res.status(201).json({
//       message: `Remote work permission granted successfully for ${user.name}`,
//       permissions: created.map((p) => ({
//         _id:      p._id,
//         userId:   p.user,
//         userName: user.name,
//         date:     p.date,
//         branch:   p.branch,
//         reason:   p.reason
//       }))
//     });

//   } catch (err) {
//     console.error('[grantRemotePermission]', err);
//     await auditLog({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       status: 'error',
//       reason: err.message
//     });

//     return res.status(500).json({ message: 'Failed to grant remote work permission', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    2.  GRANT – bulk
// ───────────────────────────────────────────────────────────── */

// exports.bulkGrantRemotePermission = async (req, res) => {
//   const adminId = req.user.userId || req.user.id;

//   try {
//     const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;

//     /* ── Validate input ── */
//     const validation = validateRemotePermissionInput({
//       userIds, branchId, date, dateFrom, dateTo, isBulk: true
//     });
//     if (!validation.valid) {
//       return res.status(400).json({ code: validation.code, field: validation.field });
//     }

//     /* ── Global permission guard ── */
//     if (branchId === null && req.user.adminScope?.type !== 'GLOBAL') {
//       return res.status(403).json({ message: 'Only global admins can modify global permissions' });
//     }

//     /* ── Resolve user list ── */
//     const scopeQuery = buildUserScope(req.user);
//     let users = [];

//     if (Array.isArray(userIds) && userIds.length > 0) {
//       users = await User.find({
//         _id: { $in: userIds },
//         employmentStatus: 'active',
//         ...scopeQuery
//       }).select('name email branches').lean();

//       if (users.length === 0) {
//         return res.status(404).json({ message: 'No active employees found' });
//       }
//       if (users.length < userIds.length) {
//         return res.status(400).json({ message: 'Some employees were not found or are inactive' });
//       }

//     } else if (branchId) {
//       const branch = await Branch.findById(branchId).select('name').lean();
//       if (!branch) return res.status(404).json({ message: 'Branch not found' });

//       users = await User.find({
//         employmentStatus: 'active',
//         branches: branchId,
//         ...scopeQuery
//       }).select('name email branches').lean();

//       if (users.length === 0) {
//         return res.status(404).json({ message: `No active employees found in branch ${branch.name}` });
//       }

//     } else {
//       return res.status(400).json({ message: 'You must specify employees or a branch' });
//     }

//     /* ── Resolve target branches ── */
//     const targetBranches = resolveTargetBranches(req.user, branchId);

//     /* ── Build date range ── */
//     const targetDates = [];

//     if (date) {
//       targetDates.push(midnight(date));
//     } else if (dateFrom) {
//       const from = midnight(dateFrom);
//       const to   = dateTo ? midnight(dateTo) : midnight(dateFrom);

//       const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
//       if (diffDays > 30) {
//         return res.status(400).json({ message: 'Cannot grant permissions for more than 30 days at once' });
//       }

//       for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
//         targetDates.push(new Date(d));
//       }
//     }

//     /* ── Load existing permissions (single DB call) ── */
//     const userObjectIds = users.map((u) => u._id);

//     const existingSet = new Set();
//     const existingDocs = await RemotePermission.find({
//       user:     { $in: userObjectIds },
//       branch:   { $in: targetBranches },
//       date:     { $in: targetDates },
//       isActive: true
//     }).select('user branch date').lean();

//     for (const p of existingDocs) {
//       existingSet.add(`${p.user}_${p.branch ?? 'null'}_${midnight(p.date).getTime()}`);
//     }

//     /* ── Build bulk insert array ── */
//     const toInsert = [];

//     for (const user of users) {
//       for (const targetDate of targetDates) {
//         for (const bId of targetBranches) {
//           const key = `${user._id}_${bId ?? 'null'}_${targetDate.getTime()}`;
//           if (!existingSet.has(key)) {
//             toInsert.push({
//               user:      user._id,
//               branch:    bId,
//               date:      new Date(targetDate),
//               grantedBy: adminId,
//               grantedAt: new Date(),
//               reason:    reason || 'Bulk remote work permission'
//             });
//           }
//         }
//       }
//     }

//     const skippedCount = users.length * targetDates.length * targetBranches.length - toInsert.length;

//     let successCount = 0;
//     if (toInsert.length > 0) {
//       const inserted = await RemotePermission.insertMany(toInsert, {
//         ordered: false,
//         rawResult: true
//       });
//       successCount = inserted.insertedCount ?? toInsert.length;
//     }

//     /* ── Email notification (fire-and-forget) ── */
//     sendEmailSafe(
//       { userId: adminId, action: 'bulkRemotePermissionEmail' },
//       async () => {
//         const branchName = branchId
//           ? (await Branch.findById(branchId).select('name').lean())?.name ?? 'Unknown'
//           : 'All branches';

//         const fromStr = targetDates[0].toLocaleDateString('en-GB');
//         const toStr   = targetDates[targetDates.length - 1].toLocaleDateString('en-GB');

//         const emailPromises = users
//           .filter((u) => u.email)
//           .map((u) =>
//             sendAlert(
//               u.email,
//               'Remote Work Permission Granted',
//               `Hello ${u.name},\n\nYou have been granted remote work permission.\n\n` +
//               `📅 Period: ${fromStr} to ${toStr}\n` +
//               `🏢 Branch: ${branchName}\n` +
//               `📝 Reason: ${reason || 'Bulk remote work permission'}\n\n` +
//               `⚠️ Important: Remote work permission does NOT count as attendance.\n` +
//               `Human Resources Department`
//             ).catch((e) => {
//               Log.create({
//                 userId: adminId,
//                 action: 'bulkRemotePermissionEmail',
//                 status: 'warning',
//                 reason: `Failed to send to ${u.email}: ${e.message}`
//               }).catch(() => {});
//             })
//           );

//         await Promise.allSettled(emailPromises);
//       }
//     );

//     /* ── Audit log ── */
//     await auditLog({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Bulk remote permissions granted to ${users.length} employees for ${targetDates.length} days`,
//       metadata: {
//         usersCount:   users.length,
//         datesCount:   targetDates.length,
//         successCount,
//         skippedCount
//       }
//     });

//     return res.status(201).json({
//       message:      'Remote permissions granted successfully',
//       usersCount:   users.length,
//       datesCount:   targetDates.length,
//       successCount,
//       skippedCount,
//       results: users.map((u) => ({
//         userId:           u._id,
//         userName:         u.name,
//         permissionsAdded: targetDates.length
//       }))
//     });

//   } catch (err) {
//     console.error('[bulkGrantRemotePermission]', err);
//     await auditLog({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       status: 'error',
//       reason: err.message
//     });

//     return res.status(500).json({ message: 'Failed to grant remote permissions', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    3.  GET – paginated list
// ───────────────────────────────────────────────────────────── */

// exports.getRemotePermissions = async (req, res) => {
//   try {
//     const {
//       page     = 1,
//       limit    = 20,
//       branchId,
//       userId,
//       status   = 'active',   // active | expired | revoked | all
//       search,
//       dateFrom,
//       dateTo,
//       sortBy    = 'date',
//       sortOrder = 'desc'
//     } = req.query;

//     /* ── Branch scope guard ── */
//     if (branchId && branchId !== 'all') {
//       if (!scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'You are not allowed to access this branch' });
//       }
//     }

//     const pageNum  = Math.max(1, parseInt(page));
//     const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
//     const skip     = (pageNum - 1) * limitNum;

//     /* ── Base filter ── */
//     const filter = {};

//     // Permission read scope — standalone mode gives us correct 'branch' key directly
//     const permScope = buildPermissionReadScope(req.user, 'standalone');
//     // Merge scope into filter (handles both $or and empty {} for global admin)
//     if (permScope.$or) {
//       filter.$and = filter.$and ? [...filter.$and, { $or: permScope.$or }] : [{ $or: permScope.$or }];
//     }

//     // User filter
//     if (userId) filter.user = new mongoose.Types.ObjectId(userId);

//     // Branch filter
//     if (branchId && branchId !== 'all') {
//       filter.branch = new mongoose.Types.ObjectId(branchId);
//     }

//     // Status filter
//     const today = midnight(new Date());

//     if (status === 'active') {
//       filter.isActive = true;
//       filter.date     = { $gte: dateFrom ? new Date(Math.max(new Date(dateFrom), today)) : today };
//       if (dateTo) filter.date.$lte = (() => { const d = new Date(dateTo); d.setHours(23,59,59,999); return d; })();

//     } else if (status === 'expired') {
//       filter.isActive = true;
//       filter.date     = { $lt: today };
//       if (dateFrom) filter.date.$gte = new Date(dateFrom);

//     } else if (status === 'revoked') {
//       filter.isActive = false;
//       if (dateFrom || dateTo) {
//         filter.date = {};
//         if (dateFrom) filter.date.$gte = new Date(dateFrom);
//         if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
//       }

//     } else {
//       // 'all'
//       if (dateFrom || dateTo) {
//         filter.date = {};
//         if (dateFrom) filter.date.$gte = new Date(dateFrom);
//         if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
//       }
//     }

//     /* ── Aggregation pipeline ── */
//     const pipeline = [
//       { $match: filter },

//       // Lookup user
//       {
//         $lookup: {
//           from:         'users',
//           localField:   'user',
//           foreignField: '_id',
//           as:           '_user',
//           pipeline:     [{ $project: { name: 1, email: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_user', preserveNullAndEmptyArrays: true } },

//       // Lookup branch
//       {
//         $lookup: {
//           from:         'branches',
//           localField:   'branch',
//           foreignField: '_id',
//           as:           '_branch',
//           pipeline:     [{ $project: { name: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_branch', preserveNullAndEmptyArrays: true } },

//       // Lookup grantedBy
//       {
//         $lookup: {
//           from:         'users',
//           localField:   'grantedBy',
//           foreignField: '_id',
//           as:           '_grantedBy',
//           pipeline:     [{ $project: { name: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_grantedBy', preserveNullAndEmptyArrays: true } }
//     ];

//     /* ── Search ── */
//     if (search) {
//       pipeline.push({
//         $match: {
//           $or: [
//             { '_user.name':   { $regex: search, $options: 'i' } },
//             { '_user.email':  { $regex: search, $options: 'i' } },
//             { '_branch.name': { $regex: search, $options: 'i' } }
//           ]
//         }
//       });
//     }

//     /* ── Sort (BEFORE $project so raw field names still exist) ── */
//     // Sorting on raw fields: 'date' and '_user.name'
//     const sortField = sortBy === 'date' ? 'date' : '_user.name';
//     pipeline.push({ $sort: { [sortField]: sortOrder === 'asc' ? 1 : -1 } });

//     /* ── Project ── */
//     // Shape matches the legacy { userId, userName, userEmail, permission: {...} }
//     // contract that PermissionsTable (and other frontend consumers) expect.
//     pipeline.push({
//       $project: {
//         _id:       0,
//         userId:    '$_user._id',
//         userName:  '$_user.name',
//         userEmail: '$_user.email',
//         permission: {
//           _id:           '$_id',
//           date:          '$date',
//           branchId:      '$_branch._id',
//           branchName:    '$_branch.name',
//           grantedBy:     '$_grantedBy._id',
//           grantedByName: '$_grantedBy.name',
//           grantedAt:     '$grantedAt',
//           reason:        '$reason',
//           // 'revoked' alias keeps backward compat with PermissionsTable
//           revoked:       { $eq: ['$isActive', false] },
//           revokedAt:     '$revokedAt',
//           revokedBy:     '$revokedBy',
//           revokedReason: '$revokedReason',
//           isUsed:        '$isUsed',
//           usedAt:        '$usedAt',
//           notes:         '$notes'
//         }
//       }
//     });

//     /* ── Count (parallel snapshot, after sort+project but before skip/limit) ── */
//     const countPipeline = [...pipeline, { $count: 'total' }];

//     /* ── Paginate ── */
//     pipeline.push(
//       { $skip:  skip },
//       { $limit: limitNum }
//     );

//     const [countResult, permissions] = await Promise.all([
//       RemotePermission.aggregate(countPipeline),
//       RemotePermission.aggregate(pipeline)
//     ]);

//     const total = countResult[0]?.total ?? 0;

//     return res.json({
//       permissions,
//       pagination: {
//         page:  pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('[getRemotePermissions]', err);
//     return res.status(500).json({ message: 'Failed to fetch permissions', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    4.  REVOKE – single permission
// ───────────────────────────────────────────────────────────── */

// exports.revokeRemotePermission = async (req, res) => {
//   const adminId = req.user.userId || req.user.id;

//   try {
//     const { userId, permissionId } = req.params;
//     const { reason } = req.body ?? {};

//     /* ── Scope guard ── */
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'You are not allowed to manage this employee' });
//     }

//     /* ── Load permission ── */
//     const permission = await RemotePermission.findOne({
//       _id:  permissionId,
//       user: userId           // ensures the permission actually belongs to this user
//     });

//     if (!permission) {
//       return res.status(404).json({ message: 'Permission not found' });
//     }

//     /* ── Permission scope guard ── */
//     // canModifyPermission handles both branch===null (global) and branch admin checks
//     // It reads permission.branch (new model) — scopeGuard supports both field names
//     if (!scopeGuard.canModifyPermission(req.user, permission)) {
//       // Give a more specific message for global permissions
//       const isGlobalPermission = permission.branch == null;
//       return res.status(403).json({
//         message: isGlobalPermission
//           ? 'Only global admins can modify global permissions'
//           : 'You are not allowed to modify this permission'
//       });
//     }

//     /* ── Business rules ── */
//     if (permission.isExpired) {
//       return res.status(400).json({ message: 'Expired permissions cannot be revoked' });
//     }

//     if (!permission.isActive) {
//       return res.status(400).json({ message: 'This permission is already revoked' });
//     }

//     /* ── Revoke ── */
//     await permission.revoke(adminId, reason);

//     return res.json({
//       message: 'Remote permission revoked successfully',
//       permission
//     });

//   } catch (err) {
//     console.error('[revokeRemotePermission]', err);
//     return res.status(500).json({ message: 'Failed to revoke permission', error: err.message });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    5.  STATS
// ───────────────────────────────────────────────────────────── */

// exports.getPermissionsStats = async (req, res) => {
//   try {
//     const { branchId, dateFrom, dateTo } = req.query;

//     /* ── Branch scope guard ── */
//     if (branchId && branchId !== 'all') {
//       if (!scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'You are not allowed to access this branch' });
//       }
//     }

//     const today = midnight(new Date());

//     /* ── Base filter ── */
//     const filter = { isActive: true };

//     // Permission read scope — standalone mode
//     const permScope = buildPermissionReadScope(req.user, 'standalone');
//     if (permScope.$or) {
//       filter.$and = [{ $or: permScope.$or }];
//     }

//     // Branch filter
//     if (branchId && branchId !== 'all') {
//       filter.branch = new mongoose.Types.ObjectId(branchId);
//     }

//     // Date filter
//     if (dateFrom || dateTo) {
//       filter.date = {};
//       if (dateFrom) filter.date.$gte = new Date(dateFrom);
//       if (dateTo) {
//         const d = new Date(dateTo);
//         d.setHours(23, 59, 59, 999);
//         filter.date.$lte = d;
//       }
//     }

//     /* ── Aggregation ── */
//     const [result] = await RemotePermission.aggregate([
//       { $match: filter },
//       {
//         $group: {
//           _id:         null,
//           total:       { $sum: 1 },
//           active:      { $sum: { $cond: [{ $gte: ['$date', today] }, 1, 0] } },
//           expired:     { $sum: { $cond: [{ $lt:  ['$date', today] }, 1, 0] } },
//           uniqueUsers: { $addToSet: '$user' }
//         }
//       },
//       {
//         $project: {
//           _id:         0,
//           total:       1,
//           active:      1,
//           expired:     1,
//           uniqueUsers: { $size: '$uniqueUsers' }
//         }
//       }
//     ]);

//     return res.json(result ?? { total: 0, active: 0, expired: 0, uniqueUsers: 0 });

//   } catch (err) {
//     console.error('[getPermissionsStats]', err);
//     return res.status(500).json({ message: 'Failed to get statistics', error: err.message });
//   }
// };




// //----------------------------------------------------------------------------------------
// /**
//  * RemotePermission Controller
//  * ────────────────────────────────────────────────────────────
//  * Fully migrated to the standalone RemotePermission model.
//  * No more embedded sub-documents on User.
//  * ────────────────────────────────────────────────────────────
//  */

// const mongoose = require('mongoose');

// const RemotePermission = require('../models/RemotePermission');
// const User             = require('../models/User');
// const Branch           = require('../models/Branch');
// const Log              = require('../models/Log');

// const { validateRemotePermissionInput } = require('../helpers/RemotePermissionvalidationHelper');
// const scopeGuard                        = require('../security/scopeGuard');
// const { buildUserScope, buildPermissionReadScope } = require('../security/scopeQueryBuilder');
// const { sendAlert }                     = require('../config/nodemailer');
// const normalizeDay                      = require('../helpers/normalizeDay');

// /* ─────────────────────────────────────────────────────────────
//    INTERNAL HELPERS
// ───────────────────────────────────────────────────────────── */

// // Use the shared normalizeDay helper — avoid duplication
// const midnight = normalizeDay;

// /**
//  * Resolve which branch IDs to target.
//  *
//  * branchId given  → [that branch]
//  * no branchId + GLOBAL admin  → [null]  (global permission)
//  * no branchId + BRANCH admin  → admin's allowed branches
//  *
//  * For "specific employees" bulk mode, use resolveUserBranches() instead
//  * to get the INTERSECTION of the employee's branches and the admin's branches.
//  */
// // const resolveTargetBranches = (reqUser, branchId) => {
// //   if (branchId) return [new mongoose.Types
// //     .createFromHexString(branchId)];
// //   if (reqUser.adminScope?.type === 'GLOBAL') return [null];
// //   return reqUser.adminScope.branches.map((b) =>
// //     b ? new mongoose.Types.ObjectId(b) : null
// //   );
// // };
// const resolveTargetBranches = (reqUser, branchId) => {
//   if (branchId) return [mongoose.Types.ObjectId.createFromHexString(branchId)];
//   if (reqUser.adminScope?.type === 'GLOBAL') return [null];

//   return reqUser.adminScope.branches.map((b) =>
//     b ? mongoose.Types.ObjectId.createFromHexString(String(b)) : null
//   );
// };
// /**
//  * For a specific employee in "specific employees" mode:
//  * returns the intersection of the employee's branches and the admin's allowed branches.
//  * GLOBAL admins get [null] (global permission).
//  */
// // const resolveUserBranches = (reqUser, userBranches) => {
// //   if (reqUser.adminScope?.type === 'GLOBAL') return [null];

// //   const adminBranches = reqUser.adminScope.branches.map(String);
// //   const intersection  = (userBranches || [])
// //     .filter(b => adminBranches.includes(String(b)))
// //     .map(b => new mongoose.Types.ObjectId(String(b)));

// //   return intersection.length > 0 ? intersection : null; // null = no common branch → skip
// // };
// const resolveUserBranches = (reqUser, userBranches) => {
//   if (reqUser.adminScope?.type === 'GLOBAL') return [null];

//   const adminBranches = reqUser.adminScope.branches.map(String);
//   const intersection  = (userBranches || [])
//     .filter(b => adminBranches.includes(String(b)))
//     .map(b => mongoose.Types.ObjectId.createFromHexString(String(b)));

//   return intersection.length > 0 ? intersection : null;
// };
// /** Fire-and-forget email – never throws */
// const sendEmailSafe = async (logData, fn) => {
//   try {
//     await fn();
//   } catch (e) {
//     Log.create({ ...logData, status: 'warning', reason: e.message }).catch(() => {});
//   }
// };

// /** Create a success / error audit log */
// const auditLog = (data) => Log.create(data).catch(() => {});

// /* ─────────────────────────────────────────────────────────────
//    1.  GRANT – single employee
// ───────────────────────────────────────────────────────────── */

// exports.grantRemotePermission = async (req, res) => {
//   const adminId = req.user._id;
//   // req.user.userId || req.user.id;

//   try {
//     const { userId, branchId, date, reason } = req.body;

//     /* ── Validate input ── */
//     const validation = validateRemotePermissionInput({ userId, date, branchId, isSingle: true });
//     if (!validation.valid) {
//       return res.status(400).json({ code: validation.code, field: validation.field });
//     }

//     /* ── Scope guard ── */
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'You are not allowed to manage this employee' });
//     }

//     /* ── Load user ── */
//     const user = await User.findById(userId).select('name email employmentStatus branches');

//     if (!user) return res.status(404).json({ message: 'Employee not found' });

//     const currentEmployment = user.employmentHistory?.at(-1);
// const employmentStatus = currentEmployment?.status;

// if (employmentStatus !== 'active') {
//   return res.status(403).json({
//     message: 'Cannot grant permission to an inactive employee',
//     employmentStatus
//   });
// }
 
//     // if (user.employmentStatus !== 'active') {
//     //   return res.status(403).json({
//     //     message: 'Cannot grant permission to an inactive employee',
//     //     employmentStatus: user.employmentStatus
//     //   });
//     // }

//     /* ── Validate branch assignment ── */
//     if (branchId) {
//       const branch = await Branch.findById(branchId).select('name').lean();
//       if (!branch) return res.status(404).json({ message: 'Branch not found' });

//       if (!user.branches.some((b) => b.toString() === branchId)) {
//         return res.status(400).json({
//           message: 'Employee is not assigned to this branch',
//           userName: user.name,
//           branchName: branch.name
//         });
//       }
//     }

//     /* ── Validate date ── */
//     const targetDate = midnight(date);
//     const today      = midnight(new Date());

//     if (targetDate < today) {
//       return res.status(400).json({ message: 'Cannot grant permission for a past date' });
//     }

//     /* ── Resolve target branches ── */
//     const targetBranches = resolveTargetBranches(req.user, branchId);

//     /* ── Duplicate check ── */
//     const nextDay = new Date(targetDate);
//     nextDay.setDate(nextDay.getDate() + 1);

//     const existing = await RemotePermission.findOne({
//       user:     userId,
//       branch:   { $in: targetBranches },
//       date:     { $gte: targetDate, $lt: nextDay },
//       isActive: true
//     }).lean();

//     if (existing) {
//       return res.status(409).json({
//         message: 'A remote work permission already exists for this employee on the same date',
//         existingPermission: {
//           date:      existing.date,
//           grantedAt: existing.grantedAt,
//           reason:    existing.reason
//         }
//       });
//     }

//     /* ── Insert permissions (one per branch) ── */
//     const docsToInsert = targetBranches.map((bId) => ({
//       user:      userId,
//       branch:    bId,
//       date:      targetDate,
//       grantedBy: adminId,
//       grantedAt: new Date(),
//       reason:    reason || 'Remote work permission'
//     }));

//     const created = await RemotePermission.insertMany(docsToInsert, { ordered: false });

//     /* ── Email notification (fire-and-forget) ── */
//     if (user.email) {
//       sendEmailSafe(
//         { userId: adminId, action: 'remotePermissionEmail' },
//         async () => {
//           const branchName = branchId
//             ? (await Branch.findById(branchId).select('name').lean())?.name ?? 'Unknown'
//             : 'All branches';

//           await sendAlert(
//             user.email,
//             'Remote Work Permission Granted',
//             `Hello ${user.name},\n\nYou have been granted a remote work permission.\n\n` +
//             `📅 Date: ${targetDate.toLocaleDateString('en-GB')}\n` +
//             `🏢 Branch: ${branchName}\n` +
//             `📝 Reason: ${reason || 'Remote work permission'}\n\n` +
//             `⚠️ Important: Remote work permission does NOT count as attendance.\n` +
//             `Failure to check in/out will result in an absence record.\n\n` +
//             `Human Resources Department`
//           );
//         }
//       );
//     }

//     /* ── Audit log ── */
//     await auditLog({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       targetUserId: userId,
//       branchId: branchId || null,
//       status: 'success',
//       reason: `Granted remote work permission to ${user.name} on ${date}`,
//       metadata: { targetDate: date, branchId, reason }
//     });

//     return res.status(201).json({
//       message: `Remote work permission granted successfully for ${user.name}`,
//       permissions: created.map((p) => ({
//         _id:      p._id,
//         userId:   p.user,
//         userName: user.name,
//         date:     p.date,
//         branch:   p.branch,
//         reason:   p.reason
//       }))
//     });

//   } catch (err) {
//     console.error('[grantRemotePermission]', err);
//     await auditLog({
//       userId: adminId,
//       action: 'grantRemotePermission',
//       status: 'error',
//       reason: err.message
//     });

//     return res.status(500).json({ message: 'Failed to grant remote work permission',
//        //error: err.message 


//     });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    2.  GRANT – bulk
// ───────────────────────────────────────────────────────────── */

// exports.bulkGrantRemotePermission = async (req, res) => {
//   const adminId = req.user._id;
//   // req.user.userId || req.user.id;

//   try {
//     const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;

//     /* ── Validate input ── */
//     const validation = validateRemotePermissionInput({
//       userIds, branchId, date, dateFrom, dateTo, isBulk: true
//     });
//     if (!validation.valid) {
//       return res.status(400).json({ code: validation.code, field: validation.field });
//     }

//     /* ── Global permission guard ── */
//     if (branchId === null && req.user.adminScope?.type !== 'GLOBAL') {
//       return res.status(403).json({ message: 'Only global admins can modify global permissions' });
//     }

//     /* ── Resolve user list ── */
//     const scopeQuery = buildUserScope(req.user);
//     let users = [];

//     if (Array.isArray(userIds) && userIds.length > 0) {
//       users = await User.find({
//         _id: { $in: userIds },
//         employmentStatus: 'active',
//         ...scopeQuery
//       }).select('name email branches').lean();

//       if (users.length === 0) {
//         return res.status(404).json({ message: 'No active employees found' });
//       }
//       if (users.length < userIds.length) {
//         return res.status(400).json({ message: 'Some employees were not found or are inactive' });
//       }

//     } else if (branchId) {
//       const branch = await Branch.findById(branchId).select('name').lean();
//       if (!branch) return res.status(404).json({ message: 'Branch not found' });

//       users = await User.find({
//         employmentStatus: 'active',
//         branches: branchId,
//         ...scopeQuery
//       }).select('name email branches').lean();

//       if (users.length === 0) {
//         return res.status(404).json({ message: `No active employees found in branch ${branch.name}` });
//       }

//     } else {
//       return res.status(400).json({ message: 'You must specify employees or a branch' });
//     }

//     /* ── Build date range ── */
//     const targetDates = [];

//     if (date) {
//       targetDates.push(midnight(date));
//     } else if (dateFrom) {
//       const from = midnight(dateFrom);
//       const to   = dateTo ? midnight(dateTo) : midnight(dateFrom);

//       const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
//       if (diffDays > 30) {
//         return res.status(400).json({ message: 'Cannot grant permissions for more than 30 days at once' });
//       }

//       for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
//         targetDates.push(new Date(d));
//       }
//     }

//     /* ── Resolve branches per mode ──
//      *
//      * Branch mode    → one fixed branch for all users (already filtered above)
//      * Specific users → intersection of each user's branches ∩ admin's branches
//      *                  GLOBAL admin → [null] (global permission)
//      */
//     const isBranchMode = Boolean(branchId);

//     // For branch mode, all users get the same single branch
//     const fixedBranches = isBranchMode
//       ? resolveTargetBranches(req.user, branchId)
//       : null; // will be computed per-user below

//     /* ── Build per-user branch map (for specific users mode) ── */
//     // userBranchMap: { userId → [branchObjectId, ...] | null }
//     const userBranchMap = {};
//     if (!isBranchMode) {
//       for (const user of users) {
//         const branches = resolveUserBranches(req.user, user.branches);
//         userBranchMap[String(user._id)] = branches; // null means "skip this user entirely"
//       }
//     }

//     /* ── Load existing permissions in ONE query ── */
//     // Collect all branch IDs that will be involved
//     const allBranchIds = isBranchMode
//       ? fixedBranches
//       : [...new Set(
//           Object.values(userBranchMap)
//             .filter(Boolean)
//             .flat()
//             .map(String)
//         )
//       ].map(b => b === 'null' ? null : mongoose.Types.ObjectId.createFromHexString(b));

//       // ].map(b => b === 'null' ? null : new mongoose.Types.ObjectId(b));

//     const userObjectIds = users.map((u) => u._id);

//     const existingDocs = await RemotePermission.find({
//       user:     { $in: userObjectIds },
//       branch:   { $in: allBranchIds },
//       date:     { $in: targetDates },
//       isActive: true
//     }).select('user branch date').lean();

//     const existingSet = new Set();
//     for (const p of existingDocs) {
//       existingSet.add(`${p.user}_${p.branch ?? 'null'}_${midnight(p.date).getTime()}`);
//     }

//     /* ── Build insert array + per-user result tracking ── */
//     const toInsert    = [];
//     const userResults = {};

//     for (const user of users) {
//       const uid         = String(user._id);
//       const userBranches = isBranchMode ? fixedBranches : userBranchMap[uid];

//       // No common branches between this employee and admin — skip entirely
//       if (!userBranches) {
//         userResults[uid] = {
//           userName:     user.name,
//           branches:     [],
//           grantedDates: [],
//           skippedDates: [],
//           skipReason:   'no_common_branch'
//         };
//         continue;
//       }

//       userResults[uid] = {
//         userName:     user.name,
//         branches:     userBranches.map(b => b ? String(b) : 'global'),
//         grantedDates: [],
//         skippedDates: [],
//         skipReason:   null
//       };

//       for (const targetDate of targetDates) {
//         let dateGranted = false;
//         let dateSkipped = false;

//         for (const bId of userBranches) {
//           const key = `${user._id}_${bId ?? 'null'}_${targetDate.getTime()}`;
//           const dateStr = targetDate.toLocaleDateString('en-GB');

//           if (existingSet.has(key)) {
//             dateSkipped = true;
//           } else {
//             toInsert.push({
//               user:      user._id,
//               branch:    bId,
//               date:      new Date(targetDate),
//               grantedBy: adminId,
//               grantedAt: new Date(),
//               reason:    reason || 'Bulk remote work permission'
//             });
//             dateGranted = true;
//           }
//         }

//         const dateStr = targetDate.toLocaleDateString('en-GB');
//         // Add each date once per user (not once per branch)
//         if (dateGranted && !userResults[uid].grantedDates.includes(dateStr)) {
//           userResults[uid].grantedDates.push(dateStr);
//         }
//         if (dateSkipped && !userResults[uid].skippedDates.includes(dateStr)) {
//           userResults[uid].skippedDates.push(dateStr);
//         }
//       }
//     }

//     const totalExpected = toInsert.length + existingDocs.length;
//     let   successCount  = 0;
//     let   skippedCount  = existingDocs.length;

//     /* ── Insert with duplicate-safe error handling ── */
//     if (toInsert.length > 0) {
//       try {
//         const result = await RemotePermission.insertMany(toInsert, {
//           ordered:   false,   // continue on error — don't abort whole batch
//           rawResult: true
//         });
//         successCount = result.insertedCount ?? toInsert.length;

//       } catch (bulkErr) {
//         // ordered:false throws BulkWriteError but still inserts non-duplicate docs
//         if (bulkErr.code === 11000 || bulkErr.name === 'BulkWriteError') {
//           // Count what actually got inserted
//           successCount  = bulkErr.result?.nInserted ?? 0;
//           const dupCount = bulkErr.writeErrors?.length ?? 0;
//           skippedCount  += dupCount;

//           // Mark the specific duplicate users/dates in results
//           if (bulkErr.writeErrors?.length) {
//             for (const we of bulkErr.writeErrors) {
//               const doc = toInsert[we.index];
//               if (doc && userResults[doc.user]) {
//                 const dateStr = new Date(doc.date).toLocaleDateString('en-GB');
//                 // Move from granted to skipped
//                 userResults[doc.user].grantedDates =
//                   userResults[doc.user].grantedDates.filter(d => d !== dateStr);
//                 if (!userResults[doc.user].skippedDates.includes(dateStr)) {
//                   userResults[doc.user].skippedDates.push(dateStr);
//                 }
//               }
//             }
//           }
//         } else {
//           throw bulkErr; // unexpected error — let catch handle it
//         }
//       }
//     }

//     /* ── Build detailed results per user ── */
//     const results = Object.entries(userResults).map(([userId, info]) => {
//       let status;
//       if (info.skipReason === 'no_common_branch') {
//         status = 'no_access'; // موظف ما بينتمي لأي فرع من فروع الأدمن
//       } else if (info.grantedDates.length === 0 && info.skippedDates.length === 0) {
//         status = 'no_dates'; // ما في تواريخ
//       } else if (info.skippedDates.length === 0) {
//         status = 'fully_granted';
//       } else if (info.grantedDates.length === 0) {
//         status = 'all_skipped';
//       } else {
//         status = 'partial';
//       }

//       return {
//         userId,
//         userName:     info.userName,
//         branches:     info.branches,           // الفروع اللي اتمنحت
//         grantedCount: info.grantedDates.length,
//         skippedCount: info.skippedDates.length,
//         grantedDates: info.grantedDates,       // تاريخ = صف واحد (مش مكرر للفروع)
//         skippedDates: info.skippedDates,
//         skipReason:   info.skipReason,
//         status
//       };
//     });

//     /* ── Determine overall response status ── */
//     const allSkipped  = successCount === 0;
//     const hasPartial  = results.some(r => r.status === 'partial');
//     const allGranted  = results.every(r => r.status === 'fully_granted');

//     // Email only users who got at least one new permission
//     const usersToEmail = users.filter(
//       (u) => userResults[u._id]?.grantedDates.length > 0
//     );

//     /* ── Email notification (fire-and-forget) ── */
//     if (usersToEmail.length > 0) {
//       sendEmailSafe(
//         { userId: adminId, action: 'bulkRemotePermissionEmail' },
//         async () => {
//           const branchName = branchId
//             ? (await Branch.findById(branchId).select('name').lean())?.name ?? 'Unknown'
//             : 'All branches';

//           const fromStr = targetDates[0].toLocaleDateString('en-GB');
//           const toStr   = targetDates[targetDates.length - 1].toLocaleDateString('en-GB');

//           await Promise.allSettled(
//             usersToEmail.map((u) =>
//               sendAlert(
//                 u.email,
//                 'Remote Work Permission Granted',
//                 `Hello ${u.name},\n\nYou have been granted remote work permission.\n\n` +
//                 `📅 Period: ${fromStr} to ${toStr}\n` +
//                 `🏢 Branch: ${branchName}\n` +
//                 `📝 Reason: ${reason || 'Bulk remote work permission'}\n\n` +
//                 `⚠️ Important: Remote work permission does NOT count as attendance.\n` +
//                 `Human Resources Department`
//               ).catch((e) => {
//                 Log.create({
//                   userId: adminId,
//                   action: 'bulkRemotePermissionEmail',
//                   status: 'warning',
//                   reason: `Failed to send to ${u.email}: ${e.message}`
//                 }).catch(() => {});
//               })
//             )
//           );
//         }
//       );
//     }

//     /* ── Audit log ── */
//     await auditLog({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       branchId: branchId || null,
//       status: allSkipped ? 'warning' : 'success',
//       reason: `Bulk grant: ${successCount} created, ${skippedCount} skipped (${users.length} employees, ${targetDates.length} days)`,
//       metadata: { usersCount: users.length, datesCount: targetDates.length, successCount, skippedCount, totalExpected }
//     });

//     /* ── Response — always 200, never 500 for duplicates ── */
//     return res.status(200).json({
//       // Human-readable summary
//       summary: allGranted  ? 'All permissions granted successfully'
//               : allSkipped  ? 'All permissions already exist — nothing was created'
//               : `Partially granted: ${successCount} new, ${skippedCount} already existed`,

//       // Counts
//       usersCount:   users.length,
//       datesCount:   targetDates.length,
//       successCount,
//       skippedCount,
//       totalExpected,

//       // Per-user breakdown — frontend can display this in detail
//       results,

//       // Flags for frontend to decide toast type
//       allGranted,
//       allSkipped,
//       hasPartial
//     });

//   } catch (err) {
//     console.error('[bulkGrantRemotePermission]', err);
//     await auditLog({
//       userId: adminId,
//       action: 'bulkGrantRemotePermission',
//       status: 'error',
//       reason: err.message
//     });

//     return res.status(500).json({ message: 'Failed to grant remote permissions'
//       //, error: err.message 

//     });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    3.  GET – paginated list
// ───────────────────────────────────────────────────────────── */

// exports.getRemotePermissions = async (req, res) => {
//   try {
//     const {
//       page     = 1,
//       limit    = 20,
//       branchId,
//       userId,
//       status   = 'active',   // active | expired | revoked | all
//       search,
//       dateFrom,
//       dateTo,
//       sortBy    = 'date',
//       sortOrder = 'desc'
//     } = req.query;

//     /* ── Branch scope guard ── */
//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'You are not allowed to access this branch' });
//       }
//     }

//     const pageNum  = Math.max(1, parseInt(page));
//     const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
//     const skip     = (pageNum - 1) * limitNum;

//     /* ── Base filter ── */
//     const filter = {};

//     // Permission read scope — standalone mode gives us correct 'branch' key directly
//     const permScope = buildPermissionReadScope(req.user, 'standalone');
//     // Merge scope into filter (handles both $or and empty {} for global admin)
//     if (permScope.$or) {
//       filter.$and = filter.$and ? [...filter.$and, { $or: permScope.$or }] : [{ $or: permScope.$or }];
//     }

//     // User filter
//     // if (userId) filter.user = new mongoose.Types.ObjectId(userId);

//     if (userId) {
//   if (!mongoose.Types.ObjectId.isValid(userId)) {
//     return res.status(400).json({ message: 'Invalid userId' });
//   }
//   // filter.user = new mongoose.Types.ObjectId(userId);
//     filter.user = mongoose.Types.ObjectId.createFromHexString(userId);

// }
//     // Branch filter
//     if (branchId && branchId !== 'all') {

//       filter.branch = mongoose.Types.ObjectId.createFromHexString(branchId);

//       // filter.branch = new mongoose.Types.ObjectId(branchId);
//     }

//     // Status filter
//     const today = midnight(new Date());

//     if (status === 'active') {
//       filter.isActive = true;
//       filter.date     = { $gte: dateFrom ? new Date(Math.max(new Date(dateFrom), today)) : today };
//       if (dateTo) filter.date.$lte = (() => { const d = new Date(dateTo); d.setHours(23,59,59,999); return d; })();

//     } else if (status === 'expired') {
//       filter.isActive = true;
//       filter.date     = { $lt: today };
//       if (dateFrom) filter.date.$gte = new Date(dateFrom);

//     } else if (status === 'revoked') {
//       filter.isActive = false;
//       if (dateFrom || dateTo) {
//         filter.date = {};
//         if (dateFrom) filter.date.$gte = new Date(dateFrom);
//         if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
//       }

//     } else {
//       // 'all'
//       if (dateFrom || dateTo) {
//         filter.date = {};
//         if (dateFrom) filter.date.$gte = new Date(dateFrom);
//         if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
//       }
//     }

//     /* ── Aggregation pipeline ── */
//     const pipeline = [
//       { $match: filter },

//       // Lookup user
//       {
//         $lookup: {
//           from:         'users',
//           localField:   'user',
//           foreignField: '_id',
//           as:           '_user',
//           pipeline:     [{ $project: { name: 1, email: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_user', preserveNullAndEmptyArrays: true } },

//       // Lookup branch
//       {
//         $lookup: {
//           from:         'branches',
//           localField:   'branch',
//           foreignField: '_id',
//           as:           '_branch',
//           pipeline:     [{ $project: { name: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_branch', preserveNullAndEmptyArrays: true } },

//       // Lookup grantedBy
//       {
//         $lookup: {
//           from:         'users',
//           localField:   'grantedBy',
//           foreignField: '_id',
//           as:           '_grantedBy',
//           pipeline:     [{ $project: { name: 1 } }]
//         }
//       },
//       { $unwind: { path: '$_grantedBy', preserveNullAndEmptyArrays: true } }
//     ];

//     /* ── Search ── */
//     if (search) {
//       pipeline.push({
//         $match: {
//           $or: [
//             { '_user.name':   { $regex: search, $options: 'i' } },
//             { '_user.email':  { $regex: search, $options: 'i' } },
//             { '_branch.name': { $regex: search, $options: 'i' } }
//           ]
//         }
//       });
//     }

//     /* ── Sort (BEFORE $project so raw field names still exist) ── */
//     // Sorting on raw fields: 'date' and '_user.name'
//     const sortField = sortBy === 'date' ? 'date' : '_user.name';
//     pipeline.push({ $sort: { [sortField]: sortOrder === 'asc' ? 1 : -1 } });

//     /* ── Project ── */
//     // Shape matches the legacy { userId, userName, userEmail, permission: {...} }
//     // contract that PermissionsTable (and other frontend consumers) expect.
//     pipeline.push({
//       $project: {
//         _id:       0,
//         userId:    '$_user._id',
//         userName:  '$_user.name',
//         userEmail: '$_user.email',
//         permission: {
//           _id:           '$_id',
//           date:          '$date',
//           branchId:      '$_branch._id',
//           branchName:    '$_branch.name',
//           grantedBy:     '$_grantedBy._id',
//           grantedByName: '$_grantedBy.name',
//           grantedAt:     '$grantedAt',
//           reason:        '$reason',
//           // 'revoked' alias keeps backward compat with PermissionsTable
//           revoked:       { $eq: ['$isActive', false] },
//           revokedAt:     '$revokedAt',
//           revokedBy:     '$revokedBy',
//           revokedReason: '$revokedReason',
//           isUsed:        '$isUsed',
//           usedAt:        '$usedAt',
//           notes:         '$notes'
//         }
//       }
//     });

//     /* ── Count (parallel snapshot, after sort+project but before skip/limit) ── */
//     const countPipeline = [...pipeline, { $count: 'total' }];

//     /* ── Paginate ── */
//     pipeline.push(
//       { $skip:  skip },
//       { $limit: limitNum }
//     );

//     const [countResult, permissions] = await Promise.all([
//       RemotePermission.aggregate(countPipeline),
//       RemotePermission.aggregate(pipeline)
//     ]);

//     const total = countResult[0]?.total ?? 0;

//     return res.json({
//       permissions,
//       pagination: {
//         page:  pageNum,
//         limit: limitNum,
//         total,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('[getRemotePermissions]', err);
//     return res.status(500).json({ message: 'Failed to fetch permissions',
//       // error: err.message
//        });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    4.  REVOKE – single permission
// ───────────────────────────────────────────────────────────── */

// exports.revokeRemotePermission = async (req, res) => {
//   const adminId = req.user._id;
//   // req.user.userId || req.user.id;

//   try {
//    const { userId, permissionId } = req.params;


//     if (!mongoose.Types.ObjectId.isValid(userId)) {
//   return res.status(400).json({ message: 'Invalid userId' });
// }

// if (!mongoose.Types.ObjectId.isValid(permissionId)) {
//   return res.status(400).json({ message: 'Invalid permissionId' });
// }
//     const { reason } = req.body ?? {};

//     /* ── Scope guard ── */
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//       return res.status(403).json({ message: 'You are not allowed to manage this employee' });
//     }

//     /* ── Load permission ── */
//     const permission = await RemotePermission.findOne({
//       _id:  permissionId,
//       user: userId           // ensures the permission actually belongs to this user
//     });

//     if (!permission) {
//       return res.status(404).json({ message: 'Permission not found' });
//     }

//     /* ── Permission scope guard ── */
//     // canModifyPermission handles both branch===null (global) and branch admin checks
//     // It reads permission.branch (new model) — scopeGuard supports both field names
//     if (!scopeGuard.canModifyPermission(req.user, permission)) {
//       // Give a more specific message for global permissions
//       const isGlobalPermission = permission.branch == null;
//       return res.status(403).json({
//         message: isGlobalPermission
//           ? 'Only global admins can modify global permissions'
//           : 'You are not allowed to modify this permission'
//       });
//     }

//     /* ── Business rules ── */
//     if (permission.isExpired) {
//       return res.status(400).json({ message: 'Expired permissions cannot be revoked' });
//     }

//     if (!permission.isActive) {
//       return res.status(400).json({ message: 'This permission is already revoked' });
//     }

//     /* ── Revoke ── */
//     await permission.revoke(adminId, reason);

//     return res.json({
//       message: 'Remote permission revoked successfully',
//       permission
//     });

//   } catch (err) {
//     console.error('[revokeRemotePermission]', err);
//     return res.status(500).json({ message: 'Failed to revoke permission'
//       //, error: err.message
//      });
//   }
// };

// /* ─────────────────────────────────────────────────────────────
//    5.  STATS
// ───────────────────────────────────────────────────────────── */

// exports.getPermissionsStats = async (req, res) => {
//   try {
//     const { branchId, dateFrom, dateTo } = req.query;

//     /* ── Branch scope guard ── */
//     if (branchId && branchId !== 'all') {
//       if (!await scopeGuard.canAccessBranch(req.user, branchId)) {
//         return res.status(403).json({ message: 'You are not allowed to access this branch' });
//       }
//     }

//     const today = midnight(new Date());

//     /* ── Base filter ── */
//     const filter = { isActive: true };

//     // Permission read scope — standalone mode
//     const permScope = buildPermissionReadScope(req.user, 'standalone');
//     if (permScope.$or) {
//       filter.$and = [{ $or: permScope.$or }];
//     }

//     // Branch filter
//     // if (branchId && branchId !== 'all') {
//     //   filter.branch = new mongoose.Types.ObjectId(branchId);
//     // }
// if (branchId && branchId !== 'all') {
//   if (!mongoose.Types.ObjectId.isValid(branchId)) {
//     return res.status(400).json({ message: 'Invalid branchId' });
//   }
//   // filter.branch = new mongoose.Types.ObjectId(branchId);
//   filter.branch = mongoose.Types.ObjectId.createFromHexString(branchId);

// }

//     // Date filter
//     if (dateFrom || dateTo) {
//       filter.date = {};
//       if (dateFrom) filter.date.$gte = new Date(dateFrom);
//       if (dateTo) {
//         const d = new Date(dateTo);
//         d.setHours(23, 59, 59, 999);
//         filter.date.$lte = d;
//       }
//     }

//     /* ── Aggregation ── */
//     const [result] = await RemotePermission.aggregate([
//       { $match: filter },
//       {
//         $group: {
//           _id:         null,
//           total:       { $sum: 1 },
//           active:      { $sum: { $cond: [{ $gte: ['$date', today] }, 1, 0] } },
//           expired:     { $sum: { $cond: [{ $lt:  ['$date', today] }, 1, 0] } },
//           uniqueUsers: { $addToSet: '$user' }
//         }
//       },
//       {
//         $project: {
//           _id:         0,
//           total:       1,
//           active:      1,
//           expired:     1,
//           uniqueUsers: { $size: '$uniqueUsers' }
//         }
//       }
//     ]);

//     return res.json(result ?? { total: 0, active: 0, expired: 0, uniqueUsers: 0 });

//   } catch (err) {
//     console.error('[getPermissionsStats]', err);
//     return res.status(500).json({ message: 'Failed to get statistics',
//        //error: err.message
//        });
//   }
// };

//-------------------------------------------------------------------------------------

/**
 * RemotePermission Controller
 * ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
 * ✅ المنطق الأصلي محفوظ 100%
 */

const mongoose = require('mongoose');

const RemotePermission = require('../models/RemotePermission');
const User             = require('../models/User');
const Branch           = require('../models/Branch');
const Log   = require('../models/Log');

const { validateRemotePermissionInput }                    = require('../helpers/RemotePermissionvalidationHelper');
const scopeGuard                                           = require('../security/scopeGuard');
const { buildUserScope, buildPermissionReadScope }         = require('../security/scopeQueryBuilder');
const { sendAlert }                                        = require('../config/nodemailer');
const { normalizeDay, resolveTimezone } = require('../helpers/normalizeDay'); 

const { workforceFilter } = require('../helpers/workforce');
const Tenant = require('../models/Tenant');
const {buildFrontendUrl}=require('../helpers/urlBuilder');
const getScopeTimezone = require('../helpers/getScopeTimezone');


const RemotePermissionNotificationService = require('../services/notifications/locales/remotePermissionNotification.service');
// ─────────────────────────────────────────────────────────────
// Internal Helpers
// ─────────────────────────────────────────────────────────────

// const midnight = (date) => normalizeDay(date, req?.tenantTimezone || 'UTC');

const midnight = (date, tz) => normalizeDay(date, tz);


const resolveTargetBranches = (reqUser, branchId) => {
  if (branchId) return [mongoose.Types.ObjectId.createFromHexString(branchId)];
  if (reqUser.adminScope?.type === 'GLOBAL') return [null];
  return reqUser.adminScope.branches.map((b) =>
    b ? mongoose.Types.ObjectId.createFromHexString(String(b)) : null
  );
};

const resolveUserBranches = (reqUser, userBranches) => {
  if (reqUser.adminScope?.type === 'GLOBAL') return [null];
  const adminBranches = reqUser.adminScope.branches.map(String);
  const intersection  = (userBranches || [])
    .filter(b => adminBranches.includes(String(b)))
    .map(b => mongoose.Types.ObjectId.createFromHexString(String(b)));
  return intersection.length > 0 ? intersection : null;
};

const sendEmailSafe = async (logData, fn) => {
  try {
    await fn();
  } catch (e) {
    Log.create({ ...logData, status: 'warning', reason: e.message }).catch(() => {});
  }
};

// ✅ auditLog دايماً بـ tenantId
const auditLog = (data) => Log.create(data).catch(() => {});

// //
// async function sendRemotePermissionNotifications(permissions) {
//   for (const permission of permissions) {
//     try {
//       await RemotePermissionNotificationService.sendGranted(permission);
//     } catch (err) {
//       console.warn(
//         "Remote permission notification failed:",
//         err
//       );
//     }
//   }
// }
/* ============================================================
   1. GRANT — single employee
   ============================================================ */
exports.grantRemotePermission = async (req, res) => {
  const adminId = req.user._id;

  try {
    const { userId, branchId, date, reason } = req.body;

    const [tenant, branchDoc] = await Promise.all([
  req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
  branchId ? Branch.findById(branchId).select('timezone').lean() : null,
]);

// const tz = resolveTimezone(branchDoc, tenant);

const scope =
 branchId
  ? 'branch'
  : 'user';

 const tz = await getScopeTimezone({
 scope,
 branch: branchId,
 user: userId,
 tenant
});
    const validation = validateRemotePermissionInput({ userId, date, branchId, isSingle: true },tz);

    
    if (!validation.valid)
      return res.status(400).json({ code: validation.code, field: validation.field });

    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'You are not allowed to manage this employee' });

    // ✅ tenantId في الـ findOne
    const user = await User.findOne({
      _id:      userId,
      tenantId: req.tenantId,
    }).select('name email employmentHistory branches workforceParticipation');

    if (!user) return res.status(404).json({ message: 'Employee not found' });

    const currentEmployment  = user.employmentHistory?.at(-1);
    const employmentStatus   = currentEmployment?.status;
    if (employmentStatus !== 'active') {
      return res.status(403).json({ message: 'Cannot grant permission to an inactive employee', employmentStatus });
    }


    if (user.workforceParticipation === 'VIEW_CONTROL') {
  return res.status(400).json({ message: 'This user does not participate in attendance tracking and cannot receive remote work permissions' });
}

    if (branchId) {
      // ✅ tenantId في الـ Branch.findOne
      const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })
        .select('name').lean();
      if (!branch) return res.status(404).json({ message: 'Branch not found' });

      if (!user.branches.some((b) => b.toString() === branchId)) {
        return res.status(400).json({
          message:    'Employee is not assigned to this branch',
          userName:   user.name,
          branchName: branch.name,
        });
      }
    }

    // const targetDate = midnight(date);
    // const today      = midnight(new Date());


const targetDate = normalizeDay(date, tz);  


const today      = normalizeDay(new Date(), tz); 

     if (targetDate < today)
    // if (!isFutureDate(date, tz))
      return res.status(400).json({ message: 'Cannot grant permission for a past date' });

    const targetBranches = resolveTargetBranches(req.user, branchId);

    // const nextDay = new Date(targetDate);
    // nextDay.setDate(nextDay.getDate() + 1);
const nextDay = new Date(targetDate);
nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    // ✅ tenantId في الـ RemotePermission.findOne
    const existing = await RemotePermission.findOne({
      tenantId: req.tenantId,
      user:     userId,
      branch:   { $in: targetBranches },
      date:     { $gte: targetDate, $lt: nextDay },
      isActive: true,
    }).lean();

    if (existing) {
      return res.status(409).json({
        message: 'A remote work permission already exists for this employee on the same date',
        existingPermission: { date: existing.date, grantedAt: existing.grantedAt, reason: existing.reason },
      });
    }

    // ✅ tenantId في كل document
    const docsToInsert = targetBranches.map((bId) => ({
      tenantId:  req.tenantId,
      user:      userId,
      branch:    bId,
      date:      targetDate,
      timezone:tz,
      grantedBy: adminId,
      grantedAt: new Date(),
      reason:    reason || 'Remote work permission',
    }));

    const created = await RemotePermission.insertMany(docsToInsert, { ordered: false });

// //notification

// try {
//   for (const permission of created) {
//     await RemotePermissionNotificationService.sendGranted(permission);
//   }
// } catch (err) {
//   console.warn(
//     'Remote permission notification failed:',
//     err
//   );
// }



// Notifications — fire-and-forget, exactly like the email below; never blocks the response.
RemotePermissionNotificationService.sendGrantedBatch(created);


    if (user.email) {
      sendEmailSafe(
        { tenantId: req.tenantId, userId: adminId, action: 'remotePermissionEmail' },
        async () => {
          const branchName = branchId
            ? (await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('name').lean())?.name ?? 'Unknown'
            : 'All branches';

   const formattedDate = targetDate.toLocaleDateString('en-GB', {
  timeZone: tz,
});

const tzLabel = tz.replace('_', ' ');

       await sendAlert(
  user.email,
  'Remote Work Permission Granted',
  `Hello ${user.name},<br><br>

You have been granted a remote work permission.<br><br>

📅 Date: ${formattedDate}<br>
🌍 Timezone: ${tzLabel}<br>
🏢 Branch: ${branchName}<br>
📝 Reason: ${reason || 'Remote work permission'}<br><br>

⚠️ Important: Remote work permission does NOT count as attendance.<br>
Failure to check in/out will result in an absence record.<br><br>

Human Resources Department`,
  true,
  req.tenantId
);
        }
      );
    }

    // ✅ tenantId في الـ auditLog
    await auditLog({
      tenantId:     req.tenantId,
      userId:       adminId,
      action:       'grantRemotePermission',
      targetUserId: userId,
      branchId:     branchId || null,
      status:       'success',
      reason:       `Granted remote work permission to ${user.name} on ${date}`,
      metadata:     { targetDate: date, branchId, reason },
    });

    return res.status(201).json({
      message:     `Remote work permission granted successfully for ${user.name}`,
      permissions: created.map((p) => ({
        _id:      p._id,
        userId:   p.user,
        userName: user.name,
        date:     p.date,
        branch:   p.branch,
        reason:   p.reason,
      })),
    });

  } catch (err) {
    console.error('[grantRemotePermission]', err);
    await auditLog({
      tenantId: req.tenantId,
      userId:   adminId,
      action:   'grantRemotePermission',
      status:   'error',
      reason:   err.message,
    });
    return res.status(500).json({ message: 'Failed to grant remote work permission' });
  }
};


/* ============================================================
   2. GRANT — bulk
   ============================================================ */

exports.bulkGrantRemotePermission = async (req, res) => {
  const adminId = req.user._id;

  try {
    const { userIds, branchId, date, dateFrom, dateTo, reason } = req.body;

    
    // ✅ timezone
const [tenant, branchDoc] = await Promise.all([
  req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
  branchId ? Branch.findById(branchId).select('timezone').lean() : null,
]);

const tz = resolveTimezone(branchDoc, tenant);

    const validation = validateRemotePermissionInput({
      userIds, branchId, date, dateFrom, dateTo, isBulk: true,
    },tz);
    if (!validation.valid)
      return res.status(400).json({ code: validation.code, field: validation.field });

    if (branchId === null && req.user.adminScope?.type !== 'GLOBAL')
      return res.status(403).json({ message: 'Only global admins can modify global permissions' });

    const scopeQuery = buildUserScope(req.user);
    let users = [];
let branch = null;

   if (Array.isArray(userIds) && userIds.length > 0) {
  users = await User.find({
    _id: { $in: userIds },
    currentEmploymentStatus: 'active',
    ...scopeQuery,
    tenantId: req.tenantId,
  }).select('name email branches workTimezone workforceParticipation').lean();


     if (users.length === 0)
    return res.status(404).json({ message: 'No active employees found' });
  if (users.length < userIds.length)
    return res.status(400).json({ message: 'Some employees were not found or are inactive' });

  const viewControlUsers = users.filter(u => u.workforceParticipation === 'VIEW_CONTROL');
  if (viewControlUsers.length > 0) {
    return res.status(400).json({
      message: 'Some selected employees do not participate in attendance tracking and cannot receive remote work permissions',
      userIds: viewControlUsers.map(u => String(u._id)),
    });
  }
} else if (branchId) {
       branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })
        .select('name').lean();
      if (!branch) return res.status(404).json({ message: 'Branch not found' });

     users = await User.find({
  currentEmploymentStatus: 'active',
  branches: branchId,
  ...scopeQuery,
  ...workforceFilter(),
  tenantId: req.tenantId,
}).select('name email branches workTimezone').lean();

      if (users.length === 0)
        return res.status(404).json({ message: `No active employees found in branch ${branch.name}` });

    } else {
      return res.status(400).json({ message: 'You must specify employees or a branch' });
    }



    // ✅ build dates
    const targetDates = [];

    if (date) {
      targetDates.push(normalizeDay(date, tz));
    } else if (dateFrom) {
      const from = normalizeDay(dateFrom, tz);
      const to   = dateTo ? normalizeDay(dateTo, tz) : normalizeDay(dateFrom, tz);

      const diffDays = Math.ceil((to - from) / (1000 * 60 * 60 * 24));
      if (diffDays > 30)
        return res.status(400).json({ message: 'Cannot grant permissions for more than 30 days at once' });

      for (let d = new Date(from); d <= to; d.setUTCDate(d.getUTCDate() + 1)) {
        targetDates.push(new Date(d));
      }
    }

    const isBranchMode = Boolean(branchId);
    const fixedBranches = isBranchMode ? resolveTargetBranches(req.user, branchId) : null;

    const userBranchMap = {};
    if (!isBranchMode) {
      for (const user of users) {
        const branches = resolveUserBranches(req.user, user.branches);
        userBranchMap[String(user._id)] = branches;
      }
    }

    const allBranchIds = isBranchMode
      ? fixedBranches
      : [...new Set(
          Object.values(userBranchMap).filter(Boolean).flat().map(String)
        )].map(b => b === 'null' ? null : mongoose.Types.ObjectId.createFromHexString(b));

    const userObjectIds = users.map(u => u._id);

    const existingDocs = await RemotePermission.find({
      tenantId: req.tenantId,
      user: { $in: userObjectIds },
      branch: { $in: allBranchIds },
      date: { $in: targetDates },
      isActive: true,
    }).select('user branch date timezone').lean();

    // ✅ FIXED
    const existingSet = new Set();
    for (const p of existingDocs) {
      existingSet.add(
        `${p.user}_${p.branch ?? 'null'}_${normalizeDay(p.date, p.timezone || tz).getTime()}`
      );
    }

    const toInsert = [];
    const userResults = {};

    for (const user of users) {
      const uid = String(user._id);

      const userTZ =
    isBranchMode
      ? tz
      : await getScopeTimezone({
          scope: 'user',
          user: user._id,
          tenant
        });

      const userBranches = isBranchMode ? fixedBranches : userBranchMap[uid];

    if (!userBranches) {
  

  userResults[uid] = {
    userName: user.name,
    timezone: userTZ, 
    branches: [],
    grantedDates: [],
    skippedDates: [],
    skipReason: 'no_common_branch'
  };
  continue;
}

     

     

     userResults[uid] = {
        userName: user.name,
        timezone: userTZ,
        branches: userBranches.map(b => b ? String(b) : 'global'),
        grantedDates: [],
        skippedDates: [],
        skipReason: null
      };


      for (const targetDate of targetDates) {
        let dateGranted = false;
        let dateSkipped = false;

        for (const bId of userBranches) {
          const key = `${user._id}_${bId ?? 'null'}_${targetDate.getTime()}`;

          if (existingSet.has(key)) {
            dateSkipped = true;
          } else {
            toInsert.push({
              tenantId: req.tenantId,
              user: user._id,
              branch: bId,
              branchName:
    isBranchMode
        ? branch.name
        : null,
              date: new Date(targetDate),
              // timezone:tz,
              timezone:userTZ,
              grantedBy: adminId,
              grantedAt: new Date(),
              reason: reason || 'Bulk remote work permission',
            });

//             const permission = {
//   _id: new mongoose.Types.ObjectId(),

//   tenantId: req.tenantId,
//   user: user._id,
//   branch: bId,
//   date: new Date(targetDate),
//   timezone: userTZ,
//   grantedBy: adminId,
//   grantedAt: new Date(),
//   reason: reason || 'Bulk remote work permission',
//   branchName:
//     isBranchMode
//         ? branch.name
//         : null,
// };

// toInsert.push(permission);
            dateGranted = true;
          }
        }

        // const dateStr = normalizeDay(targetDate, tz)

        const dateStr =
 normalizeDay(
   targetDate,
   userTZ
 )
  .toISOString()
  .slice(0, 10);

        if (dateGranted && !userResults[uid].grantedDates.includes(dateStr))
          userResults[uid].grantedDates.push(dateStr);

        if (dateSkipped && !userResults[uid].skippedDates.includes(dateStr))
          userResults[uid].skippedDates.push(dateStr);
      }

      const granted = userResults[uid].grantedDates.length;
const skipped = userResults[uid].skippedDates.length;

if (granted > 0 && skipped > 0) {
  userResults[uid].status = 'partial';
} else if (granted > 0) {
  userResults[uid].status = 'fully_granted';
} else if (skipped > 0) {
  userResults[uid].status = 'all_skipped';
} else {
  userResults[uid].status = 'no_access';
}

    }

 

    
    let successCount = 0;
    let skippedCount = existingDocs.length;

    if (toInsert.length > 0) {
      try {
        const result = await RemotePermission.insertMany(toInsert, { ordered: false, rawResult: true });

//         successCount = result.insertedCount ?? toInsert.length;

// await sendRemotePermissionNotifications(toInsert);
successCount = result.insertedCount ?? toInsert.length;
// RemotePermissionNotificationService.sendGrantedBatch(toInsert);

      } catch (bulkErr) {
        if (bulkErr.code === 11000 || bulkErr.name === 'BulkWriteError') {
          successCount  = bulkErr.result?.nInserted ?? 0;
          skippedCount += bulkErr.writeErrors?.length ?? 0;
const failedIndexes = new Set(
  (bulkErr.writeErrors || []).map(e => e.index)
);

// const successfulPermissions = toInsert.filter(
//   (_, index) => !failedIndexes.has(index)
// );

// await sendRemotePermissionNotifications(successfulPermissions);

// const successfulPermissions = toInsert.filter(
//   (_, index) => !failedIndexes.has(index)
// );

// RemotePermissionNotificationService.sendGrantedBatch(successfulPermissions);
//           const failedIndexes = new Set(
//   (bulkErr.writeErrors || []).map(e => e.index)
// );

// for (let i = 0; i < toInsert.length; i++) {

//   if (failedIndexes.has(i))
//     continue;

//   try {
//     await RemotePermissionNotificationService.sendGranted(
//       toInsert[i]
//     );
//   } catch (err) {
//     console.warn(
//       "Remote permission notification failed:",
//       err
//     );
//   }
// }
        } else {
          throw bulkErr;
        }
      }
    }

    
    // ✅ جديد: إشعار واحد لكل موظف يغطي كل التواريخ اللي اتمنحله، بدل إشعار لكل يوم
    const bulkBranchName = isBranchMode ? branch.name : null;
    const notificationItems = users
      .map((user) => {
        const uid = String(user._id);
        const result = userResults[uid];
        if (!result || result.grantedDates.length === 0) return null;

        return {
          tenantId: req.tenantId,
          userId: user._id,
          timezone: result.timezone,
          branchName: bulkBranchName,
          reason: reason || 'Bulk remote work permission',
          dates: result.grantedDates,
        };
      })
      .filter(Boolean);

  if (successCount > 0 && notificationItems.length > 0) {
    RemotePermissionNotificationService.sendBulkGranted(notificationItems);
}

  

    await auditLog({
      tenantId: req.tenantId,
      userId: adminId,
      action: 'bulkGrantRemotePermission',
      status: successCount === 0 ? 'warning' : 'success',
      reason: `Bulk grant: ${successCount} created, ${skippedCount} skipped`,
    });

    for (const user of users) {
  if (!user.email) continue;

  const uid = String(user._id);
  const result = userResults[uid];

  if (!result || result.grantedDates.length === 0) continue;

  const userTZ = result.timezone;
  const tzLabel = userTZ.replace('_', ' ');

const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { timeZone: userTZ });

const dates = result.grantedDates.sort();

let dateDisplay = '';

if (dates.length === 1) {
  dateDisplay = `📅 Date: ${formatDate(dates[0])}`;
} else {
  const first = new Date(dates[0]);
  const last  = new Date(dates[dates.length - 1]);

  const diffDays = (last - first) / (1000 * 60 * 60 * 24);

  if (diffDays === dates.length - 1) {
    // ✅ متتالية
    // dateDisplay = `📅 From ${dates[0]} → ${dates[dates.length - 1]}`;
    dateDisplay = `📅 From ${formatDate(dates[0])} → ${formatDate(dates[dates.length - 1])}`;

  } else {
    // ❌ مش متتالية
    // dateDisplay = dates.map(d => `📅 ${d}`).join('<br>');
    dateDisplay = dates.map(d => `📅 ${formatDate(d)}`).join('<br>');
  }
}

const branchLabel = branchId ? 'Selected Branch' : 'Multiple / Global';

  sendEmailSafe(
    { tenantId: req.tenantId, userId: adminId, action: 'bulkRemotePermissionEmail' },
    async () => {
      await sendAlert(
        user.email,
        'Remote Work Permission Granted (Bulk)',
        `Hello ${user.name},<br><br>`+
        `You have been granted remote work permissions:<br><br>` +

`${dateDisplay}<br><br>` +
        
        `🌍 Timezone: ${tzLabel}<br>` +
        `🏢 Scope: ${branchLabel}<br><br>`+

        `⚠️ Important: Remote work permission does NOT count as attendance.<br>` +
`Failure to check in/out will result in an absence record.<br><br>` +

`Human Resources Department`,
        true,
        req.tenantId
      );
    }
  );
}

    return res.status(200).json({
      usersCount: users.length,
      datesCount: targetDates.length,
      successCount,
      skippedCount,
      results: Object.values(userResults),
    });

  } catch (err) {
    console.error('[bulkGrantRemotePermission]', err);

    await auditLog({
      tenantId: req.tenantId,
      userId: adminId,
      action: 'bulkGrantRemotePermission',
      status: 'error',
      reason: err.message,
    });

    return res.status(500).json({ message: 'Failed to grant remote permissions' });
  }
};



/* ============================================================
   3. GET — paginated list
   ============================================================ */
exports.getRemotePermissions = async (req, res) => {
  try {
    // if(process.env.NODE_ENV === 'development'){
    //   console.log('tenantId:', req.tenantId);
    //   console.log('user adminScope:', req.user.adminScope);
    // }

    const {
      page = 1, limit = 20, branchId, userId,
      status = 'active', search, dateFrom, dateTo,
      sortBy = 'date', sortOrder = 'desc',
    } = req.query;

    if (branchId && branchId !== 'all') {
      if (!await scopeGuard.canAccessBranch(req.user, branchId))
        return res.status(403).json({ message: 'You are not allowed to access this branch' });
    }

    const pageNum  = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip     = (pageNum - 1) * limitNum;

    // ✅ tenantId أول حاجة في الـ filter
    // const filter = { tenantId: req.tenantId };

if (!mongoose.Types.ObjectId.isValid(req.tenantId)) {
  return res.status(400).json({ message: 'Invalid tenantId' });
}
    const filter = { 
  tenantId: new mongoose.Types.ObjectId(req.tenantId)
};

const tenant =
 await Tenant.findById(req.tenantId)
   .select('timezone')
   .lean();



    const permScope = buildPermissionReadScope(req.user, 'standalone');
    if (permScope.$or) {
      filter.$and = filter.$and
        ? [...filter.$and, { $or: permScope.$or }]
        : [{ $or: permScope.$or }];
    }

    if (userId) {
      if (!mongoose.Types.ObjectId.isValid(userId))
        return res.status(400).json({ message: 'Invalid userId' });
      filter.user = mongoose.Types.ObjectId.createFromHexString(userId);
    }

    if (branchId && branchId !== 'all') {
      filter.branch = mongoose.Types.ObjectId.createFromHexString(branchId);
    }

    if (dateFrom || dateTo) {
 filter.date = {};

 if (dateFrom)
   filter.date.$gte =
      normalizeDay(
        dateFrom,
        tenant?.timezone || 'UTC'
      );

 if (dateTo){
   const end =
      new Date(
        normalizeDay(
          dateTo,
          tenant?.timezone || 'UTC'
        )
      );

   end.setUTCDate(
      end.getUTCDate()+1
   );

   filter.date.$lt=end;
 }
}



//   if (status === 'revoked') {
//   filter.isActive = false;
//   if (dateFrom || dateTo) {
//     filter.date = {};
//     if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, tz); // ✅
//     if (dateTo) {
//       const end = new Date(normalizeDay(dateTo, tz));
// end.setUTCDate(end.getUTCDate() + 1); // ✅
//       filter.date.$lt = end;
//     }
//   }
// } else {
//   if (dateFrom || dateTo) {
//     filter.date = {};
//     if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, 
//       tenant?.timezone || 'UTC'
//      // tz
//     ); // ✅
//     if (dateTo) {
//      const end = new Date(normalizeDay(dateTo, tenant?.timezone || 'UTC'
//     //  tz
//     ));
// end.setUTCDate(end.getUTCDate() + 1);

//       filter.date.$lt = end;
//     }
//   }
// }
if (status === 'revoked') {
    filter.isActive = false;
    if (dateFrom || dateTo) {
      filter.date = {};
      if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, tenant?.timezone || 'UTC');
      if (dateTo) {
        const end = new Date(normalizeDay(dateTo, tenant?.timezone || 'UTC'));
        end.setUTCDate(end.getUTCDate() + 1);
        filter.date.$lt = end;
      }
    }
  } else {
    if (status === 'active' || status === 'expired') {
      filter.isActive = true;   // ✅ ده اللي كان ناقص وسبب باج الفلتر
    }
    if (dateFrom || dateTo) {
      filter.date = {};
      if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, tenant?.timezone || 'UTC');
      if (dateTo) {
        const end = new Date(normalizeDay(dateTo, tenant?.timezone || 'UTC'));
        end.setUTCDate(end.getUTCDate() + 1);
        filter.date.$lt = end;
      }
    }
  }
    // if (status === 'active') {
    //   filter.isActive = true;
    //   filter.date     = { $gte: dateFrom ? new Date(Math.max(new Date(dateFrom), today)) : today };
    //   if (dateTo) filter.date.$lte = (() => { const d = new Date(dateTo); d.setHours(23,59,59,999); return d; })();
    // } else if (status === 'expired') {
    //   filter.isActive = true;
    //   filter.date     = { $lt: today };
    //   if (dateFrom) filter.date.$gte = new Date(dateFrom);
    // } else if (status === 'revoked') {
    //   filter.isActive = false;
    //   if (dateFrom || dateTo) {
    //     filter.date = {};
    //     if (dateFrom) filter.date.$gte = new Date(dateFrom);
    //     if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
    //   }
    // } else {
    //   if (dateFrom || dateTo) {
    //     filter.date = {};
    //     if (dateFrom) filter.date.$gte = new Date(dateFrom);
    //     if (dateTo)   { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
    //   }
    // }



    // if (process.env.NODE_ENV === 'development') {
    // console.log('filter:', JSON.stringify(filter));}

    const pipeline = [
      { $match: filter },
{
 $addFields:{
   permissionStatus:{
    $cond:[
      {
       $lt:[
        '$date',
        {
         $dateTrunc:{
          date:'$$NOW',
          unit:'day',
          timezone:{
            $ifNull:[
              '$timezone',
              'UTC'
            ]
          }
         }
        }
       ]
      },
      'expired',
      'active'
    ]
   }
 }
},

      { $lookup: { from: 'users',    localField: 'user',      foreignField: '_id', as: '_user',      pipeline: [{ $project: { name: 1, email: 1 } }] } },
      { $unwind: { path: '$_user',      preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'branches', localField: 'branch',    foreignField: '_id', as: '_branch',    pipeline: [{ $project: { name: 1 } }] } },
      { $unwind: { path: '$_branch',    preserveNullAndEmptyArrays: true } },
      { $lookup: { from: 'users',    localField: 'grantedBy', foreignField: '_id', as: '_grantedBy', pipeline: [{ $project: { name: 1 } }] } },


      { $unwind: { path: '$_grantedBy', preserveNullAndEmptyArrays: true } },

      {
  $lookup: {
    from: 'users',
    localField: 'revokedBy',
    foreignField: '_id',
    as: '_revokedBy',
    pipeline: [{ $project: { name: 1 } }]
  }
},
{
  $unwind: {
    path: '$_revokedBy',
    preserveNullAndEmptyArrays: true
  }
}
    ];

    if (search) {
      pipeline.push({ $match: { $or: [
        { '_user.name':   { $regex: search, $options: 'i' } },
        { '_user.email':  { $regex: search, $options: 'i' } },
        { '_branch.name': { $regex: search, $options: 'i' } },
      ]}});
    }

      if(
 status==='active' ||
 status==='expired'
){
 pipeline.push({
   $match:{
     permissionStatus:status
   }
 });
}
    const sortField = sortBy === 'date' ? 'date' : '_user.name';
    pipeline.push({ $sort: { [sortField]: sortOrder === 'asc' ? 1 : -1 } });

      const countPipeline = [...pipeline, { $count: 'total' }];
    pipeline.push({ $skip: skip }, { $limit: limitNum });


    pipeline.push({ $project: {
      _id:       0,
      userId:    '$_user._id',
      userName:  '$_user.name',
      userEmail: '$_user.email',
      
      permission: {
        _id:           '$_id',
        date:          '$date',
        timezone:'$timezone',
        branchId:      '$_branch._id',
        branchName:    '$_branch.name',
        grantedBy:     '$_grantedBy._id',
        grantedByName: '$_grantedBy.name',
        grantedAt:     '$grantedAt',
        permissionStatus:'$permissionStatus',
        isActive:'$isActive',

        reason:        '$reason',
        revoked:       { $eq: ['$isActive', false] },
        revokedAt:     '$revokedAt',
        revokedByName: {
  $ifNull: ['$_revokedBy.name', null]
},
        revokedReason: '$revokedReason',
        isUsed:        '$isUsed',
        usedAt:        '$usedAt',
        notes:         '$notes',
      },
    }});

  
    const [countResult, permissions] = await Promise.all([
      RemotePermission.aggregate(countPipeline),
      RemotePermission.aggregate(pipeline),
    ]);

    const total = countResult[0]?.total ?? 0;

// if (process.env.NODE_ENV === 'development') {
//  console.log('total:', total);
// console.log('permissions count:', permissions.length);}

// بعد const filter = { tenantId: req.tenantId };
const rawCount = await RemotePermission.countDocuments({ tenantId: req.tenantId });

// if (process.env.NODE_ENV === 'development') {
// console.log('🔥 RAW COUNT:', rawCount);}

// وده كمان
const rawAll = await RemotePermission.find({ tenantId: req.tenantId }).limit(3).lean();


// if (process.env.NODE_ENV === 'development') {
// console.log('🔥 SAMPLE DOCS:', JSON.stringify(rawAll, null, 2));}

    return res.json({
      permissions,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });


  } catch (err) {
    console.error('[getRemotePermissions]', err);
    return res.status(500).json({ message: 'Failed to fetch permissions' });
  }
};


/* ============================================================
   4. REVOKE — single permission
   ============================================================ */
exports.revokeRemotePermission = async (req, res) => {
  const adminId = req.user._id;

  try {
    const { userId, permissionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId))
      return res.status(400).json({ message: 'Invalid userId' });
    if (!mongoose.Types.ObjectId.isValid(permissionId))
      return res.status(400).json({ message: 'Invalid permissionId' });

    const { reason } = req.body ?? {};

    if (!await scopeGuard.canAccessUser(req.user, userId))
      return res.status(403).json({ message: 'You are not allowed to manage this employee' });

    // ✅ tenantId في الـ RemotePermission.findOne
    const permission = await RemotePermission.findOne({
      _id:      permissionId,
      user:     userId,
      tenantId: req.tenantId,
    });

    if (!permission)
      return res.status(404).json({ message: 'Permission not found' });

    if (!scopeGuard.canModifyPermission(req.user, permission)) {
      const isGlobalPermission = permission.branch == null;
      return res.status(403).json({
        message: isGlobalPermission
          ? 'Only global admins can modify global permissions'
          : 'You are not allowed to modify this permission',
      });
    }

    if (permission.isExpired)
      return res.status(400).json({ message: 'Expired permissions cannot be revoked' });
    if (!permission.isActive)
      return res.status(400).json({ message: 'This permission is already revoked' });

    await permission.revoke(adminId, reason);

    
    // ✅ email after revoke
const user = await User.findOne({
  _id: userId,
  tenantId: req.tenantId,
}).select('name email');

if (user?.email) {
  const tz = permission.timezone;

  const formattedDate = new Date(permission.date).toLocaleDateString('en-GB', {
    timeZone: tz,
  });

  const tzLabel = tz.replace('_', ' ');

  const branchName = permission.branch
    ? (await Branch.findOne({ _id: permission.branch, tenantId: req.tenantId })
        .select('name')
        .lean())?.name ?? 'Unknown'
    : 'All branches';

    // Notifications — fire-and-forget, exactly like the email below.
    permission.branchName = branchName;
    RemotePermissionNotificationService.sendRevoked(permission);

  sendEmailSafe(
    { tenantId: req.tenantId, userId: adminId, action: 'revokeRemotePermissionEmail' },
    async () => {
      await sendAlert(
        user.email,
        'Remote Work Permission Revoked',
        `Hello ${user.name},<br><br>

Your remote work permission has been revoked.<br><br>

📅 Date: ${formattedDate}<br>
🌍 Timezone: ${tzLabel}<br>
🏢 Branch: ${branchName}<br>
📝 Reason: ${reason || 'Revoked by administrator'}<br><br>

⚠️ Please ensure attendance is properly recorded for this day.<br><br>

Human Resources Department`,
        true,
        req.tenantId
      );
    }
  );
}
    // ✅ tenantId في الـ auditLog
    await auditLog({
      tenantId: req.tenantId,
      userId:   adminId,
      action:   'revokeRemotePermission',
      status:   'success',
      reason:   `Revoked permission ${permissionId} for user ${userId}`,
      metadata: { permissionId, userId, reason },
    });

    return res.json({ message: 'Remote permission revoked successfully', permission });

  } catch (err) {
    console.error('[revokeRemotePermission]', err);
    return res.status(500).json({ message: 'Failed to revoke permission' });
  }
};


/* ============================================================
   5. STATS
   ============================================================ */
exports.getPermissionsStats = async (req, res) => {
  try {
    const { branchId, dateFrom, dateTo } = req.query;

    if (branchId && branchId !== 'all') {
      if (!await scopeGuard.canAccessBranch(req.user, branchId))
        return res.status(403).json({ message: 'You are not allowed to access this branch' });
    }

    const tenant =
 await Tenant.findById(req.tenantId)
   .select('timezone')
   .lean();

// const [tenant, branchDoc] = await Promise.all([
//   req.tenantId ? Tenant.findById(req.tenantId).select('timezone').lean() : null,
//   branchId ? Branch.findById(branchId).select('timezone').lean() : null,
// ]);

// const tz = resolveTimezone(branchDoc, tenant);


// const today = normalizeDay(new Date(), tz); // ✅


    // const today = midnight(new Date());

    // ✅ tenantId أول حاجة
    const filter = { tenantId: new mongoose.Types.ObjectId(req.tenantId), isActive: true };

    const permScope = buildPermissionReadScope(req.user, 'standalone');
    if (permScope.$or) filter.$and = [{ $or: permScope.$or }];

    if (branchId && branchId !== 'all') {
      if (!mongoose.Types.ObjectId.isValid(branchId))
        return res.status(400).json({ message: 'Invalid branchId' });
      filter.branch = mongoose.Types.ObjectId.createFromHexString(branchId);
    }

    if (dateFrom || dateTo) {
  filter.date = {};
  if (dateFrom) filter.date.$gte = normalizeDay(dateFrom, 
    tenant?.timezone || 'UTC'
  //  tz
  ); // ✅
  if (dateTo) {
    const end = new Date(normalizeDay(dateTo,
      tenant?.timezone || 'UTC'
    //  tz
    
    ));
end.setUTCDate(end.getUTCDate() + 1); // ✅
    filter.date.$lt = end;
  }
}
    // if (dateFrom || dateTo) {
    //   filter.date = {};
    //   if (dateFrom) filter.date.$gte = new Date(dateFrom);
    //   if (dateTo) { const d = new Date(dateTo); d.setHours(23,59,59,999); filter.date.$lte = d; }
    // }

    // const [result] = await RemotePermission.aggregate([
    //   { $match: filter },
    //   { $group: {
    //       _id:         null,
    //       total:       { $sum: 1 },
    //       active:      { $sum: { $cond: [{ $gte: ['$date', today] }, 1, 0] } },
    //       expired:     { $sum: { $cond: [{ $lt:  ['$date', today] }, 1, 0] } },
    //       uniqueUsers: { $addToSet: '$user' },
    //   }},
    //   { $project: { _id: 0, total: 1, active: 1, expired: 1, uniqueUsers: { $size: '$uniqueUsers' } } },
    // ]);

    const [result] =
 await RemotePermission.aggregate([

 { $match: filter },

 {
  $addFields:{
   permissionStatus:{
    $cond:[
      {
       $lt:[
        '$date',
        {
         $dateTrunc:{
          date:'$$NOW',
          unit:'day',
          timezone:{
            $ifNull:[
              '$timezone',
              'UTC'
            ]
          }
         }
        }
       ]
      },
      'expired',
      'active'
    ]
   }
  }
 },

 {
  $group:{
   _id:null,

   total:{ $sum:1 },

   active:{
    $sum:{
      $cond:[
        {$eq:[
          '$permissionStatus',
          'active'
        ]},
        1,
        0
      ]
    }
   },

   expired:{
    $sum:{
      $cond:[
        {$eq:[
          '$permissionStatus',
          'expired'
        ]},
        1,
        0
      ]
    }
   },

   uniqueUsers:{
    $addToSet:'$user'
   }
  }
 },

 {
  $project:{
   _id:0,
   total:1,
   active:1,
   expired:1,
   uniqueUsers:{
    $size:'$uniqueUsers'
   }
  }
 }

]);


    return res.json(result ?? { total: 0, active: 0, expired: 0, uniqueUsers: 0 });

  } catch (err) {
    console.error('[getPermissionsStats]', err);
    return res.status(500).json({ message: 'Failed to get statistics' });
  }
};