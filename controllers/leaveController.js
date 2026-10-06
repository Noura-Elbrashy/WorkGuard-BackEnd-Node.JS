
// const mongoose = require('mongoose'); 
// const Leave = require('../models/leave.model');
// const User = require('../models/User');
// const Attendance = require('../models/Attendance');
// const Branch = require('../models/Branch');
// const UserLeaveYear= require('../models/UserLeaveYear')
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const getResponsibleAdmins = require('../helpers/getResponsibleAdmins');
// const scopeGuard                        = require('../security/scopeGuard');

// const Log = require('../models/Log');
// const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
// const { sendAlert } = require('../config/nodemailer');
// const { APPLIED_STATUS } = require('../constants/appliedStatus');
// const getHolidaysMap = require('../helpers/getHolidaysMap');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const assertCanManageLeave =
//   require('../helpers/assertCanManageLeave');

// // تنسيق HTML للإيميلات (قابل للتعديل لاحقًا)
// function adminNewLeaveHtml({ user, leave, branch }) {
//   return `
//     <h2>طلب إجازة جديد</h2>
//     <p><strong>الموظف:</strong> ${user.name} (${user.email})</p>
//     <p><strong>الفرع:</strong> ${branch?.name || '-'}</p>
//     <p><strong>النوع:</strong> ${leave.leaveType}</p>
//     <p><strong>الفترة:</strong>
//       من ${new Date(leave.startDate).toLocaleDateString()}
//       إلى ${new Date(leave.endDate).toLocaleDateString()}
//     </p>
//     <p><strong>عدد الأيام:</strong> ${leave.totalDays}</p>
//     <p><strong>السبب:</strong> ${leave.reason || '-'}</p>
//     <p>
//       <a href="${process.env.FRONTEND_URL || '#'}">
//         فتح لوحة الإجازات
//       </a>
//     </p>
//   `;
// }


// function userLeaveResultHtml({ user, leave, action }) {
//   if (action === 'approved') {
//     const paid = leave.metadata?.paidDays ?? 0;
//     const unpaid = leave.metadata?.unpaidDays ?? 0;

//     return `
//       <h2>تمت الموافقة على إجازتك</h2>
//       <p>مرحبًا ${user.name}</p>
//       <p>
//         تمت الموافقة على طلب الإجازة من
//         ${new Date(leave.startDate).toLocaleDateString()}
//         إلى
//         ${new Date(leave.endDate).toLocaleDateString()}
//       </p>
//       <p>أيام مدفوعة: ${paid}</p>
//       <p>أيام غير مدفوعة: ${unpaid}</p>
//       <p>لمتابعة التفاصيل، يرجى الدخول إلى النظام.</p>
//     `;
//   }

//   return `
//     <h2>تم رفض طلب الإجازة</h2>
//     <p>مرحبًا ${user.name}</p>
//     <p>
//       طلب الإجازة من
//       ${new Date(leave.startDate).toLocaleDateString()}
//       إلى
//       ${new Date(leave.endDate).toLocaleDateString()}
//       تم رفضه.
//     </p>
//     <p><strong>سبب الرفض:</strong> ${leave.rejectionReason || 'لم يتم ذكر سبب'}</p>
//     <p>للاستفسار، يرجى التواصل مع الإدارة.</p>
//   `;
// }



// // مساعدة: iterate أيام بين تاريخين (بما فيهم)
// function iterateDatesInclusive(start, end) {
//   const dates = [];
//   const cur = new Date(start);
//   cur.setHours(0,0,0,0);
//   const last = new Date(end);
//   last.setHours(0,0,0,0);
//   while (cur.getTime() <= last.getTime()) {
//     dates.push(new Date(cur));
//     cur.setDate(cur.getDate() + 1);
//   }
//   return dates;
// }

// function isoDate(d) {
//   const x = new Date(d);
//   const y = x.getFullYear();
//   const m = String(x.getMonth() + 1).padStart(2, '0');
//   const dd = String(x.getDate()).padStart(2, '0');
//   return `${y}-${m}-${dd}`;
// }

// exports.submitLeave = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     // req.user.userId || req.user.id;
//     const { leaveType, startDate, endDate, reason, branchId } = req.body;

//     /* =========================
//        1️⃣ Basic validation
//     ========================= */
//     if (!leaveType || !startDate || !endDate || !branchId) {
//       return res.status(400).json({ message: 'Missing required fields' });
//     }

//     const sDate = new Date(startDate);
//     const eDate = new Date(endDate);
//     sDate.setHours(0, 0, 0, 0);
//     eDate.setHours(0, 0, 0, 0);

//     if (isNaN(sDate) || isNaN(eDate)) {
//       return res.status(400).json({ message: 'Invalid date format' });
//     }

//     if (sDate > eDate) {
//       return res.status(400).json({
//         message: 'startDate must be before endDate'
//       });
//     }

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);
//     const isAdmin = req.user.role === 'admin';

//     if (sDate < today && !isAdmin) {
//       return res.status(400).json({
//         message: 'Cannot submit leave for past dates'
//       });
//     }

//     /* =========================
//        2️⃣ Load user + branch permission
//     ========================= */
//     const user = await User.findById(userId)
//       .select('name email branches role')
//       .lean();

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const allowedBranches = (user.branches || []).map(String);
//     if (!allowedBranches.includes(String(branchId))) {
//       return res.status(403).json({
//         message: 'You are not allowed to submit leave for this branch'
//       });
//     }

//     const branch = await Branch.findById(branchId)
//   .select('name')
//   .lean();

// const branchName = branch?.name || '—';
// const leaveTypeLabelMap = {
//   annual: 'Annual Leave',
//   sick: 'Sick Leave',
//   unpaid: 'Unpaid Leave'
// };

// const leaveTypeLabel =
//   leaveTypeLabelMap[leaveType] || leaveType;

//     /* =========================
//        3️⃣ Load effective Leave Policy
//     ========================= */
//     const policy = await getEffectiveLeaveSettings({
//       userId,
//       role: user.role,
//       branchId
//     });

//     // ❌ Policy level blocking
//     if (leaveType === 'annual' && policy.annualDays <= 0) {
//       return res.status(400).json({
//         message: 'Annual leave is not allowed by policy'
//       });
//     }

//     if (leaveType === 'sick' && policy.sickDays <= 0) {
//       return res.status(400).json({
//         message: 'Sick leave is not allowed by policy'
//       });
//     }

//     if (leaveType === 'unpaid' && policy.unpaidAllowed === false) {
//       return res.status(400).json({
//         message: 'Unpaid leave is not allowed by policy'
//       });
//     }

//     /* =========================
//        4️⃣ Overlap check
//     ========================= */
//     const overlap = await Leave.findOne({
//       user: userId,
//       status: { $in: ['pending', 'approved'] },
//       startDate: { $lte: eDate },
//       endDate: { $gte: sDate }
//     });

//     if (overlap) {
//       return res.status(400).json({
//         message: 'You already have a leave request overlapping this period'
//       });
//     }

//     /* =========================
//        5️⃣ Effective working days
//     ========================= */
//     const days = iterateDatesInclusive(sDate, eDate);

//     const holidays = await getHolidaysMap({
//       startDate: sDate,
//       endDate: eDate,
//       branchId
//     });

//   const effectiveDays = days.filter(d => {
//   const iso = isoDate(d);

//   // 1️⃣ استبعاد الإجازات الرسمية
//   if (holidays.has(iso)) return false;

//   // 2️⃣ استبعاد أيام مش من الدوام
//   const weekday = d.toLocaleString('en-US', { weekday: 'long' });
//   if (
//     Array.isArray(user.workingDaysNames) &&
//     !user.workingDaysNames.includes(weekday)
//   ) {
//     return false;
//   }

//   return true; // ✅ يوم دوام فعلي
// });


//     if (effectiveDays.length === 0) {
//       return res.status(400).json({
//         message: 'Selected period contains no working days'
//       });
//     }

//     /* =========================
//        6️⃣ Year balance check (NO deduction)
//     ========================= */
//     const leaveYear = sDate.getFullYear();

//     const yearDoc = await UserLeaveYear.findOne({
//       user: userId,
//       year: leaveYear
//     }).lean();

//     if (leaveType === 'annual') {
//       const remaining =
//         (yearDoc?.annual.total ?? policy.annualDays) -
//         (yearDoc?.annual.usedPaid ?? 0);

//       if (remaining <= 0) {
//         return res.status(400).json({
//           message: 'Annual leave balance exhausted. Choose unpaid leave.'
//         });
//       }
//     }

//     if (leaveType === 'sick') {
//       const remaining =
//         (yearDoc?.sick.total ?? policy.sickDays) -
//         (yearDoc?.sick.usedPaid ?? 0);

//       if (remaining <= 0) {
//         return res.status(400).json({
//           message: 'Sick leave balance exhausted. Choose unpaid leave.'
//         });
//       }
//     }

//     /* =========================
//        7️⃣ Create leave (PENDING)
//     ========================= */
//     const leave = await Leave.create({
//       user: userId,
//       branch: branchId,
//       leaveType,
//       startDate: sDate,
//       endDate: eDate,
//       leaveYear,
//       totalDays: effectiveDays.length,
//       reason,
//       status: 'pending',
//       isPaid: false,


//       metadata: {
//         submittedDays: effectiveDays.length,
//         effectiveDates: effectiveDays.map(d => isoDate(d)),
//         policySnapshot: policy,
//         branchName
//       }
//     });

//     await Log.create({
//       userId,
//       action: 'submitLeave',
//       status: 'success',
//       metadata: { leaveId: leave._id }
//     });
// try {
//   await sendAlert(
//     user.email,
//     'Leave Request Submitted',
//     `
//       <h3>Leave Request Submitted</h3>

//       <p>Dear ${user.name},</p>

//       <p>
//         Your leave request has been successfully submitted and is currently pending approval.
//       </p>

//     <p><strong>Branch:</strong> ${branchName}</p>
// <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>


//       <p><strong>Leave Period:</strong>
//         From ${sDate.toLocaleDateString()}
//         to ${eDate.toLocaleDateString()}
//       </p>

//       <p><strong>Total Requested Days:</strong> ${effectiveDays.length}</p>

//       <p>
//         You will be notified once a decision has been made.
//       </p>

//       <p>Best regards,<br/>Human Resources Department</p>
//     `,
//     true
//   );
// } catch (e) {
//   console.warn('Submit leave confirmation email failed:', e.message);
// }

// // const admins = await User.find({
// //   role: 'admin',
// //   isActive: true
// // }).select('email').lean();
// const admins = await getResponsibleAdmins(branchId);


// if (admins.length) {
//   const adminEmails = admins.map(a => a.email).filter(Boolean);

//   try {
//    await sendAlert(
//   adminEmails,
//   'New Leave Request Pending Approval',
//   `
//     <h3>New Leave Request</h3>

//     <p><strong>Employee:</strong> ${user.name}</p>
//     <p><strong>Branch:</strong> ${branchName}</p>
//     <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>

//     <p><strong>Period:</strong>
//       From ${sDate.toLocaleDateString()}
//       to ${eDate.toLocaleDateString()}
//     </p>

//     <p><strong>Total Days:</strong> ${effectiveDays.length}</p>

//     <p>Please review the request in the system.</p>
//   `,
//   true
// );

//   } catch (e) {
//     console.warn('Admin leave notification failed:', e.message);
//   }
// }


//     return res.status(201).json({
//       message: 'Leave submitted successfully',
//       leave
//     });

//   } catch (err) {
//     console.error('submitLeave error:', err);

//     return res.status(500).json({
//       message: 
//       //err.message || 
//       'Failed to submit leave'
//     });
//   }
// };



// exports.getEffectiveLeavePolicyForUser = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { date } = req.query;

//     if (!userId) {
//       return res.status(400).json({
//         message: 'userId is required'
//       });
//     }

//     const user = await User.findById(userId)
//       .select('role branch')
//       .lean();
      
// //ObjectId validation
//       if (!mongoose.Types.ObjectId.isValid(userId)) {
//   return res.status(400).json({ message: 'Invalid userId' });
// }

//     if (!user) {
//       return res.status(404).json({
//         message: 'User not found'
//       });
//     }

//     const policy = await getEffectiveLeaveSettings({
//       userId,
//       role: user.role,
//       branchId: user.branch,
//       date: date ? new Date(date) : new Date()
//     });

//     return res.json({
//       userId,
//       date: date || new Date(),
//       policy
//     });

//   } catch (err) {
//     console.error('getEffectiveLeavePolicyForUser error:', err);
//     return res.status(500).json({
//       message: 
//       //err.message
//         'Failed to load effective leave policy'
//     });
//   }
// };

// exports.getUserLeaveYear = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     //scope check
//     const isAdmin = req.user.role === 'admin';
// const isOwner = String(req.user._id) === String(userId);

// if (!isAdmin && !isOwner) {
//   return res.status(403).json({ message: 'Forbidden' });
// }

// if (isAdmin) {
//   const allowed = await scopeGuard.canAccessUser(req.user, userId);
//   if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// }


//     const year =
//       Number(req.query.year) || new Date().getFullYear();

//     if (!userId) {
//       return res.status(400).json({
//         message: 'userId is required'
//       });
//     }

//     const record = await UserLeaveYear.findOne({
//       user: userId,
//       year
//     }).lean();

//     if (!record) {
//       return res.json({
//         userId,
//         year,
//         exists: false,
//         message: 'No leave year record found'
//       });
//     }

//     const remainingAnnual =
//       Math.max(
//         0,
//         record.annual.total -
//         record.annual.usedPaid 
//         // -
//         // record.annual.usedUnpaid
//       );

//     const remainingSick =
//       Math.max(
//         0,
//         record.sick.total -
//         record.sick.usedPaid
//       );

//     return res.json({
//       userId,
//       year,
//       exists: true,

//       annual: {
//         total: record.annual.total,
//         usedPaid: record.annual.usedPaid,
//         // usedUnpaid: record.annual.usedUnpaid,
//         remaining: remainingAnnual
//       },

//       sick: {
//         total: record.sick.total,
//         usedPaid: record.sick.usedPaid,
//         remaining: remainingSick
//       },

//       unpaid: record.unpaid,

//       meta: {
//         generatedFrom: record.generatedFrom,
//         effectiveFrom: record.effectiveFrom,
//         effectiveTo: record.effectiveTo,
//         lastCalculatedAt: record.lastCalculatedAt
//       }
//     });

//   } catch (err) {
//     console.error('getUserLeaveYear error:', err);
//     return res.status(500).json({
//       message:
//       // err.message || 
//       'Failed to load leave year'
//     });
//   }
// };

// exports.getLeaves = async (req, res) => {
//   try {
//     const {
//       userId,
//       status,
//       year,
//       page = 1,
//       limit = 20
//     } = req.query;

//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     const query = {};

//     /* =========================
//        Role-based visibility
//     ========================= */

//     // 👤 Employee → يشوف طلباته بس
//     if (req.user.role !== 'admin') {
//       query.user =req.user._id;
//       //  req.user.id || req.user.userId;
//     }

//     // 🟢 Admin
//     if (req.user.role === 'admin') {

//       // ✅ Super Admin
//       if (req.user.adminScope?.type === 'GLOBAL') {
//         if (userId) {
//           query.user = userId;
//         }
//       }

//       // ✅ Branch Admin
//       if (req.user.adminScope?.type === 'BRANCH') {
//         query.branch = {
//           $in: req.user.adminScope.branches
//         };
//       }
//     }

//     /* =========================
//        Filters
//     ========================= */

//     if (year) {
//       const y = Number(year);
//       const start = new Date(y, 0, 1);
//       const end = new Date(y, 11, 31, 23, 59, 59);

//       query.startDate = { $lte: end };
//       query.endDate = { $gte: start };
//     }

//     if (status) {
//       query.status = status;
//     }

//     /* =========================
//        Query
//     ========================= */

//     const [leaves, total] = await Promise.all([
//       Leave.find(query)
//         .populate('user decidedBy', 'name email')
//         .sort({ createdAt: -1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       Leave.countDocuments(query)
//     ]);

//     return res.json({
//       leaves,
//       pagination: {
//         total,
//         page: pageNum,
//         pages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('getLeaves error:', err);
//     return res.status(500).json({
//       message: 'Failed to fetch leaves',
//      // error: err.message
//     });
//   }
// };


// exports.getLeaveById = async (req, res) => {
//   try {
//     const leave = await Leave.findById(req.params.id)
//      .populate('user decidedBy', 'name email')
//       .lean();

//     //scope check

//       const isAdmin = req.user.role === 'admin';
// const isOwner = String(leave.user._id) === String(req.user._id);

// if (!isAdmin && !isOwner) {
//   return res.status(403).json({ message: 'Forbidden' });
// }

// // لو admin → scope check
// if (isAdmin) {
//   const allowed = await scopeGuard.canAccessUser(req.user, leave.user._id);
//   if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// }


//     if (!leave) {
//       return res.status(404).json({ message: 'Leave not found' });
//     }

//     return res.json({ leave });

//   } catch (err) {
//     console.error('getLeaveById error:', err);
//     return res.status(500).json({
//       message: 'Failed to fetch leave',
//      // error: err.message
//     });
//   }
// };

// exports.getLeaveAvailability = async (req, res) => {
//   try {
//     const userId =req.user._id;
//     //  req.user.userId || req.user.id;
//     const year = Number(req.query.year) || new Date().getFullYear();
//     const branchId = req.query.branchId;

//     if (!branchId) {
//       return res.status(400).json({ message: 'branchId is required' });
//     }

//     const user = await User.findById(userId)
//       .select('role')
//       .lean();

//     const policy = await getEffectiveLeaveSettings({
//       userId,
//       role: user.role,
//       branchId
//     });

//     const yearDoc = await UserLeaveYear.findOne({
//       user: userId,
//       year
//     }).lean();

//     const annualRemaining =
//       (yearDoc?.annual.total ?? policy.annualDays) -
//       (yearDoc?.annual.usedPaid ?? 0);

//     const sickRemaining =
//       (yearDoc?.sick.total ?? policy.sickDays) -
//       (yearDoc?.sick.usedPaid ?? 0);

//     return res.json({
//       year,
//       allowed: {
//         annual: policy.annualDays > 0 && annualRemaining > 0,
//         sick: policy.sickDays > 0 && sickRemaining > 0,
//         unpaid: policy.unpaidAllowed
//       },
//       remaining: {
//         annual: Math.max(annualRemaining, 0),
//         sick: Math.max(sickRemaining, 0)
//       }
//     });

//   } catch (err) {
//     return res.status(500).json({
//       message: 'Failed to load leave availability',
//       //error: err.message
//     });
//   }
// };

// exports.getLeaveBreakdown = async (req, res) => {
//   try {
//     const leaveId = req.params.id;
//     if (!leaveId) {
//       return res.status(400).json({ message: 'leave id required' });
//     }

//     const leave = await Leave.findById(leaveId).lean();
//     if (!leave) {
//       return res.status(404).json({ message: 'Leave not found' });
//     }

//     const user = await User.findById(leave.user)
//       .select('name email')
//       .lean();
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     /* =========================
//        Helpers
//     ========================= */
//     const isoDate = (d) => {
//       const x = new Date(d);
//       x.setHours(0, 0, 0, 0);
//       return x.toISOString().slice(0, 10);
//     };

//     const start = new Date(leave.startDate);
//     start.setHours(0, 0, 0, 0);

//     const end = new Date(leave.endDate);
//     end.setHours(0, 0, 0, 0);

//     /* =========================
//        Build days range
//     ========================= */
//     const days = [];
//     for (
//       let dt = new Date(start);
//       dt.getTime() <= end.getTime();
//       dt.setDate(dt.getDate() + 1)
//     ) {
//       const dayStart = new Date(dt);
//       dayStart.setHours(0, 0, 0, 0);
//       days.push({
//         date: new Date(dayStart),
//         iso: isoDate(dayStart)
//       });
//     }

//     /* =========================
//        Load attendances in range
//     ========================= */
//     const rangeStart = new Date(start);
//     const rangeEnd = new Date(end);
//     rangeEnd.setHours(23, 59, 59, 999);

//     const attendances = await Attendance.find({
//       user: leave.user,
//       checkInTime: { $gte: rangeStart, $lte: rangeEnd },
//       $or: [
//         { invalidated: { $exists: false } },
//         { invalidated: false }
//       ]
//     }).lean();

//     const attByIso = Object.create(null);
//     for (const a of attendances) {
//       const d = new Date(a.checkInTime);
//       d.setHours(0, 0, 0, 0);
//       const iso = d.toISOString().slice(0, 10);

//       if (!attByIso[iso]) attByIso[iso] = [];
//       attByIso[iso].push({
//         _id: a._id,
//         checkInTime: a.checkInTime,
//         checkOutTime: a.checkOutTime,
//         dayStatus: a.dayStatus,
//         lateMinutes: a.lateMinutes || 0,
//         earlyLeaveMinutes: a.earlyLeaveMinutes || 0,
//         notes: a.notes || ''
//       });
//     }

//     /* =========================
//        Leave metadata (per-day)
//     ========================= */
//     const meta = leave.metadata || {};
//     const paidDatesSet = new Set(
//       Array.isArray(meta.paidDates) ? meta.paidDates.map(String) : []
//     );
//     const unpaidDatesSet = new Set(
//       Array.isArray(meta.unpaidDates) ? meta.unpaidDates.map(String) : []
//     );

//     /* =========================
//        Holidays
//     ========================= */
//     const holidays = await getHolidaysMap({
//       startDate: leave.startDate,
//       endDate: leave.endDate,
//       branchId: leave.branch
//     });

//     /* =========================
//        Build breakdown
//     ========================= */
//     const breakdown = days.map(d => {
//       const iso = d.iso;
//       const holiday = holidays.get(iso) || null;
//       const att = attByIso[iso] || [];
//       const hasAttendance = att.length > 0;

//       let appliedStatus;

//       // 1️⃣ Holiday always wins
//       if (holiday) {
//         appliedStatus = APPLIED_STATUS.HOLIDAY;

//       // 2️⃣ Approved leave → decision source of truth
//       } else if (leave.status === 'approved') {
//         if (paidDatesSet.has(iso)) {
//           appliedStatus = APPLIED_STATUS.LEAVE_PAID;
//         } else if (unpaidDatesSet.has(iso)) {
//           appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
//         } else {
//           appliedStatus = APPLIED_STATUS.UNASSIGNED;
//           // appliedStatus = leave.isPaid
//           //   ? APPLIED_STATUS.LEAVE_PAID
//           //   : APPLIED_STATUS.LEAVE_UNPAID;
//         }

//       // 3️⃣ Pending leave
//       } else if (leave.status === 'pending') {
//         appliedStatus = APPLIED_STATUS.PENDING;

//       // 4️⃣ Fallback
//       } else {
//         appliedStatus = APPLIED_STATUS.UNASSIGNED;
//       }

//       const isLeaveDay = [
//         APPLIED_STATUS.LEAVE_PAID,
//         APPLIED_STATUS.LEAVE_UNPAID
//       ].includes(appliedStatus);

//       return {
//         date: iso,
//         weekday: d.date.toLocaleString('en-US', { weekday: 'long' }),

//         // 🔍 Attendance (display only)
//         hasAttendance,
//         attendanceCount: att.length,
//         attendances: att,

//         // 🎯 Decision (deduction logic)
//         appliedStatus,
//         leaveApplied: isLeaveDay,
//         deductionActive: isLeaveDay,

//         holiday: holiday
//           ? { name: holiday.name, scope: holiday.scope }
//           : null
//       };
//     });

//     /* =========================
//        Response
//     ========================= */
//     return res.json({
//       leave: {
//         _id: leave._id,
//         leaveType: leave.leaveType,
//         startDate: leave.startDate,
//         endDate: leave.endDate,
//         totalDays: leave.totalDays,
//         status: leave.status,
//         metadata: leave.metadata || {}
//       },
//       user: {
//         _id: user._id,
//         name: user.name,
//         email: user.email
//       },
//       breakdown
//     });

//   } catch (err) {
//     console.error('getLeaveBreakdown error:', err);
//     return res.status(500).json({
//       message: 'Failed to get breakdown',
//       //error: err.message
//     });
//   }
// };

// exports.approveLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId = req.params.id;
//     const actorId = req.user._id;
//     // req.user.userId || req.user.id;

//     /* =========================
//        1️⃣ Load Leave
//     ========================= */
//     const leave = await Leave.findById(leaveId).session(session);
//     if (!leave) throw new Error('Leave not found');

//     assertCanManageLeave(req, leave);

//     if (leave.status !== 'pending') {
//       throw new Error(`Cannot approve leave with status: ${leave.status}`);
//     }

//     leave.leaveYear = new Date(leave.startDate).getFullYear();

//     /* =========================
//        2️⃣ Load User
//     ========================= */
//     const user = await User.findById(leave.user).session(session);
//     if (!user) throw new Error('User not found');

//     /* =========================
//        3️⃣ Resolve Branch + Policy
//     ========================= */
//     const branchId =
//       leave.branch ||
//       user.branch ||
//       user.employmentHistory?.slice(-1)[0]?.branch;

//     if (!branchId) {
//       throw new Error('Cannot resolve branch for leave approval');
//     }

//     const branch = await Branch.findById(branchId)
//       .select('name')
//       .lean()
//       .session(session);

//     const settings = await getEffectiveLeaveSettings({
//       userId: user._id,
//       role: user.role || null,
//       branchId
//     });

//     leave.metadata = {
//       ...(leave.metadata || {}),
//       settingsSnapshot: settings
//     };

//     /* =========================
//        4️⃣ Build Applicable Days
//     ========================= */
//     const allDays = iterateDatesInclusive(
//       new Date(leave.startDate),
//       new Date(leave.endDate)
//     );

//     const holidays = await getHolidaysMap({
//       startDate: leave.startDate,
//       endDate: leave.endDate,
//       branchId
//     });

//     const daysToApply = allDays.filter(d => {
//       const iso = isoDate(d);
//       return !holidays.has(iso);
//     });

//     /* =========================
//        5️⃣ Load / Init UserLeaveYear
//     ========================= */
//     const yearDoc =
//       (await UserLeaveYear.findOne({
//         user: user._id,
//         year: leave.leaveYear
//       }).session(session)) ||
//   new UserLeaveYear({
//   user: user._id,
//   year: leave.leaveYear,

//   annual: {
//     total: settings.annualDays,
//     usedPaid: 0
//   },

//   sick: {
//     total: settings.sickDays,
//     usedPaid: 0
//   },

//   unpaid: {
//     absentDays: 0,
//     unpaidLeaveDays: 0
//   },

//   lastCalculatedAt: new Date()
// });

// let paidDays = 0;
// let unpaidDays = 0;

// if (leave.leaveType === 'unpaid') {
//   paidDays = 0;
//   unpaidDays = daysToApply.length;
// } else {
//   const availablePaid =
//     leave.leaveType === 'annual'
//       ? yearDoc.annual.total - yearDoc.annual.usedPaid
//       : yearDoc.sick.total - yearDoc.sick.usedPaid;

//   paidDays = Math.min(availablePaid, daysToApply.length);
//   unpaidDays = daysToApply.length - paidDays;

//   if (unpaidDays > 0 && settings?.unpaidAllowed === false) {
//     throw new Error('Unpaid leave is not allowed by policy');
//   }
// }

//     // const availablePaid =
//     //   leave.leaveType === 'annual'
//     //     ? yearDoc.annual.total - yearDoc.annual.usedPaid
//     //     : yearDoc.sick.total - yearDoc.sick.usedPaid;

//     // const paidDays = Math.min(availablePaid, daysToApply.length);
//     // const unpaidDays = daysToApply.length - paidDays;

    
//     // if (unpaidDays > 0 && settings?.unpaidAllowed === false) {
//     //   throw new Error('Unpaid leave is not allowed by policy');
//     // }

//     /* =========================
//        6️⃣ Update Year Counters
//     ========================= */
//     if (leave.leaveType === 'annual') {
//       yearDoc.annual.usedPaid += paidDays;
//       // yearDoc.annual.usedUnpaid += unpaidDays;
     

//     }

//     if (leave.leaveType === 'sick') {
//       yearDoc.sick.usedPaid += paidDays;
//     }

//     // 🔴 Unpaid Leave / unpaid days → salary only (NOT balance)
// if (unpaidDays > 0) {
//   yearDoc.unpaid.unpaidLeaveDays =
//     (yearDoc.unpaid?.unpaidLeaveDays || 0) + unpaidDays;
// }
//     yearDoc.lastCalculatedAt = new Date();
//     await yearDoc.save({ session });

// //     /* =========================
// //        7️⃣ Apply Attendance
// //     ========================= */
//     const paidDates = [];
//     const unpaidDates = [];
//     let paidLeft = paidDays;
// leave.metadata.effectiveDates = daysToApply.map(d => isoDate(d));

// //     for (const day of daysToApply) {
// //       const dayEnd = new Date(day);
// //       dayEnd.setHours(23, 59, 59, 999);

// //       const status = paidLeft > 0 ? 'leave_paid' : 'leave_unpaid';

// //       let att = await Attendance.findOne({
// //         user: user._id,
// //         checkInTime: { $gte: day, $lte: dayEnd },
// //         invalidated: { $ne: true }
// //       }).session(session);

// //       if (!att) {
// //         att = new Attendance({
// //           user: user._id,
// //           branch: branchId,
// //           checkInTime: day,
// //           dayStatus: status,
// //           deviceId: 'system',
// //           deviceFingerprint: 'system.leave',
// //           isRemoteCheckin: true,
// //           approved: true,
// //           notes: 'Auto-applied by approved leave'
// //         });
// //       } else {
// //         att.dayStatus = status;
// //         att.notes = 'Overridden by approved leave';
// //       }

// //       att.metadata = {
// //         ...(att.metadata || {}),
// //         overriddenByLeave: true,
// //         leaveId: leave._id
// //       };

// //       await att.save({ session });

// //       if (paidLeft > 0) {
// //         paidDates.push(isoDate(day));
// //         paidLeft--;
// //       } else {
// //         unpaidDates.push(isoDate(day));
// //       }
// //     }

//     /* =========================
//        8️⃣ Finalize Leave
//     ========================= */
//     leave.status = 'approved';
//     leave.decision = 'approved';
//     leave.decidedBy = actorId;
//     leave.decidedAt = new Date();

//     leave.isPaid = unpaidDays === 0;
//     leave.metadata.paidDays = paidDays;
//     leave.metadata.unpaidDays = unpaidDays;
//     leave.metadata.paidDates = paidDates;
//     leave.metadata.unpaidDates = unpaidDates;

//     await leave.save({ session });

//     await Log.create([{
//       userId: actorId,
//       action: 'approveLeave',
//       status: 'success',
//       metadata: { leaveId, paidDays, unpaidDays }
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//      /* =========================
//        9️⃣ Recalculate Days
//     ========================= */
//     for (const d of allDays) {
//       await recalculateDayForUser(user._id, d).catch(() => {});
//     }

//     //send email
//  try {await sendAlert(
//   user.email,
//   'Leave Request Approved',
//   `
//     <h3>Leave Request Approved</h3>

//     <p>Dear ${user.name},</p>

//     <p>
//       Your leave request has been approved in accordance with the company’s leave policy.
//     </p>

//     <p><strong>Leave Type:</strong> ${leave.leaveType}</p>

//     <p><strong>Leave Period:</strong>
//       From ${leave.startDate.toLocaleDateString()}
//       to ${leave.endDate.toLocaleDateString()}
//     </p>

//     <p><strong>Total Days:</strong> ${leave.totalDays}</p>

//     <p>
//       <strong>Days Breakdown:</strong><br/>
//       - Paid Days: ${paidDays}<br/>
//       - Unpaid Days: ${unpaidDays}
//     </p>

//     ${
//       unpaidDays > 0
//         ? `<p style="color:#b00020;">
//             ⚠️ This leave includes unpaid days and may result in salary deductions in accordance with company policy.
//           </p>`
//         : ''
//     }

//     <p>
//       For more details regarding your remaining balance or the applied leave policy,
//       please refer to the system.
//     </p>

//     <p>Best regards,<br/>Human Resources Department</p>
//   `,
//   true
// );
// } catch (emailErr) {
//   console.warn(
//     'Approve leave email failed:',
//     emailErr?.message
//   );

//   await Log.create({
//     userId: actorId,
//     action: 'notifyUserLeaveApproved',
//     status: 'error',
//     reason: emailErr?.message,
//     metadata: {
//       leaveId: leave._id,
//       to: user.email
//     }
//   }).catch(() => {});
// }

   

//     return res.json({
//       message: 'Leave approved successfully',
//       leave
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(400).json({
//       message:
//       // err.message || 
//       'Failed to approve leave'
//     });
//   }
// };


// exports.rejectLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId = req.params.id;
//     const { rejectionReason } = req.body;
//     const actorId =req.user._id;
//     //  req.user.userId || req.user.id;
//     const actorRole = req.user.role;
//     const isAdmin = actorRole === 'admin';

//     /* =========================
//        1️⃣ Load Leave
//     ========================= */
//     const leave = await Leave.findById(leaveId).session(session);
//     if (!leave) {
//       throw new Error('Leave not found');
//     }
// assertCanManageLeave(req, leave);

//     if (leave.status !== 'pending') {
//       throw new Error(`Cannot reject leave with status: ${leave.status}`);
//     }

//     const rejectedBy = isAdmin ? 'admin' : 'employee';

//     /* =========================
//        2️⃣ Apply Rejection
//        (Single Source of Truth)
//     ========================= */
//     leave.status = 'rejected';
//     leave.decision = 'rejected';
//     leave.decidedBy = actorId;
//     leave.decidedAt = new Date();
//     leave.rejectionReason = rejectionReason || 'Not specified';
//     leave.metadata = {
//       ...(leave.metadata || {}),
//       rejectedBy
//     };

//     await leave.save({ session });

//     /* =========================
//        3️⃣ Log Action
//     ========================= */
//     await Log.create([{
//       userId: actorId,
//       action: 'rejectLeave',
//       status: 'success',
//       reason: leave.rejectionReason,
//       metadata: {
//         leaveId: leave._id,
//         targetUser: leave.user,
//         rejectedBy
//       }
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     /* =========================
//        4️⃣ Notify User (Outside TX)
//     ========================= */
//     try {
//       const user = await User.findById(leave.user)
//         .select('name email')
//         .lean();

//       await sendAlert(
//         user.email,
//         'Leave Request Rejected',
//         `
//           <h3>Leave Request Rejected</h3>

//           <p>Dear ${user.name},</p>

//           <p>
//             Your leave request from
//             ${leave.startDate.toLocaleDateString()}
//             to
//             ${leave.endDate.toLocaleDateString()}
//             has been rejected.
//           </p>

//           <p>
//             <strong>Reason:</strong><br/>
//             ${leave.rejectionReason}
//           </p>

//           <p>
//             If you need further clarification, please contact
//             the Human Resources department.
//           </p>

//           <p>Best regards,<br/>Human Resources Department</p>
//         `,
//         true
//       );

//       await Log.create({
//         userId: actorId,
//         action: 'notifyUserLeaveRejected',
//         status: 'success',
//         metadata: {
//           leaveId: leave._id,
//           to: user.email
//         }
//       });
//     } catch (e) {
//       await Log.create({
//         userId: actorId,
//         action: 'notifyUserLeaveRejected',
//         status: 'error',
//         reason: e.message,
//         metadata: { leaveId: leave._id }
//       }).catch(() => {});
//     }

//     return res.json({
//       message: 'Leave rejected successfully',
//       leave
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     return res.status(400).json({
//       message:
//       // err.message ||
//        'Failed to reject leave'
//     });
//   }
// };




// exports.cancelLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId = req.params.id;
//     const actorId = req.user._id;
//     // req.user.userId || req.user.id;
//     const actorRole = req.user.role;
//     const isAdmin = actorRole === 'admin';

//     /* =========================
//        1️⃣ Load Leave
//     ========================= */
//     const leave = await Leave.findById(leaveId).session(session);
//     if (!leave) throw new Error('Leave not found');

//     assertCanManageLeave(req, leave);

//   const actorUser = await User.findById(actorId)
//   .select('name email')
//   .lean();

// const cancelledBy = {
//   role: isAdmin ? 'admin' : 'employee',
//   userId: actorId,
//   name: actorUser?.name || actorUser?.email || 'System'
// };



//     /* =========================
//        🟡 Pending → simple cancel
//     ========================= */
//     if (leave.status === 'pending') {
//       leave.status = 'cancelled';
//       leave.decision = 'cancelled';
//       leave.decidedBy = actorId;
//       leave.decidedAt = new Date();
//       leave.metadata = {
//         ...(leave.metadata || {}),
//         cancelledBy,cancelledAt: new Date(),
//   cancelledBeforeStart:
//     new Date() < new Date(leave.startDate)
//       };

//       await leave.save({ session });

//       await Log.create([{
//         userId: actorId,
//         action: 'cancelLeave',
//         status: 'success',
//         metadata: {
//           leaveId: leave._id,
//           previousStatus: 'pending',
//           cancelledBy
//         }
//       }], { session });

//       await session.commitTransaction();
//       session.endSession();

//       // 📧 Notify user
//       try {
//         const user = await User.findById(leave.user)
//           .select('name email')
//           .lean();

//         await sendAlert(
//           user.email,
//           'Leave Request Cancelled',
//           `
//             <h3>Leave Request Cancelled</h3>

//             <p>Dear ${user.name},</p>

//             <p>
//               Your pending leave request from
//               ${leave.startDate.toLocaleDateString()}
//               to
//               ${leave.endDate.toLocaleDateString()}
//               has been cancelled.
//             </p>

//             <p>If you need to submit a new request, please do so through the system.</p>

//             <p>Best regards,<br/>Human Resources Department</p>
//           `,
//           true
//         );
//       } catch (_) {}

//       return res.json({
//         message: 'Pending leave cancelled successfully',
//         leave
//       });
//     }

//     /* =========================
//        🔴 Approved → ADMIN ONLY
//     ========================= */
//     if (leave.status !== 'approved') {
//       throw new Error('Leave cannot be cancelled in current state');
//     }

//     if (!isAdmin) {
//       throw new Error('Only admin can cancel approved leave');
//     }
// const summaries = await DailyAttendanceSummary.find({
//   user: leave.user,
//   date: { $gte: leave.startDate, $lte: leave.endDate },
//   'adminOverride.applied': true
// }).lean();

// if (summaries.length) {
//   throw new Error(
//     'Cannot cancel leave: one or more days have admin override decisions'
//   );
// }

//     /* =========================
//        2️⃣ Rollback Attendance
//     ========================= */
//     // const attendances = await Attendance.find({
//     //   user: leave.user,
//     //   'metadata.overriddenByLeave': true,
//     //   'metadata.leaveId': leave._id,
//     //   invalidated: { $ne: true }
//     // }).session(session);

//     // for (const att of attendances) {
//     //   att.invalidated = true;
//     //   att.invalidatedAt = new Date();
//     //   att.invalidatedReason = 'Leave cancelled by admin';
//     //   att.dayStatus = null;
//     //   await att.save({ session });
//     // }

//     /* =========================
//        3️⃣ Rollback UserLeaveYear
//     ========================= */
//     await UserLeaveYear.updateOne(
//       { user: leave.user, year: leave.leaveYear },
//       {
//         // $inc: {
//         //   ...(leave.leaveType === 'annual' && {
//         //     'annual.usedPaid': -(leave.metadata.paidDays || 0),
//         //     'annual.usedUnpaid': -(leave.metadata.unpaidDays || 0)
//         //   }),
//         //   ...(leave.leaveType === 'sick' && {
//         //     'sick.usedPaid': -(leave.metadata.paidDays || 0)
//         //   })
//         // },

// $inc: {
//   ...(leave.leaveType === 'annual' && {
//     'annual.usedPaid': -(leave.metadata.paidDays || 0)
//   }),
//   ...(leave.leaveType === 'sick' && {
//     'sick.usedPaid': -(leave.metadata.paidDays || 0)
//   }),
//   ...(leave.metadata?.unpaidDays > 0 && {
//     'unpaid.unpaidLeaveDays': -(leave.metadata.unpaidDays || 0)
//   })
// },

//         $set: { lastCalculatedAt: new Date() }
//       },
//       { session }
//     );

//     /* =========================
//        4️⃣ Finalize Leave
//     ========================= */
//     leave.status = 'cancelled';
//     leave.decision = 'cancelled';
//     leave.decidedBy = actorId;
//     leave.decidedAt = new Date();
//     leave.metadata = {
//       ...(leave.metadata || {}),
//         cancelledBy
//   //      cancelledBy: {
//   //   role: 'admin',
//   //   userId: actorId,
//   //   name: req.user.name || req.user.email || 'Admin'
//   // }
//     };


//     await leave.save({ session });

//     await Log.create([{
//       userId: actorId,
//       action: 'cancelLeave',
//       status: 'success',
//       metadata: {
//         leaveId: leave._id,
//         previousStatus: 'approved',
//   cancelledBy      }
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     /* =========================
//        5️⃣ Recalculate Days
//     ========================= */
//     const days = iterateDatesInclusive(
//       new Date(leave.startDate),
//       new Date(leave.endDate)
//     );

//     for (const d of days) {
//       await recalculateDayForUser(leave.user, d).catch(() => {});
//     }

//     // 📧 Notify user
//     try {
//       const user = await User.findById(leave.user)
//         .select('name email')
//         .lean();

//       await sendAlert(
//         user.email,
//         'Approved Leave Cancelled',
//         `
//           <h3>Approved Leave Cancelled</h3>

//           <p>Dear ${user.name},</p>

//           <p>
//             Your approved leave from
//             ${leave.startDate.toLocaleDateString()}
//             to
//             ${leave.endDate.toLocaleDateString()}
//             has been cancelled by the administration.
//           </p>

//           <p>
//             Any previously deducted leave balance has been restored.
//           </p>

//           <p>If you have any questions, please contact HR.</p>

//           <p>Best regards,<br/>Human Resources Department</p>
//         `,
//         true
//       );
//     } catch (_) {}

//     return res.json({
//       message: 'Approved leave cancelled successfully',
//       leave
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();

//     return res.status(400).json({
//       message:
//       // err.message ||
//        'Failed to cancel leave'
//     });
//   }
// };


// exports.getLeaveSummary = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     const targetUserId = req.params.userId;
//         //scope check
// const isAdmin = req.user.role === 'admin';
// const isOwner = String(req.user._id) === String(userId);

// if (!isAdmin && !isOwner) {
//   return res.status(403).json({ message: 'Forbidden' });
// }

// if (isAdmin) {
//   const allowed = await scopeGuard.canAccessUser(req.user, userId);
//   if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// }
//     const year = Number(req.query.year) || new Date().getFullYear();

//     const yearDoc = await UserLeaveYear.findOne({
//       user: targetUserId,
//       year
//     }).lean();

//     if (!yearDoc) {
//       return res.json({
//         year,
//         annual: { total: 0, usedPaid: 0, remaining: 0 },
//         sick: { total: 0, usedPaid: 0, remaining: 0 },
//         unpaid: { absentDays: 0, unpaidLeaveDays: 0 }
//       });
//     }

//     return res.json({
//       year,
//       annual: {
//         total: yearDoc.annual.total,
//         usedPaid: yearDoc.annual.usedPaid,
//         // usedUnpaid: yearDoc.annual.usedUnpaid,
//         remaining: Math.max(
//           yearDoc.annual.total - yearDoc.annual.usedPaid,
//           0
//         )
//       },
//       sick: {
//         total: yearDoc.sick.total,
//         usedPaid: yearDoc.sick.usedPaid,
//         remaining: Math.max(
//           yearDoc.sick.total - yearDoc.sick.usedPaid,
//           0
//         )
//       },
//       unpaid: {
//         absentDays: yearDoc.unpaid?.absentDays || 0,
//         unpaidLeaveDays: yearDoc.unpaid?.unpaidLeaveDays || 0
//       }
//     });

//   } catch (err) {
//     console.error('getLeaveSummary error:', err);
//     return res.status(500).json({
//       message: 'Failed to load leave summary',
//      // error: err.message
//     });
//   }
// };

// // exports.getLeaveSummary = async (req, res) => {
// //   try {
// //     const targetUserId = req.params.userId;
// //     const year = Number(req.query.year) || new Date().getFullYear();

// //     /* =========================
// //        1️⃣ Load User
// //     ========================= */
// //     const user = await User.findById(targetUserId)
// //       .select('leaveBalance')
// //       .lean();

// //     if (!user) {
// //       return res.status(404).json({ message: 'User not found' });
// //     }

// //     /* =========================
// //        2️⃣ Policy Totals
// //        ❗ مؤقتة – لاحقًا من LeaveSettings
// //     ========================= */
// //     const POLICY_TOTALS = {
// //       annual: Number(user.leaveBalance?.annualDays ?? 21),
// //       sick: Number(user.leaveBalance?.sickDays ?? 10)
// //     };

// //     /* =========================
// //        3️⃣ Load Approved Leaves (Year Scoped)
// //     ========================= */
// //     const approvedLeaves = await Leave.find({
// //       user: targetUserId,
// //       status: 'approved',
// //       leaveYear: year
// //     }).lean();

// //     /* =========================
// //        4️⃣ Aggregate
// //     ========================= */
// //     let annualPaidUsed = 0;
// //     let annualUnpaidUsed = 0;
// //     let sickPaidUsed = 0;

// //     for (const leave of approvedLeaves) {
// //       const paid = Number(leave.metadata?.paidDays || 0);
// //       const unpaid = Number(leave.metadata?.unpaidDays || 0);

// //       if (leave.leaveType === 'annual') {
// //         annualPaidUsed += paid;     // ✔️ يخصم من الرصيد
// //         annualUnpaidUsed += unpaid; // ❌ لا يخصم
// //       }

// //       if (leave.leaveType === 'sick') {
// //         sickPaidUsed += paid;
// //       }
// //     }

// //     /* =========================
// //        5️⃣ Build Summary (SOURCE OF TRUTH)
// //     ========================= */
// //     const summary = {
// //       year,

// //       annual: {
// //         totalPaid: POLICY_TOTALS.annual,
// //         usedPaid: annualPaidUsed,
// //         usedUnpaid: annualUnpaidUsed,
// //         remaining: Math.max(
// //           POLICY_TOTALS.annual - annualPaidUsed,
// //           0
// //         )
// //       },

// //       sick: {
// //         totalPaid: POLICY_TOTALS.sick,
// //         usedPaid: sickPaidUsed,
// //         remaining: Math.max(
// //           POLICY_TOTALS.sick - sickPaidUsed,
// //           0
// //         )
// //       }
// //     };

// //     return res.json({ summary });

// //   } catch (err) {
// //     console.error('getLeaveSummary error:', err);
// //     return res.status(500).json({
// //       message: 'Failed to load leave summary',
// //       error: err.message
// //     });
// //   }
// // };


// //-----------------------------------------------------------------------------------------------------------------------------












































// /* ============================================================
//    controllers/leaveController.js
//    ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
//    ✅ المنطق الأصلي محفوظ 100%
//    ============================================================ */

// const mongoose               = require('mongoose');
// const Leave                  = require('../models/leave.model');
// const User                   = require('../models/User');
// const Attendance             = require('../models/Attendance');
// const Branch                 = require('../models/Branch');
// const UserLeaveYear          = require('../models/UserLeaveYear');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const Log                    = require('../models/Log');
// const PayrollRun = require('../models/PayrollRun');

// const isPayrollLocked = require('../helpers/isPayrollLocked');

// const getResponsibleAdmins    = require('../helpers/getResponsibleAdmins');
// const scopeGuard              = require('../security/scopeGuard');
// const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
// const { sendAlert } = require('../config/nodemailer');
// const { APPLIED_STATUS } = require('../constants/appliedStatus');
// const getHolidaysMap          = require('../helpers/getHolidaysMap');
// const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
// const assertCanManageLeave    = require('../helpers/assertCanManageLeave');

// // ─────────────────────────────────────────────────────────────no need
// // Email templates (محفوظة كما هي)
// // ─────────────────────────────────────────────────────────────

// function adminNewLeaveHtml({ user, leave, branch }) {
//   return `
//     <h2>طلب إجازة جديد</h2>
//     <p><strong>الموظف:</strong> ${user.name} (${user.email})</p>
//     <p><strong>الفرع:</strong> ${branch?.name || '-'}</p>
//     <p><strong>النوع:</strong> ${leave.leaveType}</p>
//     <p><strong>الفترة:</strong>
//       من ${new Date(leave.startDate).toLocaleDateString()}
//       إلى ${new Date(leave.endDate).toLocaleDateString()}
//     </p>
//     <p><strong>عدد الأيام:</strong> ${leave.totalDays}</p>
//     <p><strong>السبب:</strong> ${leave.reason || '-'}</p>
//     <p><a href="${process.env.FRONTEND_URL || '#'}">فتح لوحة الإجازات</a></p>
//   `;
// }

// function userLeaveResultHtml({ user, leave, action }) {
//   if (action === 'approved') {
//     const paid   = leave.metadata?.paidDays   ?? 0;
//     const unpaid = leave.metadata?.unpaidDays ?? 0;
//     return `
//       <h2>تمت الموافقة على إجازتك</h2>
//       <p>مرحبًا ${user.name}</p>
//       <p>تمت الموافقة على طلب الإجازة من ${new Date(leave.startDate).toLocaleDateString()} إلى ${new Date(leave.endDate).toLocaleDateString()}</p>
//       <p>أيام مدفوعة: ${paid}</p>
//       <p>أيام غير مدفوعة: ${unpaid}</p>
//     `;
//   }
//   return `
//     <h2>تم رفض طلب الإجازة</h2>
//     <p>مرحبًا ${user.name}</p>
//     <p>طلب الإجازة من ${new Date(leave.startDate).toLocaleDateString()} إلى ${new Date(leave.endDate).toLocaleDateString()} تم رفضه.</p>
//     <p><strong>سبب الرفض:</strong> ${leave.rejectionReason || 'لم يتم ذكر سبب'}</p>
//   `;
// }

// // ─────────────────────────────────────────────────────────────
// // Helpers
// // ─────────────────────────────────────────────────────────────

// function iterateDatesInclusive(start, end) {
//   const dates = [];
//   const cur   = new Date(start); cur.setHours(0, 0, 0, 0);
//   const last  = new Date(end);   last.setHours(0, 0, 0, 0);
//   while (cur.getTime() <= last.getTime()) {
//     dates.push(new Date(cur));
//     cur.setDate(cur.getDate() + 1);
//   }
//   return dates;
// }

// function isoDate(d) {
//   const x  = new Date(d);
//   const y  = x.getFullYear();
//   const m  = String(x.getMonth() + 1).padStart(2, '0');
//   const dd = String(x.getDate()).padStart(2, '0');
//   return `${y}-${m}-${dd}`;
// }


// /* ============================================================
//    SUBMIT LEAVE
//    ============================================================ */
// exports.submitLeave = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     const { leaveType, startDate, endDate, reason, branchId } = req.body;

//     if (!leaveType || !startDate || !endDate || !branchId)
//       return res.status(400).json({ message: 'Missing required fields' });

//     const sDate = new Date(startDate); sDate.setHours(0, 0, 0, 0);
//     const eDate = new Date(endDate);   eDate.setHours(0, 0, 0, 0);

//     if (isNaN(sDate) || isNaN(eDate))
//       return res.status(400).json({ message: 'Invalid date format' });
//     if (sDate > eDate)
//       return res.status(400).json({ message: 'startDate must be before endDate' });

//     const today   = new Date(); today.setHours(0, 0, 0, 0);
//     const isAdmin = req.user.role === 'admin';
//     if (sDate < today && !isAdmin)
//       return res.status(400).json({ message: 'Cannot submit leave for past dates' });

//     // ✅ tenantId في كل User query
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('name email branches role workingDaysNames').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const allowedBranches = (user.branches || []).map(String);
//     if (!allowedBranches.includes(String(branchId)))
//       return res.status(403).json({ message: 'You are not allowed to submit leave for this branch' });

//     // ✅ tenantId في Branch query
//     const branch     = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('name').lean();
//     const branchName = branch?.name || '—';

//     const leaveTypeLabelMap = { annual: 'Annual Leave', sick: 'Sick Leave', unpaid: 'Unpaid Leave' };
//     const leaveTypeLabel    = leaveTypeLabelMap[leaveType] || leaveType;

//     const policy = await getEffectiveLeaveSettings({ userId, role: user.role, branchId });

//     if (leaveType === 'annual' && policy.annualDays <= 0)
//       return res.status(400).json({ message: 'Annual leave is not allowed by policy' });
//     if (leaveType === 'sick' && policy.sickDays <= 0)
//       return res.status(400).json({ message: 'Sick leave is not allowed by policy' });
//     if (leaveType === 'unpaid' && policy.unpaidAllowed === false)
//       return res.status(400).json({ message: 'Unpaid leave is not allowed by policy' });

//     // ✅ tenantId في Leave overlap check
//     const overlap = await Leave.findOne({
//       tenantId:  req.tenantId,
//       user:      userId,
//       status:    { $in: ['pending', 'approved'] },
//       startDate: { $lte: eDate },
//       endDate:   { $gte: sDate },
//     });
//     if (overlap)
//       return res.status(400).json({ message: 'You already have a leave request overlapping this period' });

//     const days = iterateDatesInclusive(sDate, eDate);

//     // ✅ tenantId في getHolidaysMap
//     const holidays = await getHolidaysMap({ startDate: sDate, endDate: eDate, branchId, tenantId: req.tenantId });

//     const effectiveDays = days.filter(d => {
//       const iso     = isoDate(d);
//       if (holidays.has(iso)) return false;
//       const weekday = d.toLocaleString('en-US', { weekday: 'long' });
//       if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday)) return false;
//       return true;
//     });

//     if (effectiveDays.length === 0)
//       return res.status(400).json({ message: 'Selected period contains no working days' });

//     const leaveYear = sDate.getFullYear();

//     // ✅ tenantId في UserLeaveYear
//     const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year: leaveYear }).lean();

//     if (leaveType === 'annual') {
//       const remaining = (yearDoc?.annual.total ?? policy.annualDays) - (yearDoc?.annual.usedPaid ?? 0);
//       if (remaining <= 0)
//         return res.status(400).json({ message: 'Annual leave balance exhausted. Choose unpaid leave.' });
//     }
//     if (leaveType === 'sick') {
//       const remaining = (yearDoc?.sick.total ?? policy.sickDays) - (yearDoc?.sick.usedPaid ?? 0);
//       if (remaining <= 0)
//         return res.status(400).json({ message: 'Sick leave balance exhausted. Choose unpaid leave.' });
//     }

//     // ✅ tenantId في Leave.create
//     const leave = await Leave.create({
//       tenantId:  req.tenantId,
//       user:      userId,
//       branch:    branchId,
//       leaveType,
//       startDate: sDate,
//       endDate:   eDate,
//       leaveYear,
//       totalDays: effectiveDays.length,
//       reason,
//       status:    'pending',
//       isPaid:    false,
//       metadata: {
//         submittedDays:   effectiveDays.length,
//         effectiveDates:  effectiveDays.map(d => isoDate(d)),
//         policySnapshot:  policy,
//         branchName,
//       },
//     });

//     // ✅ tenantId في Log
//     await Log.create({
//       tenantId: req.tenantId,
//       userId,
//       action:   'submitLeave',
//       status:   'success',
//       metadata: { leaveId: leave._id },
//     });

//     try {
//       await sendAlert(user.email, 'Leave Request Submitted',
//         `<h3>Leave Request Submitted</h3>
//          <p>Dear ${user.name},</p>
//          <p>Your leave request has been successfully submitted and is currently pending approval.</p>
//          <p><strong>Branch:</strong> ${branchName}</p>
//          <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>
//          <p><strong>Leave Period:</strong> From ${sDate.toLocaleDateString()} to ${eDate.toLocaleDateString()}</p>
//          <p><strong>Total Requested Days:</strong> ${effectiveDays.length}</p>
//          <p>You will be notified once a decision has been made.</p>
//          <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
//       );
//     } catch (e) { console.warn('Submit leave confirmation email failed:', e.message); }

//     const admins = await getResponsibleAdmins(branchId, req.tenantId);
//     if (admins.length) {
//       const adminEmails = admins.map(a => a.email).filter(Boolean);
//       try {
//         await sendAlert(adminEmails, 'New Leave Request Pending Approval',
//           `<h3>New Leave Request</h3>
//            <p><strong>Employee:</strong> ${user.name}</p>
//            <p><strong>Branch:</strong> ${branchName}</p>
//            <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>
//            <p><strong>Period:</strong> From ${sDate.toLocaleDateString()} to ${eDate.toLocaleDateString()}</p>
//            <p><strong>Total Days:</strong> ${effectiveDays.length}</p>
//            <p>Please review the request in the system.</p>`, true, req.tenantId
//         );
//       } catch (e) { console.warn('Admin leave notification failed:', e.message); }
//     }

//     return res.status(201).json({ message: 'Leave submitted successfully', leave });

//   } catch (err) {
//     console.error('submitLeave error:', err);
//     return res.status(500).json({ message: 'Failed to submit leave' });
//   }
// };


// /* ============================================================
//    GET EFFECTIVE LEAVE POLICY FOR USER
//    ============================================================ */
// exports.getEffectiveLeavePolicyForUser = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const { date }   = req.query;

//     if (!userId || !mongoose.Types.ObjectId.isValid(userId))
//       return res.status(400).json({ message: 'Invalid userId' });

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
//       .select('role branch').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const policy = await getEffectiveLeaveSettings({
//       userId, role: user.role, branchId: user.branch,
//       date: date ? new Date(date) : new Date(),
//     });

//     return res.json({ userId, date: date || new Date(), policy });

//   } catch (err) {
//     console.error('getEffectiveLeavePolicyForUser error:', err);
//     return res.status(500).json({ message: 'Failed to load effective leave policy' });
//   }
// };


// /* ============================================================
//    GET USER LEAVE YEAR
//    ============================================================ */
// // exports.getUserLeaveYear = async (req, res) => {
// //   try {
// //     const { userId } = req.params;
// //     const isAdmin    = req.user.role === 'admin';
// //     const isOwner    = String(req.user._id) === String(userId);

// //     if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });

// //     if (isAdmin) {
// //       const allowed = await scopeGuard.canAccessUser(req.user, userId);
// //       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// //     }

// //     const year = Number(req.query.year) || new Date().getFullYear();
// //     if (!userId) return res.status(400).json({ message: 'userId is required' });

// //     // ✅ tenantId في الـ findOne
// //     const record = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

// //     if (!record) return res.json({ userId, year, exists: false, message: 'No leave year record found' });

// //     return res.json({
// //       userId, year, exists: true,
// //       annual:  { total: record.annual.total,  usedPaid: record.annual.usedPaid,  remaining: Math.max(0, record.annual.total - record.annual.usedPaid) },
// //       sick:    { total: record.sick.total,    usedPaid: record.sick.usedPaid,    remaining: Math.max(0, record.sick.total - record.sick.usedPaid) },
// //       unpaid:  record.unpaid,
// //             adjustmentHistory: record.adjustmentHistory || [], 
// //       meta:    { generatedFrom: record.generatedFrom, effectiveFrom: record.effectiveFrom, effectiveTo: record.effectiveTo, lastCalculatedAt: record.lastCalculatedAt },
// //     });

// //   } catch (err) {
// //     console.error('getUserLeaveYear error:', err);
// //     return res.status(500).json({ message: 'Failed to load leave year' });
// //   }
// // };



// exports.getUserLeaveYear = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const isAdmin    = req.user.role === 'admin';
//     const isOwner    = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const year     = Number(req.query.year)  || new Date().getFullYear();
//     const page     = Math.max(Number(req.query.historyPage)  || 1, 1);
//     const limit    = Math.min(Number(req.query.historyLimit) || 5, 20);

//     if (!userId) return res.status(400).json({ message: 'userId is required' });

//     const record = await UserLeaveYear.findOne({ 
//       tenantId: req.tenantId, 
//       user: userId, 
//       year 
//     }).lean();

//     if (!record) return res.json({ 
//       userId, year, exists: false, 
//       message: 'No leave year record found' 
//     });

//     // ✅ Pagination على الـ array
//     const allHistory  = [...(record.adjustmentHistory || [])].reverse(); // آخر تعديل أول
//     const total       = allHistory.length;
//     const pages       = Math.ceil(total / limit);
//     const history     = allHistory.slice((page - 1) * limit, page * limit);

//     return res.json({
//       userId, year, exists: true,
//       annual:  { total: record.annual.total,  usedPaid: record.annual.usedPaid,  remaining: Math.max(0, record.annual.total  - record.annual.usedPaid) },
//       sick:    { total: record.sick.total,    usedPaid: record.sick.usedPaid,    remaining: Math.max(0, record.sick.total    - record.sick.usedPaid) },
//       unpaid:  record.unpaid,
//       adjustmentHistory: {
//         data:  history,
//         page,
//         pages,
//         total,
//         limit
//       },
//       meta: { 
//         generatedFrom:    record.generatedFrom, 
//         effectiveFrom:    record.effectiveFrom, 
//         effectiveTo:      record.effectiveTo, 
//         lastCalculatedAt: record.lastCalculatedAt 
//       },
//     });

//   } catch (err) {
//     console.error('getUserLeaveYear error:', err);
//     return res.status(500).json({ message: 'Failed to load leave year' });
//   }
// };

// /* ============================================================
//    GET LEAVES
//    ============================================================ */

// exports.getLeaves = async (req, res) => {
//   try {
//     const { userId, status, year, page = 1, limit = 20 } = req.query;

//     //  const forceOwn = req.query.forceOwn === 'true';

// const forceOwn = req.forceOwnLeaves === true;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     const query = { tenantId: req.tenantId };

//   if (forceOwn) {
//       // ✅ /my route — دايماً إجازات المستخدم نفسه بغض النظر عن الـ role
//       query.user = req.user._id;
//     } else if (req.user.role !== 'admin') {
//       query.user = req.user._id;
//     } else {
//       if (req.user.adminScope?.type === 'GLOBAL') {
//         if (userId) query.user = userId;
//       }
//       if (req.user.adminScope?.type === 'BRANCH') {
//         query.branch = { $in: req.user.adminScope.branches };
//         if (userId) query.user = userId;
//       }
//     }



//     // if (req.user.role !== 'admin') {
//     //   query.user = req.user._id;
//     // } else {
//     //   if (req.user.adminScope?.type === 'GLOBAL') {
//     //     if (userId) query.user = userId;
//     //   }
//     //   if (req.user.adminScope?.type === 'BRANCH') {
//     //     query.branch = { $in: req.user.adminScope.branches };
//     //     if (userId) query.user = userId; // ✅
//     //   }
//     // }
// console.log('forceOwn:', req.query.forceOwn, forceOwn);
// console.log('userId from query:', req.query.userId);
// console.log('user role:', req.user.role);
//     if (year) {
//       const y = Number(year);
//       query.startDate = { $lte: new Date(y, 11, 31, 23, 59, 59) };
//       query.endDate   = { $gte: new Date(y, 0, 1) };
//     }
//     if (status) query.status = status;

//     const [leaves, total] = await Promise.all([
//       Leave.find(query)
//         .populate('user decidedBy', 'name email')
//         .sort({ createdAt: -1 })
//         .skip((pageNum - 1) * limitNum)
//         .limit(limitNum)
//         .lean(),
//       Leave.countDocuments(query),
//     ]);

//     return res.json({ 
//       leaves, 
//       pagination: { 
//         total, 
//         page: pageNum, 
//         pages: Math.ceil(total / limitNum) 
//       } 
//     });

//   } catch (err) {
//     console.error('getLeaves error:', err);
//     return res.status(500).json({ message: 'Failed to fetch leaves' });
//   }
// };



// // exports.getLeaves = async (req, res) => {
// //   try {
// //     const { userId, status, year, page = 1, limit = 20 } = req.query;

// //     const pageNum  = Math.max(Number(page), 1);
// //     const limitNum = Math.min(Number(limit), 50);

// //     // ✅ tenantId أول حاجة دايماً
// //     const query = { tenantId: req.tenantId };

// //     if (req.user.role !== 'admin') {
// //       query.user = req.user._id;
// //     } else {
// //       if (req.user.adminScope?.type === 'GLOBAL') {
// //         if (userId) query.user = userId;
// //       }
// //       if (req.user.adminScope?.type === 'BRANCH') {
// //         query.branch = { $in: req.user.adminScope.branches };
// //       }
// //     }

// //     if (year) {
// //       const y = Number(year);
// //       query.startDate = { $lte: new Date(y, 11, 31, 23, 59, 59) };
// //       query.endDate   = { $gte: new Date(y, 0, 1) };
// //     }
// //     if (status) query.status = status;

// //     const [leaves, total] = await Promise.all([
// //       Leave.find(query)
// //         .populate('user decidedBy', 'name email')
// //         .sort({ createdAt: -1 })
// //         .skip((pageNum - 1) * limitNum)
// //         .limit(limitNum)
// //         .lean(),
// //       Leave.countDocuments(query),
// //     ]);

// //     return res.json({ leaves, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) } });

// //   } catch (err) {
// //     console.error('getLeaves error:', err);
// //     return res.status(500).json({ message: 'Failed to fetch leaves' });
// //   }
// // };


// /* ============================================================
//    GET LEAVE BY ID
//    ============================================================ */
// exports.getLeaveById = async (req, res) => {
//   try {
//     // ✅ tenantId في الـ findOne
//     const leave = await Leave.findOne({ _id: req.params.id, tenantId: req.tenantId })
//       .populate('user decidedBy', 'name email').lean();

//     if (!leave) return res.status(404).json({ message: 'Leave not found' });

//     const isAdmin = req.user.role === 'admin';
//     const isOwner = String(leave.user._id) === String(req.user._id);
//     if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });

//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, leave.user._id);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     }

//     return res.json({ leave });

//   } catch (err) {
//     console.error('getLeaveById error:', err);
//     return res.status(500).json({ message: 'Failed to fetch leave' });
//   }
// };


// /* ============================================================
//    GET LEAVE AVAILABILITY
//    ============================================================ */
// exports.getLeaveAvailability = async (req, res) => {
//   try {
//     const userId   = req.user._id;
//     const year     = Number(req.query.year) || new Date().getFullYear();
//     const branchId = req.query.branchId;

//     if (!branchId) return res.status(400).json({ message: 'branchId is required' });

//     // ✅ tenantId في الـ findOne
//     const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).select('role').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const policy = await getEffectiveLeaveSettings({ userId, role: user.role, branchId });

//     // ✅ tenantId في UserLeaveYear
//     const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

//     const annualRemaining = (yearDoc?.annual.total ?? policy.annualDays) - (yearDoc?.annual.usedPaid ?? 0);
//     const sickRemaining   = (yearDoc?.sick.total   ?? policy.sickDays)   - (yearDoc?.sick.usedPaid   ?? 0);

//     return res.json({
//       year,
//       allowed:   { annual: policy.annualDays > 0 && annualRemaining > 0, sick: policy.sickDays > 0 && sickRemaining > 0, unpaid: policy.unpaidAllowed },
//       remaining: { annual: Math.max(annualRemaining, 0), sick: Math.max(sickRemaining, 0) },
//     });

//   } catch (err) {
//     return res.status(500).json({ message: 'Failed to load leave availability' });
//   }
// };


// /* ============================================================
//    GET LEAVE BREAKDOWN
//    ============================================================ */
// // exports.getLeaveBreakdown = async (req, res) => {
// //   try {
// //     const leaveId = req.params.id;
// //     if (!leaveId) return res.status(400).json({ message: 'leave id required' });

// //     // ✅ tenantId في الـ findOne
// //     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).lean();
// //     if (!leave) return res.status(404).json({ message: 'Leave not found' });

// //     // ✅ tenantId في الـ User.findOne
// //     const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId })
// //       .select('name email').lean();
// //     if (!user) return res.status(404).json({ message: 'User not found' });

// //     const isoDateFn = (d) => { const x = new Date(d); x.setHours(0,0,0,0); return x.toISOString().slice(0,10); };

// //     const start = new Date(leave.startDate); start.setHours(0,0,0,0);
// //     const end   = new Date(leave.endDate);   end.setHours(0,0,0,0);

// //     const days = [];
// //     for (let dt = new Date(start); dt.getTime() <= end.getTime(); dt.setDate(dt.getDate() + 1)) {
// //       const dayStart = new Date(dt); dayStart.setHours(0,0,0,0);
// //       days.push({ date: new Date(dayStart), iso: isoDateFn(dayStart) });
// //     }

// //     const rangeStart = new Date(start);
// //     const rangeEnd   = new Date(end); rangeEnd.setHours(23,59,59,999);

// //     // ✅ tenantId في Attendance.find
// //     const attendances = await Attendance.find({
// //       tenantId: req.tenantId,
// //       user:     leave.user,
// //       checkInTime: { $gte: rangeStart, $lte: rangeEnd },
// //       $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
// //     }).lean();

// //     const attByIso = Object.create(null);
// //     for (const a of attendances) {
// //       const d = new Date(a.checkInTime); d.setHours(0,0,0,0);
// //       const iso = d.toISOString().slice(0,10);
// //       if (!attByIso[iso]) attByIso[iso] = [];
// //       attByIso[iso].push({ _id: a._id, checkInTime: a.checkInTime, checkOutTime: a.checkOutTime, dayStatus: a.dayStatus, lateMinutes: a.lateMinutes || 0, earlyLeaveMinutes: a.earlyLeaveMinutes || 0, notes: a.notes || '' });
// //     }

// //     const meta          = leave.metadata || {};
// //     const paidDatesSet  = new Set(Array.isArray(meta.paidDates)   ? meta.paidDates.map(String)   : []);
// //     const unpaidDatesSet= new Set(Array.isArray(meta.unpaidDates) ? meta.unpaidDates.map(String) : []);

// //     // ✅ tenantId في getHolidaysMap
// //     const holidays = await getHolidaysMap({ startDate: leave.startDate, endDate: leave.endDate, branchId: leave.branch, tenantId: req.tenantId });

// //     const breakdown = days.map(d => {
// //       const iso      = d.iso;
// //       const holiday  = holidays.get(iso) || null;
// //       const att      = attByIso[iso] || [];

// //       let appliedStatus;
// //       if (holiday)                    appliedStatus = APPLIED_STATUS.HOLIDAY;
// //       else if (leave.status === 'approved') {
// //         if (paidDatesSet.has(iso))    appliedStatus = APPLIED_STATUS.LEAVE_PAID;
// //         else if (unpaidDatesSet.has(iso)) appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
// //         else                          appliedStatus = APPLIED_STATUS.UNASSIGNED;
// //       } else if (leave.status === 'pending') appliedStatus = APPLIED_STATUS.PENDING;
// //       else                            appliedStatus = APPLIED_STATUS.UNASSIGNED;

// //       const isLeaveDay = [APPLIED_STATUS.LEAVE_PAID, APPLIED_STATUS.LEAVE_UNPAID].includes(appliedStatus);

// //       return {
// //         date: iso,
// //         weekday: d.date.toLocaleString('en-US', { weekday: 'long' }),
// //         hasAttendance: att.length > 0, attendanceCount: att.length, attendances: att,
// //         appliedStatus, leaveApplied: isLeaveDay, deductionActive: isLeaveDay,
// //         holiday: holiday ? { name: holiday.name, scope: holiday.scope } : null,
// //       };
// //     });

// //     return res.json({
// //       leave:    { _id: leave._id, leaveType: leave.leaveType, startDate: leave.startDate, endDate: leave.endDate, totalDays: leave.totalDays, status: leave.status, metadata: leave.metadata || {} },
// //       user:     { _id: user._id, name: user.name, email: user.email },
// //       breakdown,
// //     });

// //   } catch (err) {
// //     console.error('getLeaveBreakdown error:', err);
// //     return res.status(500).json({ message: 'Failed to get breakdown' });
// //   }
// // };

// exports.getLeaveBreakdown = async (req, res) => {
//   try {
//     const leaveId = req.params.id;
//     if (!leaveId) return res.status(400).json({ message: 'leave id required' });

//     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId })
//       .populate('decidedBy', 'name email')
//       .lean();
//     if (!leave) return res.status(404).json({ message: 'Leave not found' });

//     // ✅ أضف departments
//     const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId })
//       .select('name email departments')
//       .populate('departments', 'name')
//       .lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const branch = await Branch.findOne({ _id: leave.branch, tenantId: req.tenantId })
//       .select('name').lean();

//     const start = new Date(leave.startDate); start.setHours(0,0,0,0);
//     const end   = new Date(leave.endDate);   end.setHours(0,0,0,0);

//     const days = [];
//     for (let dt = new Date(start); dt.getTime() <= end.getTime(); dt.setDate(dt.getDate() + 1)) {
//       const dayStart = new Date(dt); dayStart.setHours(0,0,0,0);
//       days.push({ date: new Date(dayStart), iso: isoDate(dayStart) });
//     }

//     const rangeStart = new Date(start);
//     const rangeEnd   = new Date(end); rangeEnd.setHours(23,59,59,999);

//     const dailySummaries = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user:     leave.user,
//       date:     { $gte: rangeStart, $lte: rangeEnd }
//     }).lean();

//     const dailyByIso = Object.create(null);
//     for (const s of dailySummaries) {
//       dailyByIso[isoDate(s.date)] = s;
//     }

//     const attendances = await Attendance.find({
//       tenantId:    req.tenantId,
//       user:        leave.user,
//       checkInTime: { $gte: rangeStart, $lte: rangeEnd },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
//     }).lean();

//     const attByIso = Object.create(null);
//     for (const a of attendances) {
//       const iso = isoDate(new Date(a.checkInTime));
//       if (!attByIso[iso]) attByIso[iso] = [];
//       attByIso[iso].push({
//         _id:               a._id,
//         checkInTime:       a.checkInTime,
//         checkOutTime:      a.checkOutTime,
//         lateMinutes:       a.lateMinutes       || 0,
//         earlyLeaveMinutes: a.earlyLeaveMinutes || 0,
//       });
//     }

//     const meta           = leave.metadata || {};
//     const paidDatesSet   = new Set(Array.isArray(meta.paidDates)   ? meta.paidDates   : []);
//     const unpaidDatesSet = new Set(Array.isArray(meta.unpaidDates) ? meta.unpaidDates : []);

//     const holidays = await getHolidaysMap({
//       startDate: leave.startDate,
//       endDate:   leave.endDate,
//       branchId:  leave.branch,
//       tenantId:  req.tenantId
//     });

//     const breakdown = days.map(d => {
//       const iso     = d.iso;
//       const holiday = holidays.get(iso) || null;
//       const att     = attByIso[iso]     || [];
//       const daily   = dailyByIso[iso]   || null;

//       let appliedStatus;
//       if (holiday) {
//         appliedStatus = 'HOLIDAY';
//       } else if (daily?.nonWorkingReason === 'WEEKLY_OFF') {
//         appliedStatus = 'WEEKLY_OFF';
//       } else if (daily?.decisionType === 'LEAVE_PAID') {
//         appliedStatus = APPLIED_STATUS.LEAVE_PAID;
//       } else if (daily?.decisionType === 'LEAVE_UNPAID') {
//         appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
//       } else if (leave.status === 'pending') {
//         appliedStatus = APPLIED_STATUS.PENDING;
//       } else if (paidDatesSet.has(iso)) {
//         appliedStatus = APPLIED_STATUS.LEAVE_PAID;
//       } else if (unpaidDatesSet.has(iso)) {
//         appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
//       } else {
//         appliedStatus = APPLIED_STATUS.UNASSIGNED;
//       }

//       const isLeaveDay = [
//         APPLIED_STATUS.LEAVE_PAID,
//         APPLIED_STATUS.LEAVE_UNPAID
//       ].includes(appliedStatus);

//       return {
//         date:             iso,
//         weekday:          d.date.toLocaleString('en-US', { weekday: 'long' }),
//         appliedStatus,
//         isLeaveDay,
//         isPaid:           appliedStatus === APPLIED_STATUS.LEAVE_PAID,
//         isUnpaid:         appliedStatus === APPLIED_STATUS.LEAVE_UNPAID,
//         hasAttendance:    att.length > 0,
//         attendanceCount:  att.length,
//         attendances:      att,
//         holiday:          holiday ? { name: holiday.name, scope: holiday.scope } : null,
//         isWeeklyOff:      daily?.nonWorkingReason === 'WEEKLY_OFF',
//         dayStatus:        daily?.dayStatus    || null,
//         decisionType:     daily?.decisionType || null,
//         adminOverride:    daily?.adminOverride || null,
//       };
//     });

//     return res.json({
//       leave: {
//         _id:             leave._id,
//         leaveType:       leave.leaveType,
//         startDate:       isoDate(leave.startDate),
//         endDate:         isoDate(leave.endDate),
//         totalDays:       leave.totalDays,
//         status:          leave.status,
//         reason:          leave.reason || null,
//         isPaid:          leave.isPaid,
//         leaveYear:       leave.leaveYear,
//         rejectionReason: leave.rejectionReason || null,
//         decidedBy:       leave.decidedBy
//           ? { name: leave.decidedBy.name, email: leave.decidedBy.email }
//           : null,
//         decidedAt: leave.decidedAt || null,
//         metadata: {
//           paidDays:   meta.paidDays   || 0,
//           unpaidDays: meta.unpaidDays || 0,
//           branchName: meta.branchName || branch?.name || '—',
//         }
//       },
//       user: {
//         _id:         user._id,
//         name:        user.name,
//         email:       user.email,
//          departments: (user.departments || []).map(d => 
//     typeof d === 'object' ? d.name : d  
//   ).filter(Boolean)
//       },
//       branch:    { _id: branch?._id, name: branch?.name || '—' },
//       breakdown,
//     });

//   } catch (err) {
//     console.error('getLeaveBreakdown error:', err);
//     return res.status(500).json({ message: 'Failed to get breakdown' });
//   }
// };
// /* ============================================================
//    APPROVE LEAVE
//    ============================================================ */
// exports.approveLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId = req.params.id;
//     const actorId = req.user._id;

//     // ✅ tenantId في الـ Leave.findOne
//     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
//     if (!leave) throw new Error('Leave not found');

//     assertCanManageLeave(req, leave);
//     if (leave.status !== 'pending') throw new Error(`Cannot approve leave with status: ${leave.status}`);
//     leave.leaveYear = new Date(leave.startDate).getFullYear();

//     // ✅ tenantId في الـ User.findOne
//     const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).session(session);
//     if (!user) throw new Error('User not found');

//     const branchId = leave.branch || user.branch || user.employmentHistory?.slice(-1)[0]?.branch;
//     if (!branchId) throw new Error('Cannot resolve branch for leave approval');

//     // ✅ tenantId في Branch.findOne
//     const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })
//       .select('name').lean().session(session);

//     const settings = await getEffectiveLeaveSettings({ userId: user._id, role: user.role || null, branchId });
//     leave.metadata = { ...(leave.metadata || {}), settingsSnapshot: settings };

//     const allDays = iterateDatesInclusive(new Date(leave.startDate), new Date(leave.endDate));
// // شيك لو أي يوم payroll locked
// // بعد حساب allDays وقبل الـ save
// const lockedDays = [];
// for (const d of allDays) {
//   const locked = await isPayrollLocked(user._id, d, req.tenantId);
//   if (locked) lockedDays.push(isoDate(d));
// }

// // لو فيه locked days — شيك على الـ force flag
// if (lockedDays.length > 0 && !req.body.forceApprove) {
//   await session.abortTransaction();
//   session.endSession();
//   return res.status(409).json({
//     requiresConfirmation: true,
//     lockedDays,
//     message: `${lockedDays.length} day(s) have locked payroll. Approve anyway?`
//   });
// }
//     // ✅ tenantId في getHolidaysMap
//     const holidays = await getHolidaysMap({ startDate: leave.startDate, endDate: leave.endDate, branchId, tenantId: req.tenantId });
//     // const daysToApply = allDays.filter(d => !holidays.has(isoDate(d)));

//     const daysToApply = allDays.filter(d => {
//   const iso = isoDate(d);
//   if (holidays.has(iso)) return false;
//   const weekday = d.toLocaleString('en-US', { weekday: 'long' });
//   if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday)) return false;
//   return true;
// });


//     // ✅ tenantId في UserLeaveYear.findOne
//     const yearDoc =
//       (await UserLeaveYear.findOne({ tenantId: req.tenantId, user: user._id, year: leave.leaveYear }).session(session)) ||
//       new UserLeaveYear({
//         tenantId: req.tenantId,
//         user:     user._id,
//         year:     leave.leaveYear,
//         annual:   { total: settings.annualDays, usedPaid: 0 },
//         sick:     { total: settings.sickDays,   usedPaid: 0 },
//         unpaid:   { absentDays: 0, unpaidLeaveDays: 0 },
//         lastCalculatedAt: new Date(),
//       });

//     let paidDays = 0, unpaidDays = 0;
//     if (leave.leaveType === 'unpaid') {
//       unpaidDays = daysToApply.length;
//     } else {
//       const availablePaid = leave.leaveType === 'annual'
//         ? yearDoc.annual.total - yearDoc.annual.usedPaid
//         : yearDoc.sick.total   - yearDoc.sick.usedPaid;
//       paidDays   = Math.min(availablePaid, daysToApply.length);
//       unpaidDays = daysToApply.length - paidDays;
//       if (unpaidDays > 0 && settings?.unpaidAllowed === false)
//         throw new Error('Unpaid leave is not allowed by policy');
//     }

//     if (leave.leaveType === 'annual') yearDoc.annual.usedPaid += paidDays;
//     if (leave.leaveType === 'sick')   yearDoc.sick.usedPaid   += paidDays;
//     if (unpaidDays > 0) yearDoc.unpaid.unpaidLeaveDays = (yearDoc.unpaid?.unpaidLeaveDays || 0) + unpaidDays;
//     yearDoc.lastCalculatedAt = new Date();
//     await yearDoc.save({ session });

//     // const paidDates = [],
//     //  unpaidDates = [];

// const paidDates   = daysToApply.slice(0, paidDays).map(d => isoDate(d));
// const unpaidDates = daysToApply.slice(paidDays).map(d => isoDate(d));

//     leave.metadata.effectiveDates = daysToApply.map(d => isoDate(d));

//     leave.status      = 'approved';
//     leave.decision    = 'approved';
//     leave.decidedBy   = actorId;
//     leave.decidedAt   = new Date();
//     leave.isPaid      = unpaidDays === 0;
//     leave.metadata.paidDays    = paidDays;
//     leave.metadata.unpaidDays  = unpaidDays;
//     leave.metadata.paidDates   = paidDates;
//     leave.metadata.unpaidDates = unpaidDates;
//     await leave.save({ session });

//     // ✅ tenantId في Log
//     await Log.create([{
//       tenantId: req.tenantId,
//       userId:   actorId,
//       action:   'approveLeave',
//       status:   'success',
//       metadata: { leaveId, paidDays, unpaidDays },
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     // ✅ tenantId في recalculateDayForUser
//     // for (const d of allDays) {
//     //   await recalculateDayForUser(user._id, req.tenantId, d).catch(() => {});
//     // }


// // ✅ الصح — تجاهل الأيام المقفولة
// for (const d of allDays) {
//   const iso = isoDate(d);
//   if (lockedDays.includes(iso)) continue;
//   await recalculateDayForUser(user._id, req.tenantId, d).catch(() => {});
// }
//     try {
//       await sendAlert(user.email, 'Leave Request Approved',
//         `<h3>Leave Request Approved</h3>
//          <p>Dear ${user.name},</p>
//          <p>Your leave request has been approved.</p>
//          <p><strong>Leave Type:</strong> ${leave.leaveType}</p>
//          <p><strong>Period:</strong> From ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()}</p>
//          <p><strong>Total Days:</strong> ${leave.totalDays}</p>
//          <p>Paid Days: ${paidDays} — Unpaid Days: ${unpaidDays}</p>
//          ${unpaidDays > 0 ? `<p style="color:#b00020;">⚠️ This leave includes unpaid days.</p>` : ''}
//          <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
//       );
//     } catch (emailErr) {
//       console.warn('Approve leave email failed:', emailErr?.message);
//       Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveApproved', status: 'error', reason: emailErr?.message, metadata: { leaveId: leave._id, to: user.email } }).catch(() => {});
//     }

//     return res.json({ message: 'Leave approved successfully', leave });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(400).json({ message: 'Failed to approve leave' });
//   }
// };


// /* ============================================================
//    REJECT LEAVE
//    ============================================================ */
// exports.rejectLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId         = req.params.id;
//     const { rejectionReason } = req.body;
//     const actorId         = req.user._id;
//     const isAdmin         = req.user.role === 'admin';

//     // ✅ tenantId في الـ Leave.findOne
//     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
//     if (!leave) throw new Error('Leave not found');

//     assertCanManageLeave(req, leave);
//     if (leave.status !== 'pending') throw new Error(`Cannot reject leave with status: ${leave.status}`);

//     leave.status          = 'rejected';
//     leave.decision        = 'rejected';
//     leave.decidedBy       = actorId;
//     leave.decidedAt       = new Date();
//     leave.rejectionReason = rejectionReason || 'Not specified';
//     leave.metadata        = { ...(leave.metadata || {}), rejectedBy: isAdmin ? 'admin' : 'employee' };
//     await leave.save({ session });

//     // ✅ tenantId في Log
//     await Log.create([{
//       tenantId: req.tenantId,
//       userId:   actorId,
//       action:   'rejectLeave',
//       status:   'success',
//       reason:   leave.rejectionReason,
//       metadata: { leaveId: leave._id, targetUser: leave.user, rejectedBy: isAdmin ? 'admin' : 'employee' },
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     try {
//       // ✅ tenantId في User.findOne
//       const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
//       await sendAlert(user.email, 'Leave Request Rejected',
//         `<h3>Leave Request Rejected</h3>
//          <p>Dear ${user.name},</p>
//          <p>Your leave request from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been rejected.</p>
//          <p><strong>Reason:</strong> ${leave.rejectionReason}</p>
//          <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
//       );
//       Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveRejected', status: 'success', metadata: { leaveId: leave._id, to: user.email } }).catch(() => {});
//     } catch (e) {
//       Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveRejected', status: 'error', reason: e.message, metadata: { leaveId: leave._id } }).catch(() => {});
//     }

//     return res.json({ message: 'Leave rejected successfully', leave });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(400).json({ message: 'Failed to reject leave' });
//   }
// };


// /* ============================================================
//    CANCEL LEAVE
//    ============================================================ */
// // exports.cancelLeave = async (req, res) => {
// //   const session = await mongoose.startSession();
// //   session.startTransaction();

// //   try {
// //     const leaveId = req.params.id;
// //     const actorId = req.user._id;
// //     const isAdmin = req.user.role === 'admin';

// //     // ✅ tenantId في الـ Leave.findOne
// //     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
// //     if (!leave) throw new Error('Leave not found');

// //     assertCanManageLeave(req, leave);

// //     // ✅ tenantId في User.findOne
// //     const actorUser = await User.findOne({ _id: actorId, tenantId: req.tenantId }).select('name email').lean();
// //     const cancelledBy = { role: isAdmin ? 'admin' : 'employee', userId: actorId, name: actorUser?.name || actorUser?.email || 'System' };

// //     /* ── Pending → simple cancel ── */
// //     if (leave.status === 'pending') {
// //       leave.status    = 'cancelled';
// //       leave.decision  = 'cancelled';
// //       leave.decidedBy = actorId;
// //       leave.decidedAt = new Date();
// //       leave.metadata  = { ...(leave.metadata || {}), cancelledBy, cancelledAt: new Date(), cancelledBeforeStart: new Date() < new Date(leave.startDate) };
// //       await leave.save({ session });

// //       // ✅ tenantId في Log
// //       await Log.create([{
// //         tenantId: req.tenantId,
// //         userId:   actorId,
// //         action:   'cancelLeave',
// //         status:   'success',
// //         metadata: { leaveId: leave._id, previousStatus: 'pending', cancelledBy },
// //       }], { session });

// //       await session.commitTransaction();
// //       session.endSession();

// //       try {
// //         const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
// //         await sendAlert(user.email, 'Leave Request Cancelled',
// //           `<h3>Leave Request Cancelled</h3>
// //            <p>Dear ${user.name},</p>
// //            <p>Your pending leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled.</p>
// //            <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
// //         );
// //       } catch (_) {}

// //       return res.json({ message: 'Pending leave cancelled successfully', leave });
// //     }

// //     /* ── Approved → Admin only ── */
// //     if (leave.status !== 'approved') throw new Error('Leave cannot be cancelled in current state');
// //     if (!isAdmin) throw new Error('Only admin can cancel approved leave');

// //     // ✅ tenantId في DailyAttendanceSummary.find
// //     const summaries = await DailyAttendanceSummary.find({
// //       tenantId: req.tenantId,
// //       user:     leave.user,
// //       date:     { $gte: leave.startDate, $lte: leave.endDate },
// //       'adminOverride.applied': true,
// //     }).lean();

// //     if (summaries.length) throw new Error('Cannot cancel leave: one or more days have admin override decisions');

// //     // ✅ tenantId في UserLeaveYear.updateOne
// //     await UserLeaveYear.updateOne(
// //       { tenantId: req.tenantId, user: leave.user, year: leave.leaveYear },
// //       {
// //         $inc: {
// //           ...(leave.leaveType === 'annual' && { 'annual.usedPaid': -(leave.metadata.paidDays || 0) }),
// //           ...(leave.leaveType === 'sick'   && { 'sick.usedPaid':   -(leave.metadata.paidDays || 0) }),
// //           ...(leave.metadata?.unpaidDays > 0 && { 'unpaid.unpaidLeaveDays': -(leave.metadata.unpaidDays || 0) }),
// //         },
// //         $set: { lastCalculatedAt: new Date() },
// //       },
// //       { session }
// //     );

// //     leave.status    = 'cancelled';
// //     leave.decision  = 'cancelled';
// //     leave.decidedBy = actorId;
// //     leave.decidedAt = new Date();
// //     leave.metadata  = { ...(leave.metadata || {}), cancelledBy };
// //     await leave.save({ session });

// //     // ✅ tenantId في Log
// //     await Log.create([{
// //       tenantId: req.tenantId,
// //       userId:   actorId,
// //       action:   'cancelLeave',
// //       status:   'success',
// //       metadata: { leaveId: leave._id, previousStatus: 'approved', cancelledBy },
// //     }], { session });

// //     await session.commitTransaction();
// //     session.endSession();

// //     // ✅ tenantId في recalculateDayForUser
// //     const days = iterateDatesInclusive(new Date(leave.startDate), new Date(leave.endDate));
// //     for (const d of days) {
// //       await recalculateDayForUser(leave.user, req.tenantId, d).catch(() => {});
// //     }

// //     try {
// //       const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
// //       await sendAlert(user.email, 'Approved Leave Cancelled',
// //         `<h3>Approved Leave Cancelled</h3>
// //          <p>Dear ${user.name},</p>
// //          <p>Your approved leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled by the administration.</p>
// //          <p>Any previously deducted leave balance has been restored.</p>
// //          <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
// //       );
// //     } catch (_) {}

// //     return res.json({ message: 'Approved leave cancelled successfully', leave });

// //   } catch (err) {
// //     await session.abortTransaction();
// //     session.endSession();
// //     return res.status(400).json({ message: 'Failed to cancel leave' });
// //   }
// // };

// exports.cancelLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId = req.params.id;
//     const actorId = req.user._id;
//     const isAdmin = req.user.role === 'admin';

//     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
//     if (!leave) throw new Error('Leave not found');

//     assertCanManageLeave(req, leave);

//     const actorUser = await User.findOne({ _id: actorId, tenantId: req.tenantId }).select('name email').lean();
//     const cancelledBy = { role: isAdmin ? 'admin' : 'employee', userId: actorId, name: actorUser?.name || actorUser?.email || 'System' };

//     /* ── Pending → simple cancel ── */
//     if (leave.status === 'pending') {
//       leave.status    = 'cancelled';
//       leave.decision  = 'cancelled';
//       leave.decidedBy = actorId;
//       leave.decidedAt = new Date();
//       leave.metadata  = { ...(leave.metadata || {}), cancelledBy, cancelledAt: new Date(), cancelledBeforeStart: new Date() < new Date(leave.startDate) };
//       await leave.save({ session });

//       await Log.create([{
//         tenantId: req.tenantId,
//         userId:   actorId,
//         action:   'cancelLeave',
//         status:   'success',
//         metadata: { leaveId: leave._id, previousStatus: 'pending', cancelledBy },
//       }], { session });

//       await session.commitTransaction();
//       session.endSession();

//       try {
//         const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
//         await sendAlert(user.email, 'Leave Request Cancelled',
//           `<h3>Leave Request Cancelled</h3>
//            <p>Dear ${user.name},</p>
//            <p>Your pending leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled.</p>
//            <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
//         );
//       } catch (_) {}

//       return res.json({ message: 'Pending leave cancelled successfully', leave });
//     }

//     /* ── Approved → Admin only ── */
//     if (leave.status !== 'approved') throw new Error('Leave cannot be cancelled in current state');
//     if (!isAdmin) throw new Error('Only admin can cancel approved leave');

//     const summaries = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user:     leave.user,
//       date:     { $gte: leave.startDate, $lte: leave.endDate },
//       'adminOverride.applied': true,
//     }).lean();

//     if (summaries.length) throw new Error('Cannot cancel leave: one or more days have admin override decisions');

//     // ✅ شيك على locked days قبل الـ cancel
//     const allDays = iterateDatesInclusive(new Date(leave.startDate), new Date(leave.endDate));
//     const lockedDays = [];
//     for (const d of allDays) {
//       const locked = await isPayrollLocked(leave.user, d, req.tenantId);
//       if (locked) lockedDays.push(isoDate(d));
//     }

//     // ✅ لو فيه locked days — شيك على force flag
//     if (lockedDays.length > 0 && !req.body.forceCancel) {
//       await session.abortTransaction();
//       session.endSession();
//       return res.status(409).json({
//         requiresConfirmation: true,
//         lockedDays,
//         message: `${lockedDays.length} day(s) have locked payroll. These days will not be recalculated. Cancel anyway?`
//       });
//     }

//     await UserLeaveYear.updateOne(
//       { tenantId: req.tenantId, user: leave.user, year: leave.leaveYear },
//       {
//         $inc: {
//           ...(leave.leaveType === 'annual' && { 'annual.usedPaid': -(leave.metadata.paidDays || 0) }),
//           ...(leave.leaveType === 'sick'   && { 'sick.usedPaid':   -(leave.metadata.paidDays || 0) }),
//           ...(leave.metadata?.unpaidDays > 0 && { 'unpaid.unpaidLeaveDays': -(leave.metadata.unpaidDays || 0) }),
//         },
//         $set: { lastCalculatedAt: new Date() },
//       },
//       { session }
//     );

//     leave.status    = 'cancelled';
//     leave.decision  = 'cancelled';
//     leave.decidedBy = actorId;
//     leave.decidedAt = new Date();
//     leave.metadata  = { ...(leave.metadata || {}), cancelledBy, lockedDays }; // ✅ حفظ lockedDays في metadata
//     await leave.save({ session });

//     await Log.create([{
//       tenantId: req.tenantId,
//       userId:   actorId,
//       action:   'cancelLeave',
//       status:   'success',
//       metadata: { leaveId: leave._id, previousStatus: 'approved', cancelledBy, lockedDays },
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     // ✅ تجاهل الأيام المقفولة في الـ recalculate
//     for (const d of allDays) {
//       if (lockedDays.includes(isoDate(d))) continue;
//       await recalculateDayForUser(leave.user, req.tenantId, d).catch(() => {});
//     }

//     try {
//       const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
//       await sendAlert(user.email, 'Approved Leave Cancelled',
//         `<h3>Approved Leave Cancelled</h3>
//          <p>Dear ${user.name},</p>
//          <p>Your approved leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled by the administration.</p>
//          <p>Any previously deducted leave balance has been restored.</p>
//          ${lockedDays.length > 0 ? `<p>⚠️ Note: ${lockedDays.length} day(s) with locked payroll were not recalculated.</p>` : ''}
//          <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
//       );
//     } catch (_) {}

//     return res.json({
//       message: 'Approved leave cancelled successfully',
//       leave,
//       lockedDays  // ✅ رجّع lockedDays للفرونت
//     });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(400).json({ message: err.message || 'Failed to cancel leave' });
//   }
// };
// /* ============================================================
//    GET LEAVE SUMMARY
//    ============================================================ */
// exports.getLeaveSummary = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const isAdmin    = req.user.role === 'admin';
//     const isOwner    = String(req.user._id) === String(userId);

//     if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });
//     if (isAdmin) {
//       const allowed = await scopeGuard.canAccessUser(req.user, userId);
//       if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const year = Number(req.query.year) || new Date().getFullYear();

//     // ✅ tenantId في UserLeaveYear.findOne
//     const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

//     if (!yearDoc) {
//       return res.json({
//         year,
//         annual: { total: 0, usedPaid: 0, remaining: 0 },
//         sick:   { total: 0, usedPaid: 0, remaining: 0 },
//         unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
//       });
//     }

//     return res.json({
//       year,
//       annual: { total: yearDoc.annual.total, usedPaid: yearDoc.annual.usedPaid, remaining: Math.max(yearDoc.annual.total - yearDoc.annual.usedPaid, 0) },
//       sick:   { total: yearDoc.sick.total,   usedPaid: yearDoc.sick.usedPaid,   remaining: Math.max(yearDoc.sick.total   - yearDoc.sick.usedPaid,   0) },
//       unpaid: { absentDays: yearDoc.unpaid?.absentDays || 0, unpaidLeaveDays: yearDoc.unpaid?.unpaidLeaveDays || 0 },
//     });

//   } catch (err) {
//     console.error('getLeaveSummary error:', err);
//     return res.status(500).json({ message: 'Failed to load leave summary' });
//   }
// };





















//------------------------tz--------------------------------------------

/* ============================================================
   controllers/leaveController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
/**
 * 🌍 TIMEZONE STRATEGY (VERY IMPORTANT)
 *
 * This controller follows a strict timezone architecture:
 *
 * ✅ Leaves are ALWAYS calculated using Branch Timezone
 * ❌ NEVER use user.workTimezone for leave logic
 *
 * Why?
 * - Leaves are location-based (branch), not user-based
 * - Holidays & working days depend on branch location
 *
 * ----------------------------------------
 * 🔁 Timezone Layers:
 *
 * - Branch Timezone → Leaves, Holidays
 * - User Timezone   → Attendance ONLY
 * - Tenant Timezone → Fallback only
 *
 * ----------------------------------------
 * ⚠️ Rules:
 *
 * - ALWAYS use normalizeDay(date, tz)
 * - NEVER use new Date() directly in calculations
 * - ALWAYS pass timezone to toLocaleDateString()
 *
 * Breaking these rules will cause:
 * ❌ Wrong leave counts
 * ❌ Date shifting bugs
 * ❌ Payroll inconsistencies
 */   

const mongoose               = require('mongoose');
const Leave                  = require('../models/leave.model');
const User                   = require('../models/User');
const Attendance             = require('../models/Attendance');
const Branch                 = require('../models/Branch');
const UserLeaveYear          = require('../models/UserLeaveYear');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const Log                    = require('../models/Log');
const PayrollRun             = require('../models/PayrollRun');
const getUserHolidaysMap = require('../helpers/getUserHolidaysMap');
const Department = require('../models/Department');
const isPayrollLocked           = require('../helpers/isPayrollLocked');
const getResponsibleAdmins      = require('../helpers/getResponsibleAdmins');
const scopeGuard                = require('../security/scopeGuard');
const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
const { sendAlert }             = require('../config/nodemailer');
const { APPLIED_STATUS }        = require('../constants/appliedStatus');
const getHolidaysMap            = require('../helpers/getHolidaysMap');
const recalculateDayForUser     = require('../helpers/recalculateDayForUser');
const assertCanManageLeave      = require('../helpers/assertCanManageLeave');
const { normalizeDay,resolveTimezone , getDayBoundaries }          = require('../helpers/normalizeDay');
const { formatDateWithTZ } = require('../helpers/formatDateWithTZ');

const NotificationService = require('../services/notifications/notification.service');
const NOTIFICATION_TYPES = require('../services/notifications/notification.types');


const { toCalendarDay, calendarDayToInstant } = require('../helpers/calendarDay');

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────


// function formatDateTimeWithTZ(date, timezone) {
//   const tz = timezone || 'UTC';

//   const datePart = new Intl.DateTimeFormat('en-GB', {
//     timeZone: tz,
//     day: '2-digit',
//     month: 'short',
//     year: 'numeric',
//   }).format(new Date(date));

//   const timePart = new Intl.DateTimeFormat('en-GB', {
//     timeZone: tz,
//     hour: '2-digit',
//     minute: '2-digit',
//     hour12: true,
//   }).format(new Date(date));

//   return `${datePart}, ${timePart} (${tz})`;
// }



// async function resolveUserTimezone(user, tenantTz) {
//   if (!user?.branches?.[0]) return tenantTz;

//   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
//   return branch?.timezone || tenantTz;
// }

// const branchCache = new Map();

// async function resolveUserTimezone(user, tenantTz) {
//   const id = user?.branches?.[0]?.toString();
//   if (!id) return tenantTz;

//   if (branchCache.has(id)) return branchCache.get(id);

//   const branch = await Branch.findById(id).select('timezone').lean();
//   const tz = branch?.timezone || tenantTz;

//   branchCache.set(id, tz);

// if (branchCache.size > 1000) {
//   const firstKey = branchCache.keys().next().value;
//   branchCache.delete(firstKey);
// }

//   return tz;
// }


// ✅ UTC-safe — بيمشي على الأيام بـ UTC بدل local
function iterateDatesInclusive(start, end) {
  const dates = [];
  const cur   = new Date(start);  // start جاي من normalizeDay → UTC midnight
  const last  = new Date(end);    // end جاي من normalizeDay → UTC midnight
  while (cur.getTime() <= last.getTime()) {
    dates.push(new Date(cur));
    cur.setUTCDate(cur.getUTCDate() + 1); // ✅ UTC
  }
  return dates;
}

// ✅ UTC-safe — بيقرأ UTC methods بدل local
function isoDate(d) {
  const x  = new Date(d);
  const y  = x.getUTCFullYear();
  const m  = String(x.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(x.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

function isStrictDateString(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// async function getPendingDays(tenantId, userId, leaveType, year) {
//   const rows = await Leave.find({
//     tenantId, user: userId, status: 'pending', leaveType, leaveYear: year,
//   }).select('totalDays').lean();
//   return rows.reduce((s, l) => s + (l.totalDays || 0), 0);
// }
async function getPendingDays(tenantId, userId, leaveType, year, todayIso) {
  const rows = await Leave.find({
    tenantId, user: userId, status: 'pending', leaveType, leaveYear: year,
  }).select('totalDays metadata.effectiveDates').lean();

  return rows.reduce((sum, l) => {
    const eff = l.metadata?.effectiveDates;
    // نعد بس أيام العمل اللي لسه ما فاتتش (نفس اللي هيتخصم وقت الموافقة)
    return sum + (Array.isArray(eff)
      ? eff.filter(d => d >= todayIso).length
      : (l.totalDays || 0));
  }, 0);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));


  // مين يدير إجازة مين (بجانب فحص نطاق الفرع في assertCanManageLeave)
//  • GLOBAL: يدير أي إجازة، حتى إجازته
//  • BRANCH: ما يديرش إجازته، ولا إجازة أدمن Global؛ يدير إجازة أدمن فرع تاني طالما الإجازة في فرعه
async function assertCanActOnLeaveOwner(req, leave, session = null) {
  const forbidden = (m) => Object.assign(new Error(m), { status: 403 });
  if (req.user.adminScope?.type === 'GLOBAL') return;
  if (String(leave.user) === String(req.user._id))
    throw forbidden('You cannot manage your own leave requests');

  const owner = await User.findOne({ _id: leave.user, tenantId: req.tenantId })
    .select('role adminScope').lean().session(session);
  if (owner?.role === 'admin' && owner.adminScope?.type !== 'BRANCH')
    throw forbidden("You cannot manage a global admin's leave");
}

/* ============================================================
   SUBMIT LEAVE
   ============================================================ */
exports.submitLeave = async (req, res) => {
  let leave = null;
  try {
    const userId = req.user._id;
    const { leaveType, startDate, endDate, reason, branchId } = req.body;


    
    if (!leaveType || !startDate || !endDate || !branchId)
      return res.status(400).json({ message: 'Missing required fields' });

 if (!['annual', 'sick', 'unpaid'].includes(leaveType))
      return res.status(400).json({ message: 'Invalid leave type' });
    if (!mongoose.Types.ObjectId.isValid(branchId))
      return res.status(400).json({ message: 'Invalid branchId' });

    if (!isStrictDateString(startDate) || !isStrictDateString(endDate))
      return res.status(400).json({ message: 'Dates must be in YYYY-MM-DD format' });

       const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('name email branches role workingDaysNames workforceParticipation').lean();
      
    if (!user) return res.status(404).json({ message: 'User not found' });


if (user.workforceParticipation === 'VIEW_CONTROL')
  return res.status(400).json({ message: 'This account does not participate in leave tracking' });

  //  const tz = await resolveUserTimezone(user, req.tenantTimezone); // ✅ timezone من الـ tenant



// const tz = req.tenantTimezone;
const branchDoc = await Branch.findOne( {_id:branchId,tenantId: req.tenantId}).select('timezone').lean();

// 🌍 Resolve timezone from branch (primary source for leave logic)

const tz = resolveTimezone(branchDoc, req.tenant);

    // ✅ Normalize dates using branch timezone
// Prevents timezone drift and ensures correct day boundaries
    const sDate = toCalendarDay(startDate)

    
    const eDate = toCalendarDay(endDate)

    if (!sDate || !eDate)
      return res.status(400).json({ message: 'Invalid date format' });
    if (sDate > eDate)
      return res.status(400).json({ message: 'startDate must be before endDate' });


        if (sDate.getUTCFullYear() !== eDate.getUTCFullYear())
      return res.status(400).json({
        message: 'A leave request cannot span two calendar years. Please submit a separate request for each year.',
      });

    // ✅ today بـ normalizeDay
    const today   = normalizeDay(new Date(), tz);
    // const isAdmin = req.user.role === 'admin';
    // if (sDate < today && !isAdmin)

          if (sDate < today)

      return res.status(400).json({ message: 'Cannot submit leave for past dates' });

 
    const allowedBranches = (user.branches || []).map(String);
    if (!allowedBranches.includes(String(branchId)))
      return res.status(403).json({ message: 'You are not allowed to submit leave for this branch' });

    const branch  = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('name').lean();
    const branchName = branch?.name || '—';

    const leaveTypeLabelMap = { annual: 'Annual Leave', sick: 'Sick Leave', unpaid: 'Unpaid Leave' };
    const leaveTypeLabel    = leaveTypeLabelMap[leaveType] || leaveType;

//     const tenantTz = req.tenantTimezone;

// let tzResolved = tenantTz;

// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   tzResolved = branch?.timezone || tenantTz;
// }

    const policy = await getEffectiveLeaveSettings({ userId,tenantId: req.tenantId, role: user.role, branchId, 
      date: sDate,
      //date: new Date()
 timezone: tz });

    if (leaveType === 'annual' && policy.annualDays <= 0)
      return res.status(400).json({ message: 'Annual leave is not allowed by policy' });
    if (leaveType === 'sick' && policy.sickDays <= 0)
      return res.status(400).json({ message: 'Sick leave is not allowed by policy' });
    if (leaveType === 'unpaid' && policy.unpaidAllowed === false)
      return res.status(400).json({ message: 'Unpaid leave is not allowed by policy' });

    const overlap = await Leave.findOne({
      tenantId:  req.tenantId,
      user:      userId,
      status:    { $in: ['pending', 'approved'] },
      startDate: { $lte: eDate },
      endDate:   { $gte: sDate },
    });
    if (overlap)
      return res.status(400).json({ message: 'You already have a leave request overlapping this period' });

    const days = iterateDatesInclusive(sDate, eDate);

    // const holidays = await getHolidaysMap({ startDate: sDate, endDate: eDate, branchId, userId, tenantId: req.tenantId ,timezone: tz, });
const holidays = await getUserHolidaysMap({
  startDate: sDate, endDate: eDate,
  branchId, userId,
  tenantId: req.tenantId,
  timezone: tz,
  userBranches: user.branches,   // user موجود فوق (lean) وفيه branches
});
    // قائمة أيام عمل فاضية = كل الأيام شغل (نفس منطق recalculateDayForUser)
    const hasWorkingList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;

    const effectiveDays = days.filter(d => {
      if (holidays.has(isoDate(d))) return false;
      if (hasWorkingList) {
        const weekday = d.toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' });
        if (!user.workingDaysNames.includes(weekday)) return false;
      }
      return true;
    });

    if (effectiveDays.length === 0)
      return res.status(400).json({ message: 'Selected period contains no working days' });

    // ✅ leaveYear من UTC
    const leaveYear = sDate.getUTCFullYear();

    const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year: leaveYear }).lean();

    if (!yearDoc) {
  return res.status(400).json({
    message: 'Leave balance is not initialized for this year. Please contact HR.'
  });
}
    // سنوية/مرضية: أيام العمل الفعلية (بعد استبعاد الويك أوف والهولي داي) لازم تكون <= الرصيد
    // غير المدفوعة: بدون رصيد
    // if (leaveType === 'annual' || leaveType === 'sick') {
    //   const bucket    = leaveType === 'annual' ? yearDoc.annual : yearDoc.sick;
    //   const remaining = Math.max(0, (bucket?.total ?? 0) - (bucket?.usedPaid ?? 0));

    //   if (effectiveDays.length > remaining) {
    //     return res.status(400).json({
    //       message:
    //         `Insufficient ${leaveType} leave balance: ${remaining} day(s) available, ` +
    //         `but the selected period has ${effectiveDays.length} working day(s). ` +
    //         `Reduce the period or submit the remaining days as unpaid leave.`,
    //     });
    //   }
    // }

    if (leaveType === 'annual' || leaveType === 'sick') {
      const bucket      = leaveType === 'annual' ? yearDoc.annual : yearDoc.sick;
      const pendingDays = await getPendingDays(req.tenantId, userId, leaveType, leaveYear, isoDate(today));
      const remaining   = Math.max(0, (bucket?.total ?? 0) - (bucket?.usedPaid ?? 0) - pendingDays);

      if (effectiveDays.length > remaining) {
        return res.status(400).json({
          message:
            `Insufficient ${leaveType} leave balance: ${remaining} day(s) available ` +
            `(after pending requests), but the selected period has ${effectiveDays.length} working day(s). ` +
            `Reduce the period or submit the remaining days as unpaid leave.`,
        });
      }
    }

    // if (leaveType === 'annual') {
    //   const remaining = (yearDoc?.annual.total ?? policy.annualDays) - (yearDoc?.annual.usedPaid ?? 0);
    //   if (remaining <= 0)
    //     return res.status(400).json({ message: 'Annual leave balance exhausted. Choose unpaid leave.' });
    // }

    
    // if (leaveType === 'sick') {
    //   const remaining = (yearDoc?.sick.total ?? policy.sickDays) - (yearDoc?.sick.usedPaid ?? 0);
    //   if (remaining <= 0)
    //     return res.status(400).json({ message: 'Sick leave balance exhausted. Choose unpaid leave.' });
    // }

    // const leave = await Leave.create({
      leave = await Leave.create({
      tenantId:  req.tenantId,
      user:      userId,
      branch:    branchId,
      leaveType,
      startDate: sDate,
      endDate:   eDate,
      leaveYear,
      totalDays: effectiveDays.length,
      reason,
      status:    'pending',
      isPaid:    false,
      metadata: {
        submittedDays:  effectiveDays.length,
        effectiveDates: effectiveDays.map(d => isoDate(d)),
        policySnapshot: policy,
        branchName,
       timezoneSnapshot: {
  timezone: tz,
  source: 'branch',
  capturedAt: new Date()
},
  branchSnapshot: {
    id: branchId,
    name: branch?.name,
    capturedAt: new Date()
  }
      },
    });

    await Log.create({
      tenantId: req.tenantId,
      userId,
      action:   'submitLeave',
      status:   'success',
      metadata: { leaveId: leave._id },
    });


    const tzRaw =
  leave.metadata?.timezoneSnapshot?.timezone || tz;

const tzLabel = tzRaw.replace('_', ' ');

const effectiveDates = leave.metadata?.effectiveDates || [];

const startFormatted = effectiveDates.length
  ? formatDateWithTZ(effectiveDates[0], tzRaw)
  : formatDateWithTZ(sDate, tzRaw);

const endFormatted = effectiveDates.length
  ? formatDateWithTZ(
      effectiveDates[effectiveDates.length - 1],
      tzRaw
    )
  : formatDateWithTZ(eDate, tzRaw);

    try {
      await sendAlert(user.email, 'Leave Request Submitted',
        `<h3>Leave Request Submitted</h3>

<p>Dear ${esc(user.name)},</p>

<p>Your leave request has been successfully submitted and is currently pending approval.</p>

<p><strong>Branch:</strong> ${esc(branchName)}</p>
<p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>

<p><strong>Period:</strong> From ${startFormatted} to ${endFormatted}</p>
<p><strong>Timezone:</strong> ${tzLabel}</p>

<p><strong>Working Days:</strong> ${
  leave.metadata?.effectiveDates?.length || effectiveDays.length
}</p>

<p>You will be notified once a decision has been made.</p>

<p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
    } catch (e) { console.warn('Submit leave confirmation email failed:', e.message); }

    // const admins = await getResponsibleAdmins(branchId, req.tenantId);

    const admins = (await getResponsibleAdmins(branchId, req.tenantId))
  .filter(a => String(a._id) !== String(userId));   // مش نبلّغ صاحب الطلب لو هو أدمن

    if (admins.length) {
      const adminEmails = admins.map(a => a.email).filter(Boolean);
      try {
        await sendAlert(adminEmails, 'New Leave Request Pending Approval',
          `<h3>New Leave Request</h3>
           <p><strong>Employee:</strong> ${esc(user.name)}</p>
           <p><strong>Branch:</strong> ${esc(branchName)}</p>
           <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>
           <p><strong>Period:</strong> From ${startFormatted} to ${endFormatted}</p>
<p><strong>Timezone:</strong> ${tzLabel}</p>
<p><strong>Working Days:</strong> ${
  leave.metadata?.effectiveDates?.length || effectiveDays.length
}</p>
           <p>Please review the request in the system.</p>`, true, req.tenantId
        );
      } catch (e) { console.warn('Admin leave notification failed:', e.message); }
    }

    //Notifications 
    try {
await NotificationService.send({
    tenantId: req.tenantId,
    userId: user._id,
    type: NOTIFICATION_TYPES.LEAVE_SUBMITTED,

    params: {
        leaveTypeLabel,
        startDate: startFormatted,
        endDate: endFormatted,
        branchName,
    },

    entityType: 'Leave',
    entityId: leave._id,
    link: `/leaves/${leave._id}`,
});



//


if (admins.length) {
    await NotificationService.send({
        tenantId: req.tenantId,

        userIds: admins.map(a => a._id),

        type: NOTIFICATION_TYPES.LEAVE_ADMIN_NEW_REQUEST,

        params: {
            employeeName: user.name,
            leaveTypeLabel,
            startDate: startFormatted,
            endDate: endFormatted,
            branchName,
        },

        entityType: 'Leave',
        entityId: leave._id,
        link: '/admin/leaves',
    });
}
} catch (err) {
  console.warn("Notification delivery failed:", err);
}





    return res.status(201).json({ message: 'Leave submitted successfully', leave });
  } catch (err) {
    if (leave) {
      console.error('submitLeave post-create error:', err);
      return res.status(201).json({ message: 'Leave submitted successfully', leave });
    }
    console.error('submitLeave error:', err);
    return res.status(500).json({ message: 'Failed to submit leave' });
  }
  // } catch (err) {
  //   console.error('submitLeave error:', err);
  //   return res.status(500).json({ message: 'Failed to submit leave' });
  // }
};


/* ============================================================
   GET EFFECTIVE LEAVE POLICY FOR USER
   ============================================================ */
exports.getEffectiveLeavePolicyForUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { date }   = req.query;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId))
      return res.status(400).json({ message: 'Invalid userId' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('role branches')
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found' });


        if (req.user.role === 'admin') {
      const allowed = await scopeGuard.canAccessUser(req.user, userId);
      if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
    }

       // const branchId = req.query.branchId;
const branchId = req.query.branchId || user.branches?.[0] || null;

// const tz = await resolveUserTimezone(user, req.tenantTimezone);
// const tz = req.tenantTimezone;

const branchDoc = branchId
  ? await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('timezone').lean()
  : null;
const tz = resolveTimezone(branchDoc, req.tenant);


const tenantTz = req.tenantTimezone;

//let tzResolved = tenantTz;



// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   tzResolved = branch?.timezone || tenantTz;
// }

    const policy = await getEffectiveLeaveSettings({
      userId, role: user.role,
      tenantId: req.tenantId,
       branchId,
      //  date: new Date(), 
       date: date
  ? toCalendarDay(date)
  : normalizeDay(new Date(), tz),
  //     date: date
  // ? normalizeDay(date, tz)
  // : normalizeDay(new Date(), tz),
  timezone:tz
    });

    return res.json({ userId, date: date || new Date(), policy });

  } catch (err) {
    console.error('getEffectiveLeavePolicyForUser error:', err);
    return res.status(500).json({ message: 'Failed to load effective leave policy' });
  }
};


/* ============================================================
   GET USER LEAVE YEAR
   ============================================================ */
exports.getUserLeaveYear = async (req, res) => {
  try {
    const { userId } = req.params;
    const isAdmin    = req.user.role === 'admin';
    const isOwner    = String(req.user._id) === String(userId);

    if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });

    if (isAdmin) {
      const allowed = await scopeGuard.canAccessUser(req.user, userId);
      if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
    }

    const year  = Number(req.query.year)         || new Date().getUTCFullYear(); // ✅ UTC
    const page  = Math.max(Number(req.query.historyPage)  || 1, 1);
    const limit = Math.min(Number(req.query.historyLimit) || 5, 20);

    if (!userId) return res.status(400).json({ message: 'userId is required' });

    const record = await UserLeaveYear.findOne({
      tenantId: req.tenantId,
      user: userId,
      year
    }).lean();

    if (!record) return res.json({
      userId, year, exists: false,
      message: 'No leave year record found'
    });

    const allHistory = [...(record.adjustmentHistory || [])].reverse();
    const total      = allHistory.length;
    const pages      = Math.ceil(total / limit);
    const history    = allHistory.slice((page - 1) * limit, page * limit);

    return res.json({
      userId, year, exists: true,
      annual: { total: record.annual.total, usedPaid: record.annual.usedPaid, remaining: Math.max(0, record.annual.total - record.annual.usedPaid) },
      sick:   { total: record.sick.total,   usedPaid: record.sick.usedPaid,   remaining: Math.max(0, record.sick.total   - record.sick.usedPaid) },
      unpaid: record.unpaid,
      adjustmentHistory: { data: history, page, pages, total, limit },
      meta: {
        generatedFrom:    record.generatedFrom,
        effectiveFrom:    record.effectiveFrom,
        effectiveTo:      record.effectiveTo,
        lastCalculatedAt: record.lastCalculatedAt
      },
    });

  } catch (err) {
    console.error('getUserLeaveYear error:', err);
    return res.status(500).json({ message: 'Failed to load leave year' });
  }
};


/* ============================================================
   GET LEAVES
   ============================================================ */
exports.getLeaves = async (req, res) => {
  try {
    const { userId, status, year, page = 1, limit = 20 } = req.query;

    const forceOwn = req.forceOwnLeaves === true;

    // const pageNum  = Math.max(Number(page), 1);
    // const limitNum = Math.min(Number(limit), 50);

    // const query = { tenantId: req.tenantId };

    // if (forceOwn) {
    //   query.user = req.user._id;
    // } else if (req.user.role !== 'admin') {
    //   query.user = req.user._id;
    // } else {
    //   if (req.user.adminScope?.type === 'GLOBAL') {
    //     if (userId) query.user = userId;
    //   }
    //   if (req.user.adminScope?.type === 'BRANCH') {
    //     query.branch = { $in: req.user.adminScope.branches };
    //     if (userId) query.user = userId;
    //   }
    // }

    // if (year) {
    //   const y = Number(year);
    //   // ✅ UTC بدل new Date(y, ...)
    //   query.startDate = { $lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)) };
    //   query.endDate   = { $gte: new Date(Date.UTC(y, 0, 1)) };
    // }
    // if (status) query.status = status;


        const pageNum  = Math.max(Number(page)  || 1, 1);
    const limitNum = Math.min(Math.max(Number(limit) || 20, 1), 50);

    if (userId && !mongoose.Types.ObjectId.isValid(String(userId)))
      return res.status(400).json({ message: 'Invalid userId' });
    if (status && !['pending', 'approved', 'rejected', 'cancelled'].includes(String(status)))
      return res.status(400).json({ message: 'Invalid status' });

    const query = { tenantId: req.tenantId };

    if (forceOwn || req.user.role !== 'admin') {
      query.user = req.user._id;
    } else {
      const scopeType = req.user.adminScope?.type;
      if (scopeType === 'GLOBAL') {
        if (userId) query.user = String(userId);
      } else if (scopeType === 'BRANCH') {
        query.branch = { $in: req.user.adminScope.branches };
        if (userId) query.user = String(userId);
      } else {
        return res.status(403).json({ message: 'Admin scope not allowed' });
      }
    }

    if (year && Number.isInteger(Number(year))) {
      const y = Number(year);
      query.startDate = { $lte: new Date(Date.UTC(y, 11, 31, 23, 59, 59, 999)) };
      query.endDate   = { $gte: new Date(Date.UTC(y, 0, 1)) };
    }
    if (status) query.status = String(status);

    const [leaves, total] = await Promise.all([
      Leave.find(query)
        .populate('user decidedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Leave.countDocuments(query),
    ]);

    const branchIds = [...new Set(leaves.map(l => l.branch?.toString()).filter(Boolean))];

const branches = await Branch.find({ _id: { $in: branchIds }, tenantId: req.tenantId }).select('_id timezone').lean();

const branchMap = new Map(
  branches.map(b => [b._id.toString(), b.timezone])
);

const leavesWithTZ = leaves.map(l => ({
  ...l,
  timezone: l.metadata?.timezoneSnapshot?.timezone 
        || branchMap.get(l.branch?.toString()) 
        || req.tenant.timezone
          || 'UTC'
  // timezone: branchMap.get(l.branch?.toString()) || req.tenant.timezone || 'UTC'
}));

return res.json({
  leaves: leavesWithTZ,
   pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) }
});

    // return res.json({
    //   leaves,
    //   pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) }
    // });

  } catch (err) {
    console.error('getLeaves error:', err);
    return res.status(500).json({ message: 'Failed to fetch leaves' });
  }
};


/* ============================================================
   GET LEAVE BY ID
   ============================================================ */
exports.getLeaveById = async (req, res) => {
  try {
    const leave = await Leave.findOne({ _id: req.params.id, tenantId: req.tenantId })
      .populate('user decidedBy', 'name email').lean();

    if (!leave) return res.status(404).json({ message: 'Leave not found' });

    const isAdmin = req.user.role === 'admin';
    const isOwner = String(leave.user._id) === String(req.user._id);
    if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });

    if (isAdmin) {
      const allowed = await scopeGuard.canAccessUser(req.user, leave.user._id);
      if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
    }
const branchDoc = await Branch.findOne({ _id: leave.branch, tenantId: req.tenantId })
  .select('timezone')
  .lean();

// const timezone = resolveTimezone(branchDoc, req.tenant);
const timezone =
  leave.metadata?.timezoneSnapshot?.timezone ||
  resolveTimezone(branchDoc, req.tenant);
return res.json({
  leave: {
    ...leave,
    timezone
  }
});
    // return res.json({ leave });

  } catch (err) {
    console.error('getLeaveById error:', err);
    return res.status(500).json({ message: 'Failed to fetch leave' });
  }
};


/* ============================================================
   GET LEAVE AVAILABILITY
   ============================================================ */
exports.getLeaveAvailability = async (req, res) => {
  try {
    const userId   = req.user._id;
    const year     = Number(req.query.year) || new Date().getUTCFullYear(); // ✅ UTC
    const branchId = req.query.branchId;

    if (!branchId) return res.status(400).json({ message: 'branchId is required' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
  .select('role branches')
  .lean();

// const tz = await resolveUserTimezone(user, req.tenantTimezone);

// const tz = req.tenantTimezone;

const branchDoc = branchId
  ? await Branch.findOne({_id: branchId, tenantId: req.tenantId}).select('timezone').lean()
  : null;

const tz = resolveTimezone(branchDoc, req.tenant);

    if (!user) return res.status(404).json({ message: 'User not found' });


// const tenantTz = req.tenantTimezone;

// let tzResolved = tenantTz;

// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   tzResolved = branch?.timezone || tenantTz;
// }
    const policy = await getEffectiveLeaveSettings({ userId,
      tenantId: req.tenantId,
      role: user.role, branchId , 
      date: normalizeDay(new Date(), tz),

     // date: new Date(),
timezone: tz });


    const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

    if (!yearDoc) {
      return res.json({
        year, initialized: false,
        allowed:   { annual: false, sick: false, unpaid: false },
        remaining: { annual: 0, sick: 0 },
        pending:   { annual: 0, sick: 0 },
      });
    }
    
  const todayIso = isoDate(normalizeDay(new Date(), tz));
    const [annualPending, sickPending] = await Promise.all([
      getPendingDays(req.tenantId, userId, 'annual', year, todayIso),
      getPendingDays(req.tenantId, userId, 'sick', year, todayIso),
    ]);
    const annualRemaining = yearDoc.annual.total - yearDoc.annual.usedPaid - annualPending;
    const sickRemaining   = yearDoc.sick.total   - yearDoc.sick.usedPaid   - sickPending;

    return res.json({
      year, initialized: true,
      allowed: {
        annual: policy.annualDays > 0 && annualRemaining > 0,
        sick:   policy.sickDays > 0 && sickRemaining > 0,
        unpaid: policy.unpaidAllowed,
      },
      remaining: { annual: Math.max(annualRemaining, 0), sick: Math.max(sickRemaining, 0) },
      pending:   { annual: annualPending, sick: sickPending },
    });

    // const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

    // const annualRemaining = (yearDoc?.annual.total ?? policy.annualDays) - (yearDoc?.annual.usedPaid ?? 0);
    // const sickRemaining   = (yearDoc?.sick.total   ?? policy.sickDays)   - (yearDoc?.sick.usedPaid   ?? 0);

    // return res.json({
    //   year,
    //   allowed:   { annual: policy.annualDays > 0 && annualRemaining > 0, sick: policy.sickDays > 0 && sickRemaining > 0, unpaid: policy.unpaidAllowed },
    //   remaining: { annual: Math.max(annualRemaining, 0), sick: Math.max(sickRemaining, 0) },
    // });


  } catch (err) {
    return res.status(500).json({ message: 'Failed to load leave availability' });
  }
};


/* ============================================================
   GET LEAVE BREAKDOWN
   ============================================================ */
exports.getLeaveBreakdown = async (req, res) => {
  try {
    const leaveId = req.params.id;
    if (!leaveId) return res.status(400).json({ message: 'leave id required' });

    const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId })
      .populate('decidedBy', 'name email')
      .lean();
    if (!leave) return res.status(404).json({ message: 'Leave not found' });

//     if (req.user.role === 'admin') {
//   const allowed = await scopeGuard.canAccessUser(req.user, leave.user);
//   if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// }

const isOwner = String(req.user._id) === String(leave.user);

if (!isOwner) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const allowed = await scopeGuard.canAccessUser(req.user, leave.user);

  if (!allowed) {
    return res.status(403).json({ message: 'User outside your scope' });
  }
}
    const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId })
      .select('name email departments branches workingDaysNames workTimezone')

      .populate('departments', 'name')
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const branch = await Branch.findOne({ _id: leave.branch, tenantId: req.tenantId })
      .select('name').lean();

  //  const tz = await resolveUserTimezone(user, req.tenantTimezone); 


// const tz = req.tenantTimezone;
   // const branchId = req.query.branchId;
const branchId = leave.branch;

const branchDoc = branchId
  ? await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('timezone').lean()
  : null;

// const tz = resolveTimezone(branchDoc, req.tenant);
const tz =
  leave.metadata?.timezoneSnapshot?.timezone ||
  resolveTimezone(branchDoc, req.tenant);
  // نفس TZ اللي recalculateDayForUser بيحدد بيه "اليوم" (shiftTZ)
const attTZ = user.workTimezone || tz;

    // ✅ normalizeDay بدل setHours
    const start = toCalendarDay(leave.startDate);
    const end   =toCalendarDay(leave.endDate);

    // ✅ iterateDatesInclusive بتستخدم UTC داخلياً
    const daysList = iterateDatesInclusive(start, end);
    const days = daysList.map(d => ({ date: d, iso: isoDate(d) }));

    const rangeStart = new Date(start);
    const rangeEnd   = new Date(end);


    //rangeEnd.setUTCHours(23, 59, 59, 999); // ✅ UTC


const nextDay = new Date(rangeEnd);
nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const dailySummaries = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user:     leave.user,
      date: { $gte: rangeStart, $lt: nextDay },

      //date:     { $gte: rangeStart, $lte: rangeEnd }

    }).lean();

    const dailyByIso = Object.create(null);
    for (const s of dailySummaries) {
      dailyByIso[isoDate(s.date)] = s;
    }

    // const attendances = await Attendance.find({
    //   tenantId:    req.tenantId,
    //   user:        leave.user,
    //   // checkInTime: { $gte: rangeStart, $lte: rangeEnd },
    //   checkInTime: { $gte: rangeStart, $lt: nextDay },

    //   $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
    // }).lean();

    // const attByIso = Object.create(null);
    // for (const a of attendances) {
    //   const iso = isoDate(new Date(a.checkInTime));
    //   if (!attByIso[iso]) attByIso[iso] = [];
    //   attByIso[iso].push({
    //     _id:               a._id,
    //     checkInTime:       a.checkInTime,
    //     checkOutTime:      a.checkOutTime,
    //     lateMinutes:       a.lateMinutes       || 0,
    //     earlyLeaveMinutes: a.earlyLeaveMinutes || 0,
    //   });
    // }
    const attStart = getDayBoundaries(calendarDayToInstant(start, attTZ), attTZ).queryStart;
    const attEnd   = getDayBoundaries(calendarDayToInstant(end,   attTZ), attTZ).queryEnd;

    const attendances = await Attendance.find({
      tenantId:    req.tenantId,
      user:        leave.user,
      checkInTime: { $gte: attStart, $lt: attEnd },
      $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
    }).lean();

    const attByIso = Object.create(null);
    for (const a of attendances) {
      const iso = isoDate(normalizeDay(a.checkInTime, attTZ));
      if (!attByIso[iso]) attByIso[iso] = [];
      attByIso[iso].push({
        _id:               a._id,
        checkInTime:       a.checkInTime,
        checkOutTime:      a.checkOutTime,
        lateMinutes:       a.lateMinutes       || 0,
        earlyLeaveMinutes: a.earlyLeaveMinutes || 0,
      });
    }


    const meta           = leave.metadata || {};
    const paidDatesSet   = new Set(Array.isArray(meta.paidDates)   ? meta.paidDates   : []);
    const unpaidDatesSet = new Set(Array.isArray(meta.unpaidDates) ? meta.unpaidDates : []);

//     const holidays = await getHolidaysMap({
//   startDate: leave.startDate,
//   endDate: leave.endDate,
//   branchId: leave.branch,
//   userId: leave.user,
//   tenantId: req.tenantId,
//   timezone: tz,
// });
const holidays = await getUserHolidaysMap({
  startDate: leave.startDate,
  endDate: leave.endDate,
  branchId: leave.branch,
  userId: leave.user,
  tenantId: req.tenantId,
  timezone: tz,
  userBranches: user.branches,
});

const hasWorkingList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;

    const breakdown = days.map(d => {
      const iso     = d.iso;
      const holiday = holidays.get(iso) || null;
      const att     = attByIso[iso]     || [];
      const daily   = dailyByIso[iso]   || null;

      const weekdayName = d.date.toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' });
const isWeeklyOff =
  daily?.nonWorkingReason === 'WEEKLY_OFF' ||
  (hasWorkingList && !user.workingDaysNames.includes(weekdayName));

      let appliedStatus;
      if (holiday) {
        appliedStatus = 'HOLIDAY';
      // } else if (daily?.nonWorkingReason === 'WEEKLY_OFF') {
        } else if (isWeeklyOff) {
        appliedStatus = 'WEEKLY_OFF';
      } else if (daily?.decisionType === 'LEAVE_PAID') {
        appliedStatus = APPLIED_STATUS.LEAVE_PAID;
      } else if (daily?.decisionType === 'LEAVE_UNPAID') {
        appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
        } else if (leave.status === 'cancelled' || leave.status === 'rejected') {
  appliedStatus = APPLIED_STATUS.UNASSIGNED;
      } else if (leave.status === 'pending') {
        appliedStatus = APPLIED_STATUS.PENDING;
      } else if (paidDatesSet.has(iso)) {
        appliedStatus = APPLIED_STATUS.LEAVE_PAID;
      } else if (unpaidDatesSet.has(iso)) {
        appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
      } else {
        appliedStatus = APPLIED_STATUS.UNASSIGNED;
      }

      const isLeaveDay = [
        APPLIED_STATUS.LEAVE_PAID,
        APPLIED_STATUS.LEAVE_UNPAID
      ].includes(appliedStatus);

      return {
        date:            iso,
        // ✅ weekday من UTC
        // weekday:         d.date.toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' }),
        weekday: weekdayName,
        isWeeklyOff,
        appliedStatus,
        isLeaveDay,
        isPaid:          appliedStatus === APPLIED_STATUS.LEAVE_PAID,
        isUnpaid:        appliedStatus === APPLIED_STATUS.LEAVE_UNPAID,
        hasAttendance:   att.length > 0,
        attendanceCount: att.length,
        attendances:     att,
        holiday:         holiday ? { name: holiday.name, scope: holiday.scope } : null,
        // isWeeklyOff:     daily?.nonWorkingReason === 'WEEKLY_OFF',
        dayStatus:       daily?.dayStatus    || null,
        decisionType:    daily?.decisionType || null,
        adminOverride:   daily?.adminOverride || null,
      };
    });

    return res.json({
      leave: {
        _id:             leave._id,
        leaveType:       leave.leaveType,
        startDate:       isoDate(leave.startDate),
        endDate:         isoDate(leave.endDate),
        totalDays:       leave.totalDays,
        timezone: tz,
        status:          leave.status,
        reason:          leave.reason || null,
        isPaid:          leave.isPaid,
        leaveYear:       leave.leaveYear,
        rejectionReason: leave.rejectionReason || null,

        decidedBy:       leave.decidedBy
          ? { name: leave.decidedBy.name, email: leave.decidedBy.email }
          : null,
        decidedAt: leave.decidedAt || null,
        metadata: {

            originalStartDate: meta.originalStartDate ? isoDate(meta.originalStartDate) : null,
  approvedFutureOnly: meta.approvedFutureOnly || false,
  ignoredPastDays: meta.ignoredPastDays || [],

          paidDays:   meta.paidDays   || 0,
          unpaidDays: meta.unpaidDays || 0,
          branchName: meta.branchName || branch?.name || '—',
partialCancel:     meta.partialCancel || false,
  cancelledFrom:     meta.cancelledFrom || null,
  cancelledDays:     meta.cancelledDays || [],
  originalEndDate:   meta.originalEndDate || null,
  cancelledBy:       meta.cancelledBy || null,
  timezoneSnapshot:  meta.timezoneSnapshot || null,
        }
      },
      user: {
        _id:         user._id,
        name:        user.name,
        email:       user.email,
        departments: (user.departments || []).map(d =>
          typeof d === 'object' ? d.name : d
        ).filter(Boolean)
      },
      branch:    { _id: branch?._id, name: branch?.name || '—' },
      breakdown,
    });

  } catch (err) {
    console.error('getLeaveBreakdown error:', err);
    return res.status(500).json({ message: 'Failed to get breakdown' });
  }
};


/* ============================================================
   APPROVE LEAVE
   ============================================================ */
exports.approveLeave = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
let leave = null, committed = false;
  try {
    const leaveId = req.params.id;
    const actorId = req.user._id;

    // const leave = await Leave.findOne
    
    leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
    // if (!leave) throw new Error('Leave not found');
    if (!leave) throw Object.assign(new Error('Leave not found'), { status: 404 });

    assertCanManageLeave(req, leave);
    await assertCanActOnLeaveOwner(req, leave, session);

        
    if (leave.status !== 'pending') throw new Error(`Cannot approve leave with status: ${leave.status}`);



    // ✅ leaveYear من UTC
    leave.leaveYear = new Date(leave.startDate).getUTCFullYear();

    
    const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).session(session);
    if (!user) throw new Error('User not found');

const branchId = leave.branch || user.branches?.[0] || user.employmentHistory?.slice(-1)[0]?.branch;

    if (!branchId) throw new Error('Cannot resolve branch for leave approval');

// const tz = await resolveUserTimezone(user, req.tenantTimezone);

// const tz = req.tenantTimezone;


const resolvedBranchId =
  leave.metadata?.branchSnapshot?.id ||
  leave.branch ||
  user.branches?.[0];

  if (!mongoose.Types.ObjectId.isValid(resolvedBranchId)) {
  console.error('❌ INVALID branchId:', resolvedBranchId);

  throw new Error(`Invalid branchId detected: ${resolvedBranchId}`);
}
const branchDoc = await Branch.findOne({ _id: resolvedBranchId, tenantId: req.tenantId })
  .select('timezone')
  .lean();

const tz =
  leave.metadata?.timezoneSnapshot?.timezone ||
  branchDoc?.timezone ||
  req.tenant?.timezone ||
  'UTC';
// const branchDoc = await Branch.findById(branchId).select('timezone').lean();


// const tz = resolveTimezone(branchDoc, req.tenant);


// console.log('TZ DEBUG:', tz);
    
    // const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })

    const branch = await Branch.findOne({ _id: resolvedBranchId, tenantId: req.tenantId })
      .select('name').lean().session(session);
const branchName = branch?.name || "—";

// const tenantTz = req.tenantTimezone;

// let tzResolved = tenantTz;

// if (branchId) {
//   const branch = await Branch.findById(branchId).select('timezone').lean();
//   tzResolved = branch?.timezone || tenantTz;
// }

const sNorm   = toCalendarDay(leave.startDate, tz);
    const eNorm   = toCalendarDay(leave.endDate,   tz);

    const settings = await getEffectiveLeaveSettings({
      tenantId: req.tenantId,
      userId: user._id, role: user.role || null,
      //  branchId ,
       branchId: resolvedBranchId,
       // date: new Date(),
        date: sNorm,
  timezone: tz,
    });
    leave.metadata = {
  ...(leave.metadata || {}),
  settingsSnapshot: settings,
  timezoneSnapshot: leave.metadata?.timezoneSnapshot || {
    timezone: tz,
    source: 'branch',
    capturedAt: new Date()
  }
};

    // ✅ iterateDatesInclusive بيستخدم UTC داخلياً
//const tz = await resolveUserTimezone(user, req.tenantTimezone);


    const allDays = iterateDatesInclusive(sNorm, eNorm);
const todayNorm = normalizeDay(new Date(), tz);


const pastDays = allDays.filter(d => d < todayNorm);
const futureDays = allDays.filter(d => d >= todayNorm);

if (futureDays.length === 0) {
  throw new Error(
    'This leave has already ended and cannot be approved.'
  );
}
    // شيك لو أي يوم payroll locked
    const lockedDays = [];
    for (const d of futureDays) {
      const locked = await isPayrollLocked(user._id, d, req.tenantId, null, tz);
      if (locked) lockedDays.push(isoDate(d));
    }

    if (lockedDays.length > 0 && !req.body.forceApprove) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        requiresConfirmation: true,
        lockedDays,
        message: `${lockedDays.length} day(s) have locked payroll. Approve anyway?`
      });
    }

//     const holidays = await getHolidaysMap({ startDate: leave.startDate, endDate: leave.endDate, 
      
//     //  branchId,
//       branchId: resolvedBranchId,
//         userId: user._id,

//       tenantId: req.tenantId,
//       timezone: tz,
//  });

const holidays = await getUserHolidaysMap({
  startDate: leave.startDate,
  endDate: leave.endDate,
  branchId: resolvedBranchId,
  userId: user._id,
  tenantId: req.tenantId,
  timezone: tz,
  userBranches: user.branches,
});

    // قائمة أيام عمل فاضية = كل الأيام شغل (نفس منطق submitLeave و recalculateDayForUser)
    const hasWorkingList = Array.isArray(user.workingDaysNames) && user.workingDaysNames.length > 0;

    const daysToApply = futureDays.filter(d => {
      if (holidays.has(isoDate(d))) return false;
      if (hasWorkingList) {
        const weekday = d.toLocaleString('en-US', { weekday: 'long', timeZone: 'UTC' });
        if (!user.workingDaysNames.includes(weekday)) return false;
      }
      return true;
    });

    if (daysToApply.length === 0) {
  throw new Error(
    'No valid future working days remain to approve.'
  );
}

    // const yearDoc =
    //   (await UserLeaveYear.findOne({ tenantId: req.tenantId, user: user._id, year: leave.leaveYear }).session(session)) ||
    //   new UserLeaveYear({
    //     tenantId: req.tenantId,
    //     user:     user._id,
    //     year:     leave.leaveYear,
    //     annual:   { total: settings.annualDays, usedPaid: 0 },
    //     sick:     { total: settings.sickDays,   usedPaid: 0 },
    //     unpaid:   { absentDays: 0, unpaidLeaveDays: 0 },
    //     lastCalculatedAt: new Date(),
    //   });



        const yearDoc = await UserLeaveYear.findOne({
      tenantId: req.tenantId, user: user._id, year: leave.leaveYear,
    }).session(session);
    if (!yearDoc)
      throw new Error('Leave balance is not initialized for this year. Please contact HR.');

    let paidDays = 0, unpaidDays = 0;
    if (leave.leaveType === 'unpaid') {
      unpaidDays = daysToApply.length;
    } else {
      // الرصيد بيتفحص وقت الموافقة: لو إجازة تانية اتوافق عليها قبلها يكون الرصيد قل
      const bucket        = leave.leaveType === 'annual' ? yearDoc.annual : yearDoc.sick;
      const availablePaid = Math.max(0, (bucket.total ?? 0) - (bucket.usedPaid ?? 0));

      if (daysToApply.length > availablePaid) {
        throw new Error(
          `Insufficient ${leave.leaveType} leave balance: ${availablePaid} day(s) available, ` +
          `but this request has ${daysToApply.length} working day(s). Please reject this request.`
        );
      }
      paidDays = daysToApply.length;
    }

    if (leave.leaveType === 'annual') yearDoc.annual.usedPaid += paidDays;
    if (leave.leaveType === 'sick')   yearDoc.sick.usedPaid   += paidDays;
    if (unpaidDays > 0) yearDoc.unpaid.unpaidLeaveDays = (yearDoc.unpaid?.unpaidLeaveDays || 0) + unpaidDays;
    yearDoc.lastCalculatedAt = new Date();
    await yearDoc.save({ session });

    const paidDates   = daysToApply.slice(0, paidDays).map(d => isoDate(d));
    const unpaidDates = daysToApply.slice(paidDays).map(d => isoDate(d));

    leave.metadata.effectiveDates = daysToApply.map(d => isoDate(d));

   leave.workingDays = daysToApply.length;

    leave.status      = 'approved';
    leave.decision    = 'approved';
    leave.decidedBy   = actorId;
    leave.decidedAt   = new Date();
    leave.isPaid      = unpaidDays === 0;
    leave.metadata.paidDays    = paidDays;
    leave.metadata.unpaidDays  = unpaidDays;
    leave.metadata.paidDates   = paidDates;
    leave.metadata.unpaidDates = unpaidDates;
    leave.metadata.approvedFutureOnly = pastDays.length > 0;

leave.metadata.ignoredPastDays = pastDays.map(d => isoDate(d));

leave.metadata.approvedEffectiveDates =
  daysToApply.map(d => isoDate(d));

// الأيام الفايتة اتتجاهلت: نقلّم startDate عشان الـ recalc ما يعتبرهاش إجازة

  if (pastDays.length) {
  leave.metadata.originalStartDate = leave.startDate;
  leave.startDate = futureDays[0]; // = todayNorm
}

    await leave.save({ session });

    await Log.create([{
      tenantId: req.tenantId,
      userId:   actorId,
      action:   'approveLeave',
      status:   'success',
      metadata: { leaveId, paidDays, unpaidDays },
    }], { session });

    await session.commitTransaction();
    session.endSession();
    
    committed = true;

    // الإجازة اتحفظت فعلًا (commit)، فأي فشل في recalc ما يوقفش الرد. الجوب اليومي بيعالج اليوم اللي فشل.
    for (const d of futureDays) {
            if (d.getTime() > todayNorm.getTime()) continue;

      if (lockedDays.includes(isoDate(d))) continue;
      await recalculateDayForUser(user._id, req.tenantId,  calendarDayToInstant(d, tz), null).catch(err =>
        console.warn('[approveLeave] recalculate failed', {
          leaveId: String(leave._id), date: isoDate(d), error: err?.message,
        })
      );
    }



 const tzRaw =
  leave.metadata?.timezoneSnapshot?.timezone || tz;

const tzLabel = tzRaw.replace('_', ' ');

const effectiveDates = leave.metadata?.effectiveDates || [];

const startFormatted = effectiveDates.length
  ? formatDateWithTZ(effectiveDates[0], tzRaw)
  : formatDateWithTZ(leave.startDate, tzRaw);

const endFormatted = effectiveDates.length
  ? formatDateWithTZ(
      effectiveDates[effectiveDates.length - 1],
      tzRaw
    )
  : formatDateWithTZ(leave.endDate, tzRaw);



    try {
      await sendAlert(user.email, 'Leave Request Approved',
        `<h3>Leave Request Approved</h3>
         <p>Dear ${esc(user.name)},</p>
         <p>Your leave request has been approved.</p>
         <p><strong>Leave Type:</strong> ${leave.leaveType}</p>
        <p><strong>Period:</strong> From ${startFormatted} to ${endFormatted}</p>
<p><strong>Timezone:</strong> ${tzLabel}</p>
         <p><strong>Working Days:</strong> ${
  leave.metadata?.effectiveDates?.length || leave.totalDays
}</p>

${pastDays.length ? `<p style="color:#b00020;">Note: this leave was approved from ${formatDateWithTZ(futureDays[0], tzRaw)} only. ${pastDays.length} past day(s) were not included.</p>` : ''}


<p><strong>Status:</strong> Approved</p>
<p><strong>Approved On:</strong> ${formatDateWithTZ(new Date(), tzRaw)}</p>

        <p><strong>Paid Days:</strong> ${paidDays}</p>
<p><strong>Unpaid Days:</strong> ${unpaidDays}</p>
         ${unpaidDays > 0 ? `<p style="color:#b00020;">⚠️ This leave includes unpaid days.</p>` : ''}
         <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
    } catch (emailErr) {
      console.warn('Approve leave email failed:', emailErr?.message);

     await Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveApproved', status: 'error', reason: emailErr?.message, metadata: { leaveId: leave._id, to: user.email } }).catch(() => {});
    }


    const leaveTypeLabelMap = {
    annual: 'Annual Leave',
    sick: 'Sick Leave',
    unpaid: 'Unpaid Leave',
};

const leaveTypeLabel =
    leaveTypeLabelMap[leave.leaveType] || leave.leaveType;
//Notifications 

try {
  await NotificationService.send({
    tenantId: req.tenantId,
    userId: user._id,

    type: NOTIFICATION_TYPES.LEAVE_APPROVED,

  params: {
  leaveTypeLabel,
  startDate: startFormatted,
  endDate: endFormatted,
  branchName,
},

    entityType: 'Leave',
    entityId: leave._id,
    link: `/leaves/${leave._id}`,
  });

} catch (err) {
  console.warn('Leave approved notification failed:', err);
}


    return res.json({ message: 'Leave approved successfully', 
      leave: {
  ...leave.toObject(),
  timezone:
    leave.metadata?.timezoneSnapshot?.timezone || tz
}
    //  leave
     });

// } catch (err) {
//   console.error("🔥 APPROVE CRASH FULL ERROR:", err);

//    if (session.inTransaction()) await session.abortTransaction();
//   session.endSession();

//   return res.status(400).json({
//     message: err.message || 'Failed to approve leave'
//   });
// }
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    session.endSession();

    if (committed) {
      console.error('approveLeave post-commit error:', err);
      return res.json({ message: 'Leave approved successfully', leave: leave.toObject() });
    }
    console.error('approveLeave error:', err.message);
    return res.status(err.status || 400).json({ message: err.message || 'Failed to approve leave' });
  }
};


/* ============================================================
   REJECT LEAVE
   ============================================================ */
exports.rejectLeave = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const leaveId             = req.params.id;
    const { rejectionReason } = req.body;
    const actorId             = req.user._id;
    const isAdmin             = req.user.role === 'admin';
/* ─── Fetch leave ─── */
    const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
    if (!leave) 
      //throw new Error('Leave not found');
throw Object.assign(new Error('Leave not found'), { status: 404 });

    assertCanManageLeave(req, leave);
        await assertCanActOnLeaveOwner(req, leave, session);

    if (leave.status !== 'pending') throw new Error(`Cannot reject leave with status: ${leave.status}`);


    /* ─── Resolve timezone  ─── */

    const branchDoc = leave.branch
  ? await Branch.findOne({_id: leave.branch, tenantId: req.tenantId}).select('timezone').lean()
  : null;

const tz = resolveTimezone(branchDoc, req.tenant);
const branch = leave.branch
  ? await Branch.findOne({_id: leave.branch, tenantId: req.tenantId})
      .select("name")
      .lean()
  : null;

const branchName = branch?.name || "—";

const tzRaw =
  leave.metadata?.timezoneSnapshot?.timezone || tz;

const tzLabel = tzRaw.replace('_', ' ');


const effectiveDates =
  leave.metadata?.effectiveDates || [];


const leaveTypeLabelMap = {
  annual: 'Annual Leave',
  sick: 'Sick Leave',
  unpaid: 'Unpaid Leave',
};

const leaveTypeLabel =
  leaveTypeLabelMap[leave.leaveType] || leave.leaveType;

  const startFormatted = effectiveDates.length
  ? formatDateWithTZ(effectiveDates[0], tzRaw)
  : formatDateWithTZ(leave.startDate, tzRaw);

const endFormatted = effectiveDates.length
  ? formatDateWithTZ(
      effectiveDates[effectiveDates.length - 1],
      tzRaw
    )
  : formatDateWithTZ(leave.endDate, tzRaw);

/* ─── Update leave ─── */
    leave.status          = 'rejected';
    leave.decision        = 'rejected';
    leave.decidedBy       = actorId;
    leave.decidedAt       = new Date();
    leave.rejectionReason = rejectionReason || 'Not specified';
    leave.metadata        = { ...(leave.metadata || {}), rejectedBy: isAdmin ? 'admin' : 'employee' };
    await leave.save({ session });

    await Log.create([{
      tenantId: req.tenantId,
      userId:   actorId,
      action:   'rejectLeave',
      status:   'success',
      reason:   leave.rejectionReason,
      metadata: { leaveId: leave._id, targetUser: leave.user, rejectedBy: isAdmin ? 'admin' : 'employee' },
    }], { session });

    await session.commitTransaction();
    session.endSession();

    try {
      const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();




// const tzRaw =
//   leave.metadata?.timezoneSnapshot?.timezone || tz;

// const tzLabel = tzRaw.replace('_', ' ');

// const effectiveDates = leave.metadata?.effectiveDates || [];
// const leaveTypeLabelMap = {
//   annual: 'Annual Leave',
//   sick: 'Sick Leave',
//   unpaid: 'Unpaid Leave',
// };

// const leaveTypeLabel =
//   leaveTypeLabelMap[leave.leaveType] || leave.leaveType;




      await sendAlert(user.email, 'Leave Request Rejected',
        `<h3>Leave Request Rejected</h3>
<p>Dear ${esc(user.name)},</p>
<p>Your leave request has been rejected.</p>

<p><strong>Leave Type:</strong>${leaveTypeLabel}</p>
<p><strong>Period:</strong> From ${startFormatted} to ${endFormatted}</p>
<p><strong>Timezone:</strong> ${tzLabel}</p>
<p><strong>Working Days:</strong> ${
  leave.metadata?.effectiveDates?.length || leave.totalDays
}</p>

<p><strong>Rejection Reason:</strong> ${esc(leave.rejectionReason)}</p>

<p><strong>Status:</strong> Rejected</p>
<p><strong>Rejected On:</strong> ${formatDateWithTZ(new Date(), tzRaw)}</p>

<p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
       Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveRejected', status: 'success', metadata: { leaveId: leave._id, to: user.email } }).catch(() => {});
    } catch (e) {
      Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveRejected', status: 'error', reason: e.message, metadata: { leaveId: leave._id } }).catch(() => {});
    }


    //notification
    try {
  await NotificationService.send({
    tenantId: req.tenantId,
    userId: leave.user,

    type: NOTIFICATION_TYPES.LEAVE_REJECTED,

    params: {
      leaveTypeLabel,
      startDate: startFormatted,
      endDate: endFormatted,
      branchName,
      rejectionReason: leave.rejectionReason,
    },

    entityType: 'Leave',
    entityId: leave._id,
    link: `/leaves/${leave._id}`,
  });

} catch (err) {
  console.warn("Leave rejected notification failed:", err);
}


    return res.json({ message: 'Leave rejected successfully',
      
   //   leave
     leave: {
  ...leave.toObject(),
  timezone:
    leave.metadata?.timezoneSnapshot?.timezone|| tz
}
    });

  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    session.endSession();
    return res.status(err.status || 400).json({message: err.message ||  'Failed to reject leave' });
  }
};


/* ============================================================
   CANCEL LEAVE
   ============================================================ */



exports.cancelLeave = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  let leave = null, committed = false;

  // ─── inline logger (no external dependencies) ───
  const log = {
    warn : (msg, meta = {}) => console.warn (`[WARN]  [cancelLeave] ${msg}`, meta),
    error: (msg, meta = {}) => console.error(`[ERROR] [cancelLeave] ${msg}`, meta),
  };

  try {
    const { cancelFromDate, forceCancel = false, dryRun = false } = req.body;

        if (cancelFromDate && !isStrictDateString(cancelFromDate))
      throw new Error('cancelFromDate must be in YYYY-MM-DD format');

    const leaveId  = req.params.id;
    const actorId  = req.user._id;
    const isAdmin  = req.user.role === 'admin';

    /* ─── Fetch leave ─── */
    // const leave = await Leave.findOne({
      leave = await Leave.findOne({
      _id: leaveId,
      tenantId: req.tenantId
    }).session(session);

    if (!leave) 
      throw Object.assign(new Error('Leave record not found.'), { status: 404 });
      //throw new Error('Leave record not found.');

    const branch = leave.branch
  ? await Branch.findOne({ _id: leave.branch, tenantId: req.tenantId })
      .select("name")
      .lean()
  : null;

const branchName = branch?.name || "—";


    const actorUser = await User.findOne({
      _id: actorId,
      tenantId: req.tenantId
    }).select('name email').lean();

    const cancelledBy = {
      role  : isAdmin ? 'admin' : 'employee',
      userId: actorId,
      name  : actorUser?.name || actorUser?.email || 'System',
    };

    /* ══════════════════════════════════════
       PENDING — أي طرف يقدر يلغي
    ══════════════════════════════════════ */
    if (leave.status === 'pending') {
      const isOwner = String(leave.user) === String(actorId);
if (!isOwner) {
  if (!isAdmin) throw Object.assign(new Error('Not authorized'), { status: 403 });
  assertCanManageLeave(req, leave);
  await assertCanActOnLeaveOwner(req, leave, session);
}

  //      const isOwner =
  //   String(leave.user) === String(actorId);

  // if (!isAdmin && !isOwner) {
  //   throw new Error('Not authorized');
  // }
  
      if (dryRun) {
        await session.abortTransaction();
        session.endSession();
        return res.json({
          dryRun   : true,
          action   : 'full_cancel',
          message  : 'Pending leave will be fully cancelled.',
          leaveDays: leave.totalDays ?? 0,
        });
      }

      leave.status    = 'cancelled';
      leave.decision  = 'cancelled';
      leave.decidedBy = actorId;
      leave.decidedAt = new Date();
      leave.metadata  = {
        ...(leave.metadata || {}),
        cancelledBy,
        cancelledAt: new Date(),
      };

      await leave.save({ session });
      await session.commitTransaction();
      session.endSession();

      const tz =
  leave.metadata?.timezoneSnapshot?.timezone ||
  req.tenant?.timezone ||
  'UTC';

 

const leaveTypeLabelMap = {
  annual: "Annual Leave",
  sick: "Sick Leave",
  unpaid: "Unpaid Leave",
};

const leaveTypeLabel =
  leaveTypeLabelMap[leave.leaveType] || leave.leaveType;
//notification
try {
  await NotificationService.send({
    tenantId: req.tenantId,
    userId: leave.user,

    type: NOTIFICATION_TYPES.LEAVE_CANCELLED,

  params: {
  partial: false,

  leaveTypeLabel,

  startDate: formatDateWithTZ(leave.startDate, tz),
  endDate: formatDateWithTZ(leave.endDate, tz),
  branchName,
},

    entityType: 'Leave',
    entityId: leave._id,
    link: `/leaves/${leave._id}`,
  });
} catch (err) {
  console.warn("Leave cancellation notification failed:", err);
}

      return res.json({
        message: 'Leave cancelled successfully.',
        leave,
      });
    }

    /* ══════════════════════════════════════
       APPROVED — أدمن فقط
    ══════════════════════════════════════ */
    if (leave.status === 'approved' && !isAdmin) {
  throw Object.assign(
    new Error('Approved leave can only be cancelled by an administrator. Please contact HR.'),
    { status: 403 }
  );
}
    assertCanManageLeave(req, leave);

        await assertCanActOnLeaveOwner(req, leave, session);

    if (leave.status !== 'approved') {
      throw new Error(
        `Leave cannot be cancelled. Current status: "${leave.status}".`
      );
    }

    /* ─── Resolve user + timezone ─── */
    const user = await User.findOne({
      _id     : leave.user,
      tenantId: req.tenantId,
    }).select('branches name email').lean();

    const branchId  = leave.branch || user?.branches?.[0] || null;
    const branchDoc = branchId
      ? await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('timezone').lean()
      : null;

    const tz = leave.metadata?.timezoneSnapshot?.timezone
      || resolveTimezone(branchDoc, req.tenant);

      
    /* ─── Normalize dates ─── */
    const sNorm     = toCalendarDay(leave.startDate, tz);
    const eNorm     = toCalendarDay(leave.endDate,   tz);
    const allDays   = iterateDatesInclusive(sNorm, eNorm);
    const todayNorm = normalizeDay(new Date(), tz);

    /* ─── Guard: إجازة انتهت بالكامل ─── */
    if (eNorm < todayNorm) {
      throw new Error(
        'This leave has already ended and cannot be cancelled. All days have passed.'
      );
    }

    /* ─── Resolve effectiveCancelFrom ─── */
    const requestedCancelFrom = toCalendarDay(cancelFromDate || leave.startDate);

    if (requestedCancelFrom < sNorm) {
      throw new Error('Cancellation date cannot be before the leave start date.');
    }

    // الأيام الفائتة لا تُلغى — الإلغاء يبدأ من اليوم كحد أدنى
    const effectiveCancelFrom = requestedCancelFrom >= todayNorm
      ? requestedCancelFrom
      : todayNorm;

    const cutoff       = effectiveCancelFrom.getTime();
    const daysToCancel = allDays.filter(d => d.getTime() >= cutoff);
    const daysToKeep   = allDays.filter(d => d.getTime() <  cutoff);

    /* ─── Guard: لا أيام مستقبلية متبقية ─── */
    if (daysToCancel.length === 0) {
      throw new Error(
        'No future days remaining to cancel. All leave days have already passed.'
      );
    }

    // /* ─── Balance preview ─── */
    // const totalDays  = leave.metadata?.effectiveDates?.length || allDays.length;
    // const paidDays   = leave.metadata?.paidDays || 0;
    // const paidPerDay = totalDays > 0 ? paidDays / totalDays : 0;

    // const cancelledPaidDays   = Math.min(
    //   paidDays,
    //   Math.round(daysToCancel.length * paidPerDay)
    // );
    // const cancelledUnpaidDays = Math.max(0, daysToCancel.length - cancelledPaidDays);

    /* ─── Balance preview (based on effective working days) ─── */
    const cancelFromIso = isoDate(effectiveCancelFrom);

    const effectiveIsos = leave.metadata?.effectiveDates?.length
      ? [...leave.metadata.effectiveDates]
      : allDays.map(isoDate);

    const totalDays = effectiveIsos.length;

    let paidDatesArr   = leave.metadata?.paidDates;
    let unpaidDatesArr = leave.metadata?.unpaidDates;

    // fallback للإجازات القديمة اللي مفيهاش paidDates
    if (!Array.isArray(paidDatesArr) || !Array.isArray(unpaidDatesArr)) {
      const pd = leave.metadata?.paidDays || 0;
      paidDatesArr   = effectiveIsos.slice(0, pd);
      unpaidDatesArr = effectiveIsos.slice(pd);
    }

    const cancelledIsos = effectiveIsos.filter(iso => iso >= cancelFromIso);
    const keptIsos      = effectiveIsos.filter(iso => iso <  cancelFromIso);


    const todayIsoStr = isoDate(todayNorm);
const lastEffective = effectiveIsos[effectiveIsos.length - 1];
if (lastEffective && lastEffective < todayIsoStr)
  throw new Error('All working days of this leave have already passed and cannot be cancelled.');

if (cancelledIsos.length === 0)
  throw new Error('No approved working days on or after the selected date.');


    const cancelledPaidDays   = cancelledIsos.filter(i => paidDatesArr.includes(i)).length;
    const cancelledUnpaidDays = cancelledIsos.filter(i => unpaidDatesArr.includes(i)).length;

const hasKeptDays = keptIsos.length > 0;

    const originalEffectiveDates = effectiveIsos; // للإيميل والنوتيفيكيشن


    const originalEndDate = leave.metadata?.originalEndDate || isoDate(leave.endDate);

    /* ─── Payroll lock check ─── */
    const lockedDays = [];
    for (const d of daysToCancel) {
      const locked = await isPayrollLocked(leave.user, d, req.tenantId, null, tz);
      if (locked) lockedDays.push(isoDate(d));
    }

    if (lockedDays.length && !forceCancel) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        requiresConfirmation: true,
        lockedDays,
        message:
          `${lockedDays.length} day(s) are locked in a processed payroll period. ` +
          'Confirm cancellation to proceed anyway.',
      });
    }

    /* ══════════════════════════════════════
       DRY RUN — معاينة قبل التنفيذ
    ══════════════════════════════════════ */
    if (dryRun) {
      await session.abortTransaction();
      session.endSession();

      return res.json({
        dryRun             : true,
        // action             : daysToKeep.length > 0 ? 'partial_cancel' : 'full_cancel',
        action             : hasKeptDays ? 'partial_cancel' : 'full_cancel',

        effectiveCancelFrom: isoDate(effectiveCancelFrom),
        daysToCancel       : daysToCancel.map(d => isoDate(d)),
        daysToKeep         : daysToKeep.map(d => isoDate(d)),
        balanceToRestore: {
          paid  : cancelledPaidDays,
          unpaid: cancelledUnpaidDays,
        },
        lockedDays,
        // message: daysToKeep.length > 0
        //   ? `${daysToCancel.length} future day(s) will be cancelled. ` +
        //     `${daysToKeep.length} past day(s) will remain approved.`
        //   : `Leave will be fully cancelled (${daysToCancel.length} day(s)).`,
        message: hasKeptDays
  ? `${cancelledIsos.length} future working day(s) will be cancelled. ` +
    `${keptIsos.length} working day(s) will remain approved.`
  : `Leave will be fully cancelled (${cancelledIsos.length} working day(s)).`,
      });
    }

    /* ══════════════════════════════════════
       EXECUTE CANCELLATION
    ══════════════════════════════════════ */

    /* ─── Restore balance ─── */
    // await UserLeaveYear.updateOne(
    //   { tenantId: req.tenantId, user: leave.user, year: leave.leaveYear },
    //   {
    //     $inc: {
    //       ...(leave.leaveType === 'annual' && cancelledPaidDays > 0 && {
    //         'annual.usedPaid': -cancelledPaidDays,
    //       }),
    //       ...(leave.leaveType === 'sick' && cancelledPaidDays > 0 && {
    //         'sick.usedPaid': -cancelledPaidDays,
    //       }),
    //       ...(cancelledUnpaidDays > 0 && {
    //         'unpaid.unpaidLeaveDays': -cancelledUnpaidDays,
    //       }),
    //     },
    //     $set: { lastCalculatedAt: new Date() },
    //   },
    //   { session }
    // );

    const inc = {};
if (leave.leaveType === 'annual' && cancelledPaidDays > 0) inc['annual.usedPaid'] = -cancelledPaidDays;
if (leave.leaveType === 'sick'   && cancelledPaidDays > 0) inc['sick.usedPaid']   = -cancelledPaidDays;
if (cancelledUnpaidDays > 0) inc['unpaid.unpaidLeaveDays'] = -cancelledUnpaidDays;

await UserLeaveYear.updateOne(
  { tenantId: req.tenantId, user: leave.user, year: leave.leaveYear },
  { ...(Object.keys(inc).length ? { $inc: inc } : {}), $set: { lastCalculatedAt: new Date() } },
  { session }
);

    /* ─── Update leave document ─── */
    // if (daysToKeep.length > 0) {
    //   const oneDay  = 24 * 60 * 60 * 1000;
    if (hasKeptDays) {
  const oneDay  = 24 * 60 * 60 * 1000;
      leave.endDate = new Date(effectiveCancelFrom.getTime() - oneDay);
    } else {
      leave.status   = 'cancelled';
      leave.decision = 'cancelled';
    }

    leave.decidedBy = actorId;
    leave.decidedAt = new Date();
    const keptPaidDates   = paidDatesArr.filter(i => i < cancelFromIso);
    const keptUnpaidDates = unpaidDatesArr.filter(i => i < cancelFromIso);

    leave.metadata = {
      ...(leave.metadata || {}),
      cancelledBy,
      lockedDays,
            cancellations: [
        ...(leave.metadata?.cancellations || []),
        { at: new Date(), by: cancelledBy, from: cancelFromIso, days: cancelledIsos,
          restored: { paid: cancelledPaidDays, unpaid: cancelledUnpaidDays } },
      ],

      // partialCancel : daysToKeep.length > 0,
      partialCancel : hasKeptDays,
      cancelledFrom : cancelFromIso,
      cancelledDays : cancelledIsos,
      balanceRestored: {
        paid  : cancelledPaidDays,
        unpaid: cancelledUnpaidDays,
      },
      // ...(daysToKeep.length > 0 && {
      //   originalEffectiveDates,
      ...(hasKeptDays && {
  // originalEffectiveDates,
          originalEffectiveDates: leave.metadata?.originalEffectiveDates || originalEffectiveDates,
  originalEndDate,
        effectiveDates        : keptIsos,
        approvedEffectiveDates: keptIsos,
        paidDates             : keptPaidDates,
        unpaidDates           : keptUnpaidDates,
        paidDays              : keptPaidDates.length,
        unpaidDays            : keptUnpaidDates.length,
        
      }),
      
    };

    // if (daysToKeep.length > 0) {
    //   leave.workingDays = keptIsos.length;

    if (hasKeptDays) {
  leave.workingDays = keptIsos.length;
      leave.isPaid      = keptUnpaidDates.length === 0;
    }

    // leave.metadata  = {
    //   ...(leave.metadata || {}),
    //   cancelledBy,
    //   lockedDays,
    //   partialCancel      : daysToKeep.length > 0,
    //   cancelledFrom      : isoDate(effectiveCancelFrom),
    //   cancelledDays      : daysToCancel.map(d => isoDate(d)),
    //   balanceRestored: {
    //     paid  : cancelledPaidDays,
    //     unpaid: cancelledUnpaidDays,
    //   },
    // };

    await leave.save({ session });
    await session.commitTransaction();
    session.endSession();

    committed = true;
    /* ─── Recalculate future days only ─── */
    
    for (const d of daysToCancel) {

      if (d.getTime() > todayNorm.getTime()) continue;

      if (lockedDays.includes(isoDate(d))) continue;
      await recalculateDayForUser(leave.user, req.tenantId,  calendarDayToInstant(d, tz)).catch((recalcErr) => {
        console.warn('[WARN] [cancelLeave] recalculateDayForUser failed', {
          userId  : String(leave.user),
          tenantId: String(req.tenantId),
          date    : isoDate(d),
          error   : recalcErr?.message,
        });
      });
    }
const tzRaw = leave.metadata?.timezoneSnapshot?.timezone || tz;
const tzLabel = tzRaw.replace('_', ' ');

// const effectiveDates = leave.metadata?.effectiveDates || [];
const effectiveDates = originalEffectiveDates;
const startFormatted = effectiveDates.length
  ? formatDateWithTZ(effectiveDates[0], tzRaw)
  : formatDateWithTZ(leave.startDate, tzRaw);

const endFormatted = effectiveDates.length
  ? formatDateWithTZ(
      effectiveDates[effectiveDates.length - 1],
      tzRaw
    )
  : formatDateWithTZ(leave.endDate, tzRaw);

const cancelFromFormatted = formatDateWithTZ(
  effectiveCancelFrom,
  tzRaw
);
const remainingWorkingDays = keptIsos.length;

// const remainingWorkingDays = daysToKeep.length > 0
//   ? Math.max(
//       0,
//       (effectiveDates.length || totalDays) - daysToCancel.length
//     )
//   : 0;
    /* ─── Email notification ─── */
    try {
      // const tzRaw  = leave.metadata?.timezoneSnapshot?.timezone || tz;
      // const tzLabel = tzRaw.replace('_', ' ');

      // const effectiveDates = leave.metadata?.effectiveDates || [];
      // const startFormatted = effectiveDates.length
      //   ? formatDateWithTZ(effectiveDates[0], tzRaw)
      //   : formatDateWithTZ(leave.startDate, tzRaw);
      // const endFormatted = effectiveDates.length
      //   ? formatDateWithTZ(effectiveDates[effectiveDates.length - 1], tzRaw)
      //   : formatDateWithTZ(leave.endDate, tzRaw);
      // const cancelFromFormatted = formatDateWithTZ(effectiveCancelFrom, tzRaw);

      // const remainingWorkingDays = daysToKeep.length > 0
      //   ? Math.max(0, (effectiveDates.length || totalDays) - daysToCancel.length)
      //   : 0;

      await sendAlert(
        user.email,
        'Leave Cancellation Notice',
        `
        <h3>Leave Cancellation Notice</h3>
        <p>Dear ${esc(user.name)},</p>

        ${hasKeptDays ? `
  <p>Your leave has been <strong>partially cancelled</strong>.</p>
          <p>
            <strong>Cancelled from:</strong> ${cancelFromFormatted}<br/>
            Days prior to this date remain approved.
          </p>
        ` : `
          <p>Your leave has been <strong>fully cancelled</strong>.</p>
        `}

        <p>
          <strong>Original period:</strong> ${startFormatted} → ${endFormatted}<br/>
          <strong>Timezone:</strong> ${tzLabel}<br/>
          <strong>Days cancelled:</strong> ${cancelledIsos.length}<br/>
          ${hasKeptDays
  ? `<strong>Remaining approved days:</strong> ${remainingWorkingDays}<br/>`
  : ''}
          <strong>Balance restored:</strong>
            ${cancelledPaidDays} paid day(s),
            ${cancelledUnpaidDays} unpaid day(s)
        </p>

        <p>If you have any questions, please contact HR.</p>
        <p>Best regards,<br/>Human Resources Department</p>
        `,
        true,
        req.tenantId
      );
    } catch (emailErr) {
      // الإيميل مش critical — نكمل ونعمل log فقط
      console.warn('[WARN] [cancelLeave] Failed to send cancellation email', {
        leaveId : String(leave._id),
        userId  : String(leave.user),
        tenantId: String(req.tenantId),
        error   : emailErr?.message,
      });
    }

//notification
const leaveTypeLabelMap = {
  annual: "Annual Leave",
  sick: "Sick Leave",
  unpaid: "Unpaid Leave",
};

const leaveTypeLabel =
  leaveTypeLabelMap[leave.leaveType] || leave.leaveType;

    try {
  await NotificationService.send({
    tenantId: req.tenantId,
    userId: leave.user,

    type: NOTIFICATION_TYPES.LEAVE_CANCELLED,

  params: {
  partial: hasKeptDays,
  cancelledFrom: cancelFromFormatted,

  leaveTypeLabel,

  startDate: startFormatted,
  endDate: endFormatted,
  branchName,
},

    entityType: 'Leave',
    entityId: leave._id,
    link: `/leaves/${leave._id}`,
  });
} catch (err) {
  console.warn("Leave cancelled notification failed:", err);
}
    /* ─── Response ─── */
    return res.json({
      // message: daysToKeep.length > 0
      //   ? `Leave partially cancelled. ${daysToCancel.length} future day(s) cancelled, ${daysToKeep.length} past day(s) remain approved.`
      //   : 'Leave cancelled successfully.',

      message: hasKeptDays
  ? `Leave partially cancelled. ${cancelledIsos.length} future day(s) cancelled, ${keptIsos.length} day(s) remain approved.`
  : 'Leave cancelled successfully.',

      leave: {
        ...leave.toObject(),
        timezone: leave.metadata?.timezoneSnapshot?.timezone || tz,
      },
      lockedDays,
      balanceRestored: {
        paid  : cancelledPaidDays,
        unpaid: cancelledUnpaidDays,
      },
    });

  // } catch (err) {
  //   if (session.inTransaction()) await session.abortTransaction();
  //   session.endSession();

  //   console.error('[ERROR] [cancelLeave] Transaction failed', {
  //     leaveId : req.params?.id,
  //     actorId : String(req.user?._id),
  //     tenantId: String(req.tenantId),
  //     error   : err?.message,
  //     stack   : err?.stack,
  //   });

  //   return res.status(400).json({
  //     message: err.message || 'An unexpected error occurred while cancelling the leave.',
  //   });
  // }
    } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    session.endSession();

    if (committed) {
      console.error('[cancelLeave] post-commit error', err);
      return res.json({ message: 'Leave cancelled successfully.', leave: leave.toObject() });
    }
    console.error('[ERROR] [cancelLeave] Transaction failed', { leaveId: req.params?.id, error: err?.message });
    return res.status(err.status || 400).json({ message: err.message || 'An unexpected error occurred while cancelling the leave.' });
  }
};


/* ============================================================
   GET LEAVE SUMMARY
   ============================================================ */
exports.getLeaveSummary = async (req, res) => {
  try {
    const { userId } = req.params;
    const isAdmin    = req.user.role === 'admin';
    const isOwner    = String(req.user._id) === String(userId);

    if (!isAdmin && !isOwner) return res.status(403).json({ message: 'Forbidden' });
    if (isAdmin) {
      const allowed = await scopeGuard.canAccessUser(req.user, userId);
      if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
    }

    const year = Number(req.query.year) || new Date().getUTCFullYear(); // ✅ UTC

    const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

    if (!yearDoc) {
      return res.json({
        year,
        annual: { total: 0, usedPaid: 0, remaining: 0 },
        sick:   { total: 0, usedPaid: 0, remaining: 0 },
        unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
      });
    }

    return res.json({
      year,
      annual: { total: yearDoc.annual.total, usedPaid: yearDoc.annual.usedPaid, remaining: Math.max(yearDoc.annual.total - yearDoc.annual.usedPaid, 0) },
      sick:   { total: yearDoc.sick.total,   usedPaid: yearDoc.sick.usedPaid,   remaining: Math.max(yearDoc.sick.total   - yearDoc.sick.usedPaid,   0) },
      unpaid: { absentDays: yearDoc.unpaid?.absentDays || 0, unpaidLeaveDays: yearDoc.unpaid?.unpaidLeaveDays || 0 },
    });

  } catch (err) {
    console.error('getLeaveSummary error:', err);
    return res.status(500).json({ message: 'Failed to load leave summary' });
  }
};