const mongoose = require("mongoose");

const Attendance = require('../models/Attendance');
const Branch = require('../models/Branch');
const User = require('../models/User');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const recalculateMonthForUser = require('../helpers/recalculateMonthForUser');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const getWeekRange = require('../helpers/getWeekRange');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');

const normalizeDay = require('../helpers/normalizeDay');

exports.getAllAttendance = async (req, res) => {
  
  try {
    let {
      page = 1,
      limit = 20,
      branch,        // ممكن تيجي باسم branch
      branchId,      // أو باسم branchId
      userId,        // لو عايزة تصفي على موظف معيّن
      name,          // بحث بالاسم
      status,        // working,absent,leave,invalidated (ممكن أكتر من واحدة مفصولة بـ ,)
      invalidated,   // true / false
      absenceType,   // لو عندك أنواع غياب في الموديل
      from,          // yyyy-mm-dd
      to,            // yyyy-mm-dd
      period,        // week | month
      date           // yyyy-mm-dd (تاريخ مرجعي للأسبوع/الشهر)
    } = req.query;

    page = Number(page) || 1;
    limit = Number(limit) || 20;

    // نختار اسم واحد للفرع
    const effectiveBranchId = branchId || branch;

    const query = {};

    // فرع معيّن
    if (effectiveBranchId && effectiveBranchId !== 'all') {
      query.branch = effectiveBranchId;
    }

    // موظف معيّن
    if (userId) {
      query.user = userId;
    }

    // invalidated فلترة
    if (invalidated === 'true') {
      query.invalidated = true;
    } else if (invalidated === 'false') {
      query.$or = [
        { invalidated: { $exists: false } },
        { invalidated: false }
      ];
    }
    // لو invalidated مش مبعوت → يجيب الاتنين (صالح + مبطل)


    // ⚠️ NOTE:
// getAllAttendance returns RAW attendance logs ONLY
// dayStatus / absence decisions come from DailyAttendanceSummary

    // الحالة (dayStatus)
    // if (status) {
    //   const statuses = status
    //     .split(',')
    //     .map(s => s.trim())
    //     .filter(Boolean);
    //   if (statuses.length) {
    //     query.dayStatus = { $in: statuses };
    //   }
    // }

    // // absenceType لو موجود في الموديل
    // if (absenceType) {
    //   query.absenceType = absenceType;
    // }

    // بحث بالاسم → نجيب userIds الأول
    if (name) {
      const users = await User.find({
        name: { $regex: name, $options: 'i' }
      }).select('_id');

      const userIds = users.map(u => u._id);

      if (!userIds.length) {
        // مفيش حد بالاسم ده → نرجع نتيجة فاضية على طول
        return res.json({
          page,
          limit,
          total: 0,
          pages: 0,
          data: []
        });
      }

      if (query.user) {
        // لو فيه userId في الفلتر كمان → نتاكد إنهم متطابقين
        if (!userIds.map(String).includes(String(query.user))) {
          return res.json({
            page,
            limit,
            total: 0,
            pages: 0,
            data: []
          });
        }
      } else {
        query.user = { $in: userIds };
      }
    }

    // فلترة بالتاريخ
    let startDate = null;
    let endDate = null;

    // 1) from / to مباشرة
    if (from || to) {
      if (from) {
        startDate = new Date(from);
        startDate.setHours(0, 0, 0, 0);
      }
      if (to) {
        endDate = new Date(to);
        endDate.setHours(23, 59, 59, 999);
      }
    }
    // 2) period = week | month مع date مرجعي
    else if (period && date) {
      const ref = new Date(date);
      ref.setHours(0, 0, 0, 0);

      if (period === 'week') {
        // نعتبر بداية الأسبوع الإثنين (ممكن تغيريها)
        const day = ref.getDay(); // 0 الأحد - 6 السبت
        const diffToMonday = (day + 6) % 7;
        startDate = new Date(ref);
        startDate.setDate(ref.getDate() - diffToMonday);
        startDate.setHours(0, 0, 0, 0);

        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
      } else if (period === 'month') {
        startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
        endDate = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
      }
    }

    // if (startDate || endDate) {
    //   query.checkInTime = {};
    //   if (startDate) query.checkInTime.$gte = startDate;
    //   if (endDate) query.checkInTime.$lte = endDate;
    // }
if (startDate || endDate) {
  query.$expr = {
    $and: [
      startDate
        ? {
            $gte: [
              { $ifNull: ['$checkInTime', '$createdAt'] },
              startDate
            ]
          }
        : {},
      endDate
        ? {
            $lte: [
              { $ifNull: ['$checkInTime', '$createdAt'] },
              endDate
            ]
          }
        : {}
    ]
  };
}

    const skip = (page - 1) * limit;

const isDayDetails = req.query.mode === 'dayDetails';
const limitValue = isDayDetails ? 500 : limit;
const skipValue  = isDayDetails ? 0 : skip;
    // 1️⃣ نجيب السجلات اللي هنعرضها في الجدول (بنفس الـ paginate الحالي)
    const [attendance] = await Promise.all([
      Attendance.find(query)
        .populate('user', 'name email')
        .populate('branch', 'name')
        
        .sort({ checkInTime: -1 })
        // .skip(skip)
        // .limit(limit)
         .skip(skipValue)
  .limit(limitValue)
        
    ]);

    // 2️⃣ نحسب إجمالي "الأيام" الفعلية (user+day) على مستوى كل الداتا المتفلترة
    const allForCount = await Attendance.find(query)
      .select('user checkInTime createdAt')
      .lean();

    const uniqueKeys = new Set();

    allForCount.forEach((r) => {
      if (!r.user) return;
      const baseDate = r.checkInTime || r.createdAt;
      if (!baseDate) return;
      const d = new Date(baseDate);
      const dateKey = d.toISOString().slice(0, 10); // yyyy-mm-dd
      uniqueKeys.add(`${r.user.toString()}-${dateKey}`);
    });

    // const totalDays = uniqueKeys.size;
    const total = uniqueKeys.size;

    // const pages = totalDays > 0 ? Math.ceil(totalDays / limit) : 0;
const pages = Math.ceil(total / limit);
    return res.json({
      page,
      limit,
      total,   // day count
      pages,
      data: attendance    // ✅ لسه بنبعت الداتا الخام عشان الفرونت يجمعها user+day
    });

  } catch (err) {
    console.error('Error in getAllAttendance:', err);
    res.status(500).json({ message: 'Failed to fetch attendance', error: err.message });
  }
};

exports.getAttendanceDayDetails = async (req, res) => {
  try {
    const { userId, date } = req.query;

    if (!userId || !date) {
      return res.status(400).json({
        message: 'userId and date are required'
      });
    }

  const authUserId = req.user?.userId || req.user?.id;

const isAdmin = req.user?.role === 'admin';
const isOwner = String(authUserId) === String(userId);

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        message: 'Not allowed'
      });
    }

    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const records = await Attendance.find({
      user: userId,
      $or: [
        { checkInTime: { $gte: dayStart, $lte: dayEnd } },
        { createdAt: { $gte: dayStart, $lte: dayEnd } }
      ]
    })
      .populate('branch')
      .sort({ checkInTime: 1 })
      .lean();

  const dateKey = dayStart.toISOString().slice(0, 10);

let summary = await DailyAttendanceSummary.findOne({
  user: userId,
  date: { $gte: dayStart, $lte: dayEnd }
}).lean();

if (!summary) {
  summary = await recalculateDayForUser(userId, dayStart);
}

    return res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email
      },
      date,
      dayStatus: summary?.dayStatus || 'working',
      invalidated: summary?.allInvalid || false,
      invalidatedBy: summary?.invalidatedBy || null,

      firstBranch: summary?.firstBranch || null,
      lastBranch: summary?.lastBranch || null,

      totalLateMinutes: summary?.totalLateMinutes || 0,
      totalEarlyLeaveMinutes: summary?.totalEarlyLeaveMinutes || 0,
      earlyArrivalMinutes: summary?.earlyArrivalMinutes || 0,
      lateDepartureMinutes: summary?.lateDepartureMinutes || 0,
      totalTransitDeductionMinutes:
        summary?.totalTransitDeductionMinutes || 0,

      notes: summary?.notes || '',

      records: records.map((rec) => ({
        _id: rec._id,
        branch: rec.branch
          ? { _id: rec.branch._id, name: rec.branch.name }
          : null,
        checkInTime: rec.checkInTime,
        checkOutTime: rec.checkOutTime,
        lateMinutes: rec.lateMinutes || 0,
        earlyLeaveMinutes: rec.earlyLeaveMinutes || 0,
        invalidated: rec.invalidated || false,
        notes: rec.notes || null
      })),

      transits:
        summary?.transits?.map((tr) => ({
          fromBranchName: tr.fromBranchName,
          toBranchName: tr.toBranchName,
          gapMinutes: tr.gapMinutes,
          deductionMinutes: tr.deductionMinutes || 0
        })) || [],

      canEdit: isAdmin 
    });
  } catch (err) {
    console.error('getAttendanceDayDetails error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};



exports.getAttendanceSummary = async (req, res) => {
  try {
    let {
      page = 1,
      limit = 10,
      branchId,
      name,
      status,
      from,
      to
    } = req.query;

    page = Number(page) || 1;
    limit = Number(limit) || 10;
    const skip = (page - 1) * limit;

    /* ===============================
       Build Summary Query
    =============================== */
    const summaryQuery = {};

    if (branchId && branchId !== 'all') {
      summaryQuery.branch = branchId;
    }

    if (status) {
      const statuses = status
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      if (statuses.length) {
        summaryQuery.dayStatus = { $in: statuses };
      }
    }

    if (req.query.invalidated === 'true') {
      summaryQuery.allInvalid = true;
    }

    if (name) {
      const users = await User.find({
        name: { $regex: name, $options: 'i' }
      }).select('_id');

      if (users.length) {
        summaryQuery.user = { $in: users.map(u => u._id) };
      } else {
        return res.json({ data: [], page, pages: 0, total: 0 });
      }
    }

    if (from || to) {
      summaryQuery.date = {};
      if (from) {
        const start = new Date(from);
        start.setHours(0, 0, 0, 0);
        summaryQuery.date.$gte = start;
      }
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        summaryQuery.date.$lte = end;
      }
    }

    /* ===============================
       Fetch Summary Rows
    =============================== */
    const [summaryRows, total] = await Promise.all([
      DailyAttendanceSummary.find(summaryQuery)
        .populate({
          path: 'user',
          select: 'name email isDeleted',
          options: { strictPopulate: false }
        })
        .sort({ date: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      DailyAttendanceSummary.countDocuments(summaryQuery)
    ]);

    /* ===============================
       Enrich Rows
    =============================== */
    const enrichedRows = await Promise.all(
      summaryRows.map(async (row) => {
        const dayStart = new Date(row.date);
        dayStart.setHours(0, 0, 0, 0);

        const dayEnd = new Date(dayStart);
        dayEnd.setHours(23, 59, 59, 999);

        /* ---------- User Handling (Soft / Hard Delete) ---------- */
        const userInfo = row.user
          ? {
              _id: row.user._id,
              name: row.user.name,
              email: row.user.email,
              isDeleted: row.user.isDeleted || false
            }
          : {
              _id: null,
              name: ' Deleted employee',
              email: '—',
              isDeleted: true
            };

       
const userId = row.user?._id || row.userId || row.user;

const rawRecords = await Attendance.find({
  user: userId,
  checkInTime: { $gte: dayStart, $lte: dayEnd }
})
  .populate('branch', 'name')
  .sort({ checkInTime: 1 })
  .lean();

        /* ---------- Transits Calculation ---------- */
        const transits = [];
        const validRecords = rawRecords.filter(
          r => r.checkOutTime && !r.invalidated
        );

        for (let i = 1; i < validRecords.length; i++) {
          const prev = validRecords[i - 1];
          const curr = validRecords[i];

          const gapMs =
            new Date(curr.checkInTime) - new Date(prev.checkOutTime);
          const gapMinutes = Math.floor(gapMs / 60000);

          if (gapMinutes > 0) {
            transits.push({
              fromBranchName: prev.branch?.name || 'Unknown',
              toBranchName: curr.branch?.name || 'Unknown',
              gapMinutes,
              deductionMinutes: curr.transitDeductionMinutes || 0
            });
          }
        }

        /* ---------- Final Row ---------- */
        return {
          ...row,
          user: userInfo,
          records: rawRecords,
          transits
        };
      })
    );

    /* ===============================
       Response
    =============================== */
    res.json({
      data: enrichedRows,
      page,
      pages: Math.ceil(total / limit),
      total
    });

  } catch (err) {
    console.error('Error in getAttendanceSummary:', err);
    res.status(500).json({
      message: 'Failed to fetch attendance summary',
      error: err.message
    });
  }
};

exports.getAdminWeeklyAttendance = async (req, res) => {
  try {
    /* ===============================
       1️⃣ Params Validation
    =============================== */
    const { userId } = req.params;
    const { year, month, week } = req.query;

    if (!userId || !year || !month || !week) {
      return res.status(400).json({
        message: 'userId, year, month and week are required'
      });
    }

    /* ===============================
       2️⃣ Load User
    =============================== */
    const user = await User.findById(userId).lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    /* ===============================
       3️⃣ Resolve Week Range
    =============================== */
    let range;
    try {
      range = getWeekRange(+year, +month, +week);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = new Date(range.start);
    const endDate = new Date(range.end > today ? today : range.end);

    if (startDate > today) {
      return res.json({
        user: { _id: user._id, name: user.name },
        period: { year, month, week, from: startDate, to: startDate },
        days: []
      });
    }

    /* ===============================
       4️⃣ Employment Periods
    =============================== */
    const employmentPeriods = Array.isArray(user.employmentHistory) &&
      user.employmentHistory.length
      ? user.employmentHistory.map(p => ({
          start: new Date(p.startDate),
          end: p.endDate ? new Date(p.endDate) : null
        }))
      : [{
          start: new Date(user.createdAt),
          end: user.employmentEndedAt
            ? new Date(user.employmentEndedAt)
            : null
        }];

    const isInsideEmployment = (date) =>
      employmentPeriods.some(p =>
        date >= p.start && (!p.end || date <= p.end)
      );

    /* ===============================
       5️⃣ Load Existing Summaries
    =============================== */
    const summaries = await DailyAttendanceSummary.find({
      user: userId,
      date: { $gte: startDate, $lte: endDate }
    }).lean();

    const summaryMap = new Map(
      summaries.map(s => [s.date.toISOString().slice(0, 10), s])
    );

    /* ===============================
       6️⃣ Build Days
    =============================== */
    const days = [];

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const day = new Date(d);
      day.setHours(0, 0, 0, 0);

      if (!isInsideEmployment(day)) continue;

      const key = day.toISOString().slice(0, 10);
      let summary = summaryMap.get(key);

      if (!summary) {
        summary = await recalculateDayForUser(userId, day);
      }

      if (summary) {
        days.push(summary);
      }
    }

    days.sort((a, b) => new Date(b.date) - new Date(a.date));

    return res.json({
      user: {
        _id: user._id,
        name: user.name
      },
      period: {
        year: Number(year),
        month: Number(month),
        week: Number(week),
        from: startDate,
        to: endDate
      },
      days
    });

  } catch (err) {
    console.error('getAdminWeeklyAttendance error:', err);
    return res.status(500).json({
      message: 'Failed to load weekly attendance',
      error: err.message
    });
  }
};


exports.getAttendanceByUser = async (req, res) => {
  try {
    const userId = req.params.id;

    let {
      page = 1,
      limit = 20,
      status,
      invalidated,
      branchId,
      absenceType,
      from,
      to,
      period,
      date
    } = req.query;

    page = Number(page) || 1;
    limit = Number(limit) || 20;

    const query = { user: userId };

    if (invalidated === 'true') {
      query.invalidated = true;
    } else if (invalidated === 'false') {
      query.$or = [
        { invalidated: { $exists: false } },
        { invalidated: false }
      ];
    }

    // if (status) {
    //   const statuses = status
    //     .split(',')
    //     .map(s => s.trim())
    //     .filter(Boolean);
    //   if (statuses.length) {
    //     query.dayStatus = { $in: statuses };
    //   }
    // }

    if (branchId && branchId !== 'all') {
      query.branch = branchId;
    }

    // if (absenceType) {
    //   query.absenceType = absenceType;
    // }

    let startDate = null;
    let endDate = null;

    if (from || to) {
      if (from) {
        startDate = new Date(from);
        startDate.setHours(0, 0, 0, 0);
      }
      if (to) {
        endDate = new Date(to);
        endDate.setHours(23, 59, 59, 999);
      }
    } else if (period && date) {
      const ref = new Date(date);
      ref.setHours(0, 0, 0, 0);

      if (period === 'week') {
        const day = ref.getDay();
        const diffToMonday = (day + 6) % 7;
        startDate = new Date(ref);
        startDate.setDate(ref.getDate() - diffToMonday);
        startDate.setHours(0, 0, 0, 0);

        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
      } else if (period === 'month') {
        startDate = new Date(ref.getFullYear(), ref.getMonth(), 1, 0, 0, 0, 0);
        endDate = new Date(ref.getFullYear(), ref.getMonth() + 1, 0, 23, 59, 59, 999);
      }
    }

    if (startDate || endDate) {
      query.checkInTime = {};
      if (startDate) query.checkInTime.$gte = startDate;
      if (endDate) query.checkInTime.$lte = endDate;
    }

    const skip = (page - 1) * limit;

    const [attendance, total] = await Promise.all([
      Attendance.find(query)
        .populate('user', 'name email')
        .populate('branch', 'name')
        .sort({ checkInTime: -1 })
        .skip(skip)
        .limit(limit),
      Attendance.countDocuments(query)
    ]);

    return res.json({
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      data: attendance
    });

  } catch (err) {
    console.error('Error in getAttendanceByUser:', err);
    res.status(500).json({ message: 'Failed to fetch attendance', error: err.message });
  }
};
exports.getUserMonthlyReport = async (req, res) => {
  try {
    const { userId, year, month } = req.query; // month 1-12
  if (req.user.role !== 'admin') {
      if (String(req.user.id) !== String(userId)) {
        return res.status(403).json({ message: 'Forbidden' });
      }
    }
    const report = await recalculateMonthForUser(userId, Number(year), Number(month));

    return res.json({ report });
  } catch (err) {
    console.error('getUserMonthlyReport error:', err);
    return res.status(500).json({ message: 'Failed to build report', error: err.message });
  }
};


exports.getTotalSalaries = async (req, res) => {
  try {
    const { year, month, branchId } = req.query;
    const y = Number(year);
    const m = Number(month);

    let usersQuery = {};
    if (branchId) usersQuery = { branches: branchId };

    const users = await User.find(usersQuery).populate('branches');

    let totalSalaries = 0;
    let branchTotals = {};
    let employeeDetails = [];

    for (const user of users) {
      // calc for this user
      const payroll = await calcPayrollForUser(user._id, y, m);
      totalSalaries += payroll.netSalary;

      // prepare employee detail similar to القديم
      const detail = {
        employeeId: user._id,
        name: user.name,
        email: user.email,
        baseSalary: user.salary,
        expectedWorkingDays: payroll.expectedWorkingDays,
        // actualWorkingDays: payroll.expectedWorkingDays - payroll.details.absencesFromAttendance,
        actualWorkingDays: payroll.actualWorkingDays,

        absentDays: payroll.payrollUnpaidDays,
        lateHours: Math.round((payroll.details.totalLateMinutes/60) * 100) / 100,
        earlyLeaveHours: Math.round((payroll.details.totalEarlyMinutes/60) * 100) / 100,
          transitMinutes: payroll.details.totalTransitDeductionMinutes,      
  transitHours: Math.round((payroll.details.totalTransitDeductionMinutes/60) * 100) / 100,
        deductions: {
          absence: payroll.absenceDeduction,
          late: payroll.lateDeduction,
          early: payroll.earlyDeduction,
            transit: payroll.transitDeduction,
          total: payroll.totalDeductions
        },
        netSalary: payroll.netSalary,
        branches: user.branches.map(b => ({ id: b._id, name: b.name }))
      };
      employeeDetails.push(detail);

      // branch totals
      user.branches.forEach(branch => {
        if (!branchTotals[branch._id]) {
          branchTotals[branch._id] = { branchName: branch.name, totalSalary: 0, employeeCount: 0, employees: [] };
        }
        const branchShare = payroll.netSalary / user.branches.length;
        branchTotals[branch._id].totalSalary += branchShare;
        branchTotals[branch._id].employeeCount += 1 / user.branches.length;
        branchTotals[branch._id].employees.push({ name: user.name, share: Math.round(branchShare * 100) / 100 });
      });
    }

    // round branch totals
    Object.keys(branchTotals).forEach(branchId => {
      branchTotals[branchId].totalSalary = Math.round(branchTotals[branchId].totalSalary * 100) / 100;
      branchTotals[branchId].employeeCount = Math.round(branchTotals[branchId].employeeCount);
    });

    res.json({
      period: { year: y, month: m },
      totalSalaries: Math.round(totalSalaries * 100) / 100,
      branchTotals,
      employeeDetails,
      summary: {
        totalEmployees: users.length,
        totalExpectedWorkingDays: employeeDetails.reduce((s, e) => s + e.expectedWorkingDays, 0),
        totalActualWorkingDays: employeeDetails.reduce((s, e) => s + e.actualWorkingDays, 0),
        totalAbsentDays: employeeDetails.reduce((s, e) => s + e.absentDays, 0),
        totalDeductions: Math.round(employeeDetails.reduce((s, e) => s + e.deductions.total, 0) * 100) / 100,
          totalTransitDeduction: Math.round(
    employeeDetails.reduce((s, e) => s + (e.deductions.transit || 0), 0) * 100
  ) / 100
      
      }
    });

  } catch (err) {
    console.error('Error calculating total salaries:', err);
    res.status(500).json({ message: 'Failed to calculate total salaries', error: err.message });
  }
};

exports.getYearlySalaries = async (req, res) => {
  try {
    const { year, branchId } = req.query;
    const y = Number(year);
    if (!y || !Number.isInteger(y)) {
      return res.status(400).json({ message: 'Year is required and must be integer' });
    }

    // فلترة المستخدمين حسب الفرع لو مبعوت
    let usersQuery = {};
    if (branchId) {
      usersQuery.branches = branchId;
    }

    const users = await User.find(usersQuery).populate('branches');
    if (!users.length) {
      return res.json({
        period: { year: y },
        totalSalaries: 0,
        months: [],
        employeeDetails: [],
        summary: { totalEmployees: 0 }
      });
    }

    const monthsSummary = [];     // لكل شهر
    const employeeDetails = [];   // تلخيص سنوي لكل موظف
    let totalYearSalaries = 0;

    // نجهز أوبچكت فاضي لكل موظف
    const perUser = new Map(); // userId -> { ... }

    for (const user of users) {
      perUser.set(String(user._id), {
        employeeId: user._id,
        name: user.name,
        email: user.email,
        baseSalary: Number(user.salary || 0),
        yearlyNetSalary: 0,
        yearlyDeductions: 0,
        yearlyAbsentDays: 0,
        yearlyLateMinutes: 0,
        yearlyEarlyMinutes: 0,
        yearlyTransitMinutes: 0,
        months: {} // m: { netSalary, deductions, absentDays, ... }
      });
    }

    // نحسب لكل شهر من 1 لـ 12
    for (let m = 1; m <= 12; m++) {
      let monthTotal = 0;

      for (const user of users) {
        const uKey = String(user._id);
        const holder = perUser.get(uKey);

        // نحاول نحسب البايرول للشهر دا
        let payroll;
        try {
          payroll = await calcPayrollForUser(user._id, y, m);
        } catch (e) {
          // لو حصل خطأ (مثلا مفيش بيانات) نكمّل
          continue;
        }

        monthTotal += payroll.netSalary;
        totalYearSalaries += payroll.netSalary;

        const absences = payroll.payrollUnpaidDays || 0;
        const lateMin = payroll.details?.totalLateMinutes || 0;
        const earlyMin = payroll.details?.totalEarlyMinutes || 0;
        const transitMin = payroll.details?.totalTransitDeductionMinutes || 0;

        holder.yearlyNetSalary += payroll.netSalary;
        holder.yearlyDeductions += payroll.totalDeductions || 0;
        holder.yearlyAbsentDays += absences;
        holder.yearlyLateMinutes += lateMin;
        holder.yearlyEarlyMinutes += earlyMin;
        holder.yearlyTransitMinutes += transitMin;

        holder.months[m] = {
          netSalary: payroll.netSalary,
          totalDeductions: payroll.totalDeductions,
          unpaidDays: absences,
          lateMinutes: lateMin,
          earlyLeaveMinutes: earlyMin,
          transitMinutes: transitMin
        };
      }

      monthsSummary.push({
        month: m,
        totalNetSalary: Math.round(monthTotal * 100) / 100
      });
    }

    // نحول الـ map لـ array
    for (const value of perUser.values()) {
      employeeDetails.push({
        ...value,
        yearlyNetSalary: Math.round(value.yearlyNetSalary * 100) / 100,
        yearlyDeductions: Math.round(value.yearlyDeductions * 100) / 100,
        yearlyLateHours: Math.round((value.yearlyLateMinutes / 60) * 100) / 100,
        yearlyEarlyLeaveHours: Math.round((value.yearlyEarlyMinutes / 60) * 100) / 100,
        yearlyTransitHours: Math.round((value.yearlyTransitMinutes / 60) * 100) / 100
      });
    }

    res.json({
      period: { year: y },
      totalSalaries: Math.round(totalYearSalaries * 100) / 100,
      months: monthsSummary,
      employeeDetails,
      summary: {
        totalEmployees: users.length
      }
    });

  } catch (err) {
    console.error('Error calculating yearly salaries:', err);
    res.status(500).json({ message: 'Failed to calculate yearly salaries', error: err.message });
  }
};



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

    if (!userId || !branchId || !date) {
      throw new Error('Missing required fields');
    }

    const inTime = checkInTime ? new Date(checkInTime) : null;
    const outTime = checkOutTime ? new Date(checkOutTime) : null;

    if (inTime && isNaN(inTime.getTime())) {
      throw new Error('Invalid checkInTime');
    }
    if (outTime && isNaN(outTime.getTime())) {
      throw new Error('Invalid checkOutTime');
    }

    await session.withTransaction(async () => {
      const user = await User.findById(userId).session(session);
      if (!user) throw new Error('User not found');

      const branch = await Branch.findById(branchId).session(session);
      if (!branch) throw new Error('Branch not found');

      const attendanceDocs = await Attendance.create(
        [
          {
            user: userId,
            branch: branchId,
            checkInTime: inTime,
            checkOutTime: outTime,
            invalidated,
            notes,
            createdByAdmin: true
          }
        ],
        { session }
      );

      res.__attendance = attendanceDocs[0];
    });

    // ✅ Recalculate day OUTSIDE transaction
    const baseDate = normalizeDay(
      res.__attendance.checkInTime || date
    );

    const summary = await recalculateDayForUser(
      userId,
      baseDate
    );

    return res.status(201).json({
      message: 'Attendance created & day recalculated',
      attendance: res.__attendance,
      summary
    });

  } catch (err) {
    console.error('createManualAttendance error:', err);
    return res.status(500).json({
      message: 'Failed to create attendance',
      error: err.message
    });
  } finally {
    await session.endSession();
  }
};

// exports.createManualAttendance = async (req, res) => {
//   const session = await mongoose.startSession();
// // Attendance created as RAW log
// // Final decision will be resolved by recalculateDayForUser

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

//     session.startTransaction();

//     const user = await User.findById(userId).session(session);
//     if (!user) throw new Error('User not found');

//     const branch = await Branch.findById(branchId).session(session);
//     if (!branch) throw new Error('Branch not found');

//     const attendanceDocs = await Attendance.create(
//       [{
//         user: userId,
//         branch: branchId,
//         checkInTime: new Date(checkInTime),
//         checkOutTime: new Date(checkOutTime),
//         invalidated,
//         notes,
//         createdByAdmin: true
//       }],
//       { session }
//     );

//     // ✅ 1) اقفلي الترانزاكشن
//     await session.commitTransaction();
//     session.endSession();

//     // ✅ 2) احسبي اليوم OUTSIDE transaction
//    const baseDate = new Date(attendanceDocs[0].checkInTime);

//     const summary = await recalculateDayForUser(
//   userId,
//   baseDate
// );


//     return res.status(201).json({
//       message: 'Attendance created & recalculated',
//       attendance: attendanceDocs[0],
//       summary
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     console.error('createManualAttendance error:', err);
//     return res.status(500).json({
//       message: 'Failed to create attendance',
//       error: err.message
//     });
//   }
// };

exports.getAdminDevices = async (req, res) => {
  console.log('QUERY FROM FRONT:', req.query);

  try {
    const {
      page = 1,
      limit = 10,
      status = 'all',
      search = ''
    } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const users = await User.find({})
      .select('name email registeredDevices')
      .lean();

    let devices = [];

    users.forEach(user => {
      if (!Array.isArray(user.registeredDevices)) return;

      user.registeredDevices.forEach(device => {
        if (!device.deviceId) return;

        const deviceStatus =
          !device.approved
            ? 'pending'
            : device.isActive
            ? 'approved'
            : 'disabled';

        // 🔍 Status filter
        if (status !== 'all' && status !== deviceStatus) return;

        // 🔍 Search filter (name OR email OR userAgent)
        if (search) {
          const s = search.toLowerCase();
          const match =
            user.name?.toLowerCase().includes(s) ||
            user.email?.toLowerCase().includes(s) ||
            device.userAgent?.toLowerCase().includes(s);

          if (!match) return;
        }

        devices.push({
          userId: user._id.toString(),
          deviceId: device.deviceId,
          userName: user.name,
          userEmail: user.email,
          userAgent: device.userAgent,
          approved: device.approved,
          isActive: device.isActive,
          registeredAt: device.registeredAt,
          lastUsed: device.lastUsed,
          status: deviceStatus
        });
      });
    });

    const total = devices.length;
    const paginated = devices.slice(skip, skip + Number(limit));

    res.json({
      data: paginated,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error('getAdminDevices error:', err);
    res.status(500).json({ message: 'Failed to load devices' });
  }
};

exports.getSelfAttendanceSummary = async (req, res) => {
  try {
    const userId = req.user.id; // self only - آمن 100%

    // نستخدم نفس الكود بتاع getAttendanceSummary بس مع userId ثابت
    req.query.userId = userId; // نضيف userId للـ query
    await getAttendanceSummary(req, res); // نستدعي نفس الفانكشن بتاع الأدمن
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSelfDayDetails = async (req, res) => {
  try {
    const userId = req.user.id;
    req.query.userId = userId;
    await getAttendanceDayDetails(req, res);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};