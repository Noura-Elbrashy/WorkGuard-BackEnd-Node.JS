// const mongoose = require('mongoose');

// const UserLeaveYear = require('../models/UserLeaveYear');
// const Leave = require('../models/leave.model');
// const PayrollRun = require('../models/PayrollRun');
// const getEffectiveLeaveSettings =
//   require('../helpers/getEffectiveLeaveSettings');

// const DailyAttendanceSummary =
//   require('../models/DailyAttendanceSummary');

// /**
//  * 🔄 Rebuild User Leave Year (Professional)
//  *
//  * - يحترم effectiveFrom / effectiveTo
//  * - يعتمد على LeaveSetting
//  * - يمنع التعديل لو Payroll مقفول
//  * - Safe لإعادة التشغيل
//  */
// exports.rebuildYearForUser = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { userId, year } = req.body;

//     if (!userId || !year) {
//       return res.status(400).json({
//         message: 'userId and year are required'
//       });
//     }

//     const targetYear = Number(year);
//     const yearStart = new Date(targetYear, 0, 1);
//     const yearEnd   = new Date(targetYear, 11, 31, 23, 59, 59, 999);

//     /* ===============================
//        🛑 Payroll Lock Guard
//     =============================== */
//     const payrollLocked = await PayrollRun.exists({
//       user: userId,
//       'period.year': targetYear,
//       status: 'approved'
//     });

//     if (payrollLocked) {
//       return res.status(400).json({
//         message:
//           'Cannot rebuild leave year. Payroll is approved for this year.'
//       });
//     }

//     /* ===============================
//        📜 Effective Leave Settings
//     =============================== */
//     const leaveSettings = await getEffectiveLeaveSettings({
//       userId,
//       date: yearStart
//     });

//     /* ===============================
//        🧹 Remove old year safely
//     =============================== */
//     await UserLeaveYear.deleteOne(
//       { user: userId, year: targetYear },
//       { session }
//     );

//     /* ===============================
//        📥 Approved Leaves (داخل السنة)
//     =============================== */
//     const leaves = await Leave.find({
//       user: userId,
//       status: 'approved',
//       startDate: { $lte: yearEnd },
//       endDate: { $gte: yearStart }
//     }).lean();

//     /* ===============================
//        🧱 Build fresh year snapshot
//     =============================== */
//     const yearDoc = new UserLeaveYear({
//       user: userId,
//       year: targetYear,

//       annual: {
//         total: leaveSettings.annualDays,
//         usedPaid: 0,
//         // usedUnpaid: 0
//       },

//       sick: {
//         total: leaveSettings.sickDays,
//         usedPaid: 0
//       },

//       unpaid: {
//         absentDays: 0,
//         unpaidLeaveDays: 0
//       },

//       effectiveFrom: yearStart,
//       effectiveTo: yearEnd,
//       generatedFrom: 'admin',
//       lastCalculatedAt: new Date()
//     });

//     /* ===============================
//        🧮 Aggregate usage
//     =============================== */
//     for (const leave of leaves) {
//       const paid = Number(leave.metadata?.paidDays || 0);
//       const unpaid = Number(leave.metadata?.unpaidDays || 0);

//       switch (leave.leaveType) {
//         case 'annual':
//   yearDoc.annual.usedPaid += paid;
//   break;

//         case 'sick':
//           yearDoc.sick.usedPaid += paid;
//           break;

//       //   case 'unpaid':
//       //     yearDoc.unpaid.unpaidLeaveDays += unpaid;
//       //     break;


//        }
//     }

// const summaries = await DailyAttendanceSummary.find({
//   user: userId,
//   date: { $gte: yearStart, $lte: yearEnd }
// }).lean();

// for (const day of summaries) {
//   switch (day.dayStatus) {
//     case 'absent':
//       yearDoc.unpaid.absentDays += 1;
//       break;

//     case 'leave_unpaid':
//       yearDoc.unpaid.unpaidLeaveDays += 1;
//       break;
//   }
// }


//     await yearDoc.save({ session });

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: 'UserLeaveYear rebuilt successfully',
//       year: yearDoc
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     console.error('rebuildYearForUser error:', err);
//     return res.status(500).json({
//       message:
//       // err.message ||
//        'Failed to rebuild leave year'
//     });
//   }
// };



// //============================تحسين اداء ===========================
// const mongoose = require('mongoose');

// const UserLeaveYear          = require('../models/UserLeaveYear');
// const Leave                  = require('../models/leave.model');
// const PayrollRun             = require('../models/PayrollRun');
// const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

// /**
//  * 🔄 Rebuild User Leave Year (Professional)
//  *
//  * - يحترم effectiveFrom / effectiveTo
//  * - يعتمد على LeaveSetting
//  * - يمنع التعديل لو Payroll مقفول
//  * - Safe لإعادة التشغيل
//  */
// exports.rebuildYearForUser = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const { userId, year } = req.body;

//     if (!userId || !year)
//       return res.status(400).json({ message: 'userId and year are required' });

//     const targetYear = Number(year);
//     const yearStart  = new Date(targetYear, 0, 1);
//     const yearEnd    = new Date(targetYear, 11, 31, 23, 59, 59, 999);

//     /* ── Payroll Lock + LeaveSettings + Leaves + Summaries — parallel ── */
//     // ✅ FIX: كل الـ queries في نفس الوقت بدل sequential
//     const [payrollLocked, leaveSettings, leaves, summaries] = await Promise.all([
//       PayrollRun.exists({
//         tenantId: req.tenantId,
//         user: userId,
//         'period.year': targetYear,
//         status: 'approved'
//       }),

//       getEffectiveLeaveSettings({ userId, date: yearStart }),

//       Leave.find({
//         tenantId: req.tenantId,
//         user:      userId,
//         status:    'approved',
//         startDate: { $lte: yearEnd },
//         endDate:   { $gte: yearStart }
//       }).lean(),

//       DailyAttendanceSummary.find({
//         tenantId: req.tenantId,
//         user: userId,
//         date: { $gte: yearStart, $lte: yearEnd }
//       }).select('dayStatus').lean()   // ✅ select فقط اللي محتاجه
//     ]);

//     /* ── Payroll Lock Guard ── */
//     if (payrollLocked) {
//       return res.status(400).json({
//         message: 'Cannot rebuild leave year. Payroll is approved for this year.'
//       });
//     }

//     /* ── Remove old year ── */
//     await UserLeaveYear.deleteOne({tenantId: req.tenantId, user: userId, year: targetYear }, { session });

//     /* ── Build fresh year snapshot ── */
//     const yearDoc = new UserLeaveYear({
//       tenantId: req.tenantId,
//       user:         userId,
//       year:         targetYear,
//       annual:       { total: leaveSettings.annualDays, usedPaid: 0 },
//       sick:         { total: leaveSettings.sickDays,   usedPaid: 0 },
//       unpaid:       { absentDays: 0, unpaidLeaveDays: 0 },
//       effectiveFrom:    yearStart,
//       effectiveTo:      yearEnd,
//       generatedFrom:    'admin',
//       lastCalculatedAt: new Date()
//     });

//     /* ── Aggregate leave usage ── */
//     for (const leave of leaves) {
//       const paid = Number(leave.metadata?.paidDays || 0);

//       switch (leave.leaveType) {
//         case 'annual': yearDoc.annual.usedPaid += paid; break;
//         case 'sick':   yearDoc.sick.usedPaid   += paid; break;
//       }
//     }

//     /* ── Aggregate attendance summaries ── */
//     for (const day of summaries) {
//       switch (day.dayStatus) {
//         case 'absent':       yearDoc.unpaid.absentDays      += 1; break;
//         case 'leave_unpaid': yearDoc.unpaid.unpaidLeaveDays += 1; break;
//       }
//     }

//     await yearDoc.save({ session });

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: 'UserLeaveYear rebuilt successfully',
//       year:    yearDoc
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error('rebuildYearForUser error:', err);
//     return res.status(500).json({ message: 'Failed to rebuild leave year' });
//   }
// };

//-----------------------------------------------------------

/* ============================================================
   controllers/leaveYearController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const UserLeaveYear          = require('../models/UserLeaveYear');
const Leave                  = require('../models/leave.model');
const PayrollRun             = require('../models/PayrollRun');
const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');

exports.rebuildYearForUser = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { userId, year } = req.body;

    if (!userId || !year)
      return res.status(400).json({ message: 'userId and year are required' });

    const targetYear = Number(year);
    const yearStart  = new Date(targetYear, 0,  1,  0,  0,  0,   0);
    const yearEnd    = new Date(targetYear, 11, 31, 23, 59, 59, 999);

    const [payrollLocked, leaveSettings, leaves, summaries] = await Promise.all([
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
        date:     yearStart,
      }),

      // ✅ tenantId موجود
      Leave.find({
        tenantId:  req.tenantId,
        user:      userId,
        status:    'approved',
        startDate: { $lte: yearEnd },
        endDate:   { $gte: yearStart },
      }).lean(),

      // ✅ tenantId موجود
      DailyAttendanceSummary.find({
        tenantId: req.tenantId,
        user:     userId,
        date:     { $gte: yearStart, $lte: yearEnd },
      }).select('dayStatus').lean(),
    ]);

    if (payrollLocked)
      return res.status(400).json({ message: 'Cannot rebuild leave year. Payroll is approved for this year.' });

    // ✅ tenantId في الـ deleteOne
    await UserLeaveYear.deleteOne({ tenantId: req.tenantId, user: userId, year: targetYear }, { session });

    // ✅ tenantId في الـ new UserLeaveYear
    const yearDoc = new UserLeaveYear({
      tenantId:         req.tenantId,
      user:             userId,
      year:             targetYear,
      annual:           { total: leaveSettings.annualDays, usedPaid: 0 },
      sick:             { total: leaveSettings.sickDays,   usedPaid: 0 },
      unpaid:           { absentDays: 0, unpaidLeaveDays: 0 },
      effectiveFrom:    yearStart,
      effectiveTo:      yearEnd,
      generatedFrom:    'admin',
      lastCalculatedAt: new Date(),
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
    session.endSession();

    return res.json({ message: 'UserLeaveYear rebuilt successfully', year: yearDoc });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error('rebuildYearForUser error:', err);
    return res.status(500).json({ message: 'Failed to rebuild leave year' });
  }
};