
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





/* ============================================================
   controllers/leaveController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose               = require('mongoose');
const Leave                  = require('../models/leave.model');
const User                   = require('../models/User');
const Attendance             = require('../models/Attendance');
const Branch                 = require('../models/Branch');
const UserLeaveYear          = require('../models/UserLeaveYear');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const Log                    = require('../models/Log');
const PayrollRun = require('../models/PayrollRun');

const isPayrollLocked = require('../helpers/isPayrollLocked');

const getResponsibleAdmins    = require('../helpers/getResponsibleAdmins');
const scopeGuard              = require('../security/scopeGuard');
const getEffectiveLeaveSettings = require('../helpers/getEffectiveLeaveSettings');
const { sendAlert } = require('../config/nodemailer');
const { APPLIED_STATUS } = require('../constants/appliedStatus');
const getHolidaysMap          = require('../helpers/getHolidaysMap');
const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
const assertCanManageLeave    = require('../helpers/assertCanManageLeave');

// ─────────────────────────────────────────────────────────────no need
// Email templates (محفوظة كما هي)
// ─────────────────────────────────────────────────────────────

function adminNewLeaveHtml({ user, leave, branch }) {
  return `
    <h2>طلب إجازة جديد</h2>
    <p><strong>الموظف:</strong> ${user.name} (${user.email})</p>
    <p><strong>الفرع:</strong> ${branch?.name || '-'}</p>
    <p><strong>النوع:</strong> ${leave.leaveType}</p>
    <p><strong>الفترة:</strong>
      من ${new Date(leave.startDate).toLocaleDateString()}
      إلى ${new Date(leave.endDate).toLocaleDateString()}
    </p>
    <p><strong>عدد الأيام:</strong> ${leave.totalDays}</p>
    <p><strong>السبب:</strong> ${leave.reason || '-'}</p>
    <p><a href="${process.env.FRONTEND_URL || '#'}">فتح لوحة الإجازات</a></p>
  `;
}

function userLeaveResultHtml({ user, leave, action }) {
  if (action === 'approved') {
    const paid   = leave.metadata?.paidDays   ?? 0;
    const unpaid = leave.metadata?.unpaidDays ?? 0;
    return `
      <h2>تمت الموافقة على إجازتك</h2>
      <p>مرحبًا ${user.name}</p>
      <p>تمت الموافقة على طلب الإجازة من ${new Date(leave.startDate).toLocaleDateString()} إلى ${new Date(leave.endDate).toLocaleDateString()}</p>
      <p>أيام مدفوعة: ${paid}</p>
      <p>أيام غير مدفوعة: ${unpaid}</p>
    `;
  }
  return `
    <h2>تم رفض طلب الإجازة</h2>
    <p>مرحبًا ${user.name}</p>
    <p>طلب الإجازة من ${new Date(leave.startDate).toLocaleDateString()} إلى ${new Date(leave.endDate).toLocaleDateString()} تم رفضه.</p>
    <p><strong>سبب الرفض:</strong> ${leave.rejectionReason || 'لم يتم ذكر سبب'}</p>
  `;
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

function iterateDatesInclusive(start, end) {
  const dates = [];
  const cur   = new Date(start); cur.setHours(0, 0, 0, 0);
  const last  = new Date(end);   last.setHours(0, 0, 0, 0);
  while (cur.getTime() <= last.getTime()) {
    dates.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

function isoDate(d) {
  const x  = new Date(d);
  const y  = x.getFullYear();
  const m  = String(x.getMonth() + 1).padStart(2, '0');
  const dd = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}


/* ============================================================
   SUBMIT LEAVE
   ============================================================ */
exports.submitLeave = async (req, res) => {
  try {
    const userId = req.user._id;
    const { leaveType, startDate, endDate, reason, branchId } = req.body;

    if (!leaveType || !startDate || !endDate || !branchId)
      return res.status(400).json({ message: 'Missing required fields' });

    const sDate = new Date(startDate); sDate.setHours(0, 0, 0, 0);
    const eDate = new Date(endDate);   eDate.setHours(0, 0, 0, 0);

    if (isNaN(sDate) || isNaN(eDate))
      return res.status(400).json({ message: 'Invalid date format' });
    if (sDate > eDate)
      return res.status(400).json({ message: 'startDate must be before endDate' });

    const today   = new Date(); today.setHours(0, 0, 0, 0);
    const isAdmin = req.user.role === 'admin';
    if (sDate < today && !isAdmin)
      return res.status(400).json({ message: 'Cannot submit leave for past dates' });

    // ✅ tenantId في كل User query
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('name email branches role workingDaysNames').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const allowedBranches = (user.branches || []).map(String);
    if (!allowedBranches.includes(String(branchId)))
      return res.status(403).json({ message: 'You are not allowed to submit leave for this branch' });

    // ✅ tenantId في Branch query
    const branch     = await Branch.findOne({ _id: branchId, tenantId: req.tenantId }).select('name').lean();
    const branchName = branch?.name || '—';

    const leaveTypeLabelMap = { annual: 'Annual Leave', sick: 'Sick Leave', unpaid: 'Unpaid Leave' };
    const leaveTypeLabel    = leaveTypeLabelMap[leaveType] || leaveType;

    const policy = await getEffectiveLeaveSettings({ userId, role: user.role, branchId });

    if (leaveType === 'annual' && policy.annualDays <= 0)
      return res.status(400).json({ message: 'Annual leave is not allowed by policy' });
    if (leaveType === 'sick' && policy.sickDays <= 0)
      return res.status(400).json({ message: 'Sick leave is not allowed by policy' });
    if (leaveType === 'unpaid' && policy.unpaidAllowed === false)
      return res.status(400).json({ message: 'Unpaid leave is not allowed by policy' });

    // ✅ tenantId في Leave overlap check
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

    // ✅ tenantId في getHolidaysMap
    const holidays = await getHolidaysMap({ startDate: sDate, endDate: eDate, branchId, tenantId: req.tenantId });

    const effectiveDays = days.filter(d => {
      const iso     = isoDate(d);
      if (holidays.has(iso)) return false;
      const weekday = d.toLocaleString('en-US', { weekday: 'long' });
      if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday)) return false;
      return true;
    });

    if (effectiveDays.length === 0)
      return res.status(400).json({ message: 'Selected period contains no working days' });

    const leaveYear = sDate.getFullYear();

    // ✅ tenantId في UserLeaveYear
    const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year: leaveYear }).lean();

    if (leaveType === 'annual') {
      const remaining = (yearDoc?.annual.total ?? policy.annualDays) - (yearDoc?.annual.usedPaid ?? 0);
      if (remaining <= 0)
        return res.status(400).json({ message: 'Annual leave balance exhausted. Choose unpaid leave.' });
    }
    if (leaveType === 'sick') {
      const remaining = (yearDoc?.sick.total ?? policy.sickDays) - (yearDoc?.sick.usedPaid ?? 0);
      if (remaining <= 0)
        return res.status(400).json({ message: 'Sick leave balance exhausted. Choose unpaid leave.' });
    }

    // ✅ tenantId في Leave.create
    const leave = await Leave.create({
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
        submittedDays:   effectiveDays.length,
        effectiveDates:  effectiveDays.map(d => isoDate(d)),
        policySnapshot:  policy,
        branchName,
      },
    });

    // ✅ tenantId في Log
    await Log.create({
      tenantId: req.tenantId,
      userId,
      action:   'submitLeave',
      status:   'success',
      metadata: { leaveId: leave._id },
    });

    try {
      await sendAlert(user.email, 'Leave Request Submitted',
        `<h3>Leave Request Submitted</h3>
         <p>Dear ${user.name},</p>
         <p>Your leave request has been successfully submitted and is currently pending approval.</p>
         <p><strong>Branch:</strong> ${branchName}</p>
         <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>
         <p><strong>Leave Period:</strong> From ${sDate.toLocaleDateString()} to ${eDate.toLocaleDateString()}</p>
         <p><strong>Total Requested Days:</strong> ${effectiveDays.length}</p>
         <p>You will be notified once a decision has been made.</p>
         <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
    } catch (e) { console.warn('Submit leave confirmation email failed:', e.message); }

    const admins = await getResponsibleAdmins(branchId, req.tenantId);
    if (admins.length) {
      const adminEmails = admins.map(a => a.email).filter(Boolean);
      try {
        await sendAlert(adminEmails, 'New Leave Request Pending Approval',
          `<h3>New Leave Request</h3>
           <p><strong>Employee:</strong> ${user.name}</p>
           <p><strong>Branch:</strong> ${branchName}</p>
           <p><strong>Leave Type:</strong> ${leaveTypeLabel}</p>
           <p><strong>Period:</strong> From ${sDate.toLocaleDateString()} to ${eDate.toLocaleDateString()}</p>
           <p><strong>Total Days:</strong> ${effectiveDays.length}</p>
           <p>Please review the request in the system.</p>`, true, req.tenantId
        );
      } catch (e) { console.warn('Admin leave notification failed:', e.message); }
    }

    return res.status(201).json({ message: 'Leave submitted successfully', leave });

  } catch (err) {
    console.error('submitLeave error:', err);
    return res.status(500).json({ message: 'Failed to submit leave' });
  }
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

    // ✅ tenantId في الـ findOne
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('role branch').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const policy = await getEffectiveLeaveSettings({
      userId, role: user.role, branchId: user.branch,
      date: date ? new Date(date) : new Date(),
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

//     const year = Number(req.query.year) || new Date().getFullYear();
//     if (!userId) return res.status(400).json({ message: 'userId is required' });

//     // ✅ tenantId في الـ findOne
//     const record = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

//     if (!record) return res.json({ userId, year, exists: false, message: 'No leave year record found' });

//     return res.json({
//       userId, year, exists: true,
//       annual:  { total: record.annual.total,  usedPaid: record.annual.usedPaid,  remaining: Math.max(0, record.annual.total - record.annual.usedPaid) },
//       sick:    { total: record.sick.total,    usedPaid: record.sick.usedPaid,    remaining: Math.max(0, record.sick.total - record.sick.usedPaid) },
//       unpaid:  record.unpaid,
//             adjustmentHistory: record.adjustmentHistory || [], 
//       meta:    { generatedFrom: record.generatedFrom, effectiveFrom: record.effectiveFrom, effectiveTo: record.effectiveTo, lastCalculatedAt: record.lastCalculatedAt },
//     });

//   } catch (err) {
//     console.error('getUserLeaveYear error:', err);
//     return res.status(500).json({ message: 'Failed to load leave year' });
//   }
// };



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

    const year     = Number(req.query.year)  || new Date().getFullYear();
    const page     = Math.max(Number(req.query.historyPage)  || 1, 1);
    const limit    = Math.min(Number(req.query.historyLimit) || 5, 20);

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

    // ✅ Pagination على الـ array
    const allHistory  = [...(record.adjustmentHistory || [])].reverse(); // آخر تعديل أول
    const total       = allHistory.length;
    const pages       = Math.ceil(total / limit);
    const history     = allHistory.slice((page - 1) * limit, page * limit);

    return res.json({
      userId, year, exists: true,
      annual:  { total: record.annual.total,  usedPaid: record.annual.usedPaid,  remaining: Math.max(0, record.annual.total  - record.annual.usedPaid) },
      sick:    { total: record.sick.total,    usedPaid: record.sick.usedPaid,    remaining: Math.max(0, record.sick.total    - record.sick.usedPaid) },
      unpaid:  record.unpaid,
      adjustmentHistory: {
        data:  history,
        page,
        pages,
        total,
        limit
      },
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

    //  const forceOwn = req.query.forceOwn === 'true';

const forceOwn = req.forceOwnLeaves === true;

    const pageNum  = Math.max(Number(page), 1);
    const limitNum = Math.min(Number(limit), 50);

    const query = { tenantId: req.tenantId };

  if (forceOwn) {
      // ✅ /my route — دايماً إجازات المستخدم نفسه بغض النظر عن الـ role
      query.user = req.user._id;
    } else if (req.user.role !== 'admin') {
      query.user = req.user._id;
    } else {
      if (req.user.adminScope?.type === 'GLOBAL') {
        if (userId) query.user = userId;
      }
      if (req.user.adminScope?.type === 'BRANCH') {
        query.branch = { $in: req.user.adminScope.branches };
        if (userId) query.user = userId;
      }
    }



    // if (req.user.role !== 'admin') {
    //   query.user = req.user._id;
    // } else {
    //   if (req.user.adminScope?.type === 'GLOBAL') {
    //     if (userId) query.user = userId;
    //   }
    //   if (req.user.adminScope?.type === 'BRANCH') {
    //     query.branch = { $in: req.user.adminScope.branches };
    //     if (userId) query.user = userId; // ✅
    //   }
    // }
console.log('forceOwn:', req.query.forceOwn, forceOwn);
console.log('userId from query:', req.query.userId);
console.log('user role:', req.user.role);
    if (year) {
      const y = Number(year);
      query.startDate = { $lte: new Date(y, 11, 31, 23, 59, 59) };
      query.endDate   = { $gte: new Date(y, 0, 1) };
    }
    if (status) query.status = status;

    const [leaves, total] = await Promise.all([
      Leave.find(query)
        .populate('user decidedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Leave.countDocuments(query),
    ]);

    return res.json({ 
      leaves, 
      pagination: { 
        total, 
        page: pageNum, 
        pages: Math.ceil(total / limitNum) 
      } 
    });

  } catch (err) {
    console.error('getLeaves error:', err);
    return res.status(500).json({ message: 'Failed to fetch leaves' });
  }
};



// exports.getLeaves = async (req, res) => {
//   try {
//     const { userId, status, year, page = 1, limit = 20 } = req.query;

//     const pageNum  = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50);

//     // ✅ tenantId أول حاجة دايماً
//     const query = { tenantId: req.tenantId };

//     if (req.user.role !== 'admin') {
//       query.user = req.user._id;
//     } else {
//       if (req.user.adminScope?.type === 'GLOBAL') {
//         if (userId) query.user = userId;
//       }
//       if (req.user.adminScope?.type === 'BRANCH') {
//         query.branch = { $in: req.user.adminScope.branches };
//       }
//     }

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

//     return res.json({ leaves, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) } });

//   } catch (err) {
//     console.error('getLeaves error:', err);
//     return res.status(500).json({ message: 'Failed to fetch leaves' });
//   }
// };


/* ============================================================
   GET LEAVE BY ID
   ============================================================ */
exports.getLeaveById = async (req, res) => {
  try {
    // ✅ tenantId في الـ findOne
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

    return res.json({ leave });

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
    const year     = Number(req.query.year) || new Date().getFullYear();
    const branchId = req.query.branchId;

    if (!branchId) return res.status(400).json({ message: 'branchId is required' });

    // ✅ tenantId في الـ findOne
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).select('role').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const policy = await getEffectiveLeaveSettings({ userId, role: user.role, branchId });

    // ✅ tenantId في UserLeaveYear
    const yearDoc = await UserLeaveYear.findOne({ tenantId: req.tenantId, user: userId, year }).lean();

    const annualRemaining = (yearDoc?.annual.total ?? policy.annualDays) - (yearDoc?.annual.usedPaid ?? 0);
    const sickRemaining   = (yearDoc?.sick.total   ?? policy.sickDays)   - (yearDoc?.sick.usedPaid   ?? 0);

    return res.json({
      year,
      allowed:   { annual: policy.annualDays > 0 && annualRemaining > 0, sick: policy.sickDays > 0 && sickRemaining > 0, unpaid: policy.unpaidAllowed },
      remaining: { annual: Math.max(annualRemaining, 0), sick: Math.max(sickRemaining, 0) },
    });

  } catch (err) {
    return res.status(500).json({ message: 'Failed to load leave availability' });
  }
};


/* ============================================================
   GET LEAVE BREAKDOWN
   ============================================================ */
// exports.getLeaveBreakdown = async (req, res) => {
//   try {
//     const leaveId = req.params.id;
//     if (!leaveId) return res.status(400).json({ message: 'leave id required' });

//     // ✅ tenantId في الـ findOne
//     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).lean();
//     if (!leave) return res.status(404).json({ message: 'Leave not found' });

//     // ✅ tenantId في الـ User.findOne
//     const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId })
//       .select('name email').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const isoDateFn = (d) => { const x = new Date(d); x.setHours(0,0,0,0); return x.toISOString().slice(0,10); };

//     const start = new Date(leave.startDate); start.setHours(0,0,0,0);
//     const end   = new Date(leave.endDate);   end.setHours(0,0,0,0);

//     const days = [];
//     for (let dt = new Date(start); dt.getTime() <= end.getTime(); dt.setDate(dt.getDate() + 1)) {
//       const dayStart = new Date(dt); dayStart.setHours(0,0,0,0);
//       days.push({ date: new Date(dayStart), iso: isoDateFn(dayStart) });
//     }

//     const rangeStart = new Date(start);
//     const rangeEnd   = new Date(end); rangeEnd.setHours(23,59,59,999);

//     // ✅ tenantId في Attendance.find
//     const attendances = await Attendance.find({
//       tenantId: req.tenantId,
//       user:     leave.user,
//       checkInTime: { $gte: rangeStart, $lte: rangeEnd },
//       $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
//     }).lean();

//     const attByIso = Object.create(null);
//     for (const a of attendances) {
//       const d = new Date(a.checkInTime); d.setHours(0,0,0,0);
//       const iso = d.toISOString().slice(0,10);
//       if (!attByIso[iso]) attByIso[iso] = [];
//       attByIso[iso].push({ _id: a._id, checkInTime: a.checkInTime, checkOutTime: a.checkOutTime, dayStatus: a.dayStatus, lateMinutes: a.lateMinutes || 0, earlyLeaveMinutes: a.earlyLeaveMinutes || 0, notes: a.notes || '' });
//     }

//     const meta          = leave.metadata || {};
//     const paidDatesSet  = new Set(Array.isArray(meta.paidDates)   ? meta.paidDates.map(String)   : []);
//     const unpaidDatesSet= new Set(Array.isArray(meta.unpaidDates) ? meta.unpaidDates.map(String) : []);

//     // ✅ tenantId في getHolidaysMap
//     const holidays = await getHolidaysMap({ startDate: leave.startDate, endDate: leave.endDate, branchId: leave.branch, tenantId: req.tenantId });

//     const breakdown = days.map(d => {
//       const iso      = d.iso;
//       const holiday  = holidays.get(iso) || null;
//       const att      = attByIso[iso] || [];

//       let appliedStatus;
//       if (holiday)                    appliedStatus = APPLIED_STATUS.HOLIDAY;
//       else if (leave.status === 'approved') {
//         if (paidDatesSet.has(iso))    appliedStatus = APPLIED_STATUS.LEAVE_PAID;
//         else if (unpaidDatesSet.has(iso)) appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
//         else                          appliedStatus = APPLIED_STATUS.UNASSIGNED;
//       } else if (leave.status === 'pending') appliedStatus = APPLIED_STATUS.PENDING;
//       else                            appliedStatus = APPLIED_STATUS.UNASSIGNED;

//       const isLeaveDay = [APPLIED_STATUS.LEAVE_PAID, APPLIED_STATUS.LEAVE_UNPAID].includes(appliedStatus);

//       return {
//         date: iso,
//         weekday: d.date.toLocaleString('en-US', { weekday: 'long' }),
//         hasAttendance: att.length > 0, attendanceCount: att.length, attendances: att,
//         appliedStatus, leaveApplied: isLeaveDay, deductionActive: isLeaveDay,
//         holiday: holiday ? { name: holiday.name, scope: holiday.scope } : null,
//       };
//     });

//     return res.json({
//       leave:    { _id: leave._id, leaveType: leave.leaveType, startDate: leave.startDate, endDate: leave.endDate, totalDays: leave.totalDays, status: leave.status, metadata: leave.metadata || {} },
//       user:     { _id: user._id, name: user.name, email: user.email },
//       breakdown,
//     });

//   } catch (err) {
//     console.error('getLeaveBreakdown error:', err);
//     return res.status(500).json({ message: 'Failed to get breakdown' });
//   }
// };

exports.getLeaveBreakdown = async (req, res) => {
  try {
    const leaveId = req.params.id;
    if (!leaveId) return res.status(400).json({ message: 'leave id required' });

    const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId })
      .populate('decidedBy', 'name email')
      .lean();
    if (!leave) return res.status(404).json({ message: 'Leave not found' });

    // ✅ أضف departments
    const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId })
      .select('name email departments')
      .populate('departments', 'name')
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    const branch = await Branch.findOne({ _id: leave.branch, tenantId: req.tenantId })
      .select('name').lean();

    const start = new Date(leave.startDate); start.setHours(0,0,0,0);
    const end   = new Date(leave.endDate);   end.setHours(0,0,0,0);

    const days = [];
    for (let dt = new Date(start); dt.getTime() <= end.getTime(); dt.setDate(dt.getDate() + 1)) {
      const dayStart = new Date(dt); dayStart.setHours(0,0,0,0);
      days.push({ date: new Date(dayStart), iso: isoDate(dayStart) });
    }

    const rangeStart = new Date(start);
    const rangeEnd   = new Date(end); rangeEnd.setHours(23,59,59,999);

    const dailySummaries = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user:     leave.user,
      date:     { $gte: rangeStart, $lte: rangeEnd }
    }).lean();

    const dailyByIso = Object.create(null);
    for (const s of dailySummaries) {
      dailyByIso[isoDate(s.date)] = s;
    }

    const attendances = await Attendance.find({
      tenantId:    req.tenantId,
      user:        leave.user,
      checkInTime: { $gte: rangeStart, $lte: rangeEnd },
      $or: [{ invalidated: { $exists: false } }, { invalidated: false }],
    }).lean();

    const attByIso = Object.create(null);
    for (const a of attendances) {
      const iso = isoDate(new Date(a.checkInTime));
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

    const holidays = await getHolidaysMap({
      startDate: leave.startDate,
      endDate:   leave.endDate,
      branchId:  leave.branch,
      tenantId:  req.tenantId
    });

    const breakdown = days.map(d => {
      const iso     = d.iso;
      const holiday = holidays.get(iso) || null;
      const att     = attByIso[iso]     || [];
      const daily   = dailyByIso[iso]   || null;

      let appliedStatus;
      if (holiday) {
        appliedStatus = 'HOLIDAY';
      } else if (daily?.nonWorkingReason === 'WEEKLY_OFF') {
        appliedStatus = 'WEEKLY_OFF';
      } else if (daily?.decisionType === 'LEAVE_PAID') {
        appliedStatus = APPLIED_STATUS.LEAVE_PAID;
      } else if (daily?.decisionType === 'LEAVE_UNPAID') {
        appliedStatus = APPLIED_STATUS.LEAVE_UNPAID;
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
        date:             iso,
        weekday:          d.date.toLocaleString('en-US', { weekday: 'long' }),
        appliedStatus,
        isLeaveDay,
        isPaid:           appliedStatus === APPLIED_STATUS.LEAVE_PAID,
        isUnpaid:         appliedStatus === APPLIED_STATUS.LEAVE_UNPAID,
        hasAttendance:    att.length > 0,
        attendanceCount:  att.length,
        attendances:      att,
        holiday:          holiday ? { name: holiday.name, scope: holiday.scope } : null,
        isWeeklyOff:      daily?.nonWorkingReason === 'WEEKLY_OFF',
        dayStatus:        daily?.dayStatus    || null,
        decisionType:     daily?.decisionType || null,
        adminOverride:    daily?.adminOverride || null,
      };
    });

    return res.json({
      leave: {
        _id:             leave._id,
        leaveType:       leave.leaveType,
        startDate:       isoDate(leave.startDate),
        endDate:         isoDate(leave.endDate),
        totalDays:       leave.totalDays,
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
          paidDays:   meta.paidDays   || 0,
          unpaidDays: meta.unpaidDays || 0,
          branchName: meta.branchName || branch?.name || '—',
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

  try {
    const leaveId = req.params.id;
    const actorId = req.user._id;

    // ✅ tenantId في الـ Leave.findOne
    const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
    if (!leave) throw new Error('Leave not found');

    assertCanManageLeave(req, leave);
    if (leave.status !== 'pending') throw new Error(`Cannot approve leave with status: ${leave.status}`);
    leave.leaveYear = new Date(leave.startDate).getFullYear();

    // ✅ tenantId في الـ User.findOne
    const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).session(session);
    if (!user) throw new Error('User not found');

    const branchId = leave.branch || user.branch || user.employmentHistory?.slice(-1)[0]?.branch;
    if (!branchId) throw new Error('Cannot resolve branch for leave approval');

    // ✅ tenantId في Branch.findOne
    const branch = await Branch.findOne({ _id: branchId, tenantId: req.tenantId })
      .select('name').lean().session(session);

    const settings = await getEffectiveLeaveSettings({ userId: user._id, role: user.role || null, branchId });
    leave.metadata = { ...(leave.metadata || {}), settingsSnapshot: settings };

    const allDays = iterateDatesInclusive(new Date(leave.startDate), new Date(leave.endDate));
// شيك لو أي يوم payroll locked
// بعد حساب allDays وقبل الـ save
const lockedDays = [];
for (const d of allDays) {
  const locked = await isPayrollLocked(user._id, d, req.tenantId);
  if (locked) lockedDays.push(isoDate(d));
}

// لو فيه locked days — شيك على الـ force flag
if (lockedDays.length > 0 && !req.body.forceApprove) {
  await session.abortTransaction();
  session.endSession();
  return res.status(409).json({
    requiresConfirmation: true,
    lockedDays,
    message: `${lockedDays.length} day(s) have locked payroll. Approve anyway?`
  });
}
    // ✅ tenantId في getHolidaysMap
    const holidays = await getHolidaysMap({ startDate: leave.startDate, endDate: leave.endDate, branchId, tenantId: req.tenantId });
    // const daysToApply = allDays.filter(d => !holidays.has(isoDate(d)));

    const daysToApply = allDays.filter(d => {
  const iso = isoDate(d);
  if (holidays.has(iso)) return false;
  const weekday = d.toLocaleString('en-US', { weekday: 'long' });
  if (Array.isArray(user.workingDaysNames) && !user.workingDaysNames.includes(weekday)) return false;
  return true;
});


    // ✅ tenantId في UserLeaveYear.findOne
    const yearDoc =
      (await UserLeaveYear.findOne({ tenantId: req.tenantId, user: user._id, year: leave.leaveYear }).session(session)) ||
      new UserLeaveYear({
        tenantId: req.tenantId,
        user:     user._id,
        year:     leave.leaveYear,
        annual:   { total: settings.annualDays, usedPaid: 0 },
        sick:     { total: settings.sickDays,   usedPaid: 0 },
        unpaid:   { absentDays: 0, unpaidLeaveDays: 0 },
        lastCalculatedAt: new Date(),
      });

    let paidDays = 0, unpaidDays = 0;
    if (leave.leaveType === 'unpaid') {
      unpaidDays = daysToApply.length;
    } else {
      const availablePaid = leave.leaveType === 'annual'
        ? yearDoc.annual.total - yearDoc.annual.usedPaid
        : yearDoc.sick.total   - yearDoc.sick.usedPaid;
      paidDays   = Math.min(availablePaid, daysToApply.length);
      unpaidDays = daysToApply.length - paidDays;
      if (unpaidDays > 0 && settings?.unpaidAllowed === false)
        throw new Error('Unpaid leave is not allowed by policy');
    }

    if (leave.leaveType === 'annual') yearDoc.annual.usedPaid += paidDays;
    if (leave.leaveType === 'sick')   yearDoc.sick.usedPaid   += paidDays;
    if (unpaidDays > 0) yearDoc.unpaid.unpaidLeaveDays = (yearDoc.unpaid?.unpaidLeaveDays || 0) + unpaidDays;
    yearDoc.lastCalculatedAt = new Date();
    await yearDoc.save({ session });

    // const paidDates = [],
    //  unpaidDates = [];

const paidDates   = daysToApply.slice(0, paidDays).map(d => isoDate(d));
const unpaidDates = daysToApply.slice(paidDays).map(d => isoDate(d));

    leave.metadata.effectiveDates = daysToApply.map(d => isoDate(d));

    leave.status      = 'approved';
    leave.decision    = 'approved';
    leave.decidedBy   = actorId;
    leave.decidedAt   = new Date();
    leave.isPaid      = unpaidDays === 0;
    leave.metadata.paidDays    = paidDays;
    leave.metadata.unpaidDays  = unpaidDays;
    leave.metadata.paidDates   = paidDates;
    leave.metadata.unpaidDates = unpaidDates;
    await leave.save({ session });

    // ✅ tenantId في Log
    await Log.create([{
      tenantId: req.tenantId,
      userId:   actorId,
      action:   'approveLeave',
      status:   'success',
      metadata: { leaveId, paidDays, unpaidDays },
    }], { session });

    await session.commitTransaction();
    session.endSession();

    // ✅ tenantId في recalculateDayForUser
    // for (const d of allDays) {
    //   await recalculateDayForUser(user._id, req.tenantId, d).catch(() => {});
    // }


// ✅ الصح — تجاهل الأيام المقفولة
for (const d of allDays) {
  const iso = isoDate(d);
  if (lockedDays.includes(iso)) continue;
  await recalculateDayForUser(user._id, req.tenantId, d).catch(() => {});
}
    try {
      await sendAlert(user.email, 'Leave Request Approved',
        `<h3>Leave Request Approved</h3>
         <p>Dear ${user.name},</p>
         <p>Your leave request has been approved.</p>
         <p><strong>Leave Type:</strong> ${leave.leaveType}</p>
         <p><strong>Period:</strong> From ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()}</p>
         <p><strong>Total Days:</strong> ${leave.totalDays}</p>
         <p>Paid Days: ${paidDays} — Unpaid Days: ${unpaidDays}</p>
         ${unpaidDays > 0 ? `<p style="color:#b00020;">⚠️ This leave includes unpaid days.</p>` : ''}
         <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
    } catch (emailErr) {
      console.warn('Approve leave email failed:', emailErr?.message);
      Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveApproved', status: 'error', reason: emailErr?.message, metadata: { leaveId: leave._id, to: user.email } }).catch(() => {});
    }

    return res.json({ message: 'Leave approved successfully', leave });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(400).json({ message: 'Failed to approve leave' });
  }
};


/* ============================================================
   REJECT LEAVE
   ============================================================ */
exports.rejectLeave = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const leaveId         = req.params.id;
    const { rejectionReason } = req.body;
    const actorId         = req.user._id;
    const isAdmin         = req.user.role === 'admin';

    // ✅ tenantId في الـ Leave.findOne
    const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
    if (!leave) throw new Error('Leave not found');

    assertCanManageLeave(req, leave);
    if (leave.status !== 'pending') throw new Error(`Cannot reject leave with status: ${leave.status}`);

    leave.status          = 'rejected';
    leave.decision        = 'rejected';
    leave.decidedBy       = actorId;
    leave.decidedAt       = new Date();
    leave.rejectionReason = rejectionReason || 'Not specified';
    leave.metadata        = { ...(leave.metadata || {}), rejectedBy: isAdmin ? 'admin' : 'employee' };
    await leave.save({ session });

    // ✅ tenantId في Log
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
      // ✅ tenantId في User.findOne
      const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
      await sendAlert(user.email, 'Leave Request Rejected',
        `<h3>Leave Request Rejected</h3>
         <p>Dear ${user.name},</p>
         <p>Your leave request from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been rejected.</p>
         <p><strong>Reason:</strong> ${leave.rejectionReason}</p>
         <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
      Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveRejected', status: 'success', metadata: { leaveId: leave._id, to: user.email } }).catch(() => {});
    } catch (e) {
      Log.create({ tenantId: req.tenantId, userId: actorId, action: 'notifyUserLeaveRejected', status: 'error', reason: e.message, metadata: { leaveId: leave._id } }).catch(() => {});
    }

    return res.json({ message: 'Leave rejected successfully', leave });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(400).json({ message: 'Failed to reject leave' });
  }
};


/* ============================================================
   CANCEL LEAVE
   ============================================================ */
// exports.cancelLeave = async (req, res) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();

//   try {
//     const leaveId = req.params.id;
//     const actorId = req.user._id;
//     const isAdmin = req.user.role === 'admin';

//     // ✅ tenantId في الـ Leave.findOne
//     const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
//     if (!leave) throw new Error('Leave not found');

//     assertCanManageLeave(req, leave);

//     // ✅ tenantId في User.findOne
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

//       // ✅ tenantId في Log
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

//     // ✅ tenantId في DailyAttendanceSummary.find
//     const summaries = await DailyAttendanceSummary.find({
//       tenantId: req.tenantId,
//       user:     leave.user,
//       date:     { $gte: leave.startDate, $lte: leave.endDate },
//       'adminOverride.applied': true,
//     }).lean();

//     if (summaries.length) throw new Error('Cannot cancel leave: one or more days have admin override decisions');

//     // ✅ tenantId في UserLeaveYear.updateOne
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
//     leave.metadata  = { ...(leave.metadata || {}), cancelledBy };
//     await leave.save({ session });

//     // ✅ tenantId في Log
//     await Log.create([{
//       tenantId: req.tenantId,
//       userId:   actorId,
//       action:   'cancelLeave',
//       status:   'success',
//       metadata: { leaveId: leave._id, previousStatus: 'approved', cancelledBy },
//     }], { session });

//     await session.commitTransaction();
//     session.endSession();

//     // ✅ tenantId في recalculateDayForUser
//     const days = iterateDatesInclusive(new Date(leave.startDate), new Date(leave.endDate));
//     for (const d of days) {
//       await recalculateDayForUser(leave.user, req.tenantId, d).catch(() => {});
//     }

//     try {
//       const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
//       await sendAlert(user.email, 'Approved Leave Cancelled',
//         `<h3>Approved Leave Cancelled</h3>
//          <p>Dear ${user.name},</p>
//          <p>Your approved leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled by the administration.</p>
//          <p>Any previously deducted leave balance has been restored.</p>
//          <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
//       );
//     } catch (_) {}

//     return res.json({ message: 'Approved leave cancelled successfully', leave });

//   } catch (err) {
//     await session.abortTransaction();
//     session.endSession();
//     return res.status(400).json({ message: 'Failed to cancel leave' });
//   }
// };

exports.cancelLeave = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const leaveId = req.params.id;
    const actorId = req.user._id;
    const isAdmin = req.user.role === 'admin';

    const leave = await Leave.findOne({ _id: leaveId, tenantId: req.tenantId }).session(session);
    if (!leave) throw new Error('Leave not found');

    assertCanManageLeave(req, leave);

    const actorUser = await User.findOne({ _id: actorId, tenantId: req.tenantId }).select('name email').lean();
    const cancelledBy = { role: isAdmin ? 'admin' : 'employee', userId: actorId, name: actorUser?.name || actorUser?.email || 'System' };

    /* ── Pending → simple cancel ── */
    if (leave.status === 'pending') {
      leave.status    = 'cancelled';
      leave.decision  = 'cancelled';
      leave.decidedBy = actorId;
      leave.decidedAt = new Date();
      leave.metadata  = { ...(leave.metadata || {}), cancelledBy, cancelledAt: new Date(), cancelledBeforeStart: new Date() < new Date(leave.startDate) };
      await leave.save({ session });

      await Log.create([{
        tenantId: req.tenantId,
        userId:   actorId,
        action:   'cancelLeave',
        status:   'success',
        metadata: { leaveId: leave._id, previousStatus: 'pending', cancelledBy },
      }], { session });

      await session.commitTransaction();
      session.endSession();

      try {
        const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
        await sendAlert(user.email, 'Leave Request Cancelled',
          `<h3>Leave Request Cancelled</h3>
           <p>Dear ${user.name},</p>
           <p>Your pending leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled.</p>
           <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
        );
      } catch (_) {}

      return res.json({ message: 'Pending leave cancelled successfully', leave });
    }

    /* ── Approved → Admin only ── */
    if (leave.status !== 'approved') throw new Error('Leave cannot be cancelled in current state');
    if (!isAdmin) throw new Error('Only admin can cancel approved leave');

    const summaries = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user:     leave.user,
      date:     { $gte: leave.startDate, $lte: leave.endDate },
      'adminOverride.applied': true,
    }).lean();

    if (summaries.length) throw new Error('Cannot cancel leave: one or more days have admin override decisions');

    // ✅ شيك على locked days قبل الـ cancel
    const allDays = iterateDatesInclusive(new Date(leave.startDate), new Date(leave.endDate));
    const lockedDays = [];
    for (const d of allDays) {
      const locked = await isPayrollLocked(leave.user, d, req.tenantId);
      if (locked) lockedDays.push(isoDate(d));
    }

    // ✅ لو فيه locked days — شيك على force flag
    if (lockedDays.length > 0 && !req.body.forceCancel) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({
        requiresConfirmation: true,
        lockedDays,
        message: `${lockedDays.length} day(s) have locked payroll. These days will not be recalculated. Cancel anyway?`
      });
    }

    await UserLeaveYear.updateOne(
      { tenantId: req.tenantId, user: leave.user, year: leave.leaveYear },
      {
        $inc: {
          ...(leave.leaveType === 'annual' && { 'annual.usedPaid': -(leave.metadata.paidDays || 0) }),
          ...(leave.leaveType === 'sick'   && { 'sick.usedPaid':   -(leave.metadata.paidDays || 0) }),
          ...(leave.metadata?.unpaidDays > 0 && { 'unpaid.unpaidLeaveDays': -(leave.metadata.unpaidDays || 0) }),
        },
        $set: { lastCalculatedAt: new Date() },
      },
      { session }
    );

    leave.status    = 'cancelled';
    leave.decision  = 'cancelled';
    leave.decidedBy = actorId;
    leave.decidedAt = new Date();
    leave.metadata  = { ...(leave.metadata || {}), cancelledBy, lockedDays }; // ✅ حفظ lockedDays في metadata
    await leave.save({ session });

    await Log.create([{
      tenantId: req.tenantId,
      userId:   actorId,
      action:   'cancelLeave',
      status:   'success',
      metadata: { leaveId: leave._id, previousStatus: 'approved', cancelledBy, lockedDays },
    }], { session });

    await session.commitTransaction();
    session.endSession();

    // ✅ تجاهل الأيام المقفولة في الـ recalculate
    for (const d of allDays) {
      if (lockedDays.includes(isoDate(d))) continue;
      await recalculateDayForUser(leave.user, req.tenantId, d).catch(() => {});
    }

    try {
      const user = await User.findOne({ _id: leave.user, tenantId: req.tenantId }).select('name email').lean();
      await sendAlert(user.email, 'Approved Leave Cancelled',
        `<h3>Approved Leave Cancelled</h3>
         <p>Dear ${user.name},</p>
         <p>Your approved leave from ${leave.startDate.toLocaleDateString()} to ${leave.endDate.toLocaleDateString()} has been cancelled by the administration.</p>
         <p>Any previously deducted leave balance has been restored.</p>
         ${lockedDays.length > 0 ? `<p>⚠️ Note: ${lockedDays.length} day(s) with locked payroll were not recalculated.</p>` : ''}
         <p>Best regards,<br/>Human Resources Department</p>`, true, req.tenantId
      );
    } catch (_) {}

    return res.json({
      message: 'Approved leave cancelled successfully',
      leave,
      lockedDays  // ✅ رجّع lockedDays للفرونت
    });

  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(400).json({ message: err.message || 'Failed to cancel leave' });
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

    const year = Number(req.query.year) || new Date().getFullYear();

    // ✅ tenantId في UserLeaveYear.findOne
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