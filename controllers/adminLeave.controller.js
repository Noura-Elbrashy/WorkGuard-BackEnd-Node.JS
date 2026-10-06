
// const mongoose = require('mongoose');
// const User = require('../models/User');
// const UserLeaveYear = require('../models/UserLeaveYear');
// const PayrollRun = require('../models/PayrollRun');
// const Log = require('../models/Log');
// const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');

// const calculateYearlyAnnualReset =
//   require('../helpers/calculateYearlyAnnualReset');
// const calculateYearlySickReset =
//   require('../helpers/calculateYearlySickReset');

// /* ======================================================
//    👀 PREVIEW – Yearly Leave Reset (Unified + Paginated)
// ====================================================== */


// exports.previewYearlyLeaveResetUnified = async (req, res) => {
  
//   try {
//     const targetYear =
//       Number(req.query.year) || new Date().getFullYear() + 1;

// const effectiveDate = new Date();


//     const page = Math.max(+req.query.page || 1, 1);
//     const limit = Math.min(+req.query.limit || 20, 100);
//     const skip = (page - 1) * limit;

//     const statusFilter = req.query.status || null;
//     const search = req.query.search || '';
//     const branchId = req.query.branchId || null;

//     /* ================= Reset Status ================= */
//     const lastResetLog = await Log.findOne({
//       action: 'adminYearlyLeaveReset',
//       'metadata.year': targetYear
//     }).sort({ createdAt: -1 }).lean();

//     const yearResetStatus = lastResetLog
//       ? { isReset: true, resetAt: lastResetLog.createdAt }
//       : { isReset: false };

//     /* ================= Payroll Locks ================= */
//     const payrollLocked = await PayrollRun.find({
//       'period.year': targetYear,
//       status: 'approved'
//     }).select('user').lean();

//     const lockedSet = new Set(
//       payrollLocked.map(p => p.user.toString())
//     );

//     /* ================= Users Query ================= */
//     const userQuery = { isActive: true };

//     if (branchId) userQuery.branches = branchId;

//     if (search) {
//       userQuery.$or = [
//         { name: { $regex: search, $options: 'i' } },
//         { email: { $regex: search, $options: 'i' } }
//       ];
//     }

//     if (statusFilter === 'SKIPPED') {
//       userQuery._id = { $in: [...lockedSet] };
//     }

//     if (statusFilter === 'READY') {
//       userQuery._id = { $nin: [...lockedSet] };
//     }

//     const [users, total] = await Promise.all([
//       User.find(userQuery)
//         .select('_id name email role branches')
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       User.countDocuments(userQuery)
//     ]);

//     const userIds = users.map(u => u._id);

//     /* ================= Leave Years ================= */
//     const leaveYears = await UserLeaveYear.find({
//       user: { $in: userIds },
//       year: targetYear
//     }).lean();

//     const leaveMap = new Map(
//       leaveYears.map(l => [l.user.toString(), l])
//     );

//     /* ================= Build Preview ================= */
//     let ready = 0;
//     let skipped = 0;

//     const data = [];

//     for (const user of users) {
//       const isLocked = lockedSet.has(user._id.toString());
//       isLocked ? skipped++ : ready++;

//       const leave = leaveMap.get(user._id.toString());

//       const policy = await getEffectiveLeaveSettings({
//         userId: user._id,
//         role: user.role,
//         branchId: user.branches?.[0],
//         date: effectiveDate

//       });

//       let annualBefore = null;
//       let annualAfter = null;
//       let sickBefore = null;
//       let sickAfter = null;

//       if (leave) {
//         annualBefore =
//   leave.annual.total -
//   leave.annual.usedPaid;

//         // annualBefore =
//         //   leave.annual.total -
//         //   (leave.annual.usedPaid + leave.annual.usedUnpaid);

//         annualAfter =
//           policy.annualDays +
//           Math.min(annualBefore, policy.carryoverLimit);

//         sickBefore =
//           leave.sick.total - leave.sick.usedPaid;

//         sickAfter = policy.sickDays;
//       }

//       data.push({
//         userId: user._id,
//         name: user.name,
//         email: user.email,
//         status: isLocked ? 'SKIPPED' : 'READY',
//         policy: {
//           annualDays: policy.annualDays,
//           sickDays: policy.sickDays,
//           carryoverLimit: policy.carryoverLimit
//         },
//         annual: leave
//           ? { before: annualBefore, after: annualAfter }
//           : null,
//         sick: leave
//           ? { before: sickBefore, after: sickAfter }
//           : null
//       });
//     }

//     return res.json({
//       year: targetYear,
//       yearResetStatus,
//       stats: { total, ready, skipped },
//       pagination: {
//         page,
//         limit,
//         total,
//         pages: Math.ceil(total / limit)
//       },
//       data
//     });

//   } catch (err) {
//     console.error('Preview Yearly Reset Error:', err);
//     return res.status(500).json({
//       message: 
//       //err.message ||
//        'Failed to preview yearly leave reset'
//     });
//   }
// };







// /* ======================================================
//    ▶ RUN – Yearly Leave Reset (Unified / Safe)
// ====================================================== */

// exports.runYearlyLeaveResetUnified = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     /* =========================
//        Target Year & Meta
//     ========================= */
//     const targetYear =
//       Number(req.body.year) || new Date().getFullYear() + 1;
// const effectiveDate = new Date();

//     const adminId = req.user?._id || null;
//     const source = adminId ? 'admin' : 'system';
//     const forced = Boolean(req.body.force);

//     /* =========================
//        Prevent Duplicate Reset
//     ========================= */
//     const alreadyReset = await Log.exists({
//       action: 'adminYearlyLeaveReset',
//       'metadata.year': targetYear
//     });

//     if (alreadyReset && !forced) {
//       return res.status(409).json({
//         message: 'Year already reset',
//         code: 'YEAR_ALREADY_RESET'
//       });
//     }

//     /* =========================
//        Parse Types
//     ========================= */
//     const types = Array.isArray(req.body.types)
//       ? req.body.types.filter(t => ['annual', 'sick'].includes(t))
//       : ['annual', 'sick'];

//     if (!types.length) {
//       return res.status(400).json({ message: 'Invalid reset types' });
//     }

//     /* =========================
//        Payroll Locks (ONE TIME)
//     ========================= */
//     const payrollLocked = await PayrollRun.find({
//       'period.year': targetYear,
//       status: 'approved'
//     }).select('user').lean();

//     const lockedSet = new Set(
//       payrollLocked.map(p => p.user.toString())
//     );

//     /* =========================
//        Batch Processing
//     ========================= */
//     const BATCH_SIZE = 200;
//     let page = 0;
//     let processedUsers = 0;
//     let skippedUsers = 0;

//     while (true) {
//       const users = await User.find({ isActive: true })
//         .select('_id role branches')
//         .skip(page * BATCH_SIZE)
//         .limit(BATCH_SIZE)
//         .session(session);

//       if (!users.length) break;

//       const userIds = users.map(u => u._id);

//       /* =========================
//          Load Existing Leave Years
//       ========================= */
//       const leaveYears = await UserLeaveYear.find({
//         user: { $in: userIds },
//         year: targetYear
//       }).session(session);

//       const leaveMap = new Map(
//         leaveYears.map(l => [l.user.toString(), l])
//       );

//       /* =========================
//          Process Each User
//       ========================= */
//       for (const user of users) {
//         const userIdStr = user._id.toString();

//         if (lockedSet.has(userIdStr)) {
//           skippedUsers++;
//           continue;
//         }

//         const prev = leaveMap.get(userIdStr);

//         const yearDoc =
//           prev ||
//           new UserLeaveYear({
//             user: user._id,
//             year: targetYear,
//             effectiveFrom: new Date(targetYear, 0, 1),
//             effectiveTo: new Date(
//               targetYear, 11, 31, 23, 59, 59, 999
//             ),
//             generatedFrom: source
//           });

//         /* =========================
//            Effective Policy
//         ========================= */
//         const policy = await getEffectiveLeaveSettings({
//           userId: user._id,
//           role: user.role,
//           branchId: user.branches?.[0],
//          date: effectiveDate

//         });

//         /* =========================
//            Annual Reset
//         ========================= */
//         if (types.includes('annual')) {
//           const remainingAnnual = prev
//   ? prev.annual.total - prev.annual.usedPaid
//   : 0;

//           // const remainingAnnual = prev
//           //   ? prev.annual.total -
//           //     (prev.annual.usedPaid + prev.annual.usedUnpaid)
//           //   : 0;

//           const carried = Math.min(
//             Math.max(remainingAnnual, 0),
//             policy.carryoverLimit
//           );

//           yearDoc.annual = {
//             total: policy.annualDays + carried,
//             usedPaid: 0,
//             // usedUnpaid: 0
//           };
//         }

//         /* =========================
//            Sick Reset
//         ========================= */
//         if (types.includes('sick')) {
//           yearDoc.sick = {
//             total: policy.sickDays,
//             usedPaid: 0
//           };
//         }

//         yearDoc.lastCalculatedAt = effectiveDate;

// yearDoc.policySnapshot = {
//   scope: policy._scope || null,
//   scopeId: policy._scopeId || null,
//   annualDays: policy.annualDays,
//   sickDays: policy.sickDays,
//   carryoverLimit: policy.carryoverLimit,
//   effectiveDate,
//   source: 'YearlyReset'
// };



//         await yearDoc.save({ session });
//         processedUsers++;
//       }

//       page++;
//     }

//     /* =========================
//        Audit Log (ONE ENTRY)
//     ========================= */
//     await Log.create(
//       [
//         {
//           userId: adminId,
//           action: 'adminYearlyLeaveReset',
//           status: 'success',
//           metadata: {
//             year: targetYear,
//             types,
//             source,
//             forced,
//             adminId,
//             effectiveDate
//           }
//         }
//       ],
//       { session }
//     );

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message:
//         skippedUsers > 0
//           ? 'Yearly leave reset completed with warnings'
//           : 'Yearly leave reset completed successfully',
//       year: targetYear,
//       summary: {
//         processedUsers,
//         skippedUsers
//       }
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     console.error('Yearly Reset Error:', err);
//     return res.status(500).json({
//       message:
//       // err.message || 
//       'Yearly reset failed'
//     });
//   }
// };


// /* ======================================================
//    ✏️ MANUAL – Adjust Leave Balance (Year-based)
// ====================================================== */
// exports.adjustLeaveBalance = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const adminId = req.user._id;
//     // req.user.id || req.user.userId;
//     const { userId } = req.params;
//     const { year, type, operation, amount, reason } = req.body;

//     if (!year || !type || !operation || amount == null || !reason) {
//       return res.status(400).json({ message: 'Missing required fields' });
//     }

//     const targetYear = Number(year);

//     /* 🛑 Payroll Lock Guard */
//     const payrollLocked = await PayrollRun.exists({
//       user: userId,
//       'period.year': targetYear,
//       status: 'approved'
//     });

//     if (payrollLocked) {
//       throw new Error(
//         `Payroll approved for year ${targetYear}. Adjustment blocked.`
//       );
//     }

//     const yearDoc = await UserLeaveYear.findOne({
//       user: userId,
//       year: targetYear
//     }).session(session);

//     if (!yearDoc) {
//       throw new Error('Leave year record not found');
//     }

//     let before, after;

//     if (type === 'annual') {
//       before = yearDoc.annual.total;
//     } else if (type === 'sick') {
//       before = yearDoc.sick.total;
//     } else {
//       throw new Error('Invalid leave type');
//     }

//     after = before;
//     if (operation === 'add') after += amount;
//     if (operation === 'subtract') after = Math.max(0, after - amount);
//     if (operation === 'set') after = amount;

//     if (type === 'annual') {
//       yearDoc.annual.total = after;
//     } else {
//       yearDoc.sick.total = after;
//     }

//     yearDoc.lastCalculatedAt = new Date();
//     await yearDoc.save({ session });

//     await Log.create([{
//       userId,
//       action: 'adminAdjustLeaveBalance',
//       status: 'success',
//       reason,
//       metadata: {
//         adminId,
//         year: targetYear,
//         type,
//         operation,
//         amount,
//         before,
//         after,
//         note: 'Manual override – policy ignored'

//       }
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: 'Leave balance adjusted successfully',
//       year: targetYear,
//       type,
//       before,
//       after
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(500).json({ message: 
//      // err.message ||
//        'Failed to adjust leave balance' });
//   }
// };

// /* ======================================================
//    👀 PREVIEW – Manual Adjustment
// ====================================================== */
// exports.previewLeaveAdjustment = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, type, operation, amount } = req.body;

//     if (!year || !type || !operation || amount == null) {
//       return res.status(400).json({ message: 'Missing fields' });
//     }

//     const yearDoc = await UserLeaveYear.findOne({
//       user: userId,
//       year: Number(year)
//     }).lean();

//     if (!yearDoc) {
//       return res.status(404).json({ message: 'Leave year not found' });
//     }

//     let before, after;

//     if (type === 'annual') {
//       before = yearDoc.annual.total;
//     } else if (type === 'sick') {
//       before = yearDoc.sick.total;
//     } else {
//       return res.status(400).json({ message: 'Invalid leave type' });
//     }

//     after = before;
//     if (operation === 'add') after += amount;
//     if (operation === 'subtract') after = Math.max(0, after - amount);
//     if (operation === 'set') after = amount;

//     return res.json({
//       year: Number(year),
//       type,
//       before,
//       after,
//       impact: after - before
//     });

//   } catch (err) {
//     return res.status(500).json({ message: 
//       // err.message || 
//       'Failed to preview leave adjustment'
//      });
//   }
// };


//==================== تحسن اداء ============================


// const mongoose = require('mongoose');
// const User = require('../models/User');
// const UserLeaveYear = require('../models/UserLeaveYear');
// const PayrollRun = require('../models/PayrollRun');
// const Log = require('../models/Log');
// const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');

// const calculateYearlyAnnualReset =
//   require('../helpers/calculateYearlyAnnualReset');
// const calculateYearlySickReset =
//   require('../helpers/calculateYearlySickReset');

// /* ======================================================
//    👀 PREVIEW – Yearly Leave Reset (Unified + Paginated)
// ====================================================== */

// exports.previewYearlyLeaveResetUnified = async (req, res) => {
//   try {
//     const targetYear  = Number(req.query.year) || new Date().getFullYear() + 1;
//     const effectiveDate = new Date();

//     const page  = Math.max(+req.query.page  || 1,  1);
//     const limit = Math.min(+req.query.limit || 20, 100);
//     const skip  = (page - 1) * limit;

//     const statusFilter = req.query.status  || null;
//     const search       = req.query.search  || '';
//     const branchId     = req.query.branchId || null;

//     /* ── Reset Status + Payroll Locks — parallel ── */
//     const [lastResetLog, payrollLocked] = await Promise.all([
//       Log.findOne({
//         action: 'adminYearlyLeaveReset',
//         'metadata.year': targetYear
//       }).sort({ createdAt: -1 }).lean(),

//       PayrollRun.find({
//         'period.year': targetYear,
//         status: 'approved'
//       }).select('user').lean()
//     ]);

//     const yearResetStatus = lastResetLog
//       ? { isReset: true, resetAt: lastResetLog.createdAt }
//       : { isReset: false };

//     const lockedSet = new Set(payrollLocked.map(p => p.user.toString()));

//     /* ── Users Query ── */
//     const userQuery = { isActive: true };
//     if (branchId) userQuery.branches = branchId;
//     if (search) {
//       userQuery.$or = [
//         { name:  { $regex: search, $options: 'i' } },
//         { email: { $regex: search, $options: 'i' } }
//       ];
//     }
//     if (statusFilter === 'SKIPPED') userQuery._id = { $in:  [...lockedSet] };
//     if (statusFilter === 'READY')   userQuery._id = { $nin: [...lockedSet] };

//     /* ── Users + total — parallel ── */
//     const [users, total] = await Promise.all([
//       User.find(userQuery)
//         .select('_id name email role branches')
//         .skip(skip).limit(limit).lean(),
//       User.countDocuments(userQuery)
//     ]);

//     const userIds = users.map(u => u._id);

//     /* ── LeaveYears + Policies — parallel ── */
//     // ✅ FIX: getEffectiveLeaveSettings لكل الـ users في نفس الوقت
//     // بدل sequential await داخل الـ for loop
//     const [leaveYears, policies] = await Promise.all([
//       UserLeaveYear.find({ user: { $in: userIds }, year: targetYear }).lean(),
//       Promise.all(users.map(u => getEffectiveLeaveSettings({
//         userId:   u._id,
//         role:     u.role,
//         branchId: u.branches?.[0],
//         date:     effectiveDate
//       })))
//     ]);

//     const leaveMap  = new Map(leaveYears.map(l => [l.user.toString(), l]));
//     const policyMap = new Map(users.map((u, i) => [u._id.toString(), policies[i]]));

//     /* ── Build Preview ── */
//     let ready = 0, skipped = 0;
//     const data = [];

//     for (const user of users) {
//       const isLocked = lockedSet.has(user._id.toString());
//       isLocked ? skipped++ : ready++;

//       const leave  = leaveMap.get(user._id.toString());
//       const policy = policyMap.get(user._id.toString());

//       let annualBefore = null, annualAfter = null;
//       let sickBefore   = null, sickAfter   = null;

//       if (leave) {
//         annualBefore = leave.annual.total - leave.annual.usedPaid;
//         annualAfter  = policy.annualDays + Math.min(annualBefore, policy.carryoverLimit);
//         sickBefore   = leave.sick.total - leave.sick.usedPaid;
//         sickAfter    = policy.sickDays;
//       }

//       data.push({
//         userId: user._id,
//         name:   user.name,
//         email:  user.email,
//         status: isLocked ? 'SKIPPED' : 'READY',
//         policy: {
//           annualDays:     policy.annualDays,
//           sickDays:       policy.sickDays,
//           carryoverLimit: policy.carryoverLimit
//         },
//         annual: leave ? { before: annualBefore, after: annualAfter } : null,
//         sick:   leave ? { before: sickBefore,   after: sickAfter   } : null
//       });
//     }

//     return res.json({
//       year: targetYear,
//       yearResetStatus,
//       stats:      { total, ready, skipped },
//       pagination: { page, limit, total, pages: Math.ceil(total / limit) },
//       data
//     });

//   } catch (err) {
//     console.error('Preview Yearly Reset Error:', err);
//     return res.status(500).json({ message: 'Failed to preview yearly leave reset' });
//   }
// };


// /* ======================================================
//    ▶ RUN – Yearly Leave Reset (Unified / Safe)
// ====================================================== */

// exports.runYearlyLeaveResetUnified = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const targetYear    = Number(req.body.year) || new Date().getFullYear() + 1;
//     const effectiveDate = new Date();
//     const adminId       = req.user?._id || null;
//     const source        = adminId ? 'admin' : 'system';
//     const forced        = Boolean(req.body.force);

//     /* ── Prevent Duplicate Reset ── */
//     const alreadyReset = await Log.exists({
//       action: 'adminYearlyLeaveReset',
//       'metadata.year': targetYear
//     });

//     if (alreadyReset && !forced) {
//       return res.status(409).json({
//         message: 'Year already reset',
//         code: 'YEAR_ALREADY_RESET'
//       });
//     }

//     /* ── Parse Types ── */
//     const types = Array.isArray(req.body.types)
//       ? req.body.types.filter(t => ['annual', 'sick'].includes(t))
//       : ['annual', 'sick'];

//     if (!types.length)
//       return res.status(400).json({ message: 'Invalid reset types' });

//     /* ── Payroll Locks (ONE TIME) ── */
//     const payrollLocked = await PayrollRun.find({
//       'period.year': targetYear,
//       status: 'approved'
//     }).select('user').lean();

//     const lockedSet = new Set(payrollLocked.map(p => p.user.toString()));

//     /* ── Batch Processing ── */
//     const BATCH_SIZE   = 200;
//     let batchPage      = 0;
//     let processedUsers = 0;
//     let skippedUsers   = 0;

//     while (true) {
//       // ✅ .lean() — أخف في الـ memory داخل الـ transaction
//       const users = await User.find({ isActive: true })
//         .select('_id role branches')
//         .skip(batchPage * BATCH_SIZE)
//         .limit(BATCH_SIZE)
//         .lean();

//       if (!users.length) break;

//       const userIds = users.map(u => u._id);

//       /* ── Load LeaveYears + Policies — parallel ── */
//       // ✅ FIX CRITICAL: getEffectiveLeaveSettings لكل الـ batch في نفس الوقت
//       // بدل sequential await داخل for loop (كان 200 DB calls متتابعة)
//       const [leaveYears, policies] = await Promise.all([
//         UserLeaveYear.find({ user: { $in: userIds }, year: targetYear })
//           .session(session),
//         Promise.all(users.map(u => getEffectiveLeaveSettings({
//           userId:   u._id,
//           role:     u.role,
//           branchId: u.branches?.[0],
//           date:     effectiveDate
//         })))
//       ]);

//       const leaveMap  = new Map(leaveYears.map(l => [l.user.toString(), l]));
//       const policyMap = new Map(users.map((u, i) => [u._id.toString(), policies[i]]));

//       /* ── Process Each User — build docs list ── */
//       const docsToSave = [];

//       for (const user of users) {
//         const userIdStr = user._id.toString();

//         if (lockedSet.has(userIdStr)) {
//           skippedUsers++;
//           continue;
//         }

//         const prev   = leaveMap.get(userIdStr);
//         const policy = policyMap.get(userIdStr);

//         const yearDoc = prev || new UserLeaveYear({
//           user:          user._id,
//           year:          targetYear,
//           effectiveFrom: new Date(targetYear, 0, 1),
//           effectiveTo:   new Date(targetYear, 11, 31, 23, 59, 59, 999),
//           generatedFrom: source
//         });

//         /* ── Annual Reset ── */
//         if (types.includes('annual')) {
//           const remainingAnnual = prev
//             ? prev.annual.total - prev.annual.usedPaid
//             : 0;

//           const carried = Math.min(Math.max(remainingAnnual, 0), policy.carryoverLimit);

//           yearDoc.annual = {
//             total:    policy.annualDays + carried,
//             usedPaid: 0
//           };
//         }

//         /* ── Sick Reset ── */
//         if (types.includes('sick')) {
//           yearDoc.sick = {
//             total:    policy.sickDays,
//             usedPaid: 0
//           };
//         }

//         yearDoc.lastCalculatedAt = effectiveDate;
//         yearDoc.policySnapshot   = {
//           scope:         policy._scope  || null,
//           scopeId:       policy._scopeId || null,
//           annualDays:    policy.annualDays,
//           sickDays:      policy.sickDays,
//           carryoverLimit: policy.carryoverLimit,
//           effectiveDate,
//           source: 'YearlyReset'
//         };

//         docsToSave.push(yearDoc);
//         processedUsers++;
//       }

//       // ✅ FIX MEDIUM: bulkSave بدل save() واحدة واحدة داخل loop
//       // بـ 200 موظف كان 200 sequential saves — دلوقتي batch واحدة
//       await Promise.all(docsToSave.map(doc => doc.save({ session })));

//       batchPage++;
//     }

//     /* ── Audit Log ── */
//     await Log.create(
//       [{
//         userId: adminId,
//         action: 'adminYearlyLeaveReset',
//         status: 'success',
//         metadata: { year: targetYear, types, source, forced, adminId, effectiveDate }
//       }],
//       { session }
//     );

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: skippedUsers > 0
//         ? 'Yearly leave reset completed with warnings'
//         : 'Yearly leave reset completed successfully',
//       year:    targetYear,
//       summary: { processedUsers, skippedUsers }
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error('Yearly Reset Error:', err);
//     return res.status(500).json({ message: 'Yearly reset failed' });
//   }
// };


// /* ======================================================
//    ✏️ MANUAL – Adjust Leave Balance (Year-based)
// ====================================================== */
// exports.adjustLeaveBalance = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const adminId = req.user._id;
//     const { userId } = req.params;
//     const { year, type, operation, amount, reason } = req.body;

//     if (!year || !type || !operation || amount == null || !reason)
//       return res.status(400).json({ message: 'Missing required fields' });

//     const targetYear = Number(year);

//     /* ── Payroll Lock Guard + LeaveYear — parallel ── */
//     // ✅ FIX: بدل sequential — جيبهم مع بعض
//     const [payrollLocked, yearDoc] = await Promise.all([
//       PayrollRun.exists({
//         user: userId,
//         'period.year': targetYear,
//         status: 'approved'
//       }),
//       UserLeaveYear.findOne({ user: userId, year: targetYear }).session(session)
//     ]);

//     if (payrollLocked)
//       throw new Error(`Payroll approved for year ${targetYear}. Adjustment blocked.`);

//     if (!yearDoc)
//       throw new Error('Leave year record not found');

//     let before, after;

//     if (type === 'annual')      before = yearDoc.annual.total;
//     else if (type === 'sick')   before = yearDoc.sick.total;
//     else throw new Error('Invalid leave type');

//     after = before;
//     if (operation === 'add')      after += amount;
//     if (operation === 'subtract') after = Math.max(0, after - amount);
//     if (operation === 'set')      after = amount;

//     if (type === 'annual') yearDoc.annual.total = after;
//     else                   yearDoc.sick.total   = after;

//     yearDoc.lastCalculatedAt = new Date();

//     await Promise.all([
//       yearDoc.save({ session }),
//       Log.create([{
//         userId,
//         action: 'adminAdjustLeaveBalance',
//         status: 'success',
//         reason,
//         metadata: {
//           adminId, year: targetYear, type, operation,
//           amount, before, after,
//           note: 'Manual override – policy ignored'
//         }
//       }], { session })
//     ]);

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: 'Leave balance adjusted successfully',
//       year: targetYear, type, before, after
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(500).json({ message: 'Failed to adjust leave balance' });
//   }
// };


// /* ======================================================
//    👀 PREVIEW – Manual Adjustment
// ====================================================== */
// exports.previewLeaveAdjustment = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { year, type, operation, amount } = req.body;

//     if (!year || !type || !operation || amount == null)
//       return res.status(400).json({ message: 'Missing fields' });

//     const yearDoc = await UserLeaveYear.findOne({
//       user: userId,
//       year: Number(year)
//     }).lean();

//     if (!yearDoc)
//       return res.status(404).json({ message: 'Leave year not found' });

//     let before, after;

//     if (type === 'annual')     before = yearDoc.annual.total;
//     else if (type === 'sick')  before = yearDoc.sick.total;
//     else return res.status(400).json({ message: 'Invalid leave type' });

//     after = before;
//     if (operation === 'add')      after += amount;
//     if (operation === 'subtract') after = Math.max(0, after - amount);
//     if (operation === 'set')      after = amount;

//     return res.json({
//       year: Number(year), type, before, after,
//       impact: after - before
//     });

//   } catch (err) {
//     return res.status(500).json({ message: 'Failed to preview leave adjustment' });
//   }
// };

//-------------------------------------------------------------------------


















/* ============================================================
   controllers/leaveResetController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

// const mongoose               = require('mongoose');
// const User                   = require('../models/User');
// const UserLeaveYear          = require('../models/UserLeaveYear');
// const PayrollRun             = require('../models/PayrollRun');
// const Log                    = require('../models/Log');
// const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');


// /* ======================================================
//    👀 PREVIEW – Yearly Leave Reset
// ====================================================== */
// exports.previewYearlyLeaveResetUnified = async (req, res) => {
//   try {
//     const targetYear    = Number(req.query.year) || new Date().getFullYear() + 1;
//     const effectiveDate = new Date();
//     const page          = Math.max(+req.query.page  || 1,  1);
//     const limit         = Math.min(+req.query.limit || 20, 100);
//     const skip          = (page - 1) * limit;
//     const statusFilter  = req.query.status   || null;
//     const search        = req.query.search   || '';
//     const branchId      = req.query.branchId || null;

//     const [lastResetLog, payrollLocked] = await Promise.all([
//       // ✅ tenantId في الـ Log query
//       Log.findOne({
//         tenantId: req.tenantId,
//         action:   'adminYearlyLeaveReset',
//         'metadata.year': targetYear,
//       }).sort({ createdAt: -1 }).lean(),

//       // ✅ tenantId في الـ PayrollRun query
//       PayrollRun.find({
//         tenantId:      req.tenantId,
//         'period.year': targetYear,
//         status:        'approved',
//       }).select('user').lean(),
//     ]);

//     const yearResetStatus = lastResetLog
//       ? { isReset: true, resetAt: lastResetLog.createdAt }
//       : { isReset: false };

//     const lockedSet = new Set(payrollLocked.map(p => p.user.toString()));

//     // ✅ tenantId في الـ User query
//     const userQuery = { tenantId: req.tenantId, isActive: true };
//     if (branchId) userQuery.branches = branchId;
//     if (search)   userQuery.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
//     if (statusFilter === 'SKIPPED') userQuery._id = { $in:  [...lockedSet] };
//     if (statusFilter === 'READY')   userQuery._id = { $nin: [...lockedSet] };

//     const [users, total] = await Promise.all([
//       User.find(userQuery).select('_id name email role branches').skip(skip).limit(limit).lean(),
//       User.countDocuments(userQuery),
//     ]);

//     const userIds = users.map(u => u._id);

//     // ✅ tenantId في الـ UserLeaveYear + getEffectiveLeaveSettings
//     const [leaveYears, policies] = await Promise.all([
//       UserLeaveYear.find({ tenantId: req.tenantId, user: { $in: userIds }, year: targetYear }).lean(),
//       Promise.all(users.map(u => getEffectiveLeaveSettings({
//         tenantId: req.tenantId,
//         userId:   u._id, role: u.role,
//         branchId: u.branches?.[0], date: effectiveDate,
//       }))),
//     ]);

//     const leaveMap  = new Map(leaveYears.map(l => [l.user.toString(), l]));
//     const policyMap = new Map(users.map((u, i) => [u._id.toString(), policies[i]]));

//     let ready = 0, skipped = 0;
//     const data = [];

//     for (const user of users) {
//       const isLocked = lockedSet.has(user._id.toString());
//       isLocked ? skipped++ : ready++;

//       const leave  = leaveMap.get(user._id.toString());
//       const policy = policyMap.get(user._id.toString());

//       let annualBefore = null, annualAfter = null;
//       let sickBefore   = null, sickAfter   = null;

//       if (leave) {
//         annualBefore = leave.annual.total - leave.annual.usedPaid;
//         annualAfter  = policy.annualDays + Math.min(annualBefore, policy.carryoverLimit);
//         sickBefore   = leave.sick.total  - leave.sick.usedPaid;
//         sickAfter    = policy.sickDays;
//       }

//       data.push({
//         userId: user._id, name: user.name, email: user.email,
//         status: isLocked ? 'SKIPPED' : 'READY',
//         policy: { annualDays: policy.annualDays, sickDays: policy.sickDays, carryoverLimit: policy.carryoverLimit },
//         annual: leave ? { before: annualBefore, after: annualAfter } : null,
//         sick:   leave ? { before: sickBefore,   after: sickAfter   } : null,
//       });
//     }

//     return res.json({
//       year: targetYear, yearResetStatus,
//       stats:      { total, ready, skipped },
//       pagination: { page, limit, total, pages: Math.ceil(total / limit) },
//       data,
//     });

//   } catch (err) {
//     console.error('Preview Yearly Reset Error:', err);
//     return res.status(500).json({ message: 'Failed to preview yearly leave reset' });
//   }
// };


// /* ======================================================
//    ▶ RUN – Yearly Leave Reset
// ====================================================== */
// exports.runYearlyLeaveResetUnified = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const targetYear    = Number(req.body.year) || new Date().getFullYear() + 1;
//     const effectiveDate = new Date();
//     const adminId       = req.user?._id || null;
//     const source        = adminId ? 'admin' : 'system';
//     const forced        = Boolean(req.body.force);

//     // ✅ tenantId في الـ Log.exists
//     const alreadyReset = await Log.exists({
//       tenantId: req.tenantId,
//       action:   'adminYearlyLeaveReset',
//       'metadata.year': targetYear,
//     });

//     if (alreadyReset && !forced)
//       return res.status(409).json({ message: 'Year already reset', code: 'YEAR_ALREADY_RESET' });

//     const types = Array.isArray(req.body.types)
//       ? req.body.types.filter(t => ['annual', 'sick'].includes(t))
//       : ['annual', 'sick'];

//     if (!types.length)
//       return res.status(400).json({ message: 'Invalid reset types' });

//     // ✅ tenantId في الـ PayrollRun query
//     const payrollLocked = await PayrollRun.find({
//       tenantId:      req.tenantId,
//       'period.year': targetYear,
//       status:        'approved',
//     }).select('user').lean();

//     const lockedSet = new Set(payrollLocked.map(p => p.user.toString()));

//     const BATCH_SIZE   = 200;
//     let batchPage      = 0;
//     let processedUsers = 0;
//     let skippedUsers   = 0;

//     while (true) {
//       // ✅ tenantId في الـ User.find
//       const users = await User.find({ tenantId: req.tenantId, isActive: true })
//         .select('_id role branches')
//         .skip(batchPage * BATCH_SIZE)
//         .limit(BATCH_SIZE)
//         .lean();

//       if (!users.length) break;

//       const userIds = users.map(u => u._id);

//       // ✅ tenantId في UserLeaveYear + getEffectiveLeaveSettings
//       const [leaveYears, policies] = await Promise.all([
//         UserLeaveYear.find({ tenantId: req.tenantId, user: { $in: userIds }, year: targetYear }).session(session),
//         Promise.all(users.map(u => getEffectiveLeaveSettings({
//           tenantId: req.tenantId,
//           userId:   u._id, role: u.role,
//           branchId: u.branches?.[0], date: effectiveDate,
//         }))),
//       ]);

//       const leaveMap  = new Map(leaveYears.map(l => [l.user.toString(), l]));
//       const policyMap = new Map(users.map((u, i) => [u._id.toString(), policies[i]]));

//       const docsToSave = [];

//       for (const user of users) {
//         const userIdStr = user._id.toString();
//         if (lockedSet.has(userIdStr)) { skippedUsers++; continue; }

//         const prev   = leaveMap.get(userIdStr);
//         const policy = policyMap.get(userIdStr);

//         // ✅ tenantId في الـ new UserLeaveYear
//         const yearDoc = prev || new UserLeaveYear({
//           tenantId:      req.tenantId,
//           user:          user._id,
//           year:          targetYear,
//           effectiveFrom: new Date(targetYear, 0,  1,  0,  0,  0,   0),
//           effectiveTo:   new Date(targetYear, 11, 31, 23, 59, 59, 999),
//           generatedFrom: source,
//         });

//         if (types.includes('annual')) {
//           const remainingAnnual = prev ? prev.annual.total - prev.annual.usedPaid : 0;
//           const carried         = Math.min(Math.max(remainingAnnual, 0), policy.carryoverLimit);
//           yearDoc.annual = { total: policy.annualDays + carried, usedPaid: 0 };
//         }

//         if (types.includes('sick')) {
//           yearDoc.sick = { total: policy.sickDays, usedPaid: 0 };
//         }

//         yearDoc.lastCalculatedAt = effectiveDate;
//         yearDoc.policySnapshot   = {
//           scope: policy._scope || null, scopeId: policy._scopeId || null,
//           annualDays: policy.annualDays, sickDays: policy.sickDays,
//           carryoverLimit: policy.carryoverLimit, effectiveDate, source: 'YearlyReset',
//         };

//         docsToSave.push(yearDoc);
//         processedUsers++;
//       }

//       await Promise.all(docsToSave.map(doc => doc.save({ session })));
//       batchPage++;
//     }

//     // ✅ tenantId في الـ Log.create
//     await Log.create([{
//       tenantId: req.tenantId,
//       userId:   adminId,
//       action:   'adminYearlyLeaveReset',
//       status:   'success',
//       metadata: { year: targetYear, types, source, forced, adminId, effectiveDate },
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: skippedUsers > 0 ? 'Yearly leave reset completed with warnings' : 'Yearly leave reset completed successfully',
//       year: targetYear,
//       summary: { processedUsers, skippedUsers },
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error('Yearly Reset Error:', err);
//     return res.status(500).json({ message: 'Yearly reset failed' });
//   }
// };


// /* ======================================================
//    ✏️ MANUAL – Adjust Leave Balance
// ====================================================== */

// // exports.adjustLeaveBalance = async (req, res) => {
// //   const session = await mongoose.startSession();
// //   session.startTransaction();

// //   try {
// //     const adminId  = req.user._id;
// //     const { userId } = req.params;
// //     const { year, type, operation, amount, reason } = req.body;

// //     if (!year || !type || !operation || amount == null || !reason)
// //       return res.status(400).json({ message: 'Missing required fields' });

// //     const targetYear = Number(year);

// //     // ✅ استخدم let بدل const عشان نقدر نعمل reassign
// //     const payrollLocked = await PayrollRun.exists({
// //       tenantId: req.tenantId,
// //       user: userId,
// //       'period.year': targetYear,
// //       status: 'approved'
// //     });

// //     if (payrollLocked)
// //       throw new Error(`Payroll approved for year ${targetYear}. Adjustment blocked.`);



// //     // جيب اسم الأدمن
// // const adminUser = await User.findOne({ _id: adminId, tenantId: req.tenantId })
// //   .select('name').lean();


// //     // ✅ let عشان نقدر نعمل reassign لو مش موجود
// //     let yearDoc = await UserLeaveYear.findOne({
// //       tenantId: req.tenantId,
// //       user: userId,
// //       year: targetYear
// //     }).session(session);

// //     if (!yearDoc) {
// //       yearDoc = new UserLeaveYear({
// //         tenantId: req.tenantId,
// //         user: userId,
// //         year: targetYear,
// //         annual: { total: 0, usedPaid: 0 },
// //         sick:   { total: 0, usedPaid: 0 },
// //         unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
// //          effectiveFrom:    new Date(targetYear, 0, 1),  // ✅ 1 يناير
// //     effectiveTo:      new Date(targetYear, 11, 31), // ✅ 31 ديسمبر
// //     generatedFrom:    'admin',

// //         lastCalculatedAt: new Date()
// //       });
// //     }

// //     const leaveType = type.toLowerCase();
// //     const op        = operation.toLowerCase();

// //     let before;
// //     if (leaveType === 'annual')     before = yearDoc.annual.total;
// //     else if (leaveType === 'sick')  before = yearDoc.sick.total;
// //     else throw new Error('Invalid leave type');

// //     let after = before;
// //     if (op === 'add')                      after += Number(amount);
// //     else if (op === 'subtract' || op === 'deduct') after = Math.max(0, after - Number(amount));
// //     else if (op === 'set')                 after  = Number(amount);
// //     else throw new Error('Invalid operation type');

// //     if (leaveType === 'annual') yearDoc.annual.total = after;
// //     else                        yearDoc.sick.total   = after;


// //     yearDoc.adjustmentHistory.push({
// //   adminId,
// //   adminName: adminUser?.name || 'Unknown',
// //   type:      leaveType,
// //   operation: op,
// //   amount:    Number(amount),
// //   before,
// //   after,
// //   reason,
// //   date:      new Date()
// // });


// //     yearDoc.lastCalculatedAt = new Date();

// //     await Promise.all([
// //       yearDoc.save({ session }),
// //       Log.create([{
// //         tenantId: req.tenantId,
// //         userId,
// //         action:   'adjustLeaveBalance',
// //         status:   'success',
// //         reason,
// //         metadata: { adminId, year: targetYear, type, operation, amount, before, after },
// //       }], { session }),
// //     ]);

// //     await session.commitTransaction();
// //     session.endSession();

// //     return res.json({ message: 'Leave balance adjusted successfully', year: targetYear, type, before, after });

// //   } catch (err) {
// //     await session.abortTransaction();
// //     session.endSession();
// //     console.error('adjustLeaveBalance error:', err); // ✅ لازم تشوف الـ error كاملاً
// //     return res.status(500).json({ message: err.message || 'Failed to adjust leave balance' });
// //   }
// // };


// exports.adjustLeaveBalance = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const adminId  = req.user._id;
//     const { userId } = req.params;
//     const { year, type, operation, amount, reason } = req.body;

//     if (!year || !type || !operation || amount == null || !reason)
//       return res.status(400).json({ message: 'Missing required fields' });

//     const targetYear = Number(year);

//     const payrollLocked = await PayrollRun.exists({
//       tenantId: req.tenantId,
//       user:     userId,
//       'period.year': targetYear,
//       status:   'approved'
//     });

//     if (payrollLocked)
//       throw new Error(`Payroll approved for year ${targetYear}. Adjustment blocked.`);

//     // ✅ جيب اسم الأدمن
//     const adminUser = await User.findOne({ _id: adminId, tenantId: req.tenantId })
//       .select('name').lean();

//     let yearDoc = await UserLeaveYear.findOne({
//       tenantId: req.tenantId,
//       user:     userId,
//       year:     targetYear
//     }).session(session);

//     if (!yearDoc) {
//       yearDoc = new UserLeaveYear({
//         tenantId:      req.tenantId,
//         user:          userId,
//         year:          targetYear,
//         annual:        { total: 0, usedPaid: 0 },
//         sick:          { total: 0, usedPaid: 0 },
//         unpaid:        { absentDays: 0, unpaidLeaveDays: 0 },
//         effectiveFrom: new Date(targetYear, 0, 1),
//         effectiveTo:   new Date(targetYear, 11, 31),
//         generatedFrom: 'admin',
//         lastCalculatedAt: new Date()
//       });
//     }

//     const leaveType = type.toLowerCase();
//     const op        = operation.toLowerCase();

//     let before;
//     if (leaveType === 'annual')    before = yearDoc.annual.total;
//     else if (leaveType === 'sick') before = yearDoc.sick.total;
//     else throw new Error('Invalid leave type');

//     let after = before;
//     if (op === 'add')                        after += Number(amount);
//     else if (op === 'deduct' || op === 'subtract') after = Math.max(0, after - Number(amount));
//     else if (op === 'set')                   after  = Number(amount);
//     else throw new Error('Invalid operation type');

//     if (leaveType === 'annual') yearDoc.annual.total = after;
//     else                        yearDoc.sick.total   = after;

//     // ✅ حفظ الـ history
//     yearDoc.adjustmentHistory.push({
//       adminId,
//       adminName: adminUser?.name || 'Unknown',
//       type:      leaveType,
//       operation: op,
//       amount:    Number(amount),
//       before,
//       after,
//       reason,
//       date:      new Date()
//     });

//     yearDoc.lastCalculatedAt = new Date();

//     await Promise.all([
//       yearDoc.save({ session }),
//       Log.create([{
//         tenantId: req.tenantId,
//         userId,
//         action:   'adjustLeaveBalance', // ✅ اسم صح
//         status:   'success',
//         reason,
//         metadata: { adminId, year: targetYear, type, operation, amount, before, after },
//       }], { session }),
//     ]);

//     await session.commitTransaction();
//     session.endSession();

//     return res.json({
//       message: 'Leave balance adjusted successfully',
//       year:    targetYear,
//       type,
//       before,
//       after,
//       adjustmentHistory: yearDoc.adjustmentHistory // ✅ رجّعه للفرونت
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error('adjustLeaveBalance error:', err);
//     return res.status(500).json({ message: err.message || 'Failed to adjust leave balance' });
//   }
// };

// /* ======================================================
//    👀 PREVIEW – Manual Adjustment
// ====================================================== */
// exports.previewLeaveAdjustment = async (req, res) => {
//   try {
//     const { userId }                    = req.params;
//     const { year, type, operation, amount } = req.body;

//     if (!year || !type || !operation || amount == null)
//       return res.status(400).json({ message: 'Missing fields' });

//     // ✅ tenantId في الـ UserLeaveYear query
//     const yearDoc = await UserLeaveYear.findOne({
//       tenantId: req.tenantId,
//       user:     userId,
//       year:     Number(year),
//     }).lean();

//     if (!yearDoc) return res.status(404).json({ message: 'Leave year not found' });

//     let before;
//     if (type === 'annual')     before = yearDoc.annual.total;
//     else if (type === 'sick')  before = yearDoc.sick.total;
//     else return res.status(400).json({ message: 'Invalid leave type' });

//     let after = before;
//     if (operation === 'add')      after += amount;
//     if (operation === 'subtract') after = Math.max(0, after - amount);
//     if (operation === 'set')      after = amount;

//     return res.json({ year: Number(year), type, before, after, impact: after - before });

//   } catch (err) {
//     return res.status(500).json({ message: 'Failed to preview leave adjustment' });
//   }
// };













//-----------------tz------------------------------------


 /*Leave Policy timezone = timezone of scope owner
scope	timezone
branch	branch.timezone
user	user.workTimezone
role	tenant.timezone
global	tenant.timezone
An employee who works in more than one branch is not affected by any branch policies.*/
//adminleave.controller
const mongoose               = require('mongoose');
const User                   = require('../models/User');
const Branch = require('../models/Branch');

const UserLeaveYear          = require('../models/UserLeaveYear');
const PayrollRun             = require('../models/PayrollRun');
const Log                    = require('../models/Log');
const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
const { normalizeDay,resolveTimezone }       = require('../helpers/normalizeDay'); 
const { workforceFilter } = require('../helpers/workforce');
/* ======================================================
   👀 PREVIEW – Yearly Leave Reset
====================================================== */
exports.previewYearlyLeaveResetUnified = async (req, res) => {
  try {
    const targetYear    = Number(req.query.year) || new Date().getUTCFullYear() + 1; // ✅ UTC
    //const effectiveDate = new Date(); // timestamp عادي ✅
      // ✅ UTC boundaries للسنة
    const startOfYear = new Date(Date.UTC(targetYear, 0,  1,  0,  0,  0,   0));
    // const endOfYear   = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));


    //const effectiveDate = startOfYear;
    //const effectiveDate = normalizeDay(startOfYear, req.tenantTimezone);

    const effectiveDate = startOfYear;

    const page          = Math.max(+req.query.page  || 1,  1);
    const limit         = Math.min(+req.query.limit || 20, 100);
    const skip          = (page - 1) * limit;
    const statusFilter  = req.query.status   || null;
    const search        = req.query.search   || '';
    const branchId      = req.query.branchId || null;

  
//     const [lastResetLog, payrollLocked] = await Promise.all([
//       Log.findOne({
//         tenantId: req.tenantId,
//         action:   'adminYearlyLeaveReset',
//         'metadata.year': targetYear,
//         })
// .populate('userId', 'name email')
// .sort({ timestamp: -1 })
// .lean(),

//       // }).sort({ createdAt: -1 }).lean(),

//     //   PayrollRun.find({
//     //     tenantId:      req.tenantId,
//     //     'period.year': targetYear,
//     //     status:        'approved',
//     //   }).select('user').lean(),
//     // ]);

// PayrollRun.find({
//   tenantId:       req.tenantId,
//   'period.year':  targetYear,
//   'period.month': 1,
//   status:         'approved',
// }).select('user').lean(),
// ]);
const lastResetLog = await Log.findOne({
  tenantId: req.tenantId,
  action:   'adminYearlyLeaveReset',
  'metadata.year': targetYear,
})
  .populate('userId', 'name email')
  .sort({ timestamp: -1 })
  .lean();

// console.log(lastResetLog);


    // const yearResetStatus = lastResetLog
    //   ? { isReset: true, resetAt: lastResetLog.createdAt }
    //   : { isReset: false };
const yearResetStatus = {
  hasPreviousReset: !!lastResetLog,

  lastReset: lastResetLog
    ? {
        id: lastResetLog._id,

        date:
  lastResetLog.timestamp ||
  null,

      
          source:
  lastResetLog.userId
    ? 'admin'
    : (
        lastResetLog.metadata?.source ||
        'system'
      ),

        forced:
          !!lastResetLog.metadata?.forced,

        adminId:
          lastResetLog.userId?._id || null,

        adminName:
          lastResetLog.userId?.name || null,

        adminEmail:
          lastResetLog.userId?.email || null,
      }
    : null
};


    // const lockedSet = new Set(payrollLocked.map(p => p.user.toString()));

    const userQuery = {
       tenantId: req.tenantId,
        // isActive: true,
         ...workforceFilter()};

    if (branchId) userQuery.branches = branchId;
    if (search)   userQuery.$or = [{ name: { $regex: search, $options: 'i' } }, { email: { $regex: search, $options: 'i' } }];
    // if (statusFilter === 'SKIPPED') userQuery._id = { $in:  [...lockedSet] };
    // if (statusFilter === 'READY')   userQuery._id = { $nin: [...lockedSet] };

    const [users, total] = await Promise.all([
      User.find(userQuery).select('_id name email role branches').skip(skip).limit(limit).lean(),
      User.countDocuments(userQuery),
    ]);

    const userIds = users.map(u => u._id);
const branchIds = [
  ...new Set(
    users.flatMap(u => (u.branches || []).map(b => b.toString()))
  )
];

const branchDocs = await Branch.find({
  _id: { $in: branchIds }
}).select('timezone').lean();

const branchTzMap = new Map(
  branchDocs.map(b => [b._id.toString(), b.timezone])
);
// const userTimezoneMap = new Map();


    const [leaveYears, policies] = await Promise.all([
      UserLeaveYear.find({ tenantId: req.tenantId, user: { $in: userIds }, year: targetYear -1 }).lean(),

(async () => {

  const settledPolicies =
    await Promise.allSettled(

      users.map(u => {

        const userBranches =
          u.branches || [];

        const tzList = userBranches
          .map(b =>
            branchTzMap.get(
              b?.toString()
            )
          )
          .filter(Boolean);

        const tz =
          tzList.length === 1
            ? tzList[0]
            : req.tenantTimezone;

        return getEffectiveLeaveSettings({
          tenantId: req.tenantId,

          userId: u._id,

          role: u.role,

          branchId:
            userBranches.length === 1
              ? userBranches[0]
              : null,

          date: effectiveDate,

          timezone: tz
        });

      })
    );

  return settledPolicies.map(r =>
    r.status === 'fulfilled'
      ? r.value
      : null
  );

})(),
//    Promise.all(users.map(u => {
//   //const tz = branchTzMap.get(u.branches?.[0]?.toString()) || req.tenantTimezone;

//   const userBranches = u.branches || [];

// const tzList = userBranches
//   .map(b => branchTzMap.get(b?.toString()))
//   .filter(Boolean);

// const tz = tzList.length === 1
//   ? tzList[0]
//   : req.tenantTimezone;


// userTimezoneMap.set(
//   u._id.toString(),
//   tz
// );


//   return getEffectiveLeaveSettings({
//     tenantId: req.tenantId,
//     userId:   u._id,
//     role:     u.role,
//     //branchId: u.branches?.[0],
//     branchId: userBranches.length === 1 ? userBranches[0] : null,
//    // date:    normalizeDay(effectiveDate, tz),
//    date: effectiveDate,
//     // effectiveDate,
//     timezone: tz // ✅
//   });
// }))
    ]);

    const leaveMap  = new Map(leaveYears.map(l => [l.user.toString(), l]));
    const policyMap = new Map(users.map((u, i) => [u._id.toString(), policies[i]]));

    let ready = 0, skipped = 0;
    const data = [];

    for (const user of users) {
      // const isLocked = lockedSet.has(user._id.toString());

       const leave  = leaveMap.get(user._id.toString());
    // const policy = policyMap.get(user._id.toString()) || {};
const policy =
  policyMap.get(user._id.toString()) || null;

      // isLocked ? skipped++ : ready++;
if (!policy) {
  skipped++;
} else {
  ready++;
}
     
      
  const annualDays =
  Number(policy?.annualDays || 0);
  
const hasPolicy = !!policy;

const sickDays =
  Number(policy?.sickDays || 0);

const carryoverLimit =
  Number(policy?.carryoverLimit || 0);



      let annualBefore = null, annualAfter = null;
      let sickBefore   = null, sickAfter   = null;

      // if (leave) {
      //   annualBefore = leave.annual.total - leave.annual.usedPaid;
      //   annualAfter  = policy.annualDays + Math.min(annualBefore, policy.carryoverLimit);
      //   sickBefore   = leave.sick.total  - leave.sick.usedPaid;
      //   sickAfter    = policy.sickDays;
      // }

      if (leave) {
  annualBefore = leave.annual.total - leave.annual.usedPaid;
  // annualAfter  = policy.annualDays + Math.min(annualBefore, policy.carryoverLimit);
annualAfter = hasPolicy
  ?
  annualDays +
  Math.min(
    annualBefore,
    carryoverLimit
  ) : null;

  sickBefore   = leave.sick.total  - leave.sick.usedPaid;
  // sickAfter    = policy.sickDays;

  sickAfter = hasPolicy
  ? sickDays
  : null;

} else {

  annualBefore = null;

  annualAfter = hasPolicy
    ? annualDays
    : null;

  sickBefore = null;

  sickAfter = hasPolicy
    ? sickDays
    : null;
}

// if (leave) {
//   annualBefore = leave.annual.total - leave.annual.usedPaid;
//   annualAfter  = policy.annualDays + Math.min(annualBefore, policy.carryoverLimit);

//   sickBefore   = leave.sick.total  - leave.sick.usedPaid;
//   sickAfter    = policy.sickDays;
// } else {
//   // ✅ fallback لو مفيش بيانات قديمة
//   annualBefore = 0;
//   annualAfter  = policy.annualDays;

//   sickBefore   = 0;
//   sickAfter    = policy.sickDays;
// }

const skipReason = !policy ? 'NO_POLICY' : null;
// let skipReason = null;

// if (isLocked) {
//   skipReason = 'PAYROLL_LOCKED';
// }
// else if (!policy) {
//   skipReason = 'NO_POLICY';
// }

const isMultiBranch =
  (user.branches || []).length > 1;
const status =
  skipReason
    ? 'SKIPPED'
    : 'READY';
  
// const tz =
//   userTimezoneMap.get(
//     user._id.toString()
//   ) || req.tenantTimezone;


      data.push({
        userId: user._id, name: user.name, email: user.email,
        status,
        //status: isLocked ? 'SKIPPED' : 'READY',
         
        skipReason,
        multiBranch: isMultiBranch,
        // policy: { annualDays: policy.annualDays, 
        //   sickDays: policy.sickDays, carryoverLimit: policy.carryoverLimit
        
        // },
          policy: policy ? {
    scope: policy._scope || null,
    scopeId: policy._scopeId || null,


role:
  policy._role || null,


    timezone:
  policy.timezoneSnapshot?.timezone || null,

    annualDays: policy.annualDays,
    sickDays: policy.sickDays,
    carryoverLimit: policy.carryoverLimit,
  } : null,
        // annual: leave ? { before: annualBefore, after: annualAfter } : null,
        // sick:   leave ? { before: sickBefore,   after: sickAfter   } : null,
        annual: { before: annualBefore, after: annualAfter },
sick:   { before: sickBefore,   after: sickAfter }
      });
    }
const tenantCurrentYear =
  Number(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: req.tenantTimezone,
      year: 'numeric'
    }).format(new Date())
  );
    return res.json({
      year: targetYear,
      
      // yearResetStatus,
      yearResetStatus: {
  ...yearResetStatus,
  tenantCurrentYear,
   tenantTimezone: req.tenantTimezone
},
      stats:      { total, ready, skipped },
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      data,
      // tenantCurrentYear,
    });

  } catch (err) {
    console.error('Preview Yearly Reset Error:', err);
    return res.status(500).json({ message: 'Failed to preview yearly leave reset' });
  }
};


/* ======================================================
   ▶ RUN – Yearly Leave Reset
====================================================== */
exports.runYearlyLeaveResetUnified = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    //const targetYear    = Number(req.body.year) || new Date().getUTCFullYear() + 1; // ✅ UTC
   // const effectiveDate = new Date(); // timestamp عادي ✅


    //const effectiveDate = normalizeDay(new Date(), req.tenantTimezone);

    //const effectiveDate = new Date();

       const targetYear    = Number(req.body.year) || new Date().getUTCFullYear() + 1; // ✅ UTC
    //const effectiveDate = new Date(); // timestamp عادي ✅
      // ✅ UTC boundaries للسنة
    const startOfYear = new Date(Date.UTC(targetYear, 0,  1,  0,  0,  0,   0));
    const endOfYear   = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));

    const effectiveDate = startOfYear;


    const adminId       = req.user?._id || null;
    const source        = adminId ? 'admin' : 'system';
    const forced        = Boolean(req.body.force);

    // ✅ UTC boundaries
    // const startOfYear = new Date(Date.UTC(targetYear, 0,  1,  0,  0,  0,   0));
    // const endOfYear   = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));

    const alreadyReset = await Log.exists({
      tenantId: req.tenantId,
      action:   'adminYearlyLeaveReset',
      'metadata.year': targetYear,
    });

    if (alreadyReset && !forced)
      return res.status(409).json({ message: 'Year already reset', code: 'YEAR_ALREADY_RESET' });

    const types = Array.isArray(req.body.types)
      ? req.body.types.filter(t => ['annual', 'sick'].includes(t))
      : ['annual', 'sick'];

    if (!types.length)
      return res.status(400).json({ message: 'Invalid reset types' });

//      const payrollLocked = await
//       //PayrollRun.find({
//     //   tenantId:      req.tenantId,
//     //   'period.year': targetYear,
//     //   status:        'approved',
//     // }).select('user').lean();

//     PayrollRun.find({
//   tenantId:       req.tenantId,
//   'period.year':  targetYear,
//   'period.month': 1,
//   status:         'approved',
// }).select('user').lean()
// ;
//     const lockedSet = new Set(payrollLocked.map(p => p.user.toString()));

    const BATCH_SIZE   = 200;
    let batchPage      = 0;
    let processedUsers = 0;
    let skippedUsers   = 0;

    while (true) {
      const users = await User.find({ tenantId: req.tenantId,
        // isActive: true ,
        ...workforceFilter()})
        .select('_id role branches')
        .skip(batchPage * BATCH_SIZE)
        .limit(BATCH_SIZE)
        .lean();

      if (!users.length) break;

      const userIds = users.map(u => u._id);


  const branchIds = [
  ...new Set(
    users.flatMap(u => (u.branches || []).map(b => b.toString()))
  )
];

const branchDocs = await Branch.find({
  _id: { $in: branchIds }
}).select('timezone').lean();

const branchTzMap = new Map(
  branchDocs.map(b => [b._id.toString(), b.timezone])
);

      // const [leaveYears, policies] = await Promise.all([

        const [
  previousLeaveYears,
  currentLeaveYears,
  policies
] = await Promise.all([
        UserLeaveYear.find({ tenantId: req.tenantId, user: { $in: userIds },
          
          year: targetYear - 1
          
          //targetYear
         }).session(session),

UserLeaveYear.find({
  tenantId: req.tenantId,
  user: { $in: userIds },
  year: targetYear
}).session(session),


    (async () => {

  const settledPolicies =
    await Promise.allSettled(

      users.map(u => {

        const userBranches =
          u.branches || [];

        const tzList = userBranches
          .map(b =>
            branchTzMap.get(
              b?.toString()
            )
          )
          .filter(Boolean);

        const tz =
          tzList.length === 1
            ? tzList[0]
            : req.tenantTimezone;

        return getEffectiveLeaveSettings({
          tenantId: req.tenantId,

          userId: u._id,

          role: u.role,

          branchId:
            userBranches.length === 1
              ? userBranches[0]
              : null,

          date: effectiveDate,

          timezone: tz
        });

      })
    );

  return settledPolicies.map(r =>
    r.status === 'fulfilled'
      ? r.value
      : null
  );

})(),
  // const tz = branchTzMap.get(u.branches?.[0]?.toString()) || req.tenantTimezone;

//   const userBranches = u.branches || [];

// const tzList = userBranches
//   .map(b => branchTzMap.get(b?.toString()))
//   .filter(Boolean);

// const tz = tzList.length === 1
//   ? tzList[0]
//   : req.tenantTimezone;


//   return getEffectiveLeaveSettings({
//     tenantId: req.tenantId,
//     userId:   u._id,
//     role:     u.role,
//    // branchId: u.branches?.[0],
//     branchId: userBranches.length === 1 ? userBranches[0] : null,

//    // date:     normalizeDay(effectiveDate, tz),
//     date: effectiveDate,
//     //effectiveDate,
//     timezone: tz 
//   });
// })),
      ]);

      // const leaveMap  = new Map(leaveYears.map(l => [l.user.toString(), l]));

      const previousMap = new Map(
  previousLeaveYears.map(l => [
    l.user.toString(),
    l
  ])
);

const currentMap = new Map(
  currentLeaveYears.map(l => [
    l.user.toString(),
    l
  ])
);
      const policyMap = new Map(users.map((u, i) => [u._id.toString(), policies[i]]));

      const docsToSave = [];

      for (const user of users) {
        const userIdStr = user._id.toString();
        // if (lockedSet.has(userIdStr)) { skippedUsers++; continue; }

        // const prev   = leaveMap.get(userIdStr);

        const prev =
  previousMap.get(userIdStr);

const existing =
  currentMap.get(userIdStr);


        const policy = policyMap.get(userIdStr);
if (!policy) {

  console.warn(
    'Missing policy for user',
    userIdStr
  );

  skippedUsers++;

  continue;
}


const yearDoc =
  existing ||
  new UserLeaveYear({
    tenantId: req.tenantId,
    user: user._id,
    year: targetYear,

    effectiveFrom: startOfYear,
    effectiveTo: endOfYear,

    generatedFrom: source,
  });
        // const yearDoc = prev || new UserLeaveYear({
        //   tenantId:      req.tenantId,
        //   user:          user._id,
        //   year:          targetYear,
        //   effectiveFrom: startOfYear, // ✅ UTC
        //   effectiveTo:   endOfYear,   // ✅ UTC
        //   generatedFrom: source,
        // });

  //       if (types.includes('annual')) {
  //        const remainingAnnual = prev
  // ? Number(prev.annual?.total || 0) -
  //   Number(prev.annual?.usedPaid || 0)
  // : 0;
  //         const carried         = Math.min(Math.max(remainingAnnual, 0), policy.carryoverLimit);
  //         yearDoc.annual = { total: policy.annualDays + carried, usedPaid: 0 };
  //       }

  //       if (types.includes('sick')) {
  //         yearDoc.sick = { total: policy.sickDays, usedPaid: 0 };
  //       }

  if (types.includes('annual')) {
  const remainingAnnual = prev
    ? Number(prev.annual?.total || 0) - Number(prev.annual?.usedPaid || 0)
    : 0;
  const carried = Math.min(Math.max(remainingAnnual, 0), policy.carryoverLimit);
  yearDoc.annual = {
    total:    policy.annualDays + carried,
    usedPaid: existing ? Number(existing.annual?.usedPaid || 0) : 0
  };
}

if (types.includes('sick')) {
  yearDoc.sick = {
    total:    policy.sickDays,
    usedPaid: existing ? Number(existing.sick?.usedPaid || 0) : 0
  };
}

        yearDoc.lastCalculatedAt = effectiveDate;
        yearDoc.policySnapshot   = {
          scope: policy._scope || null, scopeId: policy._scopeId || null,
          annualDays: policy.annualDays, sickDays: policy.sickDays,
          carryoverLimit: policy.carryoverLimit, effectiveDate, 
          
   timezoneSnapshot:
  policy.timezoneSnapshot || null,
          
          source: 'YearlyReset',
        };

        docsToSave.push(yearDoc);
        processedUsers++;
      }

      // await Promise.all(docsToSave.map(doc => doc.save({ session })));

    if (docsToSave.length) {
  await UserLeaveYear.bulkSave(
    docsToSave,
    { session }
  );
}
      batchPage++;
    }

    await Log.create([{
      tenantId: req.tenantId,
      userId:   adminId,
      action:   'adminYearlyLeaveReset',
      status:   'success',
      metadata: { year: targetYear, types, source, forced, adminId, effectiveDate },
    }], { session });

    await session.commitTransaction();
    session.endSession();

    return res.json({
      message: skippedUsers > 0 ? 'Yearly leave reset completed with warnings' : 'Yearly leave reset completed successfully',
      year: targetYear,
      summary: { processedUsers, skippedUsers },
    });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error('Yearly Reset Error:', err);
    return res.status(500).json({ message: 'Yearly reset failed' });
  }
};


/* ======================================================
   ✏️ MANUAL – Adjust Leave Balance
====================================================== */
exports.adjustLeaveBalance = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const adminId    = req.user._id;
    const { userId } = req.params;
    const { year, type, operation, amount, reason } = req.body;

    if (!year || !type || !operation || amount == null || !reason)
      return res.status(400).json({ message: 'Missing required fields' });

    const targetYear = Number(year);

    // ✅ UTC boundaries
    const startOfYear = new Date(Date.UTC(targetYear, 0,  1,  0,  0,  0,   0));
    const endOfYear   = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));


    const approvedMonths = await PayrollRun.distinct('period.month', {
  tenantId: req.tenantId,
  user:     userId,
  'period.year': targetYear,
  status:   'approved'
});

// قفل فقط لو السنة كلها اتقفلت
if (approvedMonths.length >= 12)
  throw new Error(`Payroll fully approved for ${targetYear}. Adjustment blocked.`);

    // const payrollLocked = await PayrollRun.exists({
    //   tenantId: req.tenantId,
    //   user:     userId,
    //   'period.year': targetYear,
    //   status:   'approved'
    // });

    // if (payrollLocked)
    //   throw new Error(`Payroll approved for year ${targetYear}. Adjustment blocked.`);

    const adminUser = await User.findOne({ _id: adminId, tenantId: req.tenantId })
      .select('name branches').lean();

      const targetUser = await User.findOne({ _id: userId, tenantId: req.tenantId })
  .select('workforceParticipation').lean();
if (!targetUser) throw new Error('User not found');
if (targetUser.workforceParticipation === 'VIEW_CONTROL')
  throw new Error('This user does not participate in leave tracking and has no leave balance to adjust');

    let yearDoc = await UserLeaveYear.findOne({
      tenantId: req.tenantId,
      user:     userId,
      year:     targetYear
    }).session(session);

    if (!yearDoc) {
      yearDoc = new UserLeaveYear({
        tenantId:      req.tenantId,
        user:          userId,
        year:          targetYear,
        annual:        { total: 0, usedPaid: 0 },
        sick:          { total: 0, usedPaid: 0 },
        unpaid:        { absentDays: 0, unpaidLeaveDays: 0 },
        effectiveFrom: startOfYear, // ✅ UTC
        effectiveTo:   endOfYear,   // ✅ UTC
        generatedFrom: 'admin',
        lastCalculatedAt: new Date()
      });
    }

    const leaveType = type.toLowerCase();
    const op        = operation.toLowerCase();

    let before;
    if (leaveType === 'annual')    before = yearDoc.annual.total;
    else if (leaveType === 'sick') before = yearDoc.sick.total;
    else throw new Error('Invalid leave type');

    let after = before;
    if (op === 'add')                        after += Number(amount);
    else if (op === 'deduct' || op === 'subtract') after = Math.max(0, after - Number(amount));
    else if (op === 'set')                   after  = Number(amount);
    else throw new Error('Invalid operation type');

    if (leaveType === 'annual') yearDoc.annual.total = after;
    else                        yearDoc.sick.total   = after;


  //   🧠 نجيب timezone المستخدم)الادمن )
  //  كل event يتحسب بتوقيت الشخص اللي عمله 
  // مش الشخص اللي اتأثر بيه 


  /*Adjustment history timestamps
are stored/displayed using tenant timezone
for consistency across HR operations.*/




// const adminBranches = adminUser?.branches || [];

// const branchDoc = adminBranches.length === 1
//   ? await Branch.findById(adminBranches[0]).select('timezone').lean()
//   : null;

// const tz = resolveTimezone(branchDoc, req.tenant);

const tz = req.tenant?.timezone;

    yearDoc.adjustmentHistory.push({
      adminId,
      adminName: adminUser?.name || 'Unknown',
      type:leaveType,
      operation: op,
      amount:Number(amount),
      before,
      after,
      reason,
      date: new Date(),
       timezone: tz,
       timezoneSource: 'admin'
    });

    yearDoc.lastCalculatedAt = new Date();

    await Promise.all([
      yearDoc.save({ session }),
      Log.create([{
        tenantId: req.tenantId,
        userId,
        action:   'adjustLeaveBalance',
        status:   'success',
        reason,
        metadata: { adminId, year: targetYear, type, operation, amount, before, after },
      }], { session }),
    ]);

    await session.commitTransaction();
    session.endSession();

    return res.json({
      message: 'Leave balance adjusted successfully',
       warning: approvedMonths.length
    ? `Payroll already approved for months: ${approvedMonths.sort((a, b) => a - b).join(', ')}. Those payslips were not recalculated.`
    : null,
      year:    targetYear,
      type,
      before,
      after,
      adjustmentHistory: yearDoc.adjustmentHistory
    });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error('adjustLeaveBalance error:', err);
    return res.status(500).json({ message: err.message || 'Failed to adjust leave balance' });
  }
};


/* ======================================================
   👀 PREVIEW – Manual Adjustment
====================================================== */
exports.previewLeaveAdjustment = async (req, res) => {
  try {
    const { userId }                        = req.params;
    const { year, type, operation, amount } = req.body;

    if (!year || !type || !operation || amount == null)
      return res.status(400).json({ message: 'Missing fields' });

    const yearDoc = await UserLeaveYear.findOne({
      tenantId: req.tenantId,
      user:     userId,
      year:     Number(year),
    }).lean();

    if (!yearDoc) return res.status(404).json({ message: 'Leave year not found' });

    let before;
    if (type === 'annual')    before = yearDoc.annual.total;
    else if (type === 'sick') before = yearDoc.sick.total;
    else return res.status(400).json({ message: 'Invalid leave type' });

    let after = before;
    if (operation === 'add')      after += amount;
    if (operation === 'subtract') after = Math.max(0, after - amount);
    if (operation === 'set')      after = amount;

    return res.json({ year: Number(year), type, before, after, impact: after - before });

  } catch (err) {
    return res.status(500).json({ message: 'Failed to preview leave adjustment' });
  }
};