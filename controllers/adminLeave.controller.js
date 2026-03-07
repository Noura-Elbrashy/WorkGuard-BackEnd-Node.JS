
const mongoose = require('mongoose');
const User = require('../models/User');
const UserLeaveYear = require('../models/UserLeaveYear');
const PayrollRun = require('../models/PayrollRun');
const Log = require('../models/Log');
const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');

const calculateYearlyAnnualReset =
  require('../helpers/calculateYearlyAnnualReset');
const calculateYearlySickReset =
  require('../helpers/calculateYearlySickReset');

/* ======================================================
   👀 PREVIEW – Yearly Leave Reset (Unified + Paginated)
====================================================== */


exports.previewYearlyLeaveResetUnified = async (req, res) => {
  
  try {
    const targetYear =
      Number(req.query.year) || new Date().getFullYear() + 1;

const effectiveDate = new Date();


    const page = Math.max(+req.query.page || 1, 1);
    const limit = Math.min(+req.query.limit || 20, 100);
    const skip = (page - 1) * limit;

    const statusFilter = req.query.status || null;
    const search = req.query.search || '';
    const branchId = req.query.branchId || null;

    /* ================= Reset Status ================= */
    const lastResetLog = await Log.findOne({
      action: 'adminYearlyLeaveReset',
      'metadata.year': targetYear
    }).sort({ createdAt: -1 }).lean();

    const yearResetStatus = lastResetLog
      ? { isReset: true, resetAt: lastResetLog.createdAt }
      : { isReset: false };

    /* ================= Payroll Locks ================= */
    const payrollLocked = await PayrollRun.find({
      'period.year': targetYear,
      status: 'approved'
    }).select('user').lean();

    const lockedSet = new Set(
      payrollLocked.map(p => p.user.toString())
    );

    /* ================= Users Query ================= */
    const userQuery = { isActive: true };

    if (branchId) userQuery.branches = branchId;

    if (search) {
      userQuery.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    if (statusFilter === 'SKIPPED') {
      userQuery._id = { $in: [...lockedSet] };
    }

    if (statusFilter === 'READY') {
      userQuery._id = { $nin: [...lockedSet] };
    }

    const [users, total] = await Promise.all([
      User.find(userQuery)
        .select('_id name email role branches')
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(userQuery)
    ]);

    const userIds = users.map(u => u._id);

    /* ================= Leave Years ================= */
    const leaveYears = await UserLeaveYear.find({
      user: { $in: userIds },
      year: targetYear
    }).lean();

    const leaveMap = new Map(
      leaveYears.map(l => [l.user.toString(), l])
    );

    /* ================= Build Preview ================= */
    let ready = 0;
    let skipped = 0;

    const data = [];

    for (const user of users) {
      const isLocked = lockedSet.has(user._id.toString());
      isLocked ? skipped++ : ready++;

      const leave = leaveMap.get(user._id.toString());

      const policy = await getEffectiveLeaveSettings({
        userId: user._id,
        role: user.role,
        branchId: user.branches?.[0],
        date: effectiveDate

      });

      let annualBefore = null;
      let annualAfter = null;
      let sickBefore = null;
      let sickAfter = null;

      if (leave) {
        annualBefore =
  leave.annual.total -
  leave.annual.usedPaid;

        // annualBefore =
        //   leave.annual.total -
        //   (leave.annual.usedPaid + leave.annual.usedUnpaid);

        annualAfter =
          policy.annualDays +
          Math.min(annualBefore, policy.carryoverLimit);

        sickBefore =
          leave.sick.total - leave.sick.usedPaid;

        sickAfter = policy.sickDays;
      }

      data.push({
        userId: user._id,
        name: user.name,
        email: user.email,
        status: isLocked ? 'SKIPPED' : 'READY',
        policy: {
          annualDays: policy.annualDays,
          sickDays: policy.sickDays,
          carryoverLimit: policy.carryoverLimit
        },
        annual: leave
          ? { before: annualBefore, after: annualAfter }
          : null,
        sick: leave
          ? { before: sickBefore, after: sickAfter }
          : null
      });
    }

    return res.json({
      year: targetYear,
      yearResetStatus,
      stats: { total, ready, skipped },
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      data
    });

  } catch (err) {
    console.error('Preview Yearly Reset Error:', err);
    return res.status(500).json({
      message: 
      //err.message ||
       'Failed to preview yearly leave reset'
    });
  }
};







/* ======================================================
   ▶ RUN – Yearly Leave Reset (Unified / Safe)
====================================================== */

exports.runYearlyLeaveResetUnified = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    /* =========================
       Target Year & Meta
    ========================= */
    const targetYear =
      Number(req.body.year) || new Date().getFullYear() + 1;
const effectiveDate = new Date();

    const adminId = req.user?._id || null;
    const source = adminId ? 'admin' : 'system';
    const forced = Boolean(req.body.force);

    /* =========================
       Prevent Duplicate Reset
    ========================= */
    const alreadyReset = await Log.exists({
      action: 'adminYearlyLeaveReset',
      'metadata.year': targetYear
    });

    if (alreadyReset && !forced) {
      return res.status(409).json({
        message: 'Year already reset',
        code: 'YEAR_ALREADY_RESET'
      });
    }

    /* =========================
       Parse Types
    ========================= */
    const types = Array.isArray(req.body.types)
      ? req.body.types.filter(t => ['annual', 'sick'].includes(t))
      : ['annual', 'sick'];

    if (!types.length) {
      return res.status(400).json({ message: 'Invalid reset types' });
    }

    /* =========================
       Payroll Locks (ONE TIME)
    ========================= */
    const payrollLocked = await PayrollRun.find({
      'period.year': targetYear,
      status: 'approved'
    }).select('user').lean();

    const lockedSet = new Set(
      payrollLocked.map(p => p.user.toString())
    );

    /* =========================
       Batch Processing
    ========================= */
    const BATCH_SIZE = 200;
    let page = 0;
    let processedUsers = 0;
    let skippedUsers = 0;

    while (true) {
      const users = await User.find({ isActive: true })
        .select('_id role branches')
        .skip(page * BATCH_SIZE)
        .limit(BATCH_SIZE)
        .session(session);

      if (!users.length) break;

      const userIds = users.map(u => u._id);

      /* =========================
         Load Existing Leave Years
      ========================= */
      const leaveYears = await UserLeaveYear.find({
        user: { $in: userIds },
        year: targetYear
      }).session(session);

      const leaveMap = new Map(
        leaveYears.map(l => [l.user.toString(), l])
      );

      /* =========================
         Process Each User
      ========================= */
      for (const user of users) {
        const userIdStr = user._id.toString();

        if (lockedSet.has(userIdStr)) {
          skippedUsers++;
          continue;
        }

        const prev = leaveMap.get(userIdStr);

        const yearDoc =
          prev ||
          new UserLeaveYear({
            user: user._id,
            year: targetYear,
            effectiveFrom: new Date(targetYear, 0, 1),
            effectiveTo: new Date(
              targetYear, 11, 31, 23, 59, 59, 999
            ),
            generatedFrom: source
          });

        /* =========================
           Effective Policy
        ========================= */
        const policy = await getEffectiveLeaveSettings({
          userId: user._id,
          role: user.role,
          branchId: user.branches?.[0],
         date: effectiveDate

        });

        /* =========================
           Annual Reset
        ========================= */
        if (types.includes('annual')) {
          const remainingAnnual = prev
  ? prev.annual.total - prev.annual.usedPaid
  : 0;

          // const remainingAnnual = prev
          //   ? prev.annual.total -
          //     (prev.annual.usedPaid + prev.annual.usedUnpaid)
          //   : 0;

          const carried = Math.min(
            Math.max(remainingAnnual, 0),
            policy.carryoverLimit
          );

          yearDoc.annual = {
            total: policy.annualDays + carried,
            usedPaid: 0,
            // usedUnpaid: 0
          };
        }

        /* =========================
           Sick Reset
        ========================= */
        if (types.includes('sick')) {
          yearDoc.sick = {
            total: policy.sickDays,
            usedPaid: 0
          };
        }

        yearDoc.lastCalculatedAt = effectiveDate;

yearDoc.policySnapshot = {
  scope: policy._scope || null,
  scopeId: policy._scopeId || null,
  annualDays: policy.annualDays,
  sickDays: policy.sickDays,
  carryoverLimit: policy.carryoverLimit,
  effectiveDate,
  source: 'YearlyReset'
};



        await yearDoc.save({ session });
        processedUsers++;
      }

      page++;
    }

    /* =========================
       Audit Log (ONE ENTRY)
    ========================= */
    await Log.create(
      [
        {
          userId: adminId,
          action: 'adminYearlyLeaveReset',
          status: 'success',
          metadata: {
            year: targetYear,
            types,
            source,
            forced,
            adminId,
            effectiveDate
          }
        }
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    return res.json({
      message:
        skippedUsers > 0
          ? 'Yearly leave reset completed with warnings'
          : 'Yearly leave reset completed successfully',
      year: targetYear,
      summary: {
        processedUsers,
        skippedUsers
      }
    });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();

    console.error('Yearly Reset Error:', err);
    return res.status(500).json({
      message:
      // err.message || 
      'Yearly reset failed'
    });
  }
};


/* ======================================================
   ✏️ MANUAL – Adjust Leave Balance (Year-based)
====================================================== */
exports.adjustLeaveBalance = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const adminId = req.user._id;
    // req.user.id || req.user.userId;
    const { userId } = req.params;
    const { year, type, operation, amount, reason } = req.body;

    if (!year || !type || !operation || amount == null || !reason) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const targetYear = Number(year);

    /* 🛑 Payroll Lock Guard */
    const payrollLocked = await PayrollRun.exists({
      user: userId,
      'period.year': targetYear,
      status: 'approved'
    });

    if (payrollLocked) {
      throw new Error(
        `Payroll approved for year ${targetYear}. Adjustment blocked.`
      );
    }

    const yearDoc = await UserLeaveYear.findOne({
      user: userId,
      year: targetYear
    }).session(session);

    if (!yearDoc) {
      throw new Error('Leave year record not found');
    }

    let before, after;

    if (type === 'annual') {
      before = yearDoc.annual.total;
    } else if (type === 'sick') {
      before = yearDoc.sick.total;
    } else {
      throw new Error('Invalid leave type');
    }

    after = before;
    if (operation === 'add') after += amount;
    if (operation === 'subtract') after = Math.max(0, after - amount);
    if (operation === 'set') after = amount;

    if (type === 'annual') {
      yearDoc.annual.total = after;
    } else {
      yearDoc.sick.total = after;
    }

    yearDoc.lastCalculatedAt = new Date();
    await yearDoc.save({ session });

    await Log.create([{
      userId,
      action: 'adminAdjustLeaveBalance',
      status: 'success',
      reason,
      metadata: {
        adminId,
        year: targetYear,
        type,
        operation,
        amount,
        before,
        after,
        note: 'Manual override – policy ignored'

      }
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.json({
      message: 'Leave balance adjusted successfully',
      year: targetYear,
      type,
      before,
      after
    });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(500).json({ message: 
     // err.message ||
       'Failed to adjust leave balance' });
  }
};

/* ======================================================
   👀 PREVIEW – Manual Adjustment
====================================================== */
exports.previewLeaveAdjustment = async (req, res) => {
  try {
    const { userId } = req.params;
    const { year, type, operation, amount } = req.body;

    if (!year || !type || !operation || amount == null) {
      return res.status(400).json({ message: 'Missing fields' });
    }

    const yearDoc = await UserLeaveYear.findOne({
      user: userId,
      year: Number(year)
    }).lean();

    if (!yearDoc) {
      return res.status(404).json({ message: 'Leave year not found' });
    }

    let before, after;

    if (type === 'annual') {
      before = yearDoc.annual.total;
    } else if (type === 'sick') {
      before = yearDoc.sick.total;
    } else {
      return res.status(400).json({ message: 'Invalid leave type' });
    }

    after = before;
    if (operation === 'add') after += amount;
    if (operation === 'subtract') after = Math.max(0, after - amount);
    if (operation === 'set') after = amount;

    return res.json({
      year: Number(year),
      type,
      before,
      after,
      impact: after - before
    });

  } catch (err) {
    return res.status(500).json({ message: 
      // err.message || 
      'Failed to preview leave adjustment'
     });
  }
};
