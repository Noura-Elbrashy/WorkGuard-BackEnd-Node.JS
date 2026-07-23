// /**
// registerDevice
// approveUserDevice
// removeUserDevice
// toggleUserDeviceStatus
// getUserDevices
// getPendingDevices
//  */


// const mongoose   = require('mongoose');
// const { v4: uuidv4 } = require('uuid');

// const User= require('../models/User');
// const Log  = require('../models/Log');
// const scopeGuard = require('../security/scopeGuard');

// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


// /* ============================================================
//    REGISTER DEVICE
//    ============================================================ */
// exports.registerDevice = async (req, res) => {
//   try {
//     const { userAgent, platform } = req.body;

//     // const user = await User.findById(req.user._id);

// const user = await User.findById(req.user._id)
//   .select('registeredDevices securitySettings');

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const max = user.securitySettings?.maxDevicesAllowed || 3;
//     if (user.registeredDevices.length >= max) {
//       return res.status(403).json({ message: 'Maximum number of devices reached' });
//     }

//     const deviceId = uuidv4();
//     user.registeredDevices.push({
//       deviceId, userAgent, platform,
//       approved: false, isActive: true,
//       registeredAt: new Date(), lastUsed: new Date()
//     });

//     await user.save();

//     res.status(201).json({
//       message: 'Device registered, awaiting admin approval',
//       deviceId
//     });

//   } catch (err) {
//     console.error('registerDevice error:', err);
//     res.status(500).json({ message: 'Error registering device' });
//   }
// };


// /* ============================================================
//    APPROVE DEVICE
//    ============================================================ */
// exports.approveUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     // ✅ Validate then auth FIRST
//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404); // resource hiding
//     }

//     // const user = await User.findById(userId);

//     const user = await User.findById(userId)
//   .select('registeredDevices');

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device)         return res.status(404).json({ message: 'Device not found' });
//     if (device.approved) return res.status(400).json({ message: 'Device already approved' });

//     device.approved  = true;
//     device.isActive  = true;
//     device.approvedBy = req.user._id;
//     device.approvedAt = new Date();
//     await user.save();

//     res.json({
//       message: 'Device approved successfully',
//       device: { deviceId: device.deviceId, approved: device.approved, isActive: device.isActive }
//     });

//   } catch (err) {
//     console.error('approveUserDevice error:', err);
//     res.status(500).json({ message: 'Error approving device' });
//   }
// };


// /* ============================================================
//    REMOVE DEVICE
//    ============================================================ */
// exports.removeUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     if (!userId || !deviceId)        return res.status(400).json({ message: 'userId and deviceId are required' });
//     if (!isValidId(userId))          return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404); // resource hiding
//     }

//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const deviceIndex = user.registeredDevices.findIndex(d => d.deviceId === deviceId);
//     if (deviceIndex === -1) return res.status(404).json({ message: 'Device not found' });

//     const [removedDevice] = user.registeredDevices.splice(deviceIndex, 1);
//     await user.save();

//     res.json({
//       message: 'Device removed successfully',
//       removedDevice: {
//         deviceId:  removedDevice.deviceId,
//         userAgent: removedDevice.userAgent,
//         platform:  removedDevice.platform
//       }
//     });

//   } catch (err) {
//     console.error('removeUserDevice error:', err);
//     res.status(500).json({ message: 'Error removing device' });
//   }
// };


// /* ============================================================
//    TOGGLE DEVICE STATUS
//    ============================================================ */
// exports.toggleUserDeviceStatus = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;
//     const { isActive }         = req.body;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device)         return res.status(404).json({ message: 'Device not found' });
//     if (!device.approved) return res.status(400).json({ message: 'Cannot change status of unapproved device' });

//     device.isActive = Boolean(isActive);
//     await user.save();

//     res.json({ message: 'Device status updated', device });

//   } catch (err) {
//     console.error('toggleUserDeviceStatus error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// /* ============================================================
//    GET USER DEVICES
//    ============================================================ */
// exports.getUserDevices = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     // ✅ Validate then auth BEFORE DB fetch
//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const user = await User.findById(userId).select('name email registeredDevices').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({
//       user:    { id: user._id, name: user.name, email: user.email },
//       devices: user.registeredDevices
//     });

//   } catch (err) {
//     console.error('getUserDevices error:', err);
//     res.status(500).json({ message: 'Error fetching user devices' });
//   }
// };


// /* ============================================================
//    GET PENDING DEVICES
//    ============================================================ */

//    exports.getPendingDevices = async (req, res) => {
//   try {

//     const page  = Math.max(Number(req.query.page) || 1, 1);
//     const limit = Math.min(Number(req.query.limit) || 10, 50);
//     const skip  = (page - 1) * limit;

//     // const pipeline = [

//     //   {
//     //     $match: {
//     //       ...req.scopeFilter,
//     //       'registeredDevices.approved': false
//     //     }
//     //   },

//     //   { $unwind: '$registeredDevices' },

//     //   {
//     //     $match: {
//     //       'registeredDevices.approved': false
//     //     }
//     //   },

//     //   {
//     //     $project: {
//     //       userId: '$_id',
//     //       userName: '$name',
//     //       userEmail: '$email',
//     //       deviceId: '$registeredDevices.deviceId',
//     //       userAgent: '$registeredDevices.userAgent',
//     //       platform: '$registeredDevices.platform',
//     //       registeredAt: '$registeredDevices.registeredAt',
//     //       lastUsed: '$registeredDevices.lastUsed'
//     //     }
//     //   },

//     //   { $sort: { registeredAt: -1 } },

//     //   {
//     //     $facet: {
//     //       data: [
//     //         { $skip: skip },
//     //         { $limit: limit }
//     //       ],
//     //       totalCount: [
//     //         { $count: 'count' }
//     //       ]
//     //     }
//     //   }

//     // ];
// const pipeline = [

//   {
//     $match: {
//       ...req.scopeFilter
//     }
//   },

//   { $unwind: '$registeredDevices' },

//   {
//     $match: {
//       'registeredDevices.approved': false
//     }
//   },

//   {
//     $project: {
//       userId: '$_id',
//       userName: '$name',
//       userEmail: '$email',
//       deviceId: '$registeredDevices.deviceId',
//       userAgent: '$registeredDevices.userAgent',
//       platform: '$registeredDevices.platform',
//       registeredAt: '$registeredDevices.registeredAt',
//       lastUsed: '$registeredDevices.lastUsed'
//     }
//   },

//   { $sort: { registeredAt: -1 } },

//   {
//     $facet: {
//       data: [
//         { $skip: skip },
//         { $limit: limit }
//       ],
//       totalCount: [
//         { $count: 'count' }
//       ]
//     }
//   }

// ];
//     const result = await User.aggregate(pipeline);

//     const devices = result[0].data;
//     const total   = result[0].totalCount[0]?.count || 0;

//     res.json({
//       data: devices,
//       pagination: {
//         total,
//         page,
//         pages: Math.ceil(total / limit)
//       }
//     });

//   } catch (err) {
//     console.error('getPendingDevices error:', err);
//     res.status(500).json({ message: 'Failed to fetch pending devices' });
//   }
// };


// // exports.getPendingDevices = async (req, res) => {
// //   try {
// //     const { page = 1, limit = 10 } = req.query;
// //     const skip = (Number(page) - 1) * Number(limit);

// //     const users = await User.find({
// //       ...req.scopeFilter,
// //       'registeredDevices.approved': false
// //     }).select('name email registeredDevices').lean();

// //     const pendingDevices = [];

// //     users.forEach(user => {
// //       user.registeredDevices.forEach(device => {
// //         if (!device.approved) {
// //           pendingDevices.push({
// //             userId:       user._id,
// //             userName:     user.name,
// //             userEmail:    user.email,
// //             deviceId:     device.deviceId,
// //             userAgent:    device.userAgent,
// //             platform:     device.platform,
// //             registeredAt: device.registeredAt,
// //             lastUsed:     device.lastUsed,
// //             status:       'pending'
// //           });
// //         }
// //       });
// //     });

// //     const total     = pendingDevices.length;
// //     const paginated = pendingDevices.slice(skip, skip + Number(limit));

// //     res.json({
// //       data:       paginated,
// //       pagination: { total, page: Number(page), pages: Math.ceil(total / limit) }
// //     });

// //   } catch (err) {
// //     console.error('getPendingDevices error:', err);
// //     res.status(500).json({ message: 'Failed to fetch pending devices' });
// //   }
// // };
//================================================================================================================



// // controllers/deviceController.js

// const mongoose       = require('mongoose');
// const { v4: uuidv4 } = require('uuid');
// const User           = require('../models/User');
// const scopeGuard     = require('../security/scopeGuard');

// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// /* ============================================================
//    REGISTER DEVICE
//    ============================================================ */
// exports.registerDevice = async (req, res) => {
//   try {
//     const { userAgent, platform } = req.body;
//     const user = await User.findById(req.user._id)
//       .select('registeredDevices securitySettings');

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const max = user.securitySettings?.maxDevicesAllowed || 3;
//     if (user.registeredDevices.length >= max)
//       return res.status(403).json({ message: 'Maximum number of devices reached' });

//     const deviceId = uuidv4();
//     user.registeredDevices.push({
//       deviceId, userAgent, platform,
//       approved: false, isActive: true,
//       registeredAt: new Date(), lastUsed: new Date()
//     });
//     await user.save();

//     res.status(201).json({ message: 'Device registered, awaiting admin approval', deviceId });
//   } catch (err) {
//     console.error('registerDevice error:', err);
//     res.status(500).json({ message: 'Error registering device' });
//   }
// };


// /* ============================================================
//    APPROVE DEVICE
//    ============================================================ */
// exports.approveUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

//     const user = await User.findById(userId).select('registeredDevices');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device)         return res.status(404).json({ message: 'Device not found' });
//     if (device.approved) return res.status(400).json({ message: 'Device already approved' });

//     device.approved   = true;
//     device.isActive   = true;
//     device.approvedBy = req.user._id;
//     device.approvedAt = new Date();
//     await user.save();

//     res.json({ message: 'Device approved successfully',
//       device: { deviceId: device.deviceId, approved: device.approved, isActive: device.isActive }
//     });
//   } catch (err) {
//     console.error('approveUserDevice error:', err);
//     res.status(500).json({ message: 'Error approving device' });
//   }
// };


// /* ============================================================
//    REMOVE DEVICE
//    ============================================================ */
// exports.removeUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     if (!userId || !deviceId) return res.status(400).json({ message: 'userId and deviceId are required' });
//     if (!isValidId(userId))   return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

//     const user = await User.findById(userId).select('registeredDevices');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const idx = user.registeredDevices.findIndex(d => d.deviceId === deviceId);
//     if (idx === -1) return res.status(404).json({ message: 'Device not found' });

//     const [removed] = user.registeredDevices.splice(idx, 1);
//     await user.save();

//     res.json({ message: 'Device removed successfully',
//       removedDevice: { deviceId: removed.deviceId, userAgent: removed.userAgent, platform: removed.platform }
//     });
//   } catch (err) {
//     console.error('removeUserDevice error:', err);
//     res.status(500).json({ message: 'Error removing device' });
//   }
// };


// /* ============================================================
//    TOGGLE DEVICE STATUS
//    ============================================================ */
// exports.toggleUserDeviceStatus = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;
//     const { isActive }         = req.body;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

//     const user = await User.findById(userId).select('registeredDevices');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device)          return res.status(404).json({ message: 'Device not found' });
//     if (!device.approved) return res.status(400).json({ message: 'Cannot change status of unapproved device' });

//     device.isActive = Boolean(isActive);
//     await user.save();

//     res.json({ message: 'Device status updated', device });
//   } catch (err) {
//     console.error('toggleUserDeviceStatus error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// /* ============================================================
//    GET USER DEVICES
//    ============================================================ */
// exports.getUserDevices = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const user = await User.findById(userId).select('name email registeredDevices').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({ user: { id: user._id, name: user.name, email: user.email }, devices: user.registeredDevices });
//   } catch (err) {
//     console.error('getUserDevices error:', err);
//     res.status(500).json({ message: 'Error fetching user devices' });
//   }
// };


// /* ============================================================
//    GET PENDING DEVICES
//    ✅ status filter  – applied in pipeline after $project
//    ✅ search filter  – على name أو email
//    ✅ stats          – من الـ DB (كل الأجهزة مش بس الصفحة)
//    ✅ pagination      – من الـ DB
//    ============================================================ */
// exports.getPendingDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1, 1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;
//     const status = req.query.status || 'all';   // pending | approved | disabled | all
//     const search = (req.query.search || '').trim();

//     // ── 1. Base match: يجيب كل users عندهم devices ────────────────────
//    const baseMatch = {
//   'registeredDevices.0': { $exists: true }
// };

// // apply scope using scopeGuard
// const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);

// if (scopedUserIds) {
//   baseMatch._id = { $in: scopedUserIds };
// }

//     // ── 2. Search على اسم المستخدم أو الإيميل ─────────────────────────
//     if (search) {
//       const regex = { $regex: search, $options: 'i' };
//       baseMatch.$or = [{ name: regex }, { email: regex }];
//     }

//     // ── 3. حقل status محسوب بعد الـ unwind ────────────────────────────
//     const computedStatus = {
//       $cond: {
//         if:   { $not: ['$registeredDevices.approved'] },
//         then: 'pending',
//         else: {
//           $cond: {
//             if:   '$registeredDevices.isActive',
//             then: 'approved',
//             else: 'disabled'
//           }
//         }
//       }
//     };

//     // ── 4. Status filter بعد الـ $project ─────────────────────────────
//     const statusMatch = status !== 'all' ? { $match: { status } } : null;

//     // ── Helper: الخطوات المشتركة بين الـ data pipeline والـ stats ──────
//     const sharedStages = [
//       { $match: baseMatch },
//       { $unwind: '$registeredDevices' },
//       {
//         $project: {
//           _id:          0,
//           userId:       '$_id',
//           userName:     '$name',
//           userEmail:    '$email',
//           deviceId:     '$registeredDevices.deviceId',
//           userAgent:    '$registeredDevices.userAgent',
//           platform:     '$registeredDevices.platform',
//           registeredAt: '$registeredDevices.registeredAt',
//           lastUsed:     '$registeredDevices.lastUsed',
//           status:       computedStatus
//         }
//       },
//       // ✅ لو في status filter — طبّقه هنا
//       ...(statusMatch ? [statusMatch] : [])
//     ];

//     // ── 5. Data pipeline (مصفح) ────────────────────────────────────────
//     const dataPipeline = [
//       ...sharedStages,
//       { $sort: { registeredAt: -1 } },
//       {
//         $facet: {
//           data:       [{ $skip: skip }, { $limit: limit }],
//           totalCount: [{ $count: 'count' }]
//         }
//       }
//     ];

//     // ── 6. Stats pipeline (بيحسب كل الـ status بغض النظر عن الفلتر) ──
//     // ملاحظة: stats دايماً بدون status filter عشان تبقى totals حقيقية
//     const statsShared = [
//       { $match: baseMatch },
//       { $unwind: '$registeredDevices' },
//       {
//         $addFields: {
//           computedStatus: computedStatus
//         }
//       }
//     ];

//     const statsPipeline = [
//       ...statsShared,
//       {
//         $group: {
//           _id:      null,
//           total:    { $sum: 1 },
//           pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
//           approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
//           disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } }
//         }
//       }
//     ];

//     // ✅ الاتنين بالتوازي
//     const [dataResult, statsResult] = await Promise.all([
//       User.aggregate(dataPipeline),
//       User.aggregate(statsPipeline)
//     ]);

//     const devices = dataResult[0]?.data                   || [];
//     const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
//     const stats   = statsResult[0] || { total: 0, pending: 0, approved: 0, disabled: 0 };

//     res.json({
//       data: devices,
//       pagination: {
//         total,
//         page,
//         pages: Math.ceil(total / limit)
//       },
//       stats: {
//         total:    stats.total,
//         pending:  stats.pending,
//         approved: stats.approved,
//         disabled: stats.disabled
//       }
//     });

//   } catch (err) {
//     console.error('getPendingDevices error:', err);
//     res.status(500).json({ message: 'Failed to fetch pending devices' });
//   }
// };


/* ============================================================
   controllers/deviceController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

// const mongoose       = require('mongoose');
// const { v4: uuidv4 } = require('uuid');
// const User           = require('../models/User');
// const Device =require ('../models/Device')
// const scopeGuard  = require('../security/scopeGuard');

// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


// /* ============================================================
//    REGISTER DEVICE
//    ============================================================ */
// exports.registerDevice = async (req, res) => {
//   try {
//     const { userAgent, platform } = req.body;

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: req.user._id, tenantId: req.tenantId })
//       .select('registeredDevices securitySettings');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const max = user.securitySettings?.maxDevicesAllowed || 3;
//     if (user.registeredDevices.length >= max)
//       return res.status(403).json({ message: 'Maximum number of devices reached' });

//     const deviceId = uuidv4();
//     user.registeredDevices.push({
//       deviceId, userAgent, platform,
//       approved: false, isActive: true,
//       registeredAt: new Date(), lastUsed: new Date(),
//     });
//     await user.save();

//     res.status(201).json({ message: 'Device registered, awaiting admin approval', deviceId });

//   } catch (err) {
//     console.error('registerDevice error:', err);
//     res.status(500).json({ message: 'Error registering device' });
//   }
// };


// /* ============================================================
//    APPROVE DEVICE
//    ============================================================ */
// exports.approveUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('registeredDevices');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device)         return res.status(404).json({ message: 'Device not found' });
//     if (device.approved) return res.status(400).json({ message: 'Device already approved' });

//     device.approved   = true;
//     device.isActive   = true;
//     device.approvedBy = req.user._id;
//     device.approvedAt = new Date();
//     await user.save();

//     res.json({
//       message: 'Device approved successfully',
//       device:  { deviceId: device.deviceId, approved: device.approved, isActive: device.isActive },
//     });

//   } catch (err) {
//     console.error('approveUserDevice error:', err);
//     res.status(500).json({ message: 'Error approving device' });
//   }
// };


// /* ============================================================
//    REMOVE DEVICE
//    ============================================================ */
// exports.removeUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     if (!userId || !deviceId) return res.status(400).json({ message: 'userId and deviceId are required' });
//     if (!isValidId(userId))   return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('registeredDevices');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const idx = user.registeredDevices.findIndex(d => d.deviceId === deviceId);
//     if (idx === -1) return res.status(404).json({ message: 'Device not found' });

//     const [removed] = user.registeredDevices.splice(idx, 1);
//     await user.save();

//     res.json({
//       message:       'Device removed successfully',
//       removedDevice: { deviceId: removed.deviceId, userAgent: removed.userAgent, platform: removed.platform },
//     });

//   } catch (err) {
//     console.error('removeUserDevice error:', err);
//     res.status(500).json({ message: 'Error removing device' });
//   }
// };


// /* ============================================================
//    TOGGLE DEVICE STATUS
//    ============================================================ */
// exports.toggleUserDeviceStatus = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;
//     const { isActive }         = req.body;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('registeredDevices');
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const device = user.registeredDevices.find(d => d.deviceId === deviceId);
//     if (!device)          return res.status(404).json({ message: 'Device not found' });
//     if (!device.approved) return res.status(400).json({ message: 'Cannot change status of unapproved device' });

//     device.isActive = Boolean(isActive);
//     await user.save();

//     res.json({ message: 'Device status updated', device });

//   } catch (err) {
//     console.error('toggleUserDeviceStatus error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };


// /* ============================================================
//    GET USER DEVICES
//    ============================================================ */
// exports.getUserDevices = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('name email registeredDevices').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({
//       user:    { id: user._id, name: user.name, email: user.email },
//       devices: user.registeredDevices,
//     });

//   } catch (err) {
//     console.error('getUserDevices error:', err);
//     res.status(500).json({ message: 'Error fetching user devices' });
//   }
// };


// /* ============================================================
//    GET PENDING DEVICES
//    ============================================================ */
// exports.getPendingDevices = async (req, res) => {
//   try {
//     const page   = Math.max(Number(req.query.page)  || 1, 1);
//     const limit  = Math.min(Number(req.query.limit) || 10, 50);
//     const skip   = (page - 1) * limit;
//     const status = req.query.status || 'all';
//     const search = (req.query.search || '').trim();

//     // ✅ tenantId أول حاجة في الـ baseMatch
//     const baseMatch = {
//       tenantId: new mongoose.Types.ObjectId(String(req.tenantId)),
//       'registeredDevices.0':  { $exists: true },
    
//     };
//     console.log('baseMatch:', JSON.stringify(baseMatch));

//     // ✅ scope داخل الشركة بس
//     const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
//     if (scopedUserIds) baseMatch._id = { $in: scopedUserIds };

//     if (search) {
//       const regex = { $regex: search, $options: 'i' };
//       baseMatch.$or = [{ name: regex }, { email: regex }];
//     }

//     const computedStatus = {
//       $cond: {
//         if:   { $not: ['$registeredDevices.approved'] },
//         then: 'pending',
//         else: {
//           $cond: {
//             if:   '$registeredDevices.isActive',
//             then: 'approved',
//             else: 'disabled',
//           },
//         },
//       },
//     };

//     const statusMatch = status !== 'all' ? { $match: { status } } : null;

//     const sharedStages = [
//       { $match: baseMatch },
//       { $unwind: '$registeredDevices' },
//       {
//         $project: {
//           _id:          0,
//           userId:       '$_id',
//           userName:     '$name',
//           userEmail:    '$email',
//           deviceId:     '$registeredDevices.deviceId',
//           userAgent:    '$registeredDevices.userAgent',
//           platform:     '$registeredDevices.platform',
//           registeredAt: '$registeredDevices.registeredAt',
//           lastUsed:     '$registeredDevices.lastUsed',
//           status:       computedStatus,
//         },
//       },
//       ...(statusMatch ? [statusMatch] : []),
//     ];

//     const dataPipeline = [
//       ...sharedStages,
//       { $sort: { registeredAt: -1 } },
//       {
//         $facet: {
//           data:       [{ $skip: skip }, { $limit: limit }],
//           totalCount: [{ $count: 'count' }],
//         },
//       },
//     ];

//     // ✅ stats بنفس الـ baseMatch — بيحسب داخل الشركة بس
//     const statsPipeline = [
//       { $match: baseMatch },
//       { $unwind: '$registeredDevices' },
//       { $addFields: { computedStatus } },
//       {
//         $group: {
//           _id:      null,
//           total:    { $sum: 1 },
//           pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
//           approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
//           disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } },
//         },
//       },
//     ];

//     const [dataResult, statsResult] = await Promise.all([
//       User.aggregate(dataPipeline),
//       User.aggregate(statsPipeline),
//     ]);

//     const devices = dataResult[0]?.data                   || [];
//     const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
//     const stats   = statsResult[0] || { total: 0, pending: 0, approved: 0, disabled: 0 };

//     res.json({
//       data:       devices,
//       pagination: { total, page, pages: Math.ceil(total / limit) },
//       stats:      { total: stats.total, pending: stats.pending, approved: stats.approved, disabled: stats.disabled },
//     });
//     console.log('dataResult:', JSON.stringify(dataResult[0]?.totalCount));
//     console.log('devices count:', dataResult[0]?.data?.length);
    
//   } catch (err) {
//     console.error('getPendingDevices error:', err);
//     res.status(500).json({ message: 'Failed to fetch pending devices' });
//   }
// };
























//------------------------new model 
//device controller
const mongoose       = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const User           = require('../models/User');
const Device         = require('../models/Device');
const scopeGuard     = require('../security/scopeGuard');

const DeviceNotificationService = require('../services/notifications/locales/deviceNotification.service')


const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


/* ============================================================
   REGISTER DEVICE
    ""is no longer supported.""
   ============================================================ */
exports.registerDevice = async (req, res) => {
  try {
    const userAgent = req.headers['user-agent'] || 'unknown';
const { platform } = req.body;
const { fingerprint } = req.body;

   // const { userAgent, platform } = req.body;

    const user = await User.findOne({ _id: req.user._id, tenantId: req.tenantId })
      .select('securitySettings');
    if (!user) return res.status(404).json({ message: 'User not found' });


// const existing = await Device.findOne({
//   tenantId: req.tenantId,
//   user: req.user._id,
//   userAgent,
//   platform
// });

const existing = await Device.findOne({
  tenantId: req.tenantId,
  user: req.user._id,
  $or: [
    { deviceFingerprint: fingerprint }
  ]
});

if (existing)
  return res.status(400).json({ message: 'Device already registered' });

    const max = user.securitySettings?.maxDevicesAllowed || 3;

   const deviceCount = await Device.countDocuments({
  tenantId: req.tenantId,
  user: req.user._id,
  isActive: true
});

    if (deviceCount >= max)
      return res.status(403).json({ message: 'Maximum number of devices reached' });

    const deviceId = uuidv4();

    await Device.create({
      tenantId:     req.tenantId,
      user:         req.user._id,
      deviceId,
      userAgent,
      platform,
      approved:     false,
      isActive:     true,
      registeredAt: new Date(),
      lastUsed:     new Date(),
    });

    res.status(201).json({ message: 'Device registered, awaiting admin approval', deviceId });

  } catch (err) {
    console.error('registerDevice error:', err);
    res.status(500).json({ message: 'Error registering device' });
  }
};


/* ============================================================
   APPROVE DEVICE
   ============================================================ */
exports.approveUserDevice = async (req, res) => {
  try {
    const { userId, deviceId } = req.params;

    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

    // التحقق من وجود اليوزر داخل نفس الـ tenant
    const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
    if (!userExists) return res.status(404).json({ message: 'User not found' });

    const device = await Device.findOne({ tenantId: req.tenantId, user: userId, deviceId });

    
    if (!device)         return res.status(404).json({ message: 'Device not found' });

  //   if (!device.isActive)
  // return res.status(403).json({ message: 'Device is disabled' });

    if (device.approved) return res.status(400).json({ message: 'Device already approved' });

    const conflict = await Device.findOne({
  tenantId: req.tenantId,
  deviceId,
  isActive: true,
  user: { $ne: userId }
});

if (conflict) {
  return res.status(409).json({
    message: 'Device already active for another employee'
  });
}

    device.approved   = true;
    device.isActive   = true;
    device.approvedBy = req.user._id;
    device.approvedAt = new Date();
    await device.save();


    //notification
   await  DeviceNotificationService.sendApproved({
  tenantId: req.tenantId,
  employee: { _id: userId },
  deviceName: device.platform,
   mongoDeviceId: device._id, 
});

    res.json({
      message: 'Device approved successfully',
      device:  { deviceId: device.deviceId, approved: device.approved, isActive: device.isActive },
    });

  } catch (err) {
    console.error('approveUserDevice error:', err);
    res.status(500).json({ message: 'Error approving device' });
  }
};


/* ============================================================
   REMOVE DEVICE
   ============================================================ */
exports.removeUserDevice = async (req, res) => {
  try {
    const { userId, deviceId } = req.params;

    if (!userId || !deviceId) return res.status(400).json({ message: 'userId and deviceId are required' });
    if (!isValidId(userId))   return res.sendStatus(400);

if (!(await scopeGuard.canAccessUser(req.user, userId))) {
  return res.status(404).json({ message: 'Device not found' });
}

    const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
    if (!userExists) return res.status(404).json({ message: 'User not found' });

    const removed = await Device.findOneAndDelete({
      tenantId: req.tenantId,
      user:     userId,
      deviceId,
    });

    if (!removed) return res.status(404).json({ message: 'Device not found' });

    res.json({
      message:       'Device removed successfully',
      removedDevice: { deviceId: removed.deviceId, userAgent: removed.userAgent, platform: removed.platform },
    });

  } catch (err) {
    console.error('removeUserDevice error:', err);
    res.status(500).json({ message: 'Error removing device' });
  }
};


/* ============================================================
   TOGGLE DEVICE STATUS
   ============================================================ */
exports.toggleUserDeviceStatus = async (req, res) => {
  try {
    const { userId, deviceId } = req.params;
    const { isActive }         = req.body;

    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

    const userExists = await User.exists({ _id: userId, tenantId: req.tenantId });
    if (!userExists) return res.status(404).json({ message: 'User not found' });

    const device = await Device.findOne({ tenantId: req.tenantId, user: userId, deviceId });
    if (!device)          return res.status(404).json({ message: 'Device not found' });
    if (!device.approved) return res.status(400).json({ message: 'Cannot change status of unapproved device' });

    if (typeof isActive !== 'boolean')
  return res.status(400).json({ message: 'isActive must be boolean' });

if (device.isActive === isActive) {
  return res.status(400).json({ message: 'Device already in this state' });
}
    device.isActive = Boolean(isActive);
    await device.save();

//notification
    if (!isActive) {
  await  DeviceNotificationService.sendDisabled({
    tenantId: req.tenantId,
    employee: { _id: userId },
    deviceName: device.platform,
  });
}

    res.json({ message: 'Device status updated', device });

  } catch (err) {
    console.error('toggleUserDeviceStatus error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};


/* ============================================================
   GET USER DEVICES
   ============================================================ */
// exports.getUserDevices = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     if (!isValidId(userId)) return res.sendStatus(400);
//     if (!(await scopeGuard.canAccessUser(req.user, userId)))
//       return res.status(403).json({ message: 'User outside your scope' });

//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('name email').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const devices = await Device.find({ tenantId: req.tenantId, user: userId }).lean();

//     res.json({
//       user:    { id: user._id, name: user.name, email: user.email },
//       devices,
//     });

//   } catch (err) {
//     console.error('getUserDevices error:', err);
//     res.status(500).json({ message: 'Error fetching user devices' });
//   }
// };


exports.getUserDevices = async (req, res) => {
  try {
    const { userId } = req.params;
    const page  = Math.max(Number(req.query.page)  || 1, 1);
    const limit = Math.min(Number(req.query.limit) || 5, 50);
    const skip  = (page - 1) * limit;

    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId)))
      return res.status(403).json({ message: 'User outside your scope' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('name email workTimezone').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const [devices, total] = await Promise.all([
      Device.find({ tenantId: req.tenantId, user: userId })
        .sort({ registeredAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Device.countDocuments({ tenantId: req.tenantId, user: userId }),
    ]);

    res.json({
      user:       { id: user._id, name: user.name, email: user.email },
      devices,
      pagination: { total, page, pages: Math.ceil(total / limit) },
      meta: {
  timezone:
    user.workTimezone ||
    req.tenantTimezone
}

    });

  } catch (err) {
    console.error('getUserDevices error:', err);
    res.status(500).json({ message: 'Error fetching user devices' });
  }
};

/* ============================================================
   GET PENDING DEVICES
   ============================================================ */
exports.getPendingDevices = async (req, res) => {
  try {
    const page   = Math.max(Number(req.query.page)  || 1, 1);
    const limit  = Math.min(Number(req.query.limit) || 10, 50);
    const skip   = (page - 1) * limit;
    const status = req.query.status || 'all';
    const search = (req.query.search || '').trim();

    // ─── Base match على كوليكشن Device مباشرة ──────────────────────────────
    const baseMatch = {
      tenantId: new mongoose.Types.ObjectId(String(req.tenantId)),
    };
   

    // ─── Scope: لو الـ scopeGuard بيرجع user IDs محددة ────────────────────
    const scopedUserIds = await scopeGuard.getScopedUserIds(req.user);
    if (scopedUserIds) baseMatch.user = { $in: scopedUserIds };

    // ─── Search على اسم/إيميل اليوزر عن طريق lookup ──────────────────────
    // بنعمل lookup بعدين نفلتر — أسرع من عمل join في الـ match الأول

    // ─── Computed status ──────────────────────────────────────────────────
    const computedStatus = {
      $cond: {
        if:   { $not: ['$approved'] },
        then: 'pending',
        else: {
          $cond: {
            if:   '$isActive',
            then: 'approved',
            else: 'disabled',
          },
        },
      },
    };

    const statusMatch = status !== 'all' ? { $match: { status } } : null;

    // ─── Shared stages ────────────────────────────────────────────────────
    const sharedStages = [
      { $match: baseMatch },
      // Lookup بيانات اليوزر
      {
        $lookup: {
          from:         'users',
          localField:   'user',
          foreignField: '_id',
          as:           'userDoc',
          pipeline:     [{ $project: { name: 1, email: 1 } }],
        },
      },
      { $unwind: '$userDoc' },
      // Search filter بعد الـ lookup
      ...(search
        ? [{
            $match: {
              $or: [
                { 'userDoc.name':  { $regex: search, $options: 'i' } },
                { 'userDoc.email': { $regex: search, $options: 'i' } },
              ],
            },
          }]
        : []),
      {
        $project: {
          _id:          0,
          userId:       '$user',
          userName:     '$userDoc.name',
          userEmail:    '$userDoc.email',
          deviceId:     1,
          userAgent:    1,
          platform:     1,
          registeredAt: 1,
          lastUsed:     1,
          status:       computedStatus,
        },
      },
      ...(statusMatch ? [statusMatch] : []),
    ];

    const dataPipeline = [
      ...sharedStages,
      { $sort: { registeredAt: -1 } },
      {
        $facet: {
          data:       [{ $skip: skip }, { $limit: limit }],
          totalCount: [{ $count: 'count' }],
        },
      },
    ];

    // ─── Stats pipeline (نفس الـ baseMatch) ──────────────────────────────
    const statsPipeline = [
      { $match: baseMatch },
      { $addFields: { computedStatus } },
      {
        $group: {
          _id:      null,
          total:    { $sum: 1 },
          pending:  { $sum: { $cond: [{ $eq: ['$computedStatus', 'pending']  }, 1, 0] } },
          approved: { $sum: { $cond: [{ $eq: ['$computedStatus', 'approved'] }, 1, 0] } },
          disabled: { $sum: { $cond: [{ $eq: ['$computedStatus', 'disabled'] }, 1, 0] } },
        },
      },
    ];

    const [dataResult, statsResult] = await Promise.all([
      Device.aggregate(dataPipeline),
      Device.aggregate(statsPipeline),
    ]);

    const devices = dataResult[0]?.data                   || [];
    const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
    const stats   = statsResult[0] || { total: 0, pending: 0, approved: 0, disabled: 0 };

    res.json({
      data:       devices,
      pagination: { total, page, pages: Math.ceil(total / limit) },
      
      stats:      { total: stats.total,
        pending: stats.pending, approved: stats.approved, disabled: stats.disabled },


        meta: {
    timezone: req.tenantTimezone
  }

    });

   

  } catch (err) {
    console.error('getPendingDevices error:', err);
    res.status(500).json({ message: 'Failed to fetch pending devices' });
  }
};