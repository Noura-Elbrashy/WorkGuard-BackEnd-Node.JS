// controllers/dashboardController.js
const User          = require('../models/User');
const Attendance    = require('../models/Attendance');
const Leave         = require('../models/leave.model');
const SalaryAdvance = require('../models/SalaryAdvance');
const { workforceFilter } = require('../helpers/workforce');
const cache         = require('../services/cacheService');

const Device     = require('../models/Device');
const OvertimeEntry = require('../models/OvertimeEntry');

const scopeGuard = require('../security/scopeGuard');

exports.getDashboardStats = async (req, res) => {
  try {
    const admin    = req.user;
    const tenantId = req.tenantId;

    if (admin.role !== 'admin')
      return res.status(403).json({ message: 'Admins only' });

    const scopeType = admin.adminScope?.type;
    const isGlobal  = scopeType === 'GLOBAL';
    const branchIds = (admin.adminScope?.branches || []);

    // branch admin بدون فروع → أصفار
    if (!isGlobal && !branchIds.length) {
      return res.json({
        activeEmployees: 0, checkedInNow: 0, pendingLeaves: 0, pendingDevices: 0, pendingAdvances: 0, pendingOvertime: 0,
      });
    }

    // كاش قصير لكل أدمن
    const cacheKey = `dashboard:stats:${tenantId}:${admin._id}`;
    const cached = await cache.get(cacheKey);
    if (cached) return res.json(cached);

    // ── Filters حسب الـ scope ──
    const userFilter = {
      tenantId,
      currentEmploymentStatus: 'active',
      ...workforceFilter(),
      ...(isGlobal ? {} : { branches: { $in: branchIds } }),
    };

    const attendanceFilter = {
      tenantId,
      checkInTime:  { $gte: new Date(Date.now() - 48 * 60 * 60 * 1000) },
      checkOutTime: { $exists: false },
      invalidated:  { $ne: true },
      ...(isGlobal ? {} : { branch: { $in: branchIds } }),
    };

    const leaveFilter = {
      tenantId,
      status: 'pending',
      ...(isGlobal ? {} : { branch: { $in: branchIds } }),
    };

    // ── نطاق الموظفين (null = Global) — بيتحسب مرة واحدة للأجهزة والسلف ──
    const scopedUserIds = await scopeGuard.getScopedUserIds(admin);
    const userScope = scopedUserIds ? { $in: scopedUserIds } : null;

    const deviceFilter = {
      tenantId,
      approved: false,
      ...(userScope ? { user: userScope } : {}),
    };

    // طلبات السلف المعلقة (partial index: one_pending_request_per_user)
    const advanceFilter = {
      tenantId,
      status: SalaryAdvance.PENDING_STATUS,
      ...(userScope ? { user: userScope } : {}),
    };


    // طلبات الأوفرتايم المعلقة (نفس نطاق الموظفين)
const overtimeFilter = {
  tenantId,
  status: 'pending',
  ...(userScope ? { user: userScope } : {}),
};

    const [activeEmployees, checkedInNow, pendingLeaves, pendingDevices, pendingAdvances, pendingOvertime] =
      await Promise.all([
        User.countDocuments(userFilter),
        Attendance.distinct('user', attendanceFilter).then(a => a.length),
        Leave.countDocuments(leaveFilter),
        Device.countDocuments(deviceFilter),
        SalaryAdvance.countDocuments(advanceFilter),
        OvertimeEntry.countDocuments(overtimeFilter),
      ]);

    const result = { activeEmployees, checkedInNow, pendingLeaves, pendingDevices, pendingAdvances , pendingOvertime};

    await cache.set(cacheKey, result, 30);

    return res.json(result);
  } catch (err) {
    console.error('getDashboardStats error:', err);
    return res.status(500).json({ message: 'Failed to load dashboard stats' });
  }
};