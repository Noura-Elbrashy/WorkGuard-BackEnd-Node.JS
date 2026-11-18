
//device controller
const mongoose       = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const User           = require('../models/User');
const Device         = require('../models/Device');
const scopeGuard     = require('../security/scopeGuard');

const DeviceNotificationService = require('../services/notifications/locales/deviceNotification.service')

const { notifyDashboardChanged } = require('../services/notifications/dashboardRealtime.service');

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const { attachUserAvatars } = require('../services/profilePicture.service');


//helper
async function notifyForUser(tenantId, userId) {
  try {
    const u = await User.findOne({ _id: userId, tenantId }).select('branches').lean();
    notifyDashboardChanged(tenantId, u?.branches || []);
  } catch (err) {
    console.warn('[Device] notifyForUser failed:', err.message);
  }
}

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

   notifyForUser(req.tenantId, userId);
    //notification
   await  DeviceNotificationService.sendApproved({
  tenantId: req.tenantId,
  employee: { _id: userId },
  deviceName: device.platform,
   mongoDeviceId: device._id, 
}).catch(err => console.warn('[Device] sendApproved failed:', err.message));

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

    if (!removed.approved) {
  notifyForUser(req.tenantId, userId);
}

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

//     res.json({
//       user:       { id: user._id, name: user.name, email: user.email },
//       devices,
//       pagination: { total, page, pages: Math.ceil(total / limit) },
//       meta: {
//   timezone:
//     user.workTimezone ||
//     req.tenantTimezone
// }

//     });
const [avatarRow] = await attachUserAvatars(
  [{
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
    },
  }],
  { tenantId: req.tenantId }
);

res.json({
  user: {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: avatarRow?.user?.avatar ?? null,
  },
  devices,
  pagination: {
    total,
    page,
    pages: Math.ceil(total / limit),
  },
  meta: {
    timezone: user.workTimezone || req.tenantTimezone,
  },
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

    // const devices = dataResult[0]?.data                   || [];
    // const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
    // const stats   = statsResult[0] || { total: 0, pending: 0, approved: 0, disabled: 0 };


    const devices = dataResult[0]?.data || [];
const total   = dataResult[0]?.totalCount?.[0]?.count || 0;
const stats   = statsResult[0] || {
  total: 0,
  pending: 0,
  approved: 0,
  disabled: 0
};

// Attach avatars in one query
const devicesWithAvatars = await attachUserAvatars(
  devices.map(d => ({
    ...d,
    user: { _id: d.userId },
  })),
  { tenantId: req.tenantId }
);

const finalDevices = devicesWithAvatars.map(d => ({
  ...d,
  userAvatar: d.user?.avatar ?? null,
  user: undefined,
}));


    res.json({
      // data:       devices,
      data: finalDevices,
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