/* ============================================================
   controllers/adminController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
  
   ============================================================ */

const mongoose               = require('mongoose');
const Tenant = require('../models/Tenant');
const PayrollRun = require('../models/PayrollRun');

const Log =require('../models/Log');
const { notifyDashboardChanged } =
require('../services/notifications/dashboardRealtime.service')

const Attendance             = require('../models/Attendance');
const Branch                 = require('../models/Branch');
const User                   = require('../models/User');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const Device = require('../models/Device');

const calcPayrollForUser      = require('../helpers/calcPayrollForUser');
const { recalculateMonthForUser } = require('../helpers/recalculateMonthForUser');
const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
const { workforceFilter } = require('../helpers/workforce');

const getWeekRange            = require('../helpers/getWeekRange');
const { normalizeDay, resolveTimezone, getDayBoundaries ,getTimezoneOffsetMinutes} = require('../helpers/normalizeDay');
const { buildDateRange } = require('../helpers/buildDateRange');

const scopeGuard              = require('../security/scopeGuard');
const { attachUserAvatars } = require('../services/profilePicture.service');

const AttendanceNotificationService = require('../services/notifications/attendanceNotification.service');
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
      ? await _getAllAttendanceRaw(req, res)
      : await _getAllAttendanceSummary(req, res);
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
  const data = await attachUserAvatars(summaries, { tenantId: req.tenantId });

  return res.json({ page, limit, total, pages: Math.ceil(total / limit), data});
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
  const data = await attachUserAvatars(attendance, { tenantId: req.tenantId });

  return res.json({ total, data });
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
      return res.json({
        ...cached,
        data: await attachUserAvatars(cached.data, { tenantId: req.tenantId }),
      });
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
        .populate('branch', 'name timezone ')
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
    return res.json({
      ...result,
      data: await attachUserAvatars(result.data, { tenantId: req.tenantId }),
    });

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
      const [out] = await attachUserAvatars([cached], { tenantId: req.tenantId });
      return res.json(out);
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

    const [out] = await attachUserAvatars([responseData], { tenantId: req.tenantId });
    return res.json(out);

  } catch (err) {
    console.error('getAttendanceDayDetails error:', err);
    return res.status(500).json({ message: err.message || 'Server error' });
  }
};



/* ============================================================
   GET USER MONTHLY REPORT
   لموظف واحد فقط
لشهر كامل
في جدول الحضور في بروفايل الموظف
============================================================ */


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



/* ============================================================
   GET TOTAL SALARIES
   //old function not used anymore
============================================================ */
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


/* ============================================================
   GET YEARLY SALARIES
============================================================ */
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

    notifyDashboardChanged(req.tenantId, branchId)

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


/* ============================================================
   SELF — employee views own data
============================================================ */
// exports.getSelfAttendanceSummary = async (req, res) => {
//   try { req.query.userId = String(req.user._id); return exports.getAttendanceSummary(req, res); }
//   catch (err) { res.status(500).json({ message: err.message }); }
// };



// exports.getSelfDayDetails = async (req, res) => {
//   try { req.query.userId = String(req.user._id); return exports.getAttendanceDayDetails(req, res); }
//   catch (err) { res.status(500).json({ message: err.message }); }
// };





/**
 * Attendance Repair — Admin Controller (Performance-Optimized)
 * ─────────────────────────────────────────────────────────────
 * Logic is UNCHANGED from the original implementation. This pass only:
 *
 *   1. Removes N+1 database round-trips (payroll-lock checks, branch
 *      lookups) by batching them into a single query per request.
 *   2. Replaces sequential per-record `for...await` loops with
 *      bounded-concurrency batches (safe for large tenants, no DB/CPU burst).
 *   3. Adds `userName` to every skipped / failed / success entry so the
 *      admin UI never has to do a second lookup to show who was affected.
 *   4. Adds backend-driven pagination for the (potentially large)
 *      skipped / failed / success lists — the frontend never paginates
 *      in memory, it just asks for a page.
 *   5. Keeps all validation, scope checks, payroll-lock rules,
 *      night-shift math, and notification dispatch exactly as they were.
 *
 * Assumes the same top-of-file requires as the original module:
 *   mongoose, User, Tenant, Branch, PayrollRun, Attendance, Log,
 *   scopeGuard, workforceFilter, resolveTimezone, normalizeDay,
 *   getDayBoundaries, getTimezoneOffsetMinutes, recalculateDayForUser,
 *   AttendanceNotificationService
 */

// ─────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE     = 200;
const RECALC_CONCURRENCY = 10;
const CLOSE_CONCURRENCY  = 10;

/**
 * Slice an array into a single page + pagination metadata.
 * Pure/stateless — the full array is only ever computed once per request,
 * pagination just controls how much of it is serialized in the response.
 */
function paginate(arr, page, pageSize) {
  const size  = Math.min(Math.max(1, Number(pageSize) || DEFAULT_PAGE_SIZE), MAX_PAGE_SIZE);
  const total = arr.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (current - 1) * size;

  return {
    items: arr.slice(start, start + size),
    pagination: { total, page: current, pageSize: size, totalPages },
  };
}

/**
 * Batch-resolve payroll locks for a set of (userId, year, month) contexts
 * in a SINGLE query, instead of one PayrollRun.findOne() per employee.
 *
 * Returns a Set of `${userId}-${year}-${month}` keys that are locked.
 */
async function resolvePayrollLockSet(PayrollRun, tenantId, contexts) {
  if (!contexts.length) return new Set();

  const userIds = [...new Set(contexts.map((c) => c.userId))];

  const periodKeys = new Set();
  const orPeriods = [];
  for (const c of contexts) {
    const key = `${c.year}-${c.month}`;
    if (!periodKeys.has(key)) {
      periodKeys.add(key);
      orPeriods.push({ 'period.year': c.year, 'period.month': c.month });
    }
  }

  const locks = await PayrollRun.find({
    tenantId,
    user: { $in: userIds },
    status: 'approved',
    $or: orPeriods,
  })
    .select('user period.year period.month')
    .lean();

  const lockSet = new Set();
  for (const l of locks) {
    lockSet.add(`${String(l.user)}-${l.period.year}-${l.period.month}`);
  }
  return lockSet;
}

/**
 * Run an array of async jobs with bounded concurrency via Promise.allSettled
 * batches. Keeps DB/CPU load predictable regardless of tenant size.
 */
async function runInBatches(items, concurrency, worker) {
  const settled = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const batch = items.slice(i, i + concurrency);
    const batchResults = await Promise.allSettled(batch.map(worker));
    // Pair each settled result back with its source item (order preserved).
    batchResults.forEach((result, idx) => settled.push({ item: batch[idx], result }));
  }
  return settled;
}

// ─────────────────────────────────────────────
// 1. Single Recalculate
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

    // Fetch user + tenant in parallel — independent reads, no reason to serialize.
    const [user, tenant] = await Promise.all([
      User.findOne({ _id: userId, tenantId: req.tenantId }).select('workTimezone name').lean(),
      Tenant.findById(req.tenantId).select('timezone').lean(),
    ]);

    if (!user)
      return res.status(404).json({ message: 'User not found' });

    const tenantTZ = resolveTimezone(null, tenant);
    const tz = user.workTimezone || tenantTZ;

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
    })
      .select('_id')
      .lean();

    if (payrollLocked)
      return res.status(423).json({
        message: 'Payroll is approved for this period. Recalculation is locked.',
        period: { year, month },
      });

    const summary = await recalculateDayForUser(userId, req.tenantId, targetDate);

    if (summary?.skipped) {
      Log.create({
        tenantId: req.tenantId,
        userId: req.user._id,
        action: 'admin_recalculate_day',
        status: 'skipped',
        metadata: {
          targetUserId: userId,
          targetUserName: user.name,
          date: targetDate.toISOString().slice(0, 10),
          reason: summary.reason,
        },
      }).catch(() => {});

      return res.json({
        message: 'Day recalculation skipped',
        date: targetDate.toISOString().slice(0, 10),
        skipped: true,
        reason: summary.reason,
        summary,
      });
    }

    Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'admin_recalculate_day',
      status:   'success',
      metadata: {
        targetUserId: userId,
        targetUserName: user.name,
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
// body: { date, branchId?, departmentId?, page?, pageSize? }
// ─────────────────────────────────────────────

exports.adminBulkRecalculateDay = async (req, res) => {
  try {
    const { date, branchId, departmentId, page, pageSize } = req.body;

    /* ============================================================
       1. Validate Input
    ============================================================ */

    if (!date)
      return res.status(400).json({ message: 'date is required' });

    if (branchId && !mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'Invalid branchId' });

    if (departmentId && !mongoose.Types.ObjectId.isValid(departmentId))
      return res.status(400).json({ message: 'Invalid departmentId' });

    /* ============================================================
       2. Scope Check
    ============================================================ */

    if (branchId) {
      const canAccess = await scopeGuard.canAccessBranch(req.user, branchId);
      if (!canAccess)
        return res.status(403).json({ message: 'Branch outside your scope' });
    }

    /* ============================================================
       3. Build Employee Query

       IMPORTANT:
       - isActive = account activation only//no
       - DO NOT use currentEmploymentStatus
       - workforceFilter() controls participation
       - historical employment is resolved inside recalculateDayForUser()
    ============================================================ */

    const userQuery = {
      tenantId: req.tenantId,
      // isActive: true,
      ...workforceFilter(),
    };

    if (branchId)     userQuery.branches    = branchId;
    if (departmentId) userQuery.departments = departmentId;

    /* ============================================================
       4. Branch Admin Scope
    ============================================================ */

    if (req.user.adminScope?.type === 'BRANCH') {
      const allowedBranches = req.user.adminScope.branches.map(String);
      userQuery.branches = branchId
        ? { $in: allowedBranches, $eq: branchId }
        : { $in: allowedBranches };
    }

    /* ============================================================
       5. Load Employees + Tenant timezone in parallel

       name is included intentionally — prevents N+1 lookups later
       when building skipped/failed results.
    ============================================================ */

    const [users, tenant] = await Promise.all([
      User.find(userQuery).select('_id name branches departments workTimezone').lean(),
      Tenant.findById(req.tenantId).select('timezone').lean(),
    ]);

    if (!users.length)
      return res.status(404).json({ message: 'No eligible employee accounts found' });

    const tenantTZ = resolveTimezone(null, tenant);

    /* ============================================================
       6. Prepare Target Date Per Employee

       Different employees may have different workTimezone,
       so targetDate MUST remain employee-specific.
    ============================================================ */

    const employeeContexts = users.map((user) => {
      const tz = user.workTimezone || tenantTZ;
      const targetDate = normalizeDay(new Date(date), tz);

      return {
        userId:   String(user._id),
        userName: user.name,
        tz,
        targetDate,
        year:  targetDate.getUTCFullYear(),
        month: targetDate.getUTCMonth() + 1,
      };
    });

    /* ============================================================
       7. Payroll Lock Check — SINGLE batched query

       Replaces one PayrollRun.findOne() per employee with one
       PayrollRun.find() covering every employee at once.
    ============================================================ */

    const lockSet = await resolvePayrollLockSet(PayrollRun, req.tenantId, employeeContexts);

    /* ============================================================
       8. Result Containers
    ============================================================ */

    const results = {
      total: users.length,
      successCount: 0,
      skippedCount: 0,
      failedCount: 0,
      skipped: [],
      failed: [],
    };

    /* ============================================================
       9. Split Locked vs Eligible
    ============================================================ */

    const eligibleContexts = [];

    for (const ctx of employeeContexts) {
      const isLocked = lockSet.has(`${ctx.userId}-${ctx.year}-${ctx.month}`);
      if (isLocked) {
        results.skipped.push({
          userId: ctx.userId,
          userName: ctx.userName,
          reason: 'payroll_locked',
          period: { year: ctx.year, month: ctx.month },
        });
        results.skippedCount++;
        continue;
      }
      eligibleContexts.push(ctx);
    }

    /* ============================================================
       10. Recalculate Employees — bounded concurrency

       Keeps concurrency capped so a large enterprise tenant can't
       trigger a DB / CPU burst.
    ============================================================ */

    const settled = await runInBatches(eligibleContexts, RECALC_CONCURRENCY, (ctx) =>
      recalculateDayForUser(ctx.userId, req.tenantId, ctx.targetDate).then((summary) => ({ ctx, summary }))
    );

    for (const { item: ctx, result } of settled) {
      if (result.status === 'fulfilled') {
        const { summary } = result.value;

        if (summary?.skipped) {
          results.skipped.push({ userId: ctx.userId, userName: ctx.userName, reason: summary.reason });
          results.skippedCount++;
        } else {
          results.successCount++;
        }
        continue;
      }

      const error = result.reason;
      results.failed.push({
        userId: ctx.userId,
        userName: ctx.userName,
        reason: error?.message || 'Recalculation failed',
      });
      results.failedCount++;
      console.error(`[BulkRecalculate] Failed for user ${ctx.userId}:`, error?.message || error);
    }

    /* ============================================================
       11. Multi Branch / Department Info
    ============================================================ */

    const multiAssignedCount = users.filter(
      (u) => (u.branches?.length || 0) > 1 || (u.departments?.length || 0) > 1
    ).length;

    /* ============================================================
       12. Audit Log — compact metadata only
    ============================================================ */

    Log.create({
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'admin_bulk_recalculate_day',
      status: 'success',
      metadata: {
        date: new Date(date).toISOString().slice(0, 10),
        branchId: branchId || null,
        departmentId: departmentId || null,
        results: {
          total: results.total,
          successCount: results.successCount,
          skippedCount: results.skippedCount,
          failedCount: results.failedCount,
        },
      },
    }).catch(() => {});

    /* ============================================================
       13. Response — paginate the detail lists
    ============================================================ */

    const skippedPage = paginate(results.skipped, page, pageSize);
    const failedPage   = paginate(results.failed, page, pageSize);

    return res.json({
      message: 'Bulk recalculation completed',
      date: new Date(date).toISOString().slice(0, 10),
      notes: multiAssignedCount > 0
        ? `${multiAssignedCount} employee(s) assigned to multiple branches/departments — recalculated normally`
        : null,
      results: {
        total: results.total,
        successCount: results.successCount,
        skippedCount: results.skippedCount,
        failedCount: results.failedCount,
        skipped: skippedPage.items,
        skippedPagination: skippedPage.pagination,
        failed: failedPage.items,
        failedPagination: failedPage.pagination,
      },
    });

  } catch (err) {
    console.error('adminBulkRecalculateDay error:', err);
    return res.status(500).json({ message: err.message || 'Bulk recalculation failed' });
  }
};

// ─────────────────────────────────────────────
// Bulk Close Open Attendances
// POST /admin/attendance/close-open-bulk
// body: { date, branchId?, departmentId?, userId?, page?, pageSize? }
// ─────────────────────────────────────────────

exports.adminBulkCloseOpenAttendances = async (req, res) => {
  try {
    const { date, branchId, departmentId, userId, page, pageSize } = req.body;

    if (!date)
      return res.status(400).json({ message: 'date is required' });

    if (branchId && !mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'Invalid branchId' });
    if (departmentId && !mongoose.Types.ObjectId.isValid(departmentId))
      return res.status(400).json({ message: 'Invalid departmentId' });
    if (userId && !mongoose.Types.ObjectId.isValid(userId))
      return res.status(400).json({ message: 'Invalid userId' });

    if (!userId && !branchId && !departmentId)
      return res.status(400).json({
        message: 'At least one of userId, branchId, or departmentId is required',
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

    const tenant = await Tenant.findById(req.tenantId).select('timezone').lean();
    const tenantTZ = resolveTimezone(null, tenant);

    // ── جيب الموظفين المستهدفين ──
    const userQuery = {
      tenantId: req.tenantId,
      // isActive: true,
      currentEmploymentStatus: 'active',
      ...workforceFilter(),
    };
    if (userId)       userQuery._id        = userId;
    if (branchId)     userQuery.branches   = branchId;
    if (departmentId) userQuery.departments = departmentId;

    if (req.user.adminScope?.type === 'BRANCH') {
      userQuery.branches = {
        $in: req.user.adminScope.branches.map(String),
        ...(branchId ? { $eq: branchId } : {}),
      };
    }

    const users = await User.find(userQuery)
      .select('_id name workTimezone workEndTime workStartTime isNightShift branches departments')
      .lean();

    if (!users.length)
      return res.status(404).json({ message: 'No active employees found' });

    const userIds = users.map((u) => u._id);
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    // ── حدود اليوم المطلوب (UTC) ──
    const normalizedInputDate = normalizeDay(date, tenantTZ);
    const dayStart = normalizedInputDate;
    const dayEnd = new Date(dayStart.getTime() + 48 * 60 * 60 * 1000); // +48h عشان night shift

    // ── جيب السجلات المفتوحة ──
    const openAttendances = await Attendance.find({
      tenantId:     req.tenantId,
      user:         { $in: userIds },
      checkInTime:  { $gte: dayStart, $lt: dayEnd },
      checkOutTime: { $exists: false },
      invalidated:  { $ne: true },
      ...(branchId ? { branch: branchId } : {}),
    }).lean();

    if (!openAttendances.length)
      return res.json({
        message: 'No open attendance records found for the given criteria',
        results: {
          total: 0, successCount: 0, skippedCount: 0, failedCount: 0,
          success: [], failed: [], skipped: [],
          successPagination: paginate([], page, pageSize).pagination,
          skippedPagination: paginate([], page, pageSize).pagination,
          failedPagination: paginate([], page, pageSize).pagination,
        },
      });

    /* ============================================================
       Batch-resolve every distinct branch referenced by the open
       records in ONE query instead of one Branch.findById() per record.
    ============================================================ */

    const branchIds = [...new Set(
      openAttendances.filter((r) => r.branch).map((r) => String(r.branch))
    )];

    const branchDocs = branchIds.length
      ? await Branch.find({ _id: { $in: branchIds } }).select('name timezone').lean()
      : [];
    const branchMap = new Map(branchDocs.map((b) => [String(b._id), b]));

    /* ============================================================
       Build a per-record context (tz, day boundaries, year/month)
       up front, so payroll locks can be resolved in a single
       batched query instead of one per record.
    ============================================================ */

    const now = new Date();

    const recordContexts = openAttendances.map((record) => {
      const userIdStr = String(record.user);
      const user = userMap.get(userIdStr);
      const branchDoc = record.branch ? branchMap.get(String(record.branch)) : null;

      if (!user) {
        return { record, userIdStr, user: null, missingUser: true };
      }

      const tz = resolveTimezone(branchDoc, tenant);
      const shiftTZ = user.workTimezone || tz;
      const { summaryDate: daySt } = getDayBoundaries(record.checkInTime, shiftTZ);

      return {
        record,
        userIdStr,
        user,
        branchDoc,
        shiftTZ,
        daySt,
        year:  daySt.getUTCFullYear(),
        month: daySt.getUTCMonth() + 1,
      };
    });

    const lockSet = await resolvePayrollLockSet(
      PayrollRun,
      req.tenantId,
      recordContexts
        .filter((c) => !c.missingUser)
        .map((c) => ({ userId: c.userIdStr, year: c.year, month: c.month }))
    );

    /* ============================================================
       Result Containers
    ============================================================ */

    const results = {
      total: openAttendances.length,
      successCount: 0,
      skippedCount: 0,
      failedCount: 0,
      success: [],
      skipped: [],
      failed: [],
    };

    const closedRecordsForNotification = [];

    /* ============================================================
       Split out missing-user / payroll-locked records up front —
       no need to touch the DB for those at all.
    ============================================================ */

    const eligibleContexts = [];

    for (const ctx of recordContexts) {
      if (ctx.missingUser) {
        results.skipped.push({
          attendanceId: String(ctx.record._id),
          userId: ctx.userIdStr,
          userName: null,
          reason: 'user_not_found',
        });
        results.skippedCount++;
        continue;
      }

      const isLocked = lockSet.has(`${ctx.userIdStr}-${ctx.year}-${ctx.month}`);
      if (isLocked) {
        results.skipped.push({
          attendanceId: String(ctx.record._id),
          userId: ctx.userIdStr,
          userName: ctx.user.name,
          reason: 'payroll_locked',
          period: { year: ctx.year, month: ctx.month },
        });
        results.skippedCount++;
        continue;
      }

      eligibleContexts.push(ctx);
    }

    /* ============================================================
       Process eligible records with bounded concurrency instead of
       a sequential for-await loop — each record is independent
       (own attendance doc, own recalculation).
    ============================================================ */

    const settled = await runInBatches(eligibleContexts, CLOSE_CONCURRENCY, async (ctx) => {
      const { record, user, branchDoc, shiftTZ, daySt } = ctx;

      // ── حساب expectedCheckout ──
      const workEndTime   = user.workEndTime   || '18:00';
      const workStartTime = user.workStartTime || '09:00';
      const [endHour, endMinute] = workEndTime.split(':').map(Number);
      const [startHour]          = workStartTime.split(':').map(Number);
      const offsetMin = getTimezoneOffsetMinutes(daySt, shiftTZ);

      let expectedCheckout = new Date(
        daySt.getTime() + (endHour * 60 + endMinute) * 60000 - offsetMin * 60000
      );
      if (user.isNightShift && endHour <= startHour)
        expectedCheckout.setUTCDate(expectedCheckout.getUTCDate() + 1);

      // ── Invalidate ──
      await Attendance.updateOne(
        { _id: record._id },
        [
          {
            $set: {
              invalidated: true,
              invalidatedAt: now,
              invalidatedBy: 'admin',
              invalidatedReason: 'ADMIN_BULK_CLOSE',
              autoInvalidated: false,
              reviewRequired: true,
              durationMinutes: record.durationMinutes || 0,
              notes: {
                $concatArrays: [
                  { $cond: [{ $isArray: '$notes' }, '$notes', []] },
                  [`[Admin] Bulk closed by ${req.user.name} at ${now.toISOString()}`],
                ],
              },
            },
          },
        ]
      );

      // ── Recalculate ──
      const targetDate = normalizeDay(record.checkInTime, shiftTZ);
      await recalculateDayForUser(ctx.userIdStr, req.tenantId, targetDate);

      return {
        record,
        user,
        branchDoc,
        shiftTZ,
        expectedCheckout,
      };
    });

    for (const { item: ctx, result } of settled) {
      if (result.status === 'fulfilled') {
        const { record, user, branchDoc, shiftTZ, expectedCheckout } = result.value;

        closedRecordsForNotification.push({
          _id: record._id,
          branch: branchDoc ? { _id: record.branch, name: branchDoc.name } : null,
          checkInTime: record.checkInTime,
          checkOutTime: record.checkOutTime,
          user,
          tenantId: req.tenantId,
          invalidatedAt: now,
          invalidatedReason: 'ADMIN_BULK_CLOSE',
          _resolvedTz: shiftTZ,
        });

        results.success.push({
          attendanceId: String(record._id),
          userId: ctx.userIdStr,
          userName: user.name,
          expectedCheckout: expectedCheckout.toISOString(),
        });
        results.successCount++;
        continue;
      }

      const error = result.reason;
      results.failed.push({
        attendanceId: String(ctx.record._id),
        userId: ctx.userIdStr,
        userName: ctx.user.name,
        reason: error?.message || 'Recalculation failed',
      });
      results.failedCount++;
      console.error(`[BulkClose] Failed for attendance ${ctx.record._id}:`, error?.message || error);
    }

    /* ============================================================
       Notifications — unchanged, still dispatched as one batch call.
    ============================================================ */

    if (closedRecordsForNotification.length) {
      Promise.allSettled([
        AttendanceNotificationService.sendAutoInvalidatedToEmployeesBatch(closedRecordsForNotification),
        AttendanceNotificationService.sendAutoInvalidatedToAdminsBatch({
          tenantId: req.tenantId,
          records: closedRecordsForNotification,
        }),
      ]).catch((err) => console.warn('[BulkClose] notification dispatch failed:', err.message));
    }

    /* ============================================================
       Audit Log — compact metadata only.
    ============================================================ */

    Log.create({
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'admin_bulk_close_open_attendances',
      status: 'success',
      metadata: {
        date: new Date(date).toISOString().slice(0, 10),
        branchId: branchId || null,
        departmentId: departmentId || null,
        userId: userId || null,
        results: {
          total: results.total,
          successCount: results.successCount,
          skippedCount: results.skippedCount,
          failedCount: results.failedCount,
        },
      },
    }).catch(() => {});

    notifyDashboardChanged(req.tenantId, branchIds)
    
    /* ============================================================
       Response — paginate every detail list.
    ============================================================ */

    const successPage = paginate(results.success, page, pageSize);
    const skippedPage = paginate(results.skipped, page, pageSize);
    const failedPage  = paginate(results.failed, page, pageSize);

    return res.json({
      message: 'Bulk close completed',
      date: new Date(date).toISOString().slice(0, 10),
      results: {
        total: results.total,
        successCount: results.successCount,
        skippedCount: results.skippedCount,
        failedCount: results.failedCount,
        success: successPage.items,
        successPagination: successPage.pagination,
        skipped: skippedPage.items,
        skippedPagination: skippedPage.pagination,
        failed: failedPage.items,
        failedPagination: failedPage.pagination,
      },
    });

  } catch (err) {
    console.error('adminBulkCloseOpenAttendances error:', err);
    return res.status(500).json({ message: err.message || 'Bulk close failed' });
  }
};



