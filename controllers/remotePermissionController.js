
//-------------------------------------------------------------------------------------

/**
 * RemotePermission Controller
 * ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء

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

const { attachUserAvatars } = require('../services/profilePicture.service');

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


    const permissionsWithAvatars = await attachUserAvatars(
  permissions.map(p => ({
    ...p,
    user: {
      _id: p.userId,
      name: p.userName,
      email: p.userEmail,
    },
  })),
  { tenantId: req.tenantId }
);

const finalPermissions = permissionsWithAvatars.map(p => ({
  ...p,
  userAvatar: p.user?.avatar ?? null,
  user: undefined,
}));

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
  permissions: finalPermissions,
  pagination: {
    page: pageNum,
    limit: limitNum,
    total,
    pages: Math.ceil(total / limitNum)
  },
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