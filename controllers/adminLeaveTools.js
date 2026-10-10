

/* ============================================================
   controllers/leaveYearController.js
   إعادة بناء / إعادة حساب رصيد الإجازات السنوي بالكامل لموظف
   
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
  
   ============================================================ */

const mongoose               = require('mongoose');
const UserLeaveYear          = require('../models/UserLeaveYear');
const Leave                  = require('../models/leave.model');
const PayrollRun             = require('../models/PayrollRun');
const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const User   = require('../models/User');
const Branch = require('../models/Branch');
const { normalizeDay,resolveTimezone } = require('../helpers/normalizeDay');


exports.rebuildYearForUser = async (req, res) => {
  const { userId, year } = req.body;

  // if (!userId || !year) {
  //   return res.status(400).json({
  //     message: 'userId and year are required'
  //   });
  // }


  const targetYear = Number(year);
if (!mongoose.isValidObjectId(userId) || !Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100)
  return res.status(400).json({ message: 'Invalid userId or year' });


  const session = await mongoose.startSession();

  try {
    session.startTransaction();
    // const { userId, year } = req.body;

    // if (!userId || !year)
    //   return res.status(400).json({ message: 'userId and year are required' });


const user = await User.findOne({
  _id: userId,
  tenantId: req.tenantId
}).select('role branches workforceParticipation').lean();

if (!user) {
  return res.status(404).json({ message: 'User not found' });
}

if (user.workforceParticipation === 'VIEW_CONTROL') {
  return res.status(400).json({ message: 'This user does not participate in leave tracking' });
}

//     const branch = user?.branches?.[0]
//   ? await Branch.findById(user.branches[0]).select('timezone').lean()
//   : null;

// const tz = branch?.timezone || req.tenantTimezone;
const branchId = user.branches?.length === 1 ? user.branches[0] : null;

const branch = branchId
  ? await Branch.findOne({
      _id: branchId,
      tenantId: req.tenantId
    })
    .select('timezone')
    .lean()
  : null;

// const tz = resolveTimezone(branch, req.tenant);
const tz =
  user.branches?.length === 1
    ? resolveTimezone(branch, req.tenant)
    : req.tenantTimezone;
    // const targetYear = Number(year);


const yearStart = new Date(Date.UTC(targetYear, 0, 1));
// const yearEnd   = new Date(Date.UTC(targetYear, 11, 31));

const yearEnd = new Date(Date.UTC(
  targetYear,
  11,
  31,
  23,
  59,
  59,
  999
));

const nextYearStart = new Date(Date.UTC(targetYear + 1, 0, 1));





    const [payrollLocked, leaveSettings, leaves, summaries, prev] = await Promise.all([
      // ✅ tenantId موجود
      PayrollRun.exists({
        tenantId:      req.tenantId,
        user:          userId,
        'period.year': targetYear,
        status:        'approved',
      }),

      
      // ✅ tenantId ممرر لـ getEffectiveLeaveSettings
      getEffectiveLeaveSettings({
        tenantId: req.tenantId,
        userId,
        role: user.role,
        //branchId: user.branches?.[0],
        branchId: branchId,
       // date:     yearStart,
        date: normalizeDay(yearStart, tz),
        timezone: tz
      }),

      // ✅ tenantId موجود
      // Leave.find({
      //   tenantId:  req.tenantId,
      //   user:      userId,
      //   status:    'approved',
      //   startDate: { $lte: yearEnd },
      //   endDate:   { $gte: yearStart },
      // }).lean(),

      Leave.find({
  tenantId: req.tenantId,
  user: userId,
  status: 'approved',
  startDate: { $lt: nextYearStart },
  endDate: { $gte: yearStart },
}).lean(),

      // ✅ tenantId موجود
      DailyAttendanceSummary.find({
        tenantId: req.tenantId,
        user:     userId,
        //date:{ $gte: yearStart, $lte: yearEnd },
        date: { $gte: yearStart, $lt: nextYearStart }

      }).select('dayStatus').lean(),


       UserLeaveYear.findOne({
    tenantId: req.tenantId,
    user: userId,
    year: targetYear - 1
  }).lean()

    ]);

    if (payrollLocked)
      return res.status(400).json({ message: 'Cannot rebuild leave year. Payroll is approved for this year.' });

    // ✅ tenantId في الـ deleteOne
    await UserLeaveYear.deleteOne({ tenantId: req.tenantId, user: userId, year: targetYear }, { session });


//      prev = await UserLeaveYear.findOne({
//   tenantId: req.tenantId,
//   user: userId,
//   year: targetYear - 1
// }).lean();

const remainingAnnual = prev?.annual
  ? prev.annual.total - prev.annual.usedPaid
  : 0;

const carried = Math.min(
  Math.max(remainingAnnual, 0),
  leaveSettings.carryoverLimit
);


    // ✅ tenantId في الـ new UserLeaveYear
    const yearDoc = new UserLeaveYear({
      tenantId:         req.tenantId,
      user:             userId,
      year:             targetYear,
      annual:           
      // { total: leaveSettings.annualDays, usedPaid: 0 ,carriedOver: 0},
       {
  total: leaveSettings.annualDays + carried,
  usedPaid: 0,
  carriedOver: carried
},

      sick:             { total: leaveSettings.sickDays,   usedPaid: 0 },
      unpaid:           { absentDays: 0, unpaidLeaveDays: 0 },
      effectiveFrom:    yearStart,
      effectiveTo:      yearEnd,
      generatedFrom:    'admin',
      //lastCalculatedAt: new Date(),
     // lastCalculatedAt: normalizeDay(new Date(), tz),
      lastCalculatedAt: new Date(),
      policySnapshot: {
  scope: leaveSettings._scope || null,
  scopeId: leaveSettings._scopeId || null,
  annualDays: Number(leaveSettings.annualDays ?? 0),
  sickDays: Number(leaveSettings.sickDays ?? 0),
  carryoverLimit: Number(leaveSettings.carryoverLimit ?? 0),
  effectiveDate: yearStart,
  timezoneSnapshot: leaveSettings.timezoneSnapshot || null,
  source: 'YearlyReset',
},

    });

    for (const leave of leaves) {
      const paid = Number(leave.metadata?.paidDays || 0);
      switch (leave.leaveType) {
        case 'annual': yearDoc.annual.usedPaid += paid; break;
        case 'sick':   yearDoc.sick.usedPaid   += paid; break;
      }
    }

    for (const day of summaries) {
      switch (day.dayStatus) {
        case 'absent':       yearDoc.unpaid.absentDays      += 1; break;
        case 'leave_unpaid': yearDoc.unpaid.unpaidLeaveDays += 1; break;
      }
    }

    await yearDoc.save({ session });
    await session.commitTransaction();
    // session.endSession();

    return res.json({ message: 'UserLeaveYear rebuilt successfully', year: yearDoc });
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    console.error('rebuildYearForUser error:', err);
    return res.status(500).json({ message: 'Failed to rebuild leave year' });
 } finally {
  if (session.inTransaction()) {
    await session.abortTransaction();
  }

  await session.endSession();
}
};