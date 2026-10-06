// const { v4: uuidv4 } = require('uuid');
//     const mongoose = require('mongoose');

// const Attendance = require('../models/Attendance');
// const bcrypt = require('bcryptjs');
// const User = require('../models/User');
// const Log = require('../models/Log');
// const jwt = require('jsonwebtoken');
// const { sendAlert } = require('../config/nodemailer');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const getWeekRange = require('../helpers/getWeekRange');
// const recalculateDayForUser = require('../helpers/recalculateDayForUser');
// const UserLeaveYear = require('../models/UserLeaveYear');
// // const getEffectiveAttendancePolicy = require('../helpers/getEffectiveAttendancePolicy');
// const {
//   getEffectiveAttendancePolicy,
//   clearPolicyCache
// } = require('../helpers/getEffectiveAttendancePolicy');


// const getEffectiveLeaveSettings =
//   require('../helpers/getEffectiveLeaveSettings');
// const normalizeDay = require('../helpers/normalizeDay');
// const isPayrollLocked = require('../helpers/isPayrollLocked');
// const scopeGuard =require('../security/scopeGuard');


// exports.getAllUsers = async (req, res) => {
//   try {
//     let { page = 1, limit = 10, name, branch, status, department } = req.query;
//     page  = parseInt(page);
//     limit = parseInt(limit);
//     const skip = (page - 1) * limit;

//     // ── Base query (scope) ────────────────────────────────────────────────
//     const query = { ...req.scopeFilter };

//     // ── كل الـ conditions بتتجمع هنا وبعدين تتحط في $and ─────────────────
//     const andConditions = [];

//     // ── Status filter على آخر عنصر في employmentHistory ──────────────────
//     if (status && status !== 'all') {
//       switch (status) {

//         case 'active':
//           andConditions.push({
//             $expr: {
//               $and: [
//                 { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
//                 { $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, 'active'] }
//               ]
//             }
//           });
//           break;

//         case 'resigned':
//         case 'terminated':
//         case 'suspended':
//           andConditions.push({
//             $expr: {
//               $and: [
//                 { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
//                 { $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, status] }
//               ]
//             }
//           });
//           break;

//         case 'former':
//           andConditions.push({
//             $expr: {
//               $and: [
//                 { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
//                 {
//                   $in: [
//                     { $arrayElemAt: ['$employmentHistory.status', -1] },
//                     ['resigned', 'terminated', 'suspended']
//                   ]
//                 }
//               ]
//             }
//           });
//           break;

//         case 'pending':
//           // pending = لم يفعّل حسابه بعد
//           query.isActive = false;
//           break;
//       }
//     }

//     // ── Branch filter ─────────────────────────────────────────────────────
//     // ✅ بدون new ObjectId — MongoDB بيقبل الـ string في branches لأنه populate
//     if (branch) {
//       query.branches = branch;
//     }

//     // ── Department filter ─────────────────────────────────────────────────
//     // ✅ بدون new ObjectId — نفس السبب
//     if (department) {
//       query.departments = department;
//     }

//     // ── Name search ───────────────────────────────────────────────────────
//     if (name) {
//       const normalizedName = name.trim().replace(/\s+/g, ' ');
//       const words = normalizedName.split(' ').filter(Boolean);

//       words.forEach(word => {
//         andConditions.push({
//           name: {
//             $regex: word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
//             $options: 'i'
//           }
//         });
//       });
//     }

//     // ── دمج كل الـ conditions في $and واحد ───────────────────────────────
//     if (andConditions.length > 0) {
//       query.$and = andConditions;
//     }

//     // ── Execute ───────────────────────────────────────────────────────────
//     const [users, totalUsers] = await Promise.all([
//       User.find(query)
//         .select('-password')
//         .populate('branches', 'name')
//         .populate('departments', 'name')   // ✅ بنجيب اسم القسم
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),

//       User.countDocuments(query)
//     ]);

//     res.json({
//       totalUsers,
//       totalPages: Math.ceil(totalUsers / limit),
//       currentPage: page,
//       users
//     });

//   } catch (err) {
//     console.error('getAllUsers error:', err);
//     res.status(500).json({ message: 'Failed to fetch users' });
//   }
// };

// exports.getUserById = async (req, res) => {
//   try {

//     const requestedId =
//       req.params.id === 'me'
//         ?req.user._id
//         //  req.user.id
//         : req.params.id;

//     const user = await User.findById(requestedId)
//       .select('-password')
//       .populate('branches')
//       .populate('departments', 'name _id');

// //objectId validation before access
//       if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//   return res.status(400).json({ message: 'Invalid id' });
// }

//     if (!user) return res.sendStatus(404);

//     /* 🔥 THE SECURITY LINE */
//     if (!(await scopeGuard.canAccessUser(req.user, user._id))) {
//       return res.sendStatus(404); 
//       // مش 403 👈 عشان ماتكشفش وجود اليوزر
//     }

//     res.json({ user });

//   } catch (err) {

//     console.error('Error fetching user:', err);
//     res.sendStatus(500);

//   }
// };


// //  lightweight search for selects (HR safe)


// exports.searchUsers = async (req, res) => {
//   const { q = '', branch } = req.query;

//   const query = {
//     ...req.scopeFilter,
//       // ✅ آخر entry في employmentHistory لازم status = 'active'
//     'employmentHistory.0': { $exists: true },
//     $expr: {
//       $eq: [
//         { $arrayElemAt: ['$employmentHistory.status', -1] },
//         'active'
//       ]
//     },
//     $or: [
//       { name: { 
//// $regex: q
// 

// $regex: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')
// , $options: 'i' } },
//       { email: { 
//// $regex: q
// $regex: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'), $options: 'i' } }
//     ]
//   };

//   if (branch) {
//     query.branches = branch;
//   }

//   const users = await User.find(query)
//     .select('_id name email')
//     .limit(10)
//     .lean();

//   res.json({ data: users });
// };


// exports.updateUser = async (req, res) => {
//   try {
//     const {
//       name, email, branches, role, password, departments,phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
//     } = req.body;

//     const updateData = {};

//     if (name) updateData.name = name;
//     if (email) updateData.email = email;
//     if (role) updateData.role = role;
//     if (Array.isArray(branches)) updateData.branches = branches;
//     if (Array.isArray(departments)) updateData.departments = departments;

//     if (phone) updateData.phone = phone;
//     if (address) updateData.address = address;
//     if (salary !== undefined) updateData.salary = Number(salary);

//     if (requiredWorkingDays !== undefined)
//       updateData.requiredWorkingDays = Number(requiredWorkingDays);

//     if (workingDaysNames !== undefined) {
//       updateData.workingDaysNames = Array.isArray(workingDaysNames)
//         ? workingDaysNames
//         : String(workingDaysNames)
//             .split(',')
//             .map(d => d.trim())
//             .filter(Boolean);
//     }

//     if (workingHoursPerDay !== undefined)
//       updateData.workingHoursPerDay = Number(workingHoursPerDay);

//     if (workStartTime) updateData.workStartTime = workStartTime;
//     if (workEndTime) updateData.workEndTime = workEndTime;

//     if (allowedTransitMinutes !== undefined)
//       updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

//     if (typeof allowRemoteAbsence === 'boolean')
//       updateData.allowRemoteAbsence = allowRemoteAbsence;

//     if (typeof requireBiometrics === 'boolean') {
//       updateData.securitySettings = {
//         ...(updateData.securitySettings || {}),
//         requireBiometrics
//       };
//     }

//     if (password) {
//       updateData.password = await bcrypt.hash(password, 10);
//     }
// const existingUser = await User.findById(req.params.id).select('branches');

// if (!existingUser) {
//   return res.status(404).json({ message: 'User not found' });
// }


// // if (req.scopeFilter?.branch) {
// //   const allowed = existingUser.branches?.some(b =>
// //     req.scopeFilter.branch.$in.map(String).includes(String(b))
// //   );
// const allowed = await scopeGuard.canAccessUser(
//    req.user,
//    existingUser._id
// );



//   if (!allowed) {
//     return res.status(403).json({
//       message: 'Cannot modify user outside your scope'
//     });
//   }

// //ObjectId validation before update

// if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//   return res.status(400).json({ message: 'Invalid id' });
// }

//     const user = await User.findByIdAndUpdate(
//       req.params.id,
//       updateData,
//       { new: true, runValidators: true }
//     )
//       .select('-password')
//       .populate('branches');


//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }




//     // 🔁 Fire & Forget recalculation
//    setImmediate(async () => {
//   try {
//     const today = normalizeDay(new Date());
//     const start = normalizeDay(new Date());
//     start.setMonth(start.getMonth() - 2);

//     for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
//       const day = normalizeDay(d);

//       const locked = await isPayrollLocked(user._id, day);
//       if (locked) continue;

//       await recalculateDayForUser(user._id, day);
//     }

//     console.log(`[UserRecalcDone] user=${user._id}`);
//   } catch (err) {
//     console.error(
//       `[UserRecalcFailed] user=${user._id}`,
//       err.message
//     );
//   }
// });


//     return res.json({
//       message: 'User updated successfully. Attendance & payroll recalculation started.',
//       user
//     });

//   } catch (err) {
//     console.error('Error updating user:', err);
//     return res.status(500).json({
//       message: 'Failed to update user',
//      // error: err.message
//     });
//   }
// };



// exports.deleteUser = async (req, res) => {
//   try {
//     const existingUser = await User.findById(req.params.id).select('branches');

//     // ObjectId validation before delete
// if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
//   return res.status(400).json({ message: 'Invalid id' });
// }

//     if (!existingUser) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // if (req.scopeFilter?.branch) {
//     //   const allowed = existingUser.branches?.some(b =>
//     //     req.scopeFilter.branch.$in.map(String).includes(String(b))
//     //   );

//     if (!await scopeGuard.canAccessUser(
//       req.user,
//       existingUser._id
// )){
//    return res.status(403).json({
//       message:'Cannot delete user outside your scope'
//    });
// }

//       // if (!allowed) {
//       //   return res.status(403).json({
//       //     message: 'Cannot delete user outside your scope'
//       //   });
//       // }
    

//     await User.findByIdAndDelete(req.params.id);
//     res.json({ message: 'User deleted' });

//   } catch (err) {
//     console.error('Error deleting user:', err);
//     res.status(500).json({ message: 'Failed to delete user' });
//   }
// };



// exports.addFeedback = async (req, res) => {
//   try {
//     const { message, isWarning, visibleToEmployee } = req.body;


//     if (!await scopeGuard.canAccessUser(req.user, req.params.id)) {
//   return res.status(403).json({ message: 'User outside your scope' });
// }

//     const user = await User.findByIdAndUpdate(
//       req.params.id,
//       {
//         $push: {
//           feedback: {
//             message,
//             isWarning: !!isWarning,
//             visibleToEmployee: !!visibleToEmployee,
//             createdAt: new Date()
//           }
//         }
//       },
//       { new: true }
//     );

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }


//     res.json({ message: 'Feedback added', feedback: user.feedback });
//   } catch (err) {
//     console.error('Error adding feedback:', err);
//     res.status(500).json({ message: 'Failed to add feedback' });
//   }
// };

// exports.getUserFeedbacks = async (req, res) => {
//   try {
//     const page = Math.max(Number(req.query.page) || 1, 1);
//     const limit = Math.min(Number(req.query.limit) || 5, 20);
//     const skip = (page - 1) * limit;

//     const user = await User.findById(req.params.userId).select('feedback');
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const isAdmin = req.user.role === 'admin';
// if (isAdmin) {
//   const allowed = await scopeGuard.canAccessUser(req.user, req.params.userId);
//   if (!allowed) return res.status(403).json({ message: 'User outside your scope' });
// }

//     // 1️⃣ فلترة حسب الصلاحيات
//     let feedback = isAdmin
//       ? user.feedback
//       : user.feedback.filter(f => f.visibleToEmployee);

//     // 2️⃣ فلترة التحذيرات فقط (اختياري)
//     if (req.query.onlyWarnings === 'true') {
//       feedback = feedback.filter(f => f.isWarning);
//     }

//     // 3️⃣ ترتيب من الأحدث للأقدم
//     feedback = feedback.sort(
//       (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
//     );

//     const total = feedback.length;

//     // 4️⃣ Pagination
//     const paginated = feedback.slice(skip, skip + limit);

//     res.json({
//       data: paginated,
//       pagination: {
//         page,
//         limit,
//         total,
//         pages: Math.ceil(total / limit)
//       }
//     });
//   } catch (err) {
//     console.error('getUserFeedbacks error:', err);
//     res.status(500).json({ message: 'Failed to load feedback' });
//   }
// };



// exports.updateFeedback = async (req, res) => {
//   const { userId, feedbackId } = req.params;
//   const { message, isWarning, visibleToEmployee } = req.body;

// // 🔐Authorization
//   if (!await scopeGuard.canAccessUser(req.user, userId)) {
//   return res.status(403).json({ message: 'User outside your scope' });
// }


//   const user = await User.findOneAndUpdate(
//     { _id: userId, 'feedback._id': feedbackId },
//     {
//       $set: {
//         'feedback.$.message': message,
//         'feedback.$.isWarning': isWarning,
//         'feedback.$.visibleToEmployee': visibleToEmployee,
//         'feedback.$.updatedAt': new Date()
//       }
//     },
//     { new: true }
//   );


//   if (!user) {
//     return res.status(404).json({ message: 'Feedback not found' });
//   }

//   res.json({ message: 'Feedback updated' });
// };

// // exports.deleteFeedback = async (req, res) => {
// //   await User.findByIdAndUpdate(
// //     req.params.userId,
// //     { $pull: { feedback: { _id: req.params.feedbackId } } }
// //   );
// //   res.json({ message: 'Feedback deleted' });
// // };
// exports.deleteFeedback = async (req, res) => {
//   try {

//     const { userId, feedbackId } = req.params;

//     /* 🔥 SECURITY FIRST */
//     const allowed =
//       await scopeGuard.canAccessUser(
//         req.user,
//         userId
//       );

//     if (!allowed) {
//       return res.sendStatus(404); 
//       // resource hiding 🔥
//     }

//     const user = await User.findByIdAndUpdate(
//       userId,
//       { $pull: { feedback: { _id: feedbackId } } },
//       { new: true }
//     );

//     if (!user) return res.sendStatus(404);

//     return res.json({
//       message: 'Feedback deleted'
//     });

//   } catch (err) {

//     console.error('deleteFeedback error:', err);
//     res.sendStatus(500);

//   }
// };

// exports.getMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.params;
//     const y = Number(year);
//     const m = Number(month);
//     const result = await calcPayrollForUser(userId, y, m);

//     //authorization
//     if (!await scopeGuard.canAccessUser(req.user, userId)) {
//   return res.status(403).json({ message: 'User outside your scope' });
// }


//     // لو حابة تحتفظي بنفس شكل الاستجابة القديمة، ممكن تعيدي بناء بعض الحقول:
//     res.json({
//       period: result.period,
//       expectedWorkingDays: result.expectedWorkingDays,
//       actualWorkingDays: result.expectedWorkingDays - result.details.absencesFromAttendance, // تقريب
//       holidays: 0, // لو عندك holidays logic اضيفيها
//       absences: result.payrollUnpaidDays,
//       actualWorkingHours: result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)), // اختياري
//       attendance: {
//         workingDays: result.expectedWorkingDays - result.details.absencesFromAttendance,
//         totalLateMinutes: result.details.totalLateMinutes,
//         totalEarlyLeaveMinutes: result.details.totalEarlyMinutes,
//         lateHours: Math.round((result.details.totalLateMinutes/60) * 100) / 100,
//         earlyLeaveHours: Math.round((result.details.totalEarlyMinutes/60) * 100) / 100
//       },
//       salary: {
//         baseSalary: result.baseSalary,
//         dailySalary: result.dailySalary,
//         hourlySalary: result.hourlySalary
//       },
//       deductions: {
//         absence: result.absenceDeduction,
//         late: result.lateDeduction,
//         early: result.earlyDeduction,
//         total: result.totalDeductions
//       },
//       netSalary: result.netSalary,
//       records: [] // لو حبيتي ترجعي سجلات الحضور الأصلية، جبيها هنا
//     });
//   } catch (err) {
//     console.error('Error generating payroll report:', err);
//     res.status(500).json({ message: 'Failed to generate report'
//       //, error: err.message
//      });
//   }
// };

// exports.registerUser = async (req, res) => {
//   try {
//     const { name, email, password, role, branches } = req.body;
//     if (!name || !email || !password) {
//       return res.status(400).json({ message: 'Name, email, and password are required' });
//     }
//     const existingUser = await User.findOne({ email });
//     if (existingUser) {
//       return res.status(400).json({ message: 'User already exists' });
//     }
    
//     // Create with plain password (pre('save') will hash)
//     const user = await User.create({ 
//       name, 
//       email, 
//       password,  // <--- plain text
//       role: role || 'staff', 
//       branches: branches || [] 
//     });
    
//     res.json({ message: 'User registered', user: { _id: user._id, name: user.name, email: user.email, role: user.role, branches: user.branches } });
//   } catch (err) {
//     console.error('Register error:', err);
//     res.status(500).json({ message: 'Failed to register'
//       //, error: err.message
//      });
//   }
// };


// exports.registerDevice = async (req, res) => {
//   try {
//     const { userAgent, platform } = req.body;

//     const user = await User.findById(req.user._id
//       // req.user.userId
//     );
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // 🔒 limit devices
//     const max = user.securitySettings?.maxDevicesAllowed || 3;
//     if (user.registeredDevices.length >= max) {
//       return res.status(403).json({
//         message: 'Maximum number of devices reached'
//       });
//     }

//     const deviceId = uuidv4();

//     user.registeredDevices.push({
//       deviceId,
//       userAgent,
//       platform,
//       approved: false,
//       isActive: true,
//       registeredAt: new Date(),
//       lastUsed: new Date()
//     });

//     await user.save();

//     res.status(201).json({
//       message: 'Device registered, awaiting admin approval',
//       deviceId
//     });
//   } catch (err) {
//     console.error('registerDevice error:', err);
//     res.status(500).json({ message: 'Error registering device' });
//   }
// };

// exports.approveUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

// if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(404).json({ message: 'User outside your scope' }); // مش 403
// }
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

// // if (req.scopeFilter?.branch) {
// //   const allowed = user.branches?.some(b =>
// //     req.scopeFilter.branch.$in.map(String).includes(String(b))
// //   );
// //  if (!allowed) {
// //   return res.status(403).json({
// //     message: 'User outside your admin scope'
// //   });
// // }

// // }


// // if (!await scopeGuard.canAccessUser(
// //       req.user,
// //       user._id
// // )){
// //    return res.status(403).json({
// //       message:'User outside your admin scope'
// //    });
// // }

//     const device = user.registeredDevices.find(
//       d => d.deviceId === deviceId
//     );

//     if (!device) {
//       return res.status(404).json({ message: 'Device not found' });
//     }

//     if (device.approved) {
//       return res.status(400).json({
//         message: 'Device already approved'
//       });
//     }

//     device.approved = true;
//     device.isActive = true;
//     device.approvedAt = new Date();

//     await user.save();

//     return res.json({
//       message: 'Device approved successfully',
//       device: {
//         deviceId: device.deviceId,
//         approved: device.approved,
//         isActive: device.isActive
//       }
//     });

//   } catch (err) {
//     console.error('approveUserDevice error:', err);
//     res.status(500).json({ message: 'Error approving device' });
//   }
// };

// // ===============================
// // ❌ Remove registered device (Admin)
// // Rejecting a pending device = removing it completely
// // ===============================
// exports.removeUserDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;

//     if (!userId || !deviceId) {
//       return res.status(400).json({
//         message: 'userId and deviceId are required'
//       });
//     }
// if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(404); // مش 403
// }
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({
//         message: 'User not found'
//       });
//     }

//     const deviceIndex = user.registeredDevices.findIndex(
//       d => d.deviceId === deviceId
//     );

//     if (deviceIndex === -1) {
//       return res.status(404).json({
//         message: 'Device not found'
//       });
//     }

//     const removedDevice = user.registeredDevices[deviceIndex];

//     user.registeredDevices.splice(deviceIndex, 1);
//     await user.save();

//     return res.json({
//       message: 'Device removed successfully',
//       removedDevice: {
//         deviceId: removedDevice.deviceId,
//         userAgent: removedDevice.userAgent,
//         platform: removedDevice.platform
//       }
//     });

//   } catch (err) {
//     console.error('removeUserDevice error:', err);
//     return res.status(500).json({
//       message: 'Error removing device'
//     });
//   }
// };
// // ===============================
// // 🔄 Toggle device active status (Admin)
// // ===============================


// exports.toggleUserDeviceStatus = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.params;
//     const { isActive } = req.body;
// if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(404); // مش 403
// }
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const device = user.registeredDevices.find(
//       d => d.deviceId === deviceId
//     );

//     if (!device) {
//       return res.status(404).json({ message: 'Device not found' });
//     }

//     if (!device.approved) {
//       return res.status(400).json({
//         message: 'Cannot change status of unapproved device'
//       });
//     }

//     device.isActive = Boolean(isActive);
//     await user.save();

//     res.json({
//       message: 'Device status updated',
//       device
//     });

//   } catch (err) {
//     console.error('toggleUserDeviceStatus error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };

// // ===============================
// // 📱 Get user devices (Admin)
// // ===============================
// exports.getUserDevices = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     const user = await User.findById(userId)
//       .select('name email registeredDevices');

//     if (!user) {
//       return res.status(404).json({
//         message: 'User not found'
//       });
//     }

// if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(403).json({
//       message:'User outside your scope'
//    });
// }

//     return res.json({
//       user: {
//         id: user._id,
//         name: user.name,
//         email: user.email
//       },
//       devices: user.registeredDevices
//     });

//   } catch (err) {
//     console.error('getUserDevices error:', err);
//     return res.status(500).json({
//       message: 'Error fetching user devices'
//     });
//   }
// };
// exports.getPendingDevices = async (req, res) => {
//   try {
//     const { page = 1, limit = 10 } = req.query;

//     const skip = (Number(page) - 1) * Number(limit);

//     const users = await User.find({
//        ...req.scopeFilter,
//       'registeredDevices.approved': false
//     })
//       .select('name email registeredDevices')
//       .lean();

//     const pendingDevices = [];

//     users.forEach(user => {
//       user.registeredDevices.forEach(device => {
//         if (!device.approved) {
//           pendingDevices.push({
//             userId: user._id,
//             userName: user.name,
//             userEmail: user.email,
//             deviceId: device.deviceId,
//             userAgent: device.userAgent,
//             platform: device.platform,
//             registeredAt: device.registeredAt,
//             lastUsed: device.lastUsed,
//              status: !device.approved
//     ? 'pending'
//     : device.isActive
//     ? 'approved'
//     : 'disabled'
//           });
//         }
//       });
//     });

//     const total = pendingDevices.length;
//     const paginated = pendingDevices.slice(skip, skip + Number(limit));

//     res.json({
//       data: paginated,
//       pagination: {
//         total,
//         page: Number(page),
//         pages: Math.ceil(total / limit)
//       }
//     });

//   } catch (err) {
//     console.error('getPendingDevices error:', err);
//     res.status(500).json({
//       message: 'Failed to fetch pending devices'
//     });
//   }
// };


// exports.addUser = async (req, res) => {
//   try {
//     const {
//       name,
//       email,
//       role,
//       branches,
//       departments,
//       phone,
//       address,
//       salary,
//       requiredWorkingDays,
//       workingDaysNames,
//       workingHoursPerDay,
//       workStartTime,
//       workEndTime,
//       absenceDeductionRate,
//       lateDeductionRate,
//       earlyLeaveDeductionRate,
//       allowRemoteAbsence,
//       allowedTransitMinutes,
//        requireBiometrics,
//     } = req.body;

//     // Check if email already exists
//     const existingUser = await User.findOne({ email });
//     if (existingUser) {
//       return res.status(400).json({ success: false, message: 'Email already in use' });
//     }
//   // if (typeof requireBiometrics === 'boolean') {
//   //     user.securitySettings.requireBiometrics = requireBiometrics;
//   //   }
//     // Generate activation token valid for 24h
//     const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     // Create user without password (will set it after activation)
//     const user = new User({
//       name,
//       email,
//       role,
//       branches,
//       departments: departments || [],
//       phone,
//       address,
//       salary,
//       requiredWorkingDays,
//       workingDaysNames,
//       workingHoursPerDay,
//       workStartTime,
//       workEndTime,
//       absenceDeductionRate,
//       lateDeductionRate,
//       earlyLeaveDeductionRate,
//       allowRemoteAbsence,
//       allowedTransitMinutes: Number (allowedTransitMinutes) || 0, 
//       activationToken,
//       isActive: false,
//         employmentHistory: [
//     {
//       startDate: new Date(),
//       endDate: null,
//       status: 'active'
//     }
//   ]
//     });
//   //  ضبط شرط البصمة لو مبعوت من الفورم
//     if (typeof requireBiometrics === 'boolean') {
//         user.securitySettings = user.securitySettings || {};

//       user.securitySettings.requireBiometrics = requireBiometrics;
//     }
// //     user.employmentHistory = [
// //   {
// //     startDate: new Date(),
// //     endDate: null,
// //     status: 'active'
// //   }
// // ];

// // user.employmentHistory = [
// //   {
// //     startDate: new Date(),
// //     endDate: null,
// //     status: 'active'
// //   }
// // ];

// // user.employmentStatus = 'active';
//     await user.save();
//     // إنشاء سجل سنة إجازات افتراضي
// const year = new Date().getFullYear();

// // جيبي سياسة الإجازات
// const leaveSettings = await getEffectiveLeaveSettings({
//   userId: user._id,
//   role: user.role,
//   branchId: user.branches?.[0] || null,
//   date: new Date()
// });

// await UserLeaveYear.create({
//   user: user._id,
//   year,

//   annual: {
//     total: leaveSettings.annualDays,
//     usedPaid: 0
//   },

//   sick: {
//     total: leaveSettings.sickDays,
//     usedPaid: 0
//   },

//   unpaid: {
//     absentDays: 0,
//     unpaidLeaveDays: 0
//   },

//   effectiveFrom: new Date(year, 0, 1),

//   policySnapshot: {
//     scope: leaveSettings._scope,
//     scopeId: leaveSettings._scopeId,
//     annualDays: leaveSettings.annualDays,
//     sickDays: leaveSettings.sickDays,
//     accrualPerYear: leaveSettings.accrualPerYear,
//     carryoverLimit: leaveSettings.carryoverLimit,
//     unpaidAllowed: leaveSettings.unpaidAllowed,
//     effectiveDate: new Date(),
//     source: 'UserCreation'
//   },

//   generatedFrom: 'system'
// });

//     // Send activation email
//     const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
//     await sendAlert(
//       email,
//       'Activate Your WorkGuard Account',
//       `Hello ${name},\n\nPlease activate your account by clicking the following link:\n${activationUrl}\n\nThe link is valid for 24 hours.`
//     );

//     res.status(201).json({
//       success: true,
//       message: 'Employee created successfully and activation email sent',
//       data: user,
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ success: false, message: 'Failed to create employee' });
//   }
// };


// // New: Resend activation email
// exports.resendActivation = async (req, res) => {
//   const { userId } = req.body;
//   try {
//     if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(404); // مش 403
// }
//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ message: 'User not found' });
//     if (user.isActive) return res.status(400).json({ message: 'User already active' });

//     const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
//     user.activationToken = activationToken;
//     await user.save();

//     const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
//     await sendAlert(
//       user.email,
//       'Activate Your WorkGuard Account',
//       `Hello ${user.name},\n\nPlease activate your account by clicking the following link:\n${activationUrl}\n\nThe link is valid for 24 hours.`
//     );

//     res.json({ message: 'Activation email resent' });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to resend activation email' });
//   }
// };

// // Activate account with hashing

// exports.activateAccount = async (req, res) => {
//   try {
//     const { token, password } = req.body;

//     // Verify token
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const user = await User.findOne({ email: decoded.email, activationToken: token });

//     if (!user) {
//       return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
//     }

//     // Check if user already activated
//     if (user.isActive) {
//       return res.status(400).json({ success: false, message: 'Account already activated' });
//     }

//     // Set plain password (pre('save') will hash it)
//     user.password = password;  // <--- تغيير هنا: plain text بدلاً من hashed

//     // Clear activation token & mark active
//     user.activationToken = null;
//     user.isActive = true;
//     await user.save();  // <--- pre('save') يهاش مرة واحدة

//     res.json({ success: true, message: 'Account activated successfully, you can now log in.' });
//   } catch (err) {
//     if (err.name === 'TokenExpiredError') {
//       return res.status(400).json({ success: false, message: 'Activation link expired' });
//     }
//     console.error(err);
//     res.status(500).json({ success: false, message: 'Failed to activate account' });
//   }
// };

// exports.validateToken = async (req, res) => {
//   try {
//     const { token } = req.body;
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const user = await User.findOne({ email: decoded.email, activationToken: token });

//     if (!user) {
//       return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
//     }

//     res.json({ success: true, message: 'Token is valid' });
//   } catch (err) {
//     if (err.name === 'TokenExpiredError') {
//       return res.status(400).json({ success: false, message: 'Activation link expired' });
//     }
//     res.status(500).json({ success: false, message: 'Failed to validate token' });
//   }
// };


// exports.toggleUserBiometricsRequirement = async (req, res) => {
//   try {
//     const { id: userId } = req.params;
//     const { requireBiometrics } = req.body;

//     if (typeof requireBiometrics !== 'boolean') {
//       return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
//     }
// if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(404); // مش 403
// }
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     user.securitySettings = user.securitySettings || {};
//     user.securitySettings.requireBiometrics = requireBiometrics;
//     await user.save();

//     res.json({
//       message: requireBiometrics
//         ? 'Biometrics requirement enabled'
//         : 'Biometrics requirement disabled',
//       userId: user._id,
//       requireBiometrics
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to update biometrics settings' });
//   }
// };

// exports.resetUserBiometrics = async (req, res) => {
//   try {
//     const { userId } = req.params;
// if (!await scopeGuard.canAccessUser(req.user, userId)){
//    return res.status(404); // مش 403
// }
//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     user.biometricsTemplate = null;
//     user.biometricsEnabled = false;
//     user.biometricsRegisteredAt = null;
//     await user.save();

//     await Log.create({
//       userId:req.user._id,
//       //  req.user.userId || req.user.id,
//       action: 'biometricsRegistration',
//       status: 'success',
//       reason: `Reset biometrics for user ${user._id}`,
//       metadata: { targetUserId: user._id, reset: true }
//     }).catch(() => {});

//     res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });
//   } catch (err) {
//     console.error('resetUserBiometrics error:', err);
//     res.status(500).json({ message: 'Failed to reset biometrics'
//       //, error: err.message
//      });
//   }
// };

// exports.getMyAttendanceSummary = async (req, res) => {
//   try {
//     const userId =req.user._id;
//      //req.user.id;
//       // الموظف نفسه

//     let {
//       page = 1,
//       limit = 10,
//       year,
//       month
//     } = req.query;

//     page = Number(page) || 1;
//     limit = Number(limit) || 10;
//     const skip = (page - 1) * limit;

//     const query = { user: userId };

//     // فلترة بالشهر
//     if (year && month) {
//       const y = Number(year);
//       const m = Number(month) - 1;

//       const start = new Date(y, m, 1, 0, 0, 0, 0);
//       const end = new Date(y, m + 1, 0, 23, 59, 59, 999);

//       query.date = { $gte: start, $lte: end };
//     }

//     const [rows, total] = await Promise.all([
//       DailyAttendanceSummary.find(query)
//         .sort({ date: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),

//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     res.json({
//       data: rows,
//       page,
//       pages: Math.ceil(total / limit),
//       total
//     });

//   } catch (err) {
//     console.error('getMyAttendanceSummary error:', err);
//     res.status(500).json({
//       message: 'Failed to fetch attendance summary',
//      // error: err.message
//     });
//   }
// };


// /**
//  * 👤 User Weekly Attendance
//  *
//  * Rules:
//  * - current user only (from token)
//  * - no future days
//  * - no days outside employment periods
//  * - dayStatus comes ONLY from recalculateDayForUser
//  */
// exports.getUserWeeklyAttendance = async (req, res) => {
//   try {
//     /* ===============================
//        1️⃣ Identity & Validation
//     =============================== */
//     const userId =req.user._id;
//     //  req.user.id;
//     const { year, month, week } = req.query;

//     if (!year || !month || !week) {
//       return res.status(400).json({
//         message: 'year, month and week are required'
//       });
//     }

//     /* ===============================
//        2️⃣ Load User
//     =============================== */
//     const user = await User.findById(userId).lean();
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     /* ===============================
//        3️⃣ Resolve Week Range
//     =============================== */
//     let range;
//     try {
//       range = getWeekRange(+year, +month, +week);
//     } catch (err) {
//       return res.status(400).json({ message: err.message });
//     }

//     const today = new Date();
//     today.setHours(0, 0, 0, 0);

//     const startDate = new Date(range.start);
//     const endDate = new Date(range.end > today ? today : range.end);

//     // 🔒 Entire week in the future → empty
//     if (startDate > today) {
//       return res.json({
//         period: { year, month, week, from: startDate, to: startDate },
//         days: []
//       });
//     }

//     /* ===============================
//        4️⃣ Employment Periods
//     =============================== */
//     const employmentPeriods = Array.isArray(user.employmentHistory) &&
//       user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end: p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{
//           start: new Date(user.createdAt),
//           end: user.employmentEndedAt
//             ? new Date(user.employmentEndedAt)
//             : null
//         }];

//     const isInsideEmployment = (date) =>
//       employmentPeriods.some(p =>
//         date >= p.start && (!p.end || date <= p.end)
//       );

//     /* ===============================
//        5️⃣ Load Existing Summaries
//     =============================== */
//     const summaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(
//       summaries.map(s => [s.date.toISOString().slice(0, 10), s])
//     );

//     /* ===============================
//        6️⃣ Build Days (SOURCE OF TRUTH)
//     =============================== */
//     const days = [];

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d);
//       day.setHours(0, 0, 0, 0);

//       // ❌ Outside employment
//       if (!isInsideEmployment(day)) continue;

//       const key = day.toISOString().slice(0, 10);
//       let summary = summaryMap.get(key);

//       // 🧠 Not calculated yet → calculate from core logic
//       if (!summary) {
//         summary = await recalculateDayForUser(userId, day);
//       }

//       if (summary) {
//         // 🧹 remove admin-only flags
//         delete summary.adminNote;
//         delete summary.allInvalid;

//         days.push(summary);
//       }
//     }

//     /* ===============================
//        7️⃣ Sort (Today First)
//     =============================== */
//     days.sort((a, b) => new Date(b.date) - new Date(a.date));

//     /* ===============================
//        8️⃣ Response
//     =============================== */
//     return res.json({
//       period: {
//         year: Number(year),
//         month: Number(month),
//         week: Number(week),
//         from: startDate,
//         to: endDate
//       },
//       days
//     });

//   } catch (err) {
//     console.error('getUserWeeklyAttendance error:', err);
//     return res.status(500).json({
//       message: 'Failed to load weekly attendance',
//      // error: err.message
//     });
//   }
// };

// exports.updateEmploymentStatus = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const { status, reason } = req.body;

//     const user = await User.findById(id);

//     // Authorization
//     if (!await scopeGuard.canAccessUser(req.user, id)) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     const now = new Date();

    
// const allowedStatuses = ['active','resigned','terminated','suspended'];

// if (!allowedStatuses.includes(status)) {
//   return res.status(400).json({
//     message: 'Invalid employment status'
//   });
// }
//     // اقفل آخر فترة عمل
//     const lastEmployment = user.employmentHistory?.at(-1);

//     if (lastEmployment?.status === status) {
//   return res.status(400).json({
//     message: `Employee is already ${status}`
//   });
// }

//     if (lastEmployment && !lastEmployment.endDate) {
//       lastEmployment.endDate = now;
//     }

//     // إضافة الحالة الجديدة
//     user.employmentHistory.push({
//       status,
//       startDate: now,
//       endDate: null,
//       reason: reason || null
//     });

//     await user.save();

//     return res.json({
//       message: 'Employment status updated',
//       user
//     });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };

// // exports.updateEmploymentStatus = async (req, res) => {
// //   try {
// //     const { id } = req.params;
// //     const { status, reason } = req.body;

// //     const user = await User.findById(id);
// //     // Authorization: only if user is within scope
// //     if (!await scopeGuard.canAccessUser(req.user, id)) {
// //   return res.status(403).json({ message: 'User outside your scope' });
// // }


// //     if (!user) {
// //       return res.status(404).json({ message: 'User not found' });
// //     }

// //     const now = new Date();

// //     // اقفل آخر فترة active
// //     if (user.employmentHistory?.length) {
// //       const last = user.employmentHistory[user.employmentHistory.length - 1];
// //       if (!last.endDate) {
// //         last.endDate = now;
// //       }
// //     }

// //     // أضف سجل جديد
// //     user.employmentHistory.push({
// //       status,
// //       startDate: now,
// //       reason: reason || null
// //     });

// //     user.employmentStatus = status;
// //     user.employmentEndReason = status !== 'active' ? reason : null;

// //     await user.save();

// //     return res.json({
// //       message: 'Employment status updated',
// //       user
// //     });

// //   } catch (err) {
// //     console.error(err);
// //     res.status(500).json({ message: 'Server error' });
// //   }
// // };


//========================================================================= تحسينات الأداء

// controllers/userController.js
// ✅ OPTIMIZED & SECURITY-HARDENED
// الإصلاحات:
//   1. Auth/validation قبل أي DB query
//   2. مفيش double queries
//   3. invalidateUserCache بعد كل write
//   4. getMonthlyReport – auth أولاً قبل calcPayroll
//   5. searchUsers – try/catch مضاف
//   6. updateEmploymentStatus – auth قبل findById



// const { v4: uuidv4 }= require('uuid');
// const mongoose = require('mongoose');
// const bcrypt = require('bcryptjs');
// const jwt= require('jsonwebtoken');

// const Attendance= require('../models/Attendance');
// const User = require('../models/User');
// const Log   = require('../models/Log');
// const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
// const UserLeaveYear = require('../models/UserLeaveYear');

// const { sendAlert }  = require('../config/nodemailer');
// const calcPayrollForUser                = require('../helpers/calcPayrollForUser');
// const getWeekRange     = require('../helpers/getWeekRange');
// const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
// const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
// const getEffectiveLeaveSettings  = require('../helpers/getEffectiveLeaveSettings');
// const normalizeDay   = require('../helpers/normalizeDay');
// const isPayrollLocked  = require('../helpers/isPayrollLocked');
// const scopeGuard = require('../security/scopeGuard');

// /* ─────────────────────────────────────────────
//    HELPER – ObjectId validation (reusable)
// ───────────────────────────────────────────── */
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


// /* ============================================================
//    GET ALL USERS
//    ============================================================ */
// exports.getAllUsers = async (req, res) => {
//   try {
//     let { page = 1, limit = 10, name, branch, status, department } = req.query;
//     page  = parseInt(page);
//     limit = parseInt(limit);
//     const skip = (page - 1) * limit;

//     const query          = { ...req.scopeFilter };
//     const andConditions  = [];

//     // ── Status filter ─────────────────────────────────────────
//     // if (status && status !== 'all') {
//     //   switch (status) {
//     //     case 'active':
//     //       andConditions.push({
//     //         $expr: {
//     //           $and: [
//     //             { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
//     //             { $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, 'active'] }
//     //           ]
//     //         }
//     //       });
//     //       break;

//     //     case 'resigned':
//     //     case 'terminated':
//     //     case 'suspended':
//     //       andConditions.push({
//     //         $expr: {
//     //           $and: [
//     //             { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
//     //             { $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, status] }
//     //           ]
//     //         }
//     //       });
//     //       break;

//     //     case 'former':
//     //       andConditions.push({
//     //         $expr: {
//     //           $and: [
//     //             { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
//     //             {
//     //               $in: [
//     //                 { $arrayElemAt: ['$employmentHistory.status', -1] },
//     //                 ['resigned', 'terminated', 'suspended']
//     //               ]
//     //             }
//     //           ]
//     //         }
//     //       });
//     //       break;

//     //     case 'pending':
//     //       query.isActive = false;
//     //       break;
//     //   }
//     // }
// if (status && status !== 'all') {

//   switch (status) {

//     case 'active':
//       query.currentEmploymentStatus = 'active';
//       break;

//     case 'resigned':
//     case 'terminated':
//     case 'suspended':
//       query.currentEmploymentStatus = status;
//       break;

//     case 'former':
//       query.currentEmploymentStatus = {
//         $in: ['resigned','terminated','suspended']
//       };
//       break;

//     case 'pending':
//       query.isActive = false;
//       break;

//   }

// }


//     if (branch)      query.branches    = branch;
//     if (department)  query.departments = department;

//     if (name) {
//       const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
//       words.forEach(word => {
//         andConditions.push({
//           name: { $regex: word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
//         });
//       });
//     }

//     if (andConditions.length) query.$and = andConditions;

//     // ✅ Promise.all – parallel execution
//     const [users, totalUsers] = await Promise.all([
//       User.find(query)
//         .select('-password')
//         .populate('branches', 'name')
//         .populate('departments', 'name')
//         .sort({ createdAt: -1 })
//         .skip(skip)
//         .limit(limit)
//         .lean(),
//       User.countDocuments(query)
//     ]);

//     res.json({
//       totalUsers,
//       totalPages: Math.ceil(totalUsers / limit),
//       currentPage: page,
//       users
//     });

//   } catch (err) {
//     console.error('getAllUsers error:', err);
//     res.status(500).json({ message: 'Failed to fetch users' });
//   }
// };


// /* ============================================================
//    GET USER BY ID
//    ============================================================ */
// exports.getUserById = async (req, res) => {
//   try {
//     const requestedId =
//       req.params.id === 'me' ? req.user._id : req.params.id;

//     // ✅ 1. Validate ObjectId FIRST – before any DB call
//     if (req.params.id !== 'me' && !isValidId(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ✅ 2. Single DB query
//     const user = await User.findById(requestedId)
//       .select('-password')
//       .populate('branches')
//       .populate('departments', 'name _id')
//       .lean();

//     if (!user) return res.sendStatus(404);

//     // ✅ 3. Auth check
//     if (!(await scopeGuard.canAccessUser(req.user, user._id))) {
//       return res.sendStatus(404); // resource hiding
//     }

//     res.json({ user });

//   } catch (err) {
//     console.error('getUserById error:', err);
//     res.sendStatus(500);
//   }
// };


// /* ============================================================
//    SEARCH USERS  (lightweight – for selects)
//    ============================================================ */
// exports.searchUsers = async (req, res) => {
//   // ✅ try/catch مضاف (كان مفيش)
//   try {
//     const { q = '', branch } = req.query;

//     const query = {
//       ...req.scopeFilter,
//       'employmentHistory.0': { $exists: true },
//       // $expr: {
//       //   $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, 'active']
//       // }
//       currentEmploymentStatus: 'active'
//       ,
//       $or: [
//         { name:  { 
//           //$regex: q
//           $regex: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')
//           , $options: 'i' } },
//         { email: { 
//          // $regex: q
//           $regex: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'), $options: 'i' } }
//       ]
//     };

//     if (branch) query.branches = branch;

//     const users = await User.find(query)
//       .select('_id name email')
//       .limit(10)
//       .lean();

//     res.json({ data: users });

//   } catch (err) {
//     console.error('searchUsers error:', err);
//     res.status(500).json({ message: 'Failed to search users' });
//   }
// };


// /* ============================================================
//    UPDATE USER
//    ============================================================ */
// exports.updateUser = async (req, res) => {
//   try {
//     const { id } = req.params;

//     // ✅ 1. ObjectId validation FIRST
//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ✅ 2. Fetch only what's needed for auth (branches)
//     const existingUser = await User.findById(id).select('branches').lean();
//     if (!existingUser) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // ✅ 3. Auth BEFORE building updateData
//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
//       return res.status(403).json({ message: 'Cannot modify user outside your scope' });
//     }

//     // ── Build update payload ──────────────────────────────────
//     const {
//       name, email, branches, role, password, departments, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
//     } = req.body;

//     const updateData = {};

//     if (name)                    updateData.name       = name;
//     if (email)                   updateData.email      = email;
//     if (role)                    updateData.role       = role;
//     if (Array.isArray(branches)) updateData.branches   = branches;
//     if (Array.isArray(departments)) updateData.departments = departments;
//     if (phone)                   updateData.phone      = phone;
//     if (address)                 updateData.address    = address;
//     if (salary !== undefined)    updateData.salary     = Number(salary);

//     if (requiredWorkingDays !== undefined)
//       updateData.requiredWorkingDays = Number(requiredWorkingDays);

//     if (workingDaysNames !== undefined) {
//       updateData.workingDaysNames = Array.isArray(workingDaysNames)
//         ? workingDaysNames
//         : String(workingDaysNames).split(',').map(d => d.trim()).filter(Boolean);
//     }

//     if (workingHoursPerDay !== undefined)
//       updateData.workingHoursPerDay = Number(workingHoursPerDay);

//     if (workStartTime) updateData.workStartTime = workStartTime;
//     if (workEndTime)   updateData.workEndTime   = workEndTime;

//     if (allowedTransitMinutes !== undefined)
//       updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

//     if (typeof allowRemoteAbsence === 'boolean')
//       updateData.allowRemoteAbsence = allowRemoteAbsence;

//     if (typeof requireBiometrics === 'boolean')
//       updateData.securitySettings = { requireBiometrics };

//     if (password)
//       updateData.password = await bcrypt.hash(password, 10);

//     // ── Execute update ────────────────────────────────────────
//     const user = await User.findByIdAndUpdate(id, updateData, {
//       new: true, runValidators: true
//     }).select('-password').populate('branches').lean();

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // ✅ 4. Invalidate cache after write
//     // scopeGuard.invalidateUserCache(id);

//     // ── Fire & Forget recalculation ───────────────────────────
//     setImmediate(async () => {
//       try {
//         const today = normalizeDay(new Date());
//         const start = normalizeDay(new Date());
//         start.setMonth(start.getMonth() - 2);

//         for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
//           const day    = normalizeDay(d);
//           const locked = await isPayrollLocked(user._id, day);
//           if (locked) continue;
//           await recalculateDayForUser(user._id, day);
//         }
//         console.log(`[UserRecalcDone] user=${user._id}`);
//       } catch (err) {
//         console.error(`[UserRecalcFailed] user=${user._id}`, err.message);
//       }
//     });

//     return res.json({
//       message: 'User updated successfully. Attendance & payroll recalculation started.',
//       user
//     });

//   } catch (err) {
//     console.error('updateUser error:', err);
//     return res.status(500).json({ message: 'Failed to update user' });
//   }
// };


// /* ============================================================
//    DELETE USER
//    ============================================================ */
// exports.deleteUser = async (req, res) => {
//   try {
//     const { id } = req.params;

//     // ✅ 1. Validate FIRST
//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ✅ 2. Single lean fetch for auth
//     const existingUser = await User.findById(id).select('branches').lean();
//     if (!existingUser) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // ✅ 3. Auth
//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
//       return res.status(403).json({ message: 'Cannot delete user outside your scope' });
//     }

//     await User.findByIdAndDelete(id);

//     // ✅ 4. Invalidate cache after delete
//     // scopeGuard.invalidateUserCache(id);

//     res.json({ message: 'User deleted' });

//   } catch (err) {
//     console.error('deleteUser error:', err);
//     res.status(500).json({ message: 'Failed to delete user' });
//   }
// };


// /* ============================================================
//    FEEDBACK – ADD
//    ============================================================ */
// exports.addFeedback = async (req, res) => {
//   try {
//     const { id } = req.params;

//     // ✅ Validate then auth BEFORE findByIdAndUpdate
//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, id))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const { message, isWarning, visibleToEmployee } = req.body;

//     const user = await User.findByIdAndUpdate(
//       id,
//       {
//         $push: {
//           feedback: {
//             message,
//             isWarning: !!isWarning,
//             visibleToEmployee: !!visibleToEmployee,
//             createdAt: new Date()
//           }
//         }
//       },
//       { new: true }
//     );

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({ message: 'Feedback added', feedback: user.feedback });

//   } catch (err) {
//     console.error('addFeedback error:', err);
//     res.status(500).json({ message: 'Failed to add feedback' });
//   }
// };


// /* ============================================================
//    FEEDBACK – GET
//    ============================================================ */
// exports.getUserFeedbacks = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const isAdmin    = req.user.role === 'admin';

//     // ✅ Auth before DB fetch for admins
//     if (isAdmin) {
//       if (!isValidId(userId)) {
//         return res.status(400).json({ message: 'Invalid userId' });
//       }
//       if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//         return res.status(403).json({ message: 'User outside your scope' });
//       }
//     }

//     const page  = Math.max(Number(req.query.page)  || 1, 1);
//     const limit = Math.min(Number(req.query.limit)  || 5, 20);
//     const skip  = (page - 1) * limit;

//     const user = await User.findById(userId).select('feedback').lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let feedback = isAdmin
//       ? user.feedback
//       : user.feedback.filter(f => f.visibleToEmployee);

//     if (req.query.onlyWarnings === 'true') {
//       feedback = feedback.filter(f => f.isWarning);
//     }

//     feedback = feedback.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

//     const total     = feedback.length;
//     const paginated = feedback.slice(skip, skip + limit);

//     res.json({
//       data: paginated,
//       pagination: { page, limit, total, pages: Math.ceil(total / limit) }
//     });

//   } catch (err) {
//     console.error('getUserFeedbacks error:', err);
//     res.status(500).json({ message: 'Failed to load feedback' });
//   }
// };


// /* ============================================================
//    FEEDBACK – UPDATE
//    ============================================================ */
// exports.updateFeedback = async (req, res) => {
//   try {
//     const { userId, feedbackId } = req.params;

//     // ✅ Validate then auth FIRST
//     if (!isValidId(userId) || !isValidId(feedbackId)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const { message, isWarning, visibleToEmployee } = req.body;

//     const user = await User.findOneAndUpdate(
//       { _id: userId, 'feedback._id': feedbackId },
//       {
//         $set: {
//           'feedback.$.message':           message,
//           'feedback.$.isWarning':         isWarning,
//           'feedback.$.visibleToEmployee': visibleToEmployee,
//           'feedback.$.updatedAt':         new Date()
//         }
//       },
//       { new: true }
//     );

//     if (!user) return res.status(404).json({ message: 'Feedback not found' });

//     res.json({ message: 'Feedback updated' });

//   } catch (err) {
//     console.error('updateFeedback error:', err);
//     res.status(500).json({ message: 'Failed to update feedback' });
//   }
// };


// /* ============================================================
//    FEEDBACK – DELETE
//    ============================================================ */
// exports.deleteFeedback = async (req, res) => {
//   try {
//     const { userId, feedbackId } = req.params;

//     // ✅ Validate then auth FIRST
//     if (!isValidId(userId) || !isValidId(feedbackId)) {
//       return res.sendStatus(400);
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404); // resource hiding
//     }

//     const user = await User.findByIdAndUpdate(
//       userId,
//       { $pull: { feedback: { _id: feedbackId } } },
//       { new: true }
//     );

//     if (!user) return res.sendStatus(404);

//     res.json({ message: 'Feedback deleted' });

//   } catch (err) {
//     console.error('deleteFeedback error:', err);
//     res.sendStatus(500);
//   }
// };


// /* ============================================================
//    MONTHLY REPORT
//    ============================================================ */
// exports.getMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.params;

//     // ✅ Auth FIRST – قبل calcPayrollForUser اللي غالي
//     if (!isValidId(userId)) {
//       return res.status(400).json({ message: 'Invalid userId' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const y      = Number(year);
//     const m      = Number(month);
//     const result = await calcPayrollForUser(userId, y, m);

//     res.json({
//       period:               result.period,
//       expectedWorkingDays:  result.expectedWorkingDays,
//       actualWorkingDays:    result.expectedWorkingDays - result.details.absencesFromAttendance,
//       holidays:             0,
//       absences:             result.payrollUnpaidDays,
//       actualWorkingHours:   result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)),
//       attendance: {
//         workingDays:             result.expectedWorkingDays - result.details.absencesFromAttendance,
//         totalLateMinutes:        result.details.totalLateMinutes,
//         totalEarlyLeaveMinutes:  result.details.totalEarlyMinutes,
//         lateHours:               Math.round((result.details.totalLateMinutes / 60) * 100) / 100,
//         earlyLeaveHours:         Math.round((result.details.totalEarlyMinutes / 60) * 100) / 100
//       },
//       salary: {
//         baseSalary:   result.baseSalary,
//         dailySalary:  result.dailySalary,
//         hourlySalary: result.hourlySalary
//       },
//       deductions: {
//         absence: result.absenceDeduction,
//         late:    result.lateDeduction,
//         early:   result.earlyDeduction,
//         total:   result.totalDeductions
//       },
//       netSalary: result.netSalary,
//       records:   []
//     });

//   } catch (err) {
//     console.error('getMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to generate report' });
//   }
// };


// /* ============================================================
//    REGISTER USER (public)
//    ============================================================ */
// exports.registerUser = async (req, res) => {
//   try {
//     const { name, email, password, role, branches } = req.body;

//     if (!name || !email || !password) {
//       return res.status(400).json({ message: 'Name, email, and password are required' });
//     }

//     const existingUser = await User.findOne({ email }).lean();
//     if (existingUser) {
//       return res.status(400).json({ message: 'User already exists' });
//     }

//     const user = await User.create({
//       name, email, password,
//       role:     role     || 'staff',
//       branches: branches || []
//     });

//     res.json({
//       message: 'User registered',
//       user: { _id: user._id, name: user.name, email: user.email, role: user.role, branches: user.branches }
//     });

//   } catch (err) {
//     console.error('registerUser error:', err);
//     res.status(500).json({ message: 'Failed to register' });
//   }
// };




// /* ============================================================
//    ADD USER
//    ============================================================ */
// exports.addUser = async (req, res) => {
//   try {
//     const {
//       name, email, role, branches, departments, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
//       allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
//     } = req.body;

//     const existingUser = await User.findOne({ email }).lean();
//     if (existingUser) {
//       return res.status(400).json({ success: false, message: 'Email already in use' });
//     }

//     const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     const user = new User({
//       name, email, role, branches,
//       departments: departments || [],
//       phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
//       allowRemoteAbsence,
//       allowedTransitMinutes: Number(allowedTransitMinutes) || 0,
//       activationToken,
//       isActive: false,
//       employmentHistory: [{ startDate: new Date(), endDate: null, status: 'active' }],
//       currentEmploymentStatus: 'active'
//     });

//     if (typeof requireBiometrics === 'boolean') {
//       user.securitySettings              = user.securitySettings || {};
//       user.securitySettings.requireBiometrics = requireBiometrics;
//     }

//     await user.save();

//     // ── Leave year setup ──────────────────────────────────────
//     const year          = new Date().getFullYear();
//     const leaveSettings = await getEffectiveLeaveSettings({
//       userId:   user._id,
//       role:     user.role,
//       branchId: user.branches?.[0] || null,
//       date:     new Date()
//     });

//     await UserLeaveYear.create({
//       user: user._id,
//       year,
//       annual: { total: leaveSettings.annualDays, usedPaid: 0 },
//       sick:   { total: leaveSettings.sickDays,   usedPaid: 0 },
//       unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
//       effectiveFrom: new Date(year, 0, 1),
//       policySnapshot: {
//         scope:          leaveSettings._scope,
//         scopeId:        leaveSettings._scopeId,
//         annualDays:     leaveSettings.annualDays,
//         sickDays:       leaveSettings.sickDays,
//         accrualPerYear: leaveSettings.accrualPerYear,
//         carryoverLimit: leaveSettings.carryoverLimit,
//         unpaidAllowed:  leaveSettings.unpaidAllowed,
//         effectiveDate:  new Date(),
//         source:         'UserCreation'
//       },
//       generatedFrom: 'system'
//     });

//     const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
//     await sendAlert(
//       email,
//       'Activate Your WorkGuard Account',
//       `Hello ${name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 24 hours.`
//     );

//     res.status(201).json({
//       success: true,
//       message: 'Employee created successfully and activation email sent',
//       data:    user
//     });

//   } catch (err) {
//     console.error('addUser error:', err);
//     res.status(500).json({ success: false, message: 'Failed to create employee' });
//   }
// };


// /* ============================================================
//    RESEND ACTIVATION
//    ============================================================ */
// exports.resendActivation = async (req, res) => {
//   try {
//     const { userId } = req.body;

//     // ✅ Validate then auth FIRST
//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     const user = await User.findById(userId);
//     if (!user)          return res.status(404).json({ message: 'User not found' });
//     if (user.isActive)  return res.status(400).json({ message: 'User already active' });

//     const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
//     user.activationToken  = activationToken;
//     await user.save();

//     const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
//     await sendAlert(
//       user.email,
//       'Activate Your WorkGuard Account',
//       `Hello ${user.name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 24 hours.`
//     );

//     res.json({ message: 'Activation email resent' });

//   } catch (err) {
//     console.error('resendActivation error:', err);
//     res.status(500).json({ message: 'Failed to resend activation email' });
//   }
// };


// /* ============================================================
//    ACTIVATE ACCOUNT
//    ============================================================ */
// exports.activateAccount = async (req, res) => {
//   try {
//     const { token, password } = req.body;

//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const user    = await User.findOne({ email: decoded.email, activationToken: token });

//     if (!user)         return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
//     if (user.isActive) return res.status(400).json({ success: false, message: 'Account already activated' });

//     user.password        = password; // pre('save') hashes it
//     user.activationToken = null;
//     user.isActive        = true;
//     await user.save();

//     res.json({ success: true, message: 'Account activated successfully, you can now log in.' });

//   } catch (err) {
//     if (err.name === 'TokenExpiredError') {
//       return res.status(400).json({ success: false, message: 'Activation link expired' });
//     }
//     console.error('activateAccount error:', err);
//     res.status(500).json({ success: false, message: 'Failed to activate account' });
//   }
// };


// /* ============================================================
//    VALIDATE TOKEN
//    ============================================================ */
// exports.validateToken = async (req, res) => {
//   try {
//     const { token }   = req.body;
//     const decoded     = jwt.verify(token, process.env.JWT_SECRET);
//     const user        = await User.findOne({ email: decoded.email, activationToken: token }).lean();

//     if (!user) return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });

//     res.json({ success: true, message: 'Token is valid' });

//   } catch (err) {
//     if (err.name === 'TokenExpiredError') {
//       return res.status(400).json({ success: false, message: 'Activation link expired' });
//     }
//     res.status(500).json({ success: false, message: 'Failed to validate token' });
//   }
// };


// /* ============================================================
//    TOGGLE BIOMETRICS REQUIREMENT
//    ============================================================ */
// exports.toggleUserBiometricsRequirement = async (req, res) => {
//   try {
//     const { id: userId }     = req.params;
//     const { requireBiometrics } = req.body;

//     if (typeof requireBiometrics !== 'boolean') {
//       return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
//     }

//     // ✅ Validate then auth FIRST
//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     user.securitySettings                    = user.securitySettings || {};
//     user.securitySettings.requireBiometrics  = requireBiometrics;
//     await user.save();

//     res.json({
//       message:          requireBiometrics ? 'Biometrics requirement enabled' : 'Biometrics requirement disabled',
//       userId:           user._id,
//       requireBiometrics
//     });

//   } catch (err) {
//     console.error('toggleUserBiometricsRequirement error:', err);
//     res.status(500).json({ message: 'Failed to update biometrics settings' });
//   }
// };


// /* ============================================================
//    RESET BIOMETRICS
//    ============================================================ */
// exports.resetUserBiometrics = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     // ✅ Validate then auth FIRST
//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     user.biometricsTemplate    = null;
//     user.biometricsEnabled     = false;
//     user.biometricsRegisteredAt = null;
//     await user.save();

//     await Log.create({
//       userId:   req.user._id,
//       action:   'biometricsRegistration',
//       status:   'success',
//       reason:   `Reset biometrics for user ${user._id}`,
//       metadata: { targetUserId: user._id, reset: true }
//     }).catch(() => {});

//     res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });

//   } catch (err) {
//     console.error('resetUserBiometrics error:', err);
//     res.status(500).json({ message: 'Failed to reset biometrics' });
//   }
// };


// /* ============================================================
//    MY ATTENDANCE SUMMARY  (employee – own data only)
//    ============================================================ */
// exports.getMyAttendanceSummary = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     let { page = 1, limit = 10, year, month } = req.query;

//     page  = Number(page)  || 1;
//     limit = Number(limit) || 10;
//     const skip = (page - 1) * limit;

//     const query = { user: userId };

//     if (year && month) {
//       const y     = Number(year);
//       const m     = Number(month) - 1;
//       query.date  = {
//         $gte: new Date(y, m, 1, 0, 0, 0, 0),
//         $lte: new Date(y, m + 1, 0, 23, 59, 59, 999)
//       };
//     }

//     const [rows, total] = await Promise.all([
//       DailyAttendanceSummary.find(query).sort({ date: -1 }).skip(skip).limit(limit).lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     res.json({ data: rows, page, pages: Math.ceil(total / limit), total });

//   } catch (err) {
//     console.error('getMyAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// /* ============================================================
//    WEEKLY ATTENDANCE  (employee – own data only)
//    ============================================================ */
// exports.getUserWeeklyAttendance = async (req, res) => {
//   try {
//     const userId              = req.user._id;
//     const { year, month, week } = req.query;

//     if (!year || !month || !week) {
//       return res.status(400).json({ message: 'year, month and week are required' });
//     }

//     const user = await User.findById(userId).lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     try {
//       range = getWeekRange(+year, +month, +week);
//     } catch (err) {
//       return res.status(400).json({ message: err.message });
//     }

//     const today    = new Date(); today.setHours(0, 0, 0, 0);
//     const startDate = new Date(range.start);
//     const endDate   = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         period: { year, month, week, from: startDate, to: startDate },
//         days:   []
//       });
//     }

//     const employmentPeriods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end:   p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (date) =>
//       employmentPeriods.some(p => date >= p.start && (!p.end || date <= p.end));

//     const summaries  = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(summaries.map(s => [s.date.toISOString().slice(0, 10), s]));

//     const days = [];

//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d); day.setHours(0, 0, 0, 0);
//       if (!isInsideEmployment(day)) continue;

//       const key     = day.toISOString().slice(0, 10);
//       let summary   = summaryMap.get(key);
//       if (!summary) summary = await recalculateDayForUser(userId, day);

//       if (summary) {
//         delete summary.adminNote;
//         delete summary.allInvalid;
//         days.push(summary);
//       }
//     }

//     days.sort((a, b) => new Date(b.date) - new Date(a.date));

//     res.json({
//       period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
//       days
//     });

//   } catch (err) {
//     console.error('getUserWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// /* ============================================================
//    UPDATE EMPLOYMENT STATUS
//    ============================================================ */
// exports.updateEmploymentStatus = async (req, res) => {
//   try {
//     const { id }           = req.params;
//     const { status, reason } = req.body;

//     // ✅ 1. Validate FIRST
//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     // ✅ 2. Auth BEFORE findById (كان بعده في الكود الأصلي!)
//     if (!(await scopeGuard.canAccessUser(req.user, id))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const allowedStatuses = ['active', 'resigned', 'terminated', 'suspended'];
//     if (!allowedStatuses.includes(status)) {
//       return res.status(400).json({ message: 'Invalid employment status' });
//     }

//     // ✅ 3. Single fetch (بدل fetchForAuth + fetchForUpdate)
//     const user = await User.findById(id);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status === status) {
//       return res.status(400).json({ message: `Employee is already ${status}` });
//     }

//     const now = new Date();
//     if (lastEmployment && !lastEmployment.endDate) {
//       lastEmployment.endDate = now;
//     }

//     user.employmentHistory.push({ status, startDate: now, endDate: null, reason: reason || null });

//      user.currentEmploymentStatus = status;

//     await user.save();

//     // ✅ 4. Invalidate cache after write
//     // scopeGuard.invalidateUserCache(id);

//     res.json({ message: 'Employment status updated', user });

//   } catch (err) {
//     console.error('updateEmploymentStatus error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };




//===================================================================


// //=============================================================================================
// // controllers/userController.js
// // ✅ HIGH-PERFORMANCE — OPTIMIZED & SECURITY-HARDENED
// // ══════════════════════════════════════════════════════
// // Performance:
// //   1. getAllUsers          – Promise.all (find + count parallel)
// //   2. searchUsers          – currentEmploymentStatus index, escapeRegex, lookupUsers alias
// //   3. updateUser           – setImmediate recalc: Promise.all batched per 10 days
// //   4. getUserFeedbacks     – MongoDB aggregate (sort+filter+paginate in DB, no memory sort)
// //   5. toggleBiometrics     – findByIdAndUpdate (1 roundtrip بدل 2)
// //   6. resetBiometrics      – findByIdAndUpdate + Log.create parallel
// //   7. resendActivation     – updateOne + fire-and-forget email
// //   8. addUser              – UserLeaveYear.create + sendAlert parallel
// //   9. getUserWeeklyAttend  – Promise.all للـ missing days recalc
// //
// // Security:
// //   1. Auth/scope check قبل أي DB query
// //   2. isValidId validation أول حاجة
// //   3. escapeRegex على كل regex input (ReDoS protection)
// //   4. scopeBase fallback لو scopeFilter middleware مش موجود على الـ route
// //   5. /lookup alias مسجل قبل /:id في الـ router (CastError prevention)


// const { v4: uuidv4 } = require('uuid');
// const mongoose = require('mongoose');
// const { withTenant , withTenantAggregation } = require('../helpers/tenantQuery');


// const bcrypt                            = require('bcryptjs');
// const jwt                               = require('jsonwebtoken');

// const Attendance                        = require('../models/Attendance');
// const User                              = require('../models/User');
// const Log                               = require('../models/Log');
// const DailyAttendanceSummary            = require('../models/DailyAttendanceSummary');
// const UserLeaveYear                     = require('../models/UserLeaveYear');

// const { sendAlert }                     = require('../config/nodemailer');
// const calcPayrollForUser                = require('../helpers/calcPayrollForUser');
// const getWeekRange                      = require('../helpers/getWeekRange');
// const recalculateDayForUser             = require('../helpers/recalculateDayForUser');
// const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
// const getEffectiveLeaveSettings         = require('../helpers/getEffectiveLeaveSettings');
// const normalizeDay                      = require('../helpers/normalizeDay');
// const isPayrollLocked                   = require('../helpers/isPayrollLocked');
// const scopeGuard                        = require('../security/scopeGuard');

// /* ─────────────────────────────────────────────
//    HELPER – ObjectId validation
// ───────────────────────────────────────────── */
// const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// // ✅ HELPER — escape regex special chars to prevent ReDoS
// const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\\\$&');


// /* ============================================================
//    GET ALL USERS
//    ============================================================ */
// exports.getAllUsers = async (req, res) => {
//   try {
//     let { page = 1, limit = 10, name, branch, status, department } = req.query;
//     page  = parseInt(page);
//     limit = parseInt(limit);
//     const skip = (page - 1) * limit;

//     const query= { ...req.scopeFilter };
//     const andConditions = [];

//     if (status && status !== 'all') {
//       switch (status) {
//         case 'active':
//           query.currentEmploymentStatus = 'active';
//           break;
//         case 'resigned':
//         case 'terminated':
//         case 'suspended':
//           query.currentEmploymentStatus = status;
//           break;
//         case 'former':
//           query.currentEmploymentStatus = { $in: ['resigned', 'terminated', 'suspended'] };
//           break;
//         case 'pending':
//           query.isActive = false;
//           break;
//       }
//     }

//     if (branch)     query.branches    = branch;
//     if (department) query.departments = department;

//     if (name) {
//       const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
//       words.forEach(word => {
//         andConditions.push({ name: { $regex: escapeRegex(word), $options: 'i' } });
//       });
//     }

//     if (andConditions.length) query.$and = andConditions;

//     const [users, totalUsers] = await Promise.all([
//        withTenant(
//       User.find(query)
//         .select('-password')
//         .populate('branches', 'name')
//         .populate('departments', 'name')
//         .sort({ createdAt: -1 })
//         .skip(skip).limit(limit),
//         req.tenantId
//        )
//        .lean(),

//        withTenant(
//       User.countDocuments(query),
//       req.tenantId
//     )
//     ]);

//     res.json({
//       totalUsers,
//       totalPages: Math.ceil(totalUsers / limit),
//       currentPage: page,
//       users
//     });

//   } catch (err) {
//     console.error('getAllUsers error:', err);
//     res.status(500).json({ message: 'Failed to fetch users' });
//   }
// };


// /* ============================================================
//    GET USER BY ID
//    ============================================================ */
// exports.getUserById = async (req, res) => {
//   try {
//     const requestedId = req.params.id === 'me' ? req.user._id : req.params.id;

//     if (req.params.id !== 'me' && !isValidId(req.params.id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const user = await withTenant( User.findById(requestedId)
//       .select('-password')
//       .populate('branches')
//       .populate('departments', 'name _id'),
//  req.tenantId
// )
      
//       .lean();

//     if (!user) return res.sendStatus(404);

//     if (!(await scopeGuard.canAccessUser(req.user, user._id))) {
//       return res.sendStatus(404);
//     }

//     res.json({ user });

//   } catch (err) {
//     console.error('getUserById error:', err);
//     res.sendStatus(500);
//   }
// };


// /* ============================================================
//    SEARCH / LOOKUP USERS  (lightweight – for selects & typeahead)
//    Route A: GET /users/search?q=
//    Route B: GET /users/lookup?q=      ← alias — يجي قبل /:id في الـ router
//    ============================================================ */
// exports.searchUsers = async (req, res) => {
//   try {
//     const { q = '', branch } = req.query;
//     const safe = escapeRegex(q.trim());

//     // scopeFilter قد يكون undefined لو middleware مش مطبق على الـ route
//     const scopeBase = req.scopeFilter || {};

//     const query = {
//       ...scopeBase,
//      // isActive: true,
//       currentEmploymentStatus: 'active',

//       $or: [
//         { name:  { $regex: safe, $options: 'i' } },
//         { email: { $regex: safe, $options: 'i' } }
//       ]
//     };

//     if (branch) query.branches = branch;

//     const users = await withTenant( User.find(query)
//       .select('_id name email branches')
//       .limit(20),
//        req.tenantId
// )
//       .lean();

//     res.json({ data: users });

//   } catch (err) {
//     console.error('searchUsers error:', err);
//     res.status(500).json({ message: 'Failed to search users' });
//   }
// };

// // ✅ FIX: /users/lookup?q=xxx كانت بتوقع في getUserById لأن Express بيعاملها كـ /:id
// // وكان بيعمل User.findById("lookup") → CastError → 500
// // الحل: alias + تسجيل الـ route قبل /:id في userRouter.js
// exports.lookupUsers = exports.searchUsers;


// /* ============================================================
//    UPDATE USER
//    ============================================================ */
// exports.updateUser = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const existingUser = await withTenant( User.findById(id).select('branches'),
    
//      req.tenantId
// )
// .lean();


//     if (!existingUser) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
//       return res.status(403).json({ message: 'Cannot modify user outside your scope' });
//     }

//     const {
//       name, email, branches, role, password, departments, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
//     } = req.body;

//     const updateData = {};

//     if (name)                       updateData.name       = name;
//     if (email)                      updateData.email      = email;
//     if (role)                       updateData.role       = role;
//     if (Array.isArray(branches))    updateData.branches   = branches;
//     if (Array.isArray(departments)) updateData.departments = departments;
//     if (phone)                      updateData.phone      = phone;
//     if (address)                    updateData.address    = address;
//     if (salary !== undefined)       updateData.salary     = Number(salary);

//     if (requiredWorkingDays !== undefined)
//       updateData.requiredWorkingDays = Number(requiredWorkingDays);

//     if (workingDaysNames !== undefined) {
//       updateData.workingDaysNames = Array.isArray(workingDaysNames)
//         ? workingDaysNames
//         : String(workingDaysNames).split(',').map(d => d.trim()).filter(Boolean);
//     }

//     if (workingHoursPerDay !== undefined)
//       updateData.workingHoursPerDay = Number(workingHoursPerDay);

//     if (workStartTime) updateData.workStartTime = workStartTime;
//     if (workEndTime)   updateData.workEndTime   = workEndTime;

//     if (allowedTransitMinutes !== undefined)
//       updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

//     if (typeof allowRemoteAbsence === 'boolean')
//       updateData.allowRemoteAbsence = allowRemoteAbsence;

//     if (typeof requireBiometrics === 'boolean')
//       updateData.securitySettings = { requireBiometrics };

//     if (password)
//       updateData.password = await bcrypt.hash(password, 10);

//     const user = await withTenant( User.findByIdAndUpdate(id, updateData, {
//       new: true, runValidators: true
//     }).select('-password').populate('branches'),
//      req.tenantId
// )
// .lean();

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     // scopeGuard.invalidateUserCache(id);

//     // ── Fire & Forget recalculation ───────────────────────────
//     // ✅ FIX: بدل sequential await per day — جمع كل الـ days وشغلهم بـ Promise.all
//     setImmediate(async () => {
//       try {
//         const today = normalizeDay(new Date());
//         const start = normalizeDay(new Date());
//         start.setMonth(start.getMonth() - 2);

//         // جمع كل الـ days الـ unlocked أولاً
//         const allDays = [];
//         for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
//           allDays.push(normalizeDay(new Date(d)));
//         }

//         // ✅ Payroll locks — parallel
//         const lockChecks = await Promise.all(allDays.map(day => isPayrollLocked(user._id, day)));
//         const unlockedDays = allDays.filter((_, i) => !lockChecks[i]);

//         // ✅ Recalculate — parallel (max 10 concurrent لحماية الـ DB)
//         const CONCURRENCY = 10;
//         for (let i = 0; i < unlockedDays.length; i += CONCURRENCY) {
//           const batch = unlockedDays.slice(i, i + CONCURRENCY);
//           await Promise.all(batch.map(day => recalculateDayForUser(user._id, day)));
//         }

//         console.log(`[UserRecalcDone] user=${user._id} days=${unlockedDays.length}`);
//       } catch (err) {
//         console.error(`[UserRecalcFailed] user=${user._id}`, err.message);
//       }
//     });

//     return res.json({
//       message: 'User updated successfully. Attendance & payroll recalculation started.',
//       user
//     });

//   } catch (err) {
//     console.error('updateUser error:', err);
//     return res.status(500).json({ message: 'Failed to update user' });
//   }
// };


// /* ============================================================
//    DELETE USER
//    ============================================================ */
// exports.deleteUser = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     const existingUser = await User.findById(id).select('branches').lean();
//     if (!existingUser) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
//       return res.status(403).json({ message: 'Cannot delete user outside your scope' });
//     }

//     await withTenant( User.findByIdAndDelete(id),
//      req.tenantId
// );

//     // scopeGuard.invalidateUserCache(id);

//     res.json({ message: 'User deleted' });

//   } catch (err) {
//     console.error('deleteUser error:', err);
//     res.status(500).json({ message: 'Failed to delete user' });
//   }
// };


// /* ============================================================
//    FEEDBACK – ADD
//    ============================================================ */
// exports.addFeedback = async (req, res) => {
//   try {
//     const { id } = req.params;

//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, id))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const { message, isWarning, visibleToEmployee } = req.body;

//     const user = await User.findByIdAndUpdate(
//       id,
//       {
//         $push: {
//           feedback: {
//             message,
//             isWarning: !!isWarning,
//             visibleToEmployee: !!visibleToEmployee,
//             createdAt: new Date()
//           }
//         }
//       },
//       { new: true }
//     );

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({ message: 'Feedback added', feedback: user.feedback });

//   } catch (err) {
//     console.error('addFeedback error:', err);
//     res.status(500).json({ message: 'Failed to add feedback' });
//   }
// };


// /* ============================================================
//    FEEDBACK – GET
//    ============================================================ */
// exports.getUserFeedbacks = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const isAdmin    = req.user.role === 'admin';

//     if (isAdmin) {
//       if (!isValidId(userId)) {
//         return res.status(400).json({ message: 'Invalid userId' });
//       }
//       if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//         return res.status(403).json({ message: 'User outside your scope' });
//       }
//     }

//     const page  = Math.max(Number(req.query.page)  || 1, 1);
//     const limit = Math.min(Number(req.query.limit)  || 5, 20);
//     const skip  = (page - 1) * limit;

//     // ✅ FIX: بدل تجيب كل الـ feedback في memory وتعمل sort/filter/slice
//     // استخدم MongoDB aggregate — الـ DB بتعمل الـ sort + filter + pagination
//     // مهم لو feedback array كبير (موظف قديم عنده 200+ feedback)
//     const matchFilter = { $match: { _id: new mongoose.Types.ObjectId(userId) } };

//     const feedbackFilter = isAdmin
//       ? {}  // admin يشوف كل حاجة
//       : { visibleToEmployee: true };

//     if (req.query.onlyWarnings === 'true') {
//       feedbackFilter.isWarning = true;
//     }

//     const pipeline = [
//       matchFilter,
//       { $project: { feedback: 1 } },
//       { $unwind: '$feedback' },
//       ...(Object.keys(feedbackFilter).length
//         ? [{ $match: { $and: Object.entries(feedbackFilter).map(([k, v]) => ({ [`feedback.${k}`]: v })) } }]
//         : []),
//       { $sort: { 'feedback.createdAt': -1 } },
//       {
//         $facet: {
//           data:  [{ $skip: skip }, { $limit: limit }, { $replaceRoot: { newRoot: '$feedback' } }],
//           total: [{ $count: 'count' }]
//         }
//       }
//     ];

//     const [result] = await User.aggregate(pipeline);

//     if (!result) return res.status(404).json({ message: 'User not found' });

//     const total = result.total?.[0]?.count || 0;

//     res.json({
//       data: result.data,
//       pagination: { page, limit, total, pages: Math.ceil(total / limit) }
//     });

//   } catch (err) {
//     console.error('getUserFeedbacks error:', err);
//     res.status(500).json({ message: 'Failed to load feedback' });
//   }
// };


// /* ============================================================
//    FEEDBACK – UPDATE
//    ============================================================ */
// exports.updateFeedback = async (req, res) => {
//   try {
//     const { userId, feedbackId } = req.params;

//     if (!isValidId(userId) || !isValidId(feedbackId)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const { message, isWarning, visibleToEmployee } = req.body;

//     const user = await User.findOneAndUpdate(
//       { _id: userId, 'feedback._id': feedbackId },
//       {
//         $set: {
//           'feedback.$.message':           message,
//           'feedback.$.isWarning':         isWarning,
//           'feedback.$.visibleToEmployee': visibleToEmployee,
//           'feedback.$.updatedAt':         new Date()
//         }
//       },
//       { new: true }
//     );

//     if (!user) return res.status(404).json({ message: 'Feedback not found' });

//     res.json({ message: 'Feedback updated' });

//   } catch (err) {
//     console.error('updateFeedback error:', err);
//     res.status(500).json({ message: 'Failed to update feedback' });
//   }
// };


// /* ============================================================
//    FEEDBACK – DELETE
//    ============================================================ */
// exports.deleteFeedback = async (req, res) => {
//   try {
//     const { userId, feedbackId } = req.params;

//     if (!isValidId(userId) || !isValidId(feedbackId)) {
//       return res.sendStatus(400);
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     const user = await User.findByIdAndUpdate(
//       userId,
//       { $pull: { feedback: { _id: feedbackId } } },
//       { new: true }
//     );

//     if (!user) return res.sendStatus(404);

//     res.json({ message: 'Feedback deleted' });

//   } catch (err) {
//     console.error('deleteFeedback error:', err);
//     res.sendStatus(500);
//   }
// };


// /* ============================================================
//    MONTHLY REPORT
//    ============================================================ */
// exports.getMonthlyReport = async (req, res) => {
//   try {
//     const { userId, year, month } = req.params;

//     if (!isValidId(userId)) {
//       return res.status(400).json({ message: 'Invalid userId' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const y      = Number(year);
//     const m      = Number(month);
//     const result = await calcPayrollForUser(userId, y, m);

//     res.json({
//       period:              result.period,
//       expectedWorkingDays: result.expectedWorkingDays,
//       actualWorkingDays:   result.expectedWorkingDays - result.details.absencesFromAttendance,
//       holidays:            0,
//       absences:            result.payrollUnpaidDays,
//       actualWorkingHours:  result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)),
//       attendance: {
//         workingDays:            result.expectedWorkingDays - result.details.absencesFromAttendance,
//         totalLateMinutes:       result.details.totalLateMinutes,
//         totalEarlyLeaveMinutes: result.details.totalEarlyMinutes,
//         lateHours:              Math.round((result.details.totalLateMinutes / 60) * 100) / 100,
//         earlyLeaveHours:        Math.round((result.details.totalEarlyMinutes / 60) * 100) / 100
//       },
//       salary: {
//         baseSalary:   result.baseSalary,
//         dailySalary:  result.dailySalary,
//         hourlySalary: result.hourlySalary
//       },
//       deductions: {
//         absence: result.absenceDeduction,
//         late:    result.lateDeduction,
//         early:   result.earlyDeduction,
//         total:   result.totalDeductions
//       },
//       netSalary: result.netSalary,
//       records:   []
//     });

//   } catch (err) {
//     console.error('getMonthlyReport error:', err);
//     res.status(500).json({ message: 'Failed to generate report' });
//   }
// };


// /* ============================================================
//    REGISTER USER (public)
//    ============================================================ */
// exports.registerUser = async (req, res) => {
//   try {
//     const { name, email, password, role, branches } = req.body;

//     if (!name || !email || !password) {
//       return res.status(400).json({ message: 'Name, email, and password are required' });
//     }

//     const existingUser = await User.findOne({ email }).lean();
//     if (existingUser) {
//       return res.status(400).json({ message: 'User already exists' });
//     }

//     const user = await User.create({
//       name, email, password,
//       role:     role     || 'staff',
//       branches: branches || []
//     });

//     res.json({
//       message: 'User registered',
//       user: { _id: user._id, name: user.name, email: user.email, role: user.role, branches: user.branches }
//     });

//   } catch (err) {
//     console.error('registerUser error:', err);
//     res.status(500).json({ message: 'Failed to register' });
//   }
// };


// /* ============================================================
//    ADD USER
//    ============================================================ */
// exports.addUser = async (req, res) => {
//   try {
//     const {
//       name, email, role, branches, departments, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
//       allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
//     } = req.body;

//     const existingUser = await User.findOne({ email }).lean();
//     if (existingUser) {
//       return res.status(400).json({ success: false, message: 'Email already in use' });
//     }

//     const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     const now = new Date();

//     const user = new User({
//       name, email, role, branches,
//       departments: departments || [],
//       phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime,
//       absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
//       allowRemoteAbsence,
//       allowedTransitMinutes: Number(allowedTransitMinutes) || 0,
//       activationToken,
//       isActive: false,
//       employmentStartDate: now,  
//       employmentHistory: [{ startDate: new Date(), endDate: null, status: 'active' }],
//       currentEmploymentStatus: 'active'
//     });

//     if (typeof requireBiometrics === 'boolean') {
//       user.securitySettings              = user.securitySettings || {};
//       user.securitySettings.requireBiometrics = requireBiometrics;
//     }

//     // ✅ Save أولاً لأن UserLeaveYear محتاج user._id
//     await user.save();

//     // ✅ leaveSettings — بعد save مباشرة (محتاج user._id)
//     const year          = new Date().getFullYear();
//     const leaveSettings = await getEffectiveLeaveSettings({
//       userId:   user._id,
//       role:     user.role,
//       branchId: user.branches?.[0] || null,
//       date:     new Date()
//     });

//     // ✅ UserLeaveYear + sendAlert — parallel
//     await Promise.all([
//       UserLeaveYear.create({
//         user: user._id,
//         year,
//         annual: { total: leaveSettings.annualDays, usedPaid: 0 },
//         sick:   { total: leaveSettings.sickDays,   usedPaid: 0 },
//         unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
//         effectiveFrom: new Date(year, 0, 1),
//         policySnapshot: {
//           scope:          leaveSettings._scope,
//           scopeId:        leaveSettings._scopeId,
//           annualDays:     leaveSettings.annualDays,
//           sickDays:       leaveSettings.sickDays,
//           accrualPerYear: leaveSettings.accrualPerYear,
//           carryoverLimit: leaveSettings.carryoverLimit,
//           unpaidAllowed:  leaveSettings.unpaidAllowed,
//           effectiveDate:  new Date(),
//           source:         'UserCreation'
//         },
//         generatedFrom: 'system'
//       }),

//       sendAlert(
//         email,
//         'Activate Your WorkGuard Account',
//         `Hello ${name},\n\nPlease activate your account:\n${process.env.FRONTEND_URL}/activate/${activationToken}\n\nValid for 24 hours.`
//       )
//     ]);

//     res.status(201).json({
//       success: true,
//       message: 'Employee created successfully and activation email sent',
//       data:    user
//     });

//   } catch (err) {
//     console.error('addUser error:', err);
//     res.status(500).json({ success: false, message: 'Failed to create employee' });
//   }
// };


// /* ============================================================
//    RESEND ACTIVATION
//    ============================================================ */
// exports.resendActivation = async (req, res) => {
//   try {
//     const { userId } = req.body;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     const user = await User.findById(userId);
//     if (!user)         return res.status(404).json({ message: 'User not found' });
//     if (user.isActive) return res.status(400).json({ message: 'User already active' });

//     const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     // ✅ FIX: findByIdAndUpdate بدل user.save() — أسرع + مش محتاج Mongoose validators هنا
//     await User.updateOne({ _id: userId }, { $set: { activationToken } });

//     const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;

//     // ✅ FIX: sendAlert fire-and-forget — الـ response ترجع فوراً ومش محتاج تستنى الـ email
//     sendAlert(
//       user.email,
//       'Activate Your WorkGuard Account',
//       `Hello ${user.name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 24 hours.`
//     ).catch(err => console.error('[resendActivation] email failed:', err.message));

//     res.json({ message: 'Activation email resent' });

//   } catch (err) {
//     console.error('resendActivation error:', err);
//     res.status(500).json({ message: 'Failed to resend activation email' });
//   }
// };


// /* ============================================================
//    ACTIVATE ACCOUNT
//    ============================================================ */
// exports.activateAccount = async (req, res) => {
//   try {
//     const { token, password } = req.body;

//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const user    = await User.findOne({ email: decoded.email, activationToken: token });

//     if (!user)         return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
//     if (user.isActive) return res.status(400).json({ success: false, message: 'Account already activated' });

//     user.password        = password;
//     user.activationToken = null;
//     user.isActive        = true;
//     await user.save();

//     res.json({ success: true, message: 'Account activated successfully, you can now log in.' });

//   } catch (err) {
//     if (err.name === 'TokenExpiredError') {
//       return res.status(400).json({ success: false, message: 'Activation link expired' });
//     }
//     console.error('activateAccount error:', err);
//     res.status(500).json({ success: false, message: 'Failed to activate account' });
//   }
// };


// /* ============================================================
//    VALIDATE TOKEN
//    ============================================================ */
// exports.validateToken = async (req, res) => {
//   try {
//     const { token }   = req.body;
//     const decoded     = jwt.verify(token, process.env.JWT_SECRET);
//     const user        = await User.findOne({ email: decoded.email, activationToken: token }).lean();

//     if (!user) return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });

//     res.json({ success: true, message: 'Token is valid' });

//   } catch (err) {
//     if (err.name === 'TokenExpiredError') {
//       return res.status(400).json({ success: false, message: 'Activation link expired' });
//     }
//     res.status(500).json({ success: false, message: 'Failed to validate token' });
//   }
// };


// /* ============================================================
//    TOGGLE BIOMETRICS REQUIREMENT
//    ============================================================ */
// exports.toggleUserBiometricsRequirement = async (req, res) => {
//   try {
//     const { id: userId }        = req.params;
//     const { requireBiometrics } = req.body;

//     if (typeof requireBiometrics !== 'boolean') {
//       return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
//     }

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     // ✅ FIX: findByIdAndUpdate بدل findById + user.save() — 1 DB roundtrip بدل 2
//     const user = await User.findByIdAndUpdate(
//       userId,
//       { $set: { 'securitySettings.requireBiometrics': requireBiometrics } },
//       { new: true, runValidators: false }
//     ).select('_id').lean();

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({
//       message:          requireBiometrics ? 'Biometrics requirement enabled' : 'Biometrics requirement disabled',
//       userId:           user._id,
//       requireBiometrics
//     });

//   } catch (err) {
//     console.error('toggleUserBiometricsRequirement error:', err);
//     res.status(500).json({ message: 'Failed to update biometrics settings' });
//   }
// };


// /* ============================================================
//    RESET BIOMETRICS
//    ============================================================ */
// exports.resetUserBiometrics = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     if (!isValidId(userId)) return res.sendStatus(400);

//     if (!(await scopeGuard.canAccessUser(req.user, userId))) {
//       return res.sendStatus(404);
//     }

//     // ✅ FIX: findByIdAndUpdate + Log.create بـ Promise.all — 2 parallel بدل 3 sequential roundtrips
//     const [user] = await Promise.all([
//       User.findByIdAndUpdate(
//         userId,
//         { $set: {
//             biometricsTemplate:      null,
//             biometricsEnabled:       false,
//             biometricsRegisteredAt:  null
//         }},
//         { new: false }  // لو مش موجود بيرجع null
//       ).select('_id').lean(),

//       Log.create({
//         userId:   req.user._id,
//         action:   'biometricsRegistration',
//         status:   'success',
//         reason:   `Reset biometrics for user ${userId}`,
//         metadata: { targetUserId: userId, reset: true }
//       }).catch(() => {})
//     ]);

//     if (!user) return res.status(404).json({ message: 'User not found' });

//     res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });

//   } catch (err) {
//     console.error('resetUserBiometrics error:', err);
//     res.status(500).json({ message: 'Failed to reset biometrics' });
//   }
// };


// /* ============================================================
//    MY ATTENDANCE SUMMARY  (employee – own data only)
//    ============================================================ */
// exports.getMyAttendanceSummary = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     let { page = 1, limit = 10, year, month } = req.query;

//     page  = Number(page)  || 1;
//     limit = Number(limit) || 10;
//     const skip = (page - 1) * limit;

//     const query = { user: userId };

//     if (year && month) {
//       const y    = Number(year);
//       const m    = Number(month) - 1;
//       query.date = {
//         $gte: new Date(y, m, 1, 0, 0, 0, 0),
//         $lte: new Date(y, m + 1, 0, 23, 59, 59, 999)
//       };
//     }

//     const [rows, total] = await Promise.all([
//       DailyAttendanceSummary.find(query).sort({ date: -1 }).skip(skip).limit(limit).lean(),
//       DailyAttendanceSummary.countDocuments(query)
//     ]);

//     res.json({ data: rows, page, pages: Math.ceil(total / limit), total });

//   } catch (err) {
//     console.error('getMyAttendanceSummary error:', err);
//     res.status(500).json({ message: 'Failed to fetch attendance summary' });
//   }
// };


// /* ============================================================
//    WEEKLY ATTENDANCE  (employee – own data only)
//    ============================================================ */
// exports.getUserWeeklyAttendance = async (req, res) => {
//   try {
//     const userId                = req.user._id;
//     const { year, month, week } = req.query;

//     if (!year || !month || !week) {
//       return res.status(400).json({ message: 'year, month and week are required' });
//     }

//     const user = await User.findById(userId).lean();
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     let range;
//     try {
//       range = getWeekRange(+year, +month, +week);
//     } catch (err) {
//       return res.status(400).json({ message: err.message });
//     }

//     const today     = new Date(); today.setHours(0, 0, 0, 0);
//     const startDate = new Date(range.start);
//     const endDate   = new Date(range.end > today ? today : range.end);

//     if (startDate > today) {
//       return res.json({
//         period: { year, month, week, from: startDate, to: startDate },
//         days:   []
//       });
//     }

//     const employmentPeriods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
//       ? user.employmentHistory.map(p => ({
//           start: new Date(p.startDate),
//           end:   p.endDate ? new Date(p.endDate) : null
//         }))
//       : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

//     const isInsideEmployment = (date) =>
//       employmentPeriods.some(p => date >= p.start && (!p.end || date <= p.end));

//     // ── Build day list + summaries ─────────────────────────
//     const summaries = await DailyAttendanceSummary.find({
//       user: userId,
//       date: { $gte: startDate, $lte: endDate }
//     }).lean();

//     const summaryMap = new Map(summaries.map(s => [
//       s.date.toISOString().slice(0, 10), s
//     ]));

//     // ✅ FIX: بدل await recalculateDayForUser داخل for loop
//     // جمع الـ days المحتاجة recalc وشغلهم بـ Promise.all
//     const allDays = [];
//     for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
//       const day = new Date(d); day.setHours(0, 0, 0, 0);
//       if (isInsideEmployment(day)) allDays.push(day);
//     }

//     const missingDays = allDays.filter(day => !summaryMap.has(day.toISOString().slice(0, 10)));

//     // Recalculate missing days in parallel
//     const recalcResults = await Promise.all(
//       missingDays.map(day => recalculateDayForUser(userId, day))
//     );

//     // Merge recalc results into map
//     missingDays.forEach((day, i) => {
//       if (recalcResults[i]) {
//         summaryMap.set(day.toISOString().slice(0, 10), recalcResults[i]);
//       }
//     });

//     const days = allDays
//       .map(day => {
//         const summary = summaryMap.get(day.toISOString().slice(0, 10));
//         if (!summary) return null;
//         const { adminNote, allInvalid, ...rest } = summary;
//         return rest;
//       })
//       .filter(Boolean)
//       .sort((a, b) => new Date(b.date) - new Date(a.date));

//     res.json({
//       period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
//       days
//     });

//   } catch (err) {
//     console.error('getUserWeeklyAttendance error:', err);
//     res.status(500).json({ message: 'Failed to load weekly attendance' });
//   }
// };


// /* ============================================================
//    UPDATE EMPLOYMENT STATUS
//    ============================================================ */
// exports.updateEmploymentStatus = async (req, res) => {
//   try {
//     const { id }             = req.params;
//     const { status, reason } = req.body;

//     if (!isValidId(id)) {
//       return res.status(400).json({ message: 'Invalid id' });
//     }

//     if (!(await scopeGuard.canAccessUser(req.user, id))) {
//       return res.status(403).json({ message: 'User outside your scope' });
//     }

//     const allowedStatuses = ['active', 'resigned', 'terminated', 'suspended'];
//     if (!allowedStatuses.includes(status)) {
//       return res.status(400).json({ message: 'Invalid employment status' });
//     }

//     const user = await User.findById(id);
//     if (!user) return res.status(404).json({ message: 'User not found' });

//     const lastEmployment = user.employmentHistory?.at(-1);
//     if (lastEmployment?.status === status) {
//       return res.status(400).json({ message: `Employee is already ${status}` });
//     }

//     const now = new Date();
//     if (lastEmployment && !lastEmployment.endDate) {
//       lastEmployment.endDate = now;
//     }

//     user.employmentHistory.push({ status, startDate: now, endDate: null, reason: reason || null });
//     user.currentEmploymentStatus = status;

//     await user.save();

//     // scopeGuard.invalidateUserCache(id);

//     res.json({ message: 'Employment status updated', user });

//   } catch (err) {
//     console.error('updateEmploymentStatus error:', err);
//     res.status(500).json({ message: 'Server error' });
//   }
// };





//=========================================================================================================================================================------------------------------------------
/* ============================================================
   controllers/userController.js
   ✅ Multi-tenant SaaS — tenantId في كل query بدون استثناء
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const mongoose  = require('mongoose');
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const Branch = require('../models/Branch');
const Attendance             = require('../models/Attendance');
const User                   = require('../models/User');
const Feedback = require('../models/Feedback');

const Log                    = require('../models/Log');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const UserLeaveYear          = require('../models/UserLeaveYear');
const Tenant = require('../models/Tenant');
const PayrollRun = require('../models/PayrollRun');

const SubscriptionService = require('../services/subscription/SubscriptionService');
const {
  buildSubscriptionWarning,
} = require('../helpers/subscriptionWarning.helper');

const SubscriptionChargeService = require('../services/subscription/SubscriptionChargeService');


const { sendAlert }                                       = require('../config/nodemailer');
const calcPayrollForUser                                  = require('../helpers/calcPayrollForUser');
const getWeekRange                                        = require('../helpers/getWeekRange');
const recalculateDayForUser                               = require('../helpers/recalculateDayForUser');
const { getEffectiveAttendancePolicy, clearPolicyCache }  = require('../helpers/getEffectiveAttendancePolicy');
const getEffectiveLeaveSettings                           = require('../helpers/getEffectiveLeaveSettings');


 const { normalizeDay, resolveTimezone ,isValidTimezone, localDateStringToUTC  } = require('../helpers/normalizeDay');

const { buildActivationEmail } = require('../helpers/emails/activationEmail');


const isPayrollLocked                                     = require('../helpers/isPayrollLocked');
const scopeGuard                                          = require('../security/scopeGuard');

const {buildFrontendUrl}=require('../helpers/urlBuilder');
// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
const isValidId   = (id) => mongoose.Types.ObjectId.isValid(id);
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');


/* ============================================================
   GET ALL USERS
   ============================================================ */
exports.getAllUsers = async (req, res) => {
  try {
    
    // let { page = 1, limit = 10, name, branch, status, department } = req.query;
    // page  = parseInt(page);
    // limit = parseInt(limit);
    // const skip = (page - 1) * limit;
let {
  page = 1,
  limit = 10,
  name,
  branch,
  status,
  department,
  autoCorrectPage,
} = req.query;

page = Math.max(1, parseInt(page) || 1);
limit = Math.max(1, parseInt(limit) || 10);
    // ✅ scopeFilter أول — tenantId آخر عشان مايتـoverwriteش أبداً
    const query         = { ...req.scopeFilter, tenantId: req.tenantId };
    const andConditions = [];

    if (status && status !== 'all') {
      switch (status) {
        case 'active':    query.currentEmploymentStatus = 'active'; break;
        case 'resigned':
        case 'terminated':
        case 'suspended': query.currentEmploymentStatus = status; break;
        case 'former':    query.currentEmploymentStatus = { $in: ['resigned','terminated','suspended'] }; break;
        case 'pending':   query.isActive = false; break;
      }
    }

    if (branch)     query.branches    = branch;
    if (department) query.departments = department;

    if (name) {
      name.trim().replace(/\s+/g,' ').split(' ').filter(Boolean).forEach(word =>
        andConditions.push({ name: { $regex: escapeRegex(word), $options: 'i' } })
      );
    }
    if (andConditions.length) query.$and = andConditions;

    // const [users, totalUsers] = await Promise.all([
    //   User.find(query)
    //     .select('-password')
    //     .populate('branches', 'name timezone')
    //     .populate('departments', 'name')
    //     .sort({ createdAt: -1 })
    //     .skip(skip).limit(limit)
    //     .lean(),
    //   User.countDocuments(query),
    // ]);

    const totalUsers = await User.countDocuments(query);

const totalPages = Math.max(1, Math.ceil(totalUsers / limit));

const shouldAutoCorrect = autoCorrectPage === 'true';

const currentPage = shouldAutoCorrect
  ? Math.min(page, totalPages)
  : page;
// const currentPage =
//   autoCorrectPage === 'true'
//     ? Math.min(page, totalPages)
//     : page;

const skip = (currentPage - 1) * limit;

const users = await User.find(query)
  .select('-password')
  .populate('branches', 'name timezone')
  .populate('departments', 'name')
  .sort({ createdAt: -1 })
  .skip(skip)
  .limit(limit)
  .lean();

  res.json({
  totalUsers,
  totalPages,
  currentPage,
  users,
});
    // res.json({ totalUsers, totalPages: Math.ceil(totalUsers / limit), currentPage: page, users });

  } catch (err) {
    console.error('getAllUsers error:', err);
    res.status(500).json({ message: 'Failed to fetch users' });
  }
};


/* ============================================================
   GET USER BY ID
   ============================================================ */
exports.getUserById = async (req, res) => {
  try {
    const requestedId = req.params.id === 'me' ? req.user._id : req.params.id;

    if (req.params.id !== 'me' && !isValidId(req.params.id))
      return res.status(400).json({ message: 'Invalid id' });

    const user = await User.findOne({ _id: requestedId, tenantId: req.tenantId })
      .select('-password')
      .populate('branches')
      .populate('departments', 'name _id')
      .populate('adminScope.branches', 'name')  // ✅ ده اللي بيخلي الفروع تظهر بالاسم
.populate({
  path: 'employmentHistory.changedBy',
  select: 'name email',
})
      .lean();

    if (!user) return res.sendStatus(404);

    if (!(await scopeGuard.canAccessUser(req.user, user._id)))
      return res.sendStatus(404);

    // res.json({ user });
  // ✅ نفس منطق shiftTZ في recalculateDayForUser — مصدر حقيقة واحد
    // لو الموظف multi-branch، نفس الـ fallback لتوقيت التانينت (effectiveBranchDoc = null)
    const isMultiBranch = Array.isArray(user.branches) && user.branches.length > 1;
    const effectiveBranch = isMultiBranch ? null : (user.branches?.[0] || null);

    const tenant = await Tenant.findById(req.tenantId).select('timezone').lean();
    const effectiveWorkTimezone = user.workTimezone || resolveTimezone(effectiveBranch, tenant);

    res.json({ user: { ...user, effectiveWorkTimezone } });
    
  } catch (err) {
    console.error('getUserById error:', err);
    res.sendStatus(500);
  }
};


/* ============================================================
   SEARCH / LOOKUP USERS
   ============================================================ */
exports.searchUsers = async (req, res) => {
  try {
    const { q = '', branch,department, includeInactive = 'false',  } = req.query;
    const safe = escapeRegex(q.trim());

    // ✅ scopeFilter أول — tenantId آخر دايماً
    const query = {
      ...(req.scopeFilter || {}),
      tenantId: req.tenantId,
      ...(includeInactive !== 'true' && {
  currentEmploymentStatus: 'active',
}),

      // currentEmploymentStatus: 'active',
      $or: [
        { name:  { $regex: safe, $options: 'i' } },
        { email: { $regex: safe, $options: 'i' } },
      ],
    };

    if (branch) query.branches = branch;

    const users = await User.find(query)
      .select('_id name email branches departments  workTimezone currentEmploymentStatus')
      .limit(20)
      .lean();

   const data = users.map(({ departments, ...user }) => ({
  ...user,
  isAssignedToDepartment: department
    ? departments.some(d => String(d) === String(department))
    : false,
}));


res.json({ data });
    // res.json({ data: users });

  } catch (err) {
    console.error('searchUsers error:', err);
    res.status(500).json({ message: 'Failed to search users' });
  }
};

exports.lookupUsers = exports.searchUsers;


/* ============================================================
   ADD USER
   ============================================================ */
exports.addUser = async (req, res) => {
  const session = await mongoose.startSession();

  try {
        session.startTransaction();


    const {
      name, email, role, branches, adminScope ,departments, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime, workTimezone,
      absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
      allowRemoteAbsence, allowedTransitMinutes, requireBiometrics,
      isNightShift,
       isFullyRemote, 
  workforceParticipation , employmentStartDate: employmentStartDateInput,
  originalEmploymentStartDate: originalEmploymentStartDateInput,
    } = req.body;

      //✅ validation
      if (workforceParticipation && !['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
  await session.abortTransaction();
  return res.status(400).json({ message: 'Invalid workforceParticipation value' });
}

if (workforceParticipation === 'VIEW_CONTROL' && !scopeGuard.isGlobalAdmin(req.user)) {
  await session.abortTransaction();
  return res.status(403).json({ message: 'Only Global Admin can create View & Control accounts' });
}

if (workforceParticipation === 'VIEW_CONTROL' && role !== 'admin') {
  await session.abortTransaction();
  return res.status(400).json({ message: 'View & Control status is only applicable to admin accounts' });
}

if (isFullyRemote !== undefined && typeof isFullyRemote !== 'boolean') {
  await session.abortTransaction();
  return res.status(400).json({ message: 'Invalid isFullyRemote value' });
}

if (isFullyRemote === true && !scopeGuard.isGlobalAdmin(req.user)) {
  await session.abortTransaction();
  return res.status(403).json({ message: 'Only Global Admin can set an employee as fully remote' });
}

     if (workTimezone && !isValidTimezone(workTimezone)){await session.abortTransaction();
  return res.status(400).json({ message: 'Invalid workTimezone' });
     }

    const existingUser = await User.findOne({
      email:    email.toLowerCase().trim(),
      tenantId: req.tenantId,
    }).session(session).lean();

    if (existingUser){
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: 'Email already in use within this company' });
    }

/* ==========================================
   Validate Subscription Limits
========================================== */

const decisions = {};

const employeeDecision =
  await SubscriptionService.validateResourceLimit(
    req.tenantId,
    'employees',
    session
  );

if (!employeeDecision.allowed) {

  await session.abortTransaction();

  return res.status(403).json({
    success: false,
    message: employeeDecision.message,
    code: employeeDecision.reason,
  });

}

if (employeeDecision.overage) {
  decisions.employees = employeeDecision;
}

if (role === 'admin') {

  const adminDecision =
    await SubscriptionService.validateResourceLimit(
      req.tenantId,
      'admins',
      session
    );

  if (!adminDecision.allowed) {

    await session.abortTransaction();

    return res.status(403).json({
      success: false,
      message: adminDecision.message,
      code: adminDecision.reason,
    });

  }

  if (adminDecision.overage) {
    decisions.admins = adminDecision;
  }

}




    const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    const now             = new Date();

    // ✅ تاريخ بداية العمل — لو الأدمن حدده صراحة، بنستخدمه؛ وإلا النهارده
// ✅ effective timezone — نفس سلسلة resolveTimezone المستخدمة بالظبط في
// recalculateDayForUser.js و calcPayrollForUser.js:
// user.workTimezone → Branch.timezone (لو فرع واحد) → Tenant.timezone
let effectiveTZ = workTimezone;
if (!effectiveTZ || !isValidTimezone(effectiveTZ)) {
  const isSingleBranchForTZ = Array.isArray(branches) && branches.length === 1;
  const branchDocForTZ = isSingleBranchForTZ
    ? await Branch.findOne({ _id: branches[0], tenantId: req.tenantId }).select('timezone').session(session).lean()
    : null;
  const tenantDocForTZ = await Tenant.findById(req.tenantId).select('timezone').session(session).lean();
  effectiveTZ = resolveTimezone(branchDocForTZ, tenantDocForTZ);
}

let employmentStartDate = now;
if (employmentStartDateInput) {
  const parsed = localDateStringToUTC(employmentStartDateInput, effectiveTZ);
  if (!parsed || isNaN(parsed.getTime())) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'Invalid employmentStartDate' });
  }
  employmentStartDate = parsed;
}


// ✅ Original Employment Date — للشركات القديمة اللي بتهاجر لـ WorkGuard
// لو مش متحدد → يتساوى مع employmentStartDate (موظف عادي، سلوك زي ما هو تمامًا)
let originalEmploymentStartDate = employmentStartDate;
if (originalEmploymentStartDateInput) {
  const parsedOriginal = localDateStringToUTC(originalEmploymentStartDateInput, effectiveTZ);
  if (!parsedOriginal || isNaN(parsedOriginal.getTime())) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'Invalid originalEmploymentStartDate' });
  }
  if (parsedOriginal.getTime() > employmentStartDate.getTime()) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'originalEmploymentStartDate cannot be after employmentStartDate (WorkGuard start date)' });
  }
  originalEmploymentStartDate = parsedOriginal;
}

    const user = new User({
      tenantId: req.tenantId,
      name, email, role, branches,
      workTimezone: workTimezone || null,

      departments:             departments || [],
      phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
      allowRemoteAbsence,
       isFullyRemote: isFullyRemote === true, 
      isNightShift,
      allowedTransitMinutes:   Number(allowedTransitMinutes) || 0,
      activationToken,
      isActive:                false,
      employmentStartDate:     employmentStartDate,
      originalEmploymentStartDate: originalEmploymentStartDate,
employmentHistory:       [{ startDate: employmentStartDate, endDate: null, status: 'active', startTimezoneSnapshot: effectiveTZ }],
      currentEmploymentStatus: 'active',
      workforceParticipation: workforceParticipation || 'INCLUDED',
    });

    if (typeof requireBiometrics === 'boolean') {
      user.securitySettings                   = user.securitySettings || {};
      user.securitySettings.requireBiometrics = requireBiometrics;
    }



if (role === 'admin') {

  // ✅ validation
  if (!adminScope?.type) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'adminScope type required' });
  }

  if (!['GLOBAL', 'BRANCH'].includes(adminScope.type)) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'Invalid adminScope type' });
}


  if (
    adminScope.type === 'BRANCH' &&
    (!adminScope.branches || adminScope.branches.length === 0)
  ) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'Branches required for branch admin' });
  }
if (adminScope.type === 'BRANCH') {
 const validBranches = await Branch.countDocuments({
  _id: { $in: adminScope.branches },
  tenantId: req.tenantId
}).session(session);

 

  if (validBranches !== adminScope.branches.length) {
    await session.abortTransaction();
    return res.status(400).json({ message: 'Invalid branches' });
  }
}
  // ✅ assign
  user.adminScope = {
    type: adminScope.type,
    branches: adminScope.type === 'BRANCH' ? adminScope.branches : []
  };

} else {
  user.adminScope = {
    type: null,
    branches: []
  };
}



    /* ==========================================
   Require Overage Confirmation
========================================== */

// if (req.subscriptionOverage) {

//   const warnings = Object.values(
//     req.subscriptionOverage
//   ).map(buildSubscriptionWarning);

//   if (req.body.confirmOverage !== true) {
// await session.abortTransaction();
//     return res.status(409).json({

//       success: false,

//       requiresConfirmation: true,

//       warnings,

//     });

//   }
if (Object.keys(decisions).length > 0) {

  const warnings =
    Object.values(decisions).map(buildSubscriptionWarning);

  if (req.body.confirmOverage !== true) {

    await session.abortTransaction();

    return res.status(409).json({

      success: false,

      requiresConfirmation: true,

      warnings,

    });

  }


}

await user.save({
  session,
});
/* ==========================================
   Create Pending Subscription Charges
========================================== */
let subscription = null;
if (Object.keys(decisions).length > 0) {

   subscription =
    await SubscriptionService.getCurrentSubscription(
      req.tenantId,
       session
    );

  for (const [resource, decision] of Object.entries(decisions)) {

    await SubscriptionChargeService.createOverageCharge({

      tenantId: req.tenantId,

      subscriptionId: subscription._id,

      resource,

      unitPrice: decision.unitPrice,

      quantity: decision.extraUnits || 1,

      currency: decision.currency,

      eventKey:
`${resource}:create:${user.employmentHistory[0]._id.toString()}`,

      metadata: {
        userId: user._id,
        userName: user.name,
      },
session,
    });

  }

}

    const year          = now.getFullYear();
    const tenantTz = req.tenantTimezone;

let tz = tenantTz;

const isSingleBranch = user.branches?.length === 1;

if (isSingleBranch) {
  const branch = await Branch.findById(user.branches[0]).select('timezone').session(session).lean();
  tz = resolveTimezone(branch, req.tenant);
}

// if (user.branches?.[0]) {
//   const branch = await Branch.findById(user.branches[0]).select('timezone').lean();
//   tz = branch?.timezone || tenantTz;
// }

const branchId =
  user.branches?.length === 1 ? user.branches[0] : null;


  if (user.workforceParticipation !== 'VIEW_CONTROL') {

    const leaveSettings = await getEffectiveLeaveSettings({
      tenantId: req.tenantId,
      userId:   user._id,
      role:     user.role,
      //branchId: user.branches?.[0] || null,
      branchId:branchId,
      date:     now,
      timezone: tz  ,
    });


 

  //  const tz = req.tenantTimezone;

await UserLeaveYear.create(
  [{
    tenantId: req.tenantId,
    user: user._id,
    year,
    annual: { total: leaveSettings.annualDays, usedPaid: 0 },
    sick: { total: leaveSettings.sickDays, usedPaid: 0 },
    unpaid: { absentDays: 0, unpaidLeaveDays: 0 },

    effectiveFrom: normalizeDay(new Date(year, 0, 1), tz),

    policySnapshot: {
      scope: leaveSettings._scope,
      scopeId: leaveSettings._scopeId,
      annualDays: leaveSettings.annualDays,
      sickDays: leaveSettings.sickDays,
      accrualPerYear: leaveSettings.accrualPerYear,
      carryoverLimit: leaveSettings.carryoverLimit,
      unpaidAllowed: leaveSettings.unpaidAllowed,
      effectiveDate: now,
      source: 'UserCreation',
    },
    generatedFrom: 'system',
  }],
  { session }
)
};
     const tenant = await Tenant.findById(req.tenantId).session(session);

const activationUrl = buildFrontendUrl(
  tenant,
  `/activate/${activationToken}`
);
  

  await Log.create(
  [{
    tenantId: req.tenantId,
    userId: req.user._id,
    action: 'createUser',
    status: 'success',
    reason: `Created employee ${name}`,
    metadata: {
      targetUserId: user._id,
      email,
    },
  }],
  { session }
);

      // const subscriptionWarnings = req.subscriptionOverage
      // ? Object.values(req.subscriptionOverage)
      // : [];
// const subscriptionWarnings =
//   req.subscriptionOverage
//     ? Object.values(req.subscriptionOverage).map(
//         buildSubscriptionWarning
//       )
//     : [];

await session.commitTransaction();
let emailSent = true;
try {

  const { subject, html } = buildActivationEmail({
    name,
    activationUrl,
    companyName: tenant?.name,
    validDays: 7,
  });

  await sendAlert(email, subject, html, true);

} catch (err) {
emailSent = false;
  console.error('Activation email failed:', err);

}

// await session.commitTransaction();
// let emailSent = true;
// try {

//   await sendAlert(
//     email,
//     'Activate Your WorkGuard Account',
//     `Hello ${name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 7 days.`
//   );

// } catch (err) {
// emailSent = false;
//   console.error('Activation email failed:', err);

// }
  return  res.status(201).json({
      success: true,
      message: emailSent
    ? 'Employee created successfully and activation email sent.'
    : 'Employee created successfully. Activation email could not be sent.',
      data:    user,
      //  ...(subscriptionWarnings.length ? { subscriptionWarnings } : {}),
    });

  } catch (err) {
    console.error('addUser error:', err);
    if(session.inTransaction()){

      await session.abortTransaction();

   }
   
   return res.status(500).json({ success: false, message: 'Failed to create employee' });
  }finally{

if (session) {
  await session.endSession();
}
}
};


/* ============================================================
   UPDATE USER
   ============================================================ */

exports.updateUser = async (req, res) => {
    const session = await mongoose.startSession();

  try {
     session.startTransaction();

    const { id } = req.params;

    if (!isValidId(id)){
        await session.abortTransaction();

      return res.status(400).json({ message: 'Invalid id' });
    }

//    const existingUser = await User.findOne({
//   _id: id,
//   tenantId: req.tenantId
// }).session(session).select('branches role email workforceParticipation employmentStartDate workTimezone').lean();
const existingUser = await User.findOne({
  _id: id,
  tenantId: req.tenantId
}).session(session).select('branches role email workforceParticipation employmentStartDate workTimezone employmentHistory isFullyRemote').lean();

    if (!existingUser){
        await session.abortTransaction();

      return res.status(404).json({ message: 'User not found' });
    }

    if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))){
        await session.abortTransaction();

      return res.status(403).json({ message: 'Cannot modify user outside your scope' });}

    const {
      name, email, branches, workTimezone, role, password,
      departments, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      allowRemoteAbsence, allowedTransitMinutes,
      requireBiometrics, isFullyRemote, isNightShift,  adminScope
,
  workforceParticipation,
  originalEmploymentStartDate: originalEmploymentStartDateInput,
      
      // currentEmploymentStatus,
      // employmentEndReason,
    } = req.body;


    // ✅ فحص حد الأدمن — فقط لو دي ترقية فعلية (staff → admin)
    // مش لو المستخدم أدمن بالفعل (تحديث بيانات أدمن موجود مالوش تأثير على العدد)
    // let adminUpgradeWarning = null;
    let adminDecision = null;
    if (role === 'admin' && existingUser.role !== 'admin') {
       adminDecision =
  await SubscriptionService.validateResourceLimit(
    req.tenantId,
    'admins'
  );

      if (!adminDecision.allowed) {
          await session.abortTransaction();

        return res.status(403).json({
          success: false,
          message: adminDecision.message || 'You have reached your plan\'s admin limit.',
          code: adminDecision.reason,
        });
      }
      if (adminDecision.overage) {

  if (req.body.confirmOverage !== true) {
  await session.abortTransaction();

    return res.status(409).json({

      success: false,

      requiresConfirmation: true,

      warning: buildSubscriptionWarning(
        adminDecision
      ),

    });

  }

}
    }

    // ✅ timezone validation
    if (workTimezone && !isValidTimezone(workTimezone)){
        await session.abortTransaction();

      return res.status(400).json({ message: 'Invalid workTimezone' });}


// isFullyRemote validation
      if (isFullyRemote !== undefined && typeof isFullyRemote !== 'boolean') {
  await session.abortTransaction();
  return res.status(400).json({ message: 'Invalid isFullyRemote value' });
}

// ✅ نقارن بالقيمة القديمة: لو الفرونت بعت نفس القيمة (فورم التعديل بيبعت كل الحقول)
// أدمن الفرع مش هياخد 403 على تعديل عادي. الرفض بس لو بيغيّر القيمة فعلاً.
if (
  typeof isFullyRemote === 'boolean' &&
  isFullyRemote !== (existingUser.isFullyRemote === true) &&
  !scopeGuard.isGlobalAdmin(req.user)
) {
  await session.abortTransaction();
  return res.status(403).json({ message: 'Only Global Admin can change the fully remote setting' });
}

//workforce Participation validation
if (workforceParticipation && !['INCLUDED', 'VIEW_CONTROL'].includes(workforceParticipation)) {
  await session.abortTransaction();
  return res.status(400).json({ message: 'Invalid workforceParticipation value' });
}


if (workforceParticipation === 'VIEW_CONTROL' && !scopeGuard.isGlobalAdmin(req.user)) {
  await session.abortTransaction();
  return res.status(403).json({ message: 'Only Global Admin can set View & Control status' });
}

// ✅ منع تحويل INCLUDED → VIEW_CONTROL لو عنده historical workforce data
if (
  workforceParticipation === 'VIEW_CONTROL' &&
  existingUser.workforceParticipation !== 'VIEW_CONTROL'
) {
  const [hasPayroll, hasAttendance] = await Promise.all([
    PayrollRun.exists({ tenantId: req.tenantId, user: id }).session(session),
    Attendance.exists({ tenantId: req.tenantId, user: id }).session(session),
  ]);

  if (hasPayroll || hasAttendance) {
    await session.abortTransaction();
    return res.status(400).json({
      message: 'Cannot change Workforce Status. This user has existing attendance or payroll records and cannot be changed to View & Control only. Historical workforce records must remain consistent.',
      code: 'HAS_WORKFORCE_HISTORY',
    });
  }
}

if (workforceParticipation === 'VIEW_CONTROL') {
  const effectiveRole = role || existingUser.role;
  if (effectiveRole !== 'admin') {
    await session.abortTransaction();
    return res.status(400).json({ message: 'View & Control status is only applicable to admin accounts' });
  }
}

// ✅ عند التحويل من VIEW_CONTROL → INCLUDED: تسجيل تاريخ الدخول الفعلي (audit فقط)
// ملحوظة: مفيش أي تعديل مطلوب في منطق الحساب — الأيام قبل التحويل هترجع NO_DATA تلقائيًا
// (صفر خصم) لأنه مفيش DailyAttendanceSummary لها أصلاً، لأن الموظف كان مستبعد من كل الـ cron jobs
let workforceInclusionNotice = null;
    const updateData = {};

if (
  workforceParticipation === 'INCLUDED' &&
  existingUser.workforceParticipation === 'VIEW_CONTROL'
) {
  updateData.workforceIncludedAt = new Date();
  workforceInclusionNotice =
    'This employee is now included in workforce calculations starting today. ' +
    'Any days before this date in the current payroll period will show as "No Data" (no deduction), ' +
    'since attendance was not tracked while in View & Control mode.';
}

// ✅ Original Employment Date — تعديل اختياري بعد الإنشاء
if (originalEmploymentStartDateInput !== undefined) {
  if (originalEmploymentStartDateInput) {
    // let tzForValidation = existingUser.workTimezone;
    // if (!tzForValidation || !isValidTimezone(tzForValidation)) {

// ✅ نفس الـ snapshot الثابت المستخدم في الفرونت — يمنع drift بين القراءة والكتابة
    let tzForValidation = existingUser.employmentHistory?.[0]?.startTimezoneSnapshot || existingUser.workTimezone;
    if (!tzForValidation || !isValidTimezone(tzForValidation)) {
      const isSingleBranchForTZ = Array.isArray(existingUser.branches) && existingUser.branches.length === 1;
      const branchDocForTZ = isSingleBranchForTZ
        ? await Branch.findOne({ _id: existingUser.branches[0], tenantId: req.tenantId }).select('timezone').session(session).lean()
        : null;
      const tenantDocForTZ = await Tenant.findById(req.tenantId).select('timezone').session(session).lean();
      tzForValidation = resolveTimezone(branchDocForTZ, tenantDocForTZ);
    }

    const parsedOriginal = localDateStringToUTC(originalEmploymentStartDateInput, tzForValidation);
    if (!parsedOriginal || isNaN(parsedOriginal.getTime())) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Invalid originalEmploymentStartDate' });
    }
    const refEmploymentStart = existingUser.employmentStartDate ? new Date(existingUser.employmentStartDate) : null;
    if (refEmploymentStart && parsedOriginal.getTime() > refEmploymentStart.getTime()) {
      await session.abortTransaction();
      return res.status(400).json({ message: "originalEmploymentStartDate cannot be after the employee's WorkGuard start date" });
    }
    updateData.originalEmploymentStartDate = parsedOriginal;
  } else {
    // إعادة تعيينه لـ null → يرجع يتساوى مع employmentStartDate تلقائيًا
    updateData.originalEmploymentStartDate = null;
  }
}
    //role validation
    if (role === 'admin') {
  if (!adminScope?.type) {
      await session.abortTransaction();

    return res.status(400).json({ message: 'adminScope type required' });
  }

  if (!['GLOBAL', 'BRANCH'].includes(adminScope.type)) {
      await session.abortTransaction();

    return res.status(400).json({ message: 'Invalid adminScope type' });
  }

  if (
    adminScope.type === 'BRANCH' &&
    (!adminScope.branches || adminScope.branches.length === 0)
  ) {
     await session.abortTransaction();

    return res.status(400).json({
        message: 'Branches required for branch admin'
    });
}

if (adminScope.type === 'BRANCH') {

    const validBranches = await Branch.countDocuments({
        _id: { $in: adminScope.branches },
        tenantId: req.tenantId,
    }).session(session);

    if (validBranches !== adminScope.branches.length) {

        await session.abortTransaction();

        return res.status(400).json({
            message: 'Invalid branches'
        });

    }

    
  }
}

if (email && email !== existingUser.email) {

  const emailExists = await User.findOne({
    tenantId: req.tenantId,
    email: email.toLowerCase().trim(),
    _id: { $ne: id },
  })
    .session(session)
    .lean();

  if (emailExists) {

    await session.abortTransaction();

    return res.status(400).json({
      message: 'Email already in use within this company',
    });

  }

}


    if (name) updateData.name = name;
    if (email)
    updateData.email = email.toLowerCase().trim();
    if (role) updateData.role = role;
    if (Array.isArray(branches)) updateData.branches = branches;
    if (Array.isArray(departments)) updateData.departments = departments;
    if (phone) updateData.phone = phone;
    if (address) updateData.address = address;

    if (typeof isNightShift === 'boolean')
      updateData.isNightShift = isNightShift;

    if (workforceParticipation !== undefined)
  updateData.workforceParticipation = workforceParticipation;

    if (salary !== undefined)
      updateData.salary = Number(salary);

    if (requiredWorkingDays !== undefined)
      updateData.requiredWorkingDays = Number(requiredWorkingDays);

    if (workingDaysNames !== undefined) {
      updateData.workingDaysNames = Array.isArray(workingDaysNames)
        ? workingDaysNames
        : String(workingDaysNames).split(',').map(d => d.trim()).filter(Boolean);
    }

    if (workingHoursPerDay !== undefined)
      updateData.workingHoursPerDay = Number(workingHoursPerDay);

    if (workStartTime) updateData.workStartTime = workStartTime;
    if (workEndTime) updateData.workEndTime = workEndTime;

    if (workTimezone !== undefined)
      updateData.workTimezone = workTimezone || null;

    if (allowedTransitMinutes !== undefined)
      updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

       if (typeof isFullyRemote === 'boolean')          
      updateData.isFullyRemote = isFullyRemote;

    if (typeof allowRemoteAbsence === 'boolean')
      updateData.allowRemoteAbsence = allowRemoteAbsence;

    if (typeof requireBiometrics === 'boolean')
      updateData.securitySettings = { requireBiometrics };

    if (password)
      updateData.password = await bcrypt.hash(password, 10);

if (role === 'staff') {
  updateData.adminScope = {
    type: null,
    branches: []
  };
}

if (role === 'admin' && adminScope) {
  updateData.adminScope = {
    type: adminScope.type,
    branches:
      adminScope.type === 'BRANCH'
        ? adminScope.branches || []
        : []
  };
}

    const user = await User.findOneAndUpdate(
      { _id: id, tenantId: req.tenantId },
      updateData,
      { new: true, runValidators: true,session }
    )
      .select('-password')
      .populate('branches')
      .lean();

    if (!user){
        await session.abortTransaction();

      return res.status(404).json({ message: 'User not found' });}


    /* ==========================================
   Create Pending Subscription Charge
========================================== */

if (adminDecision?.overage) {

  const subscription =
    await SubscriptionService.getCurrentSubscription(
      req.tenantId,
      session
    );

  await SubscriptionChargeService.createOverageCharge({

    tenantId: req.tenantId,

    subscriptionId: subscription._id,

    resource: 'admins',

    unitPrice: adminDecision.unitPrice,

    quantity: adminDecision.extraUnits || 1,

    currency: adminDecision.currency,
eventKey:
`admin:upgrade:${user._id}`,
//     eventKey:
// `admin:upgrade:${user._id}:${Date.now()}`,

    metadata: {
      userId: user._id,
      userName: user.name,
    },
session,
  });

}
    // ✅ log
    await Log.create(
[
{
      tenantId: req.tenantId,
      userId: req.user._id,
      action: 'updateUser',
      status: 'success',
      reason: 'Updated employee',
      metadata: { targetUserId: id, fields: Object.keys(updateData) },
    }],{
    session,
});

   
await session.commitTransaction();

    return res.json({

      message: 'User updated successfully.',
      user,
      ...(workforceInclusionNotice ? { workforceInclusionNotice } : {}),
    });

  } catch (err) {
    if (session.inTransaction()) {
        await session.abortTransaction();
    }

    console.error('updateUser error:', err);
      

    return res.status(500).json({ message: 'Failed to update user' });
  }
  finally {

    await session.endSession();

}
};

/* ============================================================
   DELETE USER
   ============================================================ */
// exports.deleteUser = async (req, res) => {const session = await mongoose.startSession();

//   try {
//         session.startTransaction();
//     const { id } = req.params;
//     if (!isValidId(id)) {

//     await session.abortTransaction();

//     return res.status(400).json({
//         message: 'Invalid id',
//     });

// }

//     const existingUser = await User.findOne({
//     _id: id,
//     tenantId: req.tenantId,
// })
// .session(session)
// .select('_id name email')
// .lean();

//     if (!existingUser) return res.status(404).json({ message: 'User not found' });

//     if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))){
//       await session.abortTransaction();
//       return res.status(403).json({ message: 'Cannot delete user outside your scope' });
//     }



//     await User.deleteOne(
//     {
//         _id: id,
//         tenantId: req.tenantId,
//     },
//     {
//         session,
//     }
// );

//     await Log.create(
// [
// {
//       tenantId: req.tenantId,
//       userId:   req.user._id,
//       action:   'deleteUser',
//       status:   'success',
//       reason:   `Deleted employee ${existingUser.name}`,
//       metadata: { targetUserId: id, email: existingUser.email },
//     }
// ],
// {
//     session,
// });
// await session.commitTransaction();

//     res.json({ message: 'User deleted' });

//   } catch (err) {

//     if (session.inTransaction()) {
//         await session.abortTransaction();
//     }

//     console.error('deleteUser error:', err);

//     return res.status(500).json({
//         message: 'Failed to delete user',
//     });

// }finally {

//     await session.endSession();

// }
// };

exports.deleteUser = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const { id } = req.params;

    if (!isValidId(id)) {
      await session.abortTransaction();

      return res.status(400).json({
        message: 'Invalid id',
      });
    }

    const existingUser = await User.findOne({
      _id: id,
      tenantId: req.tenantId,
    })
      .session(session)
      .select('_id name email')
      .lean();

    if (!existingUser) {
      await session.abortTransaction();

      return res.status(404).json({
        message: 'User not found',
      });
    }

    if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
      await session.abortTransaction();

      return res.status(403).json({
        message: 'Cannot delete user outside your scope',
      });
    }

    // Delete all devices belonging to this user
    await Device.deleteMany(
      {
        tenantId: req.tenantId,
        user: id,
      },
      {
        session,
      }
    );

    // Delete the user
    await User.deleteOne(
      {
        _id: id,
        tenantId: req.tenantId,
      },
      {
        session,
      }
    );

    await Log.create(
      [
        {
          tenantId: req.tenantId,
          userId: req.user._id,
          action: 'deleteUser',
          status: 'success',
          reason: `Deleted employee ${existingUser.name}`,
          metadata: {
            targetUserId: id,
            email: existingUser.email,
          },
        },
      ],
      {
        session,
      }
    );

    await session.commitTransaction();

    return res.json({
      message: 'User deleted',
    });

  } catch (err) {

    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('deleteUser error:', err);

    return res.status(500).json({
      message: 'Failed to delete user',
    });

  } finally {
    await session.endSession();
  }
};


/* ============================================================
   MONTHLY REPORT
   ============================================================ */
exports.getMonthlyReport = async (req, res) => {
  try {
    const { userId, year, month } = req.params;
    if (!isValidId(userId)) return res.status(400).json({ message: 'Invalid userId' });

    if (!(await scopeGuard.canAccessUser(req.user, userId)))
      return res.status(403).json({ message: 'User outside your scope' });

    const userExists = await User.findOne({ _id: userId, tenantId: req.tenantId })
      .select('_id').lean();
    if (!userExists) return res.status(404).json({ message: 'User not found' });

    const y = Number(year), m = Number(month);

    // ✅ tenantId ممرر للـ helper
    // const result = await calcPayrollForUser(userId, req.tenantId, y, m,req.tenantTimezone);
const user = await User.findById(userId)
  .select('workTimezone branches')
  .lean();

let tz = req.tenantTimezone;

if (user?.workTimezone) {
  tz = user.workTimezone;
}

const result = await calcPayrollForUser(
  userId,
  req.tenantId,
  y,
  m,
  tz
);

    res.json({
      period:              result.period,
      expectedWorkingDays: result.expectedWorkingDays,
      actualWorkingDays:   result.expectedWorkingDays - result.details.absencesFromAttendance,
      holidays:            0,
      absences:            result.payrollUnpaidDays,
      actualWorkingHours:  result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)),
      attendance: {
        workingDays:            result.expectedWorkingDays - result.details.absencesFromAttendance,
        totalLateMinutes:       result.details.totalLateMinutes,
        totalEarlyLeaveMinutes: result.details.totalEarlyMinutes,
        lateHours:              Math.round((result.details.totalLateMinutes  / 60) * 100) / 100,
        earlyLeaveHours:        Math.round((result.details.totalEarlyMinutes / 60) * 100) / 100,
      },
      salary:     { baseSalary: result.baseSalary, dailySalary: result.dailySalary, hourlySalary: result.hourlySalary },
      deductions: { absence: result.absenceDeduction, late: result.lateDeduction, early: result.earlyDeduction, total: result.totalDeductions },
      netSalary:  result.netSalary,
      records:    [],
    });

  } catch (err) {
    console.error('getMonthlyReport error:', err);
    res.status(500).json({ message: 'Failed to generate report' });
  }
};


/* ============================================================
   MY ATTENDANCE SUMMARY  (employee — own data only)
   ============================================================ */
exports.getMyAttendanceSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    let { page = 1, limit = 10, year, month } = req.query;
    page  = Number(page)  || 1;
    limit = Number(limit) || 10;
    const skip = (page - 1) * limit;

    const query = { tenantId: req.tenantId, user: userId };

    // if (year && month) {
    //   const y = Number(year), m = Number(month) - 1;
    //   query.date = {
    //     $gte: new Date(y, m, 1, 0, 0, 0, 0),
    //     $lte: new Date(y, m + 1, 0, 23, 59, 59, 999),
    //   };
    // }

    
// const tz = req.tenantTimezone;

// const start = normalizeDay(new Date(y, m, 1), tz);
// const end   = normalizeDay(new Date(y, m + 1, 0), tz);
// end.setUTCHours(23, 59, 59, 999);


if (year && month) {
  const y  = Number(year);
  const m  = Number(month) - 1;
  const tz = req.tenantTimezone;

  const start = normalizeDay(new Date(y, m, 1), tz);
  const end   = normalizeDay(new Date(y, m + 1, 0), tz);
  end.setUTCHours(23, 59, 59, 999);

  //query.date = { $gte: start, $lte: end };

  //const nextDay = new Date(end);
//nextDay.setUTCDate(nextDay.getUTCDate() + 1);

const nextDay = new Date(end.getTime() + 24 * 60 * 60 * 1000);

query.date = { $gte: start, $lt: nextDay };


}
    const [rows, total] = await Promise.all([
      DailyAttendanceSummary.find(query).sort({ date: -1 }).skip(skip).limit(limit).lean(),
      DailyAttendanceSummary.countDocuments(query),
    ]);

    res.json({ data: rows, page, pages: Math.ceil(total / limit), total });

  } catch (err) {
    console.error('getMyAttendanceSummary error:', err);
    res.status(500).json({ message: 'Failed to fetch attendance summary' });
  }
};


/* ============================================================
   WEEKLY ATTENDANCE  (employee — own data only)
   ============================================================ */
exports.getUserWeeklyAttendance = async (req, res) => {
  try {
    const userId                = req.user._id;
    const { year, month, week } = req.query;

    if (!year || !month || !week)
      return res.status(400).json({ message: 'year, month and week are required' });

    const user = await User.findOne({ _id: userId, tenantId: req.tenantId }).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    let range;
    try   {
      const tz =req.tenantTimezone;
      range = getWeekRange(+year, +month, +week,tz); }
    catch (err) { return res.status(400).json({ message: err.message }); }

    // const today     = new Date(); today.setHours(0, 0, 0, 0);
    // const startDate = new Date(range.start);
    // const endDate   = new Date(range.end > today ? today : range.end);

    const tz        = req.tenantTimezone;
const today     = normalizeDay(new Date(), tz);
const startDate = normalizeDay(range.start, tz);
const rawEnd    = range.end > today ? today : range.end;
const endDate   = new Date(normalizeDay(rawEnd, tz));
endDate.setUTCHours(23, 59, 59, 999);


    if (startDate > today)
      return res.json({ period: { year, month, week, from: startDate, to: startDate }, days: [] });

    const employmentPeriods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
      ? user.employmentHistory.map(p => ({ start: new Date(p.startDate), end: p.endDate ? new Date(p.endDate) : null }))
      : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

    const isInsideEmployment = (date) =>
      employmentPeriods.some(p => date >= p.start && (!p.end || date <= p.end));

    const summaries = await DailyAttendanceSummary.find({
      tenantId: req.tenantId,
      user:     userId,
      date:     { $gte: startDate, $lte: endDate },
    }).lean();

    const summaryMap = new Map(summaries.map(s => [s.date.toISOString().slice(0, 10), s]));

    const allDays = [];
    // for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    //   const day = new Date(d); day.setHours(0, 0, 0, 0);
    //   if (isInsideEmployment(day)) allDays.push(day);
    // }

    for (let d = new Date(startDate); d <= endDate; ) {
  const day = normalizeDay(new Date(d), tz);
  if (isInsideEmployment(day)) allDays.push(day);

  d = new Date(d.getTime() + 24 * 60 * 60 * 1000);
}

// for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) { // ✅
//   const day = normalizeDay(d, tz); // ✅
//   if (isInsideEmployment(day)) allDays.push(day);
// }

    const missingDays   = allDays.filter(day => !summaryMap.has(day.toISOString().slice(0, 10)));

    // ✅ tenantId ممرر للـ helper
    const recalcResults = await Promise.all(
      missingDays.map(day => recalculateDayForUser(userId, req.tenantId, day ,tz))
    );

    missingDays.forEach((day, i) => {
      if (recalcResults[i]) summaryMap.set(day.toISOString().slice(0, 10), recalcResults[i]);
    });

    const days = allDays
      .map(day => {
        const summary = summaryMap.get(day.toISOString().slice(0, 10));
        if (!summary) return null;
        const { adminNote, allInvalid, ...rest } = summary;
        return rest;
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ period: { year: +year, month: +month, week: +week, from: startDate, to: endDate }, days });

  } catch (err) {
    console.error('getUserWeeklyAttendance error:', err);
    res.status(500).json({ message: 'Failed to load weekly attendance' });
  }
};


/* ============================================================
   TOGGLE BIOMETRICS REQUIREMENT
   ============================================================ */
exports.toggleUserBiometricsRequirement = async (req, res) => {
  try {
    const { id: userId }        = req.params;
    const { requireBiometrics } = req.body;

    if (typeof requireBiometrics !== 'boolean')
      return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

    const user = await User.findOneAndUpdate(
      { _id: userId, tenantId: req.tenantId },
      { $set: { 'securitySettings.requireBiometrics': requireBiometrics } },
      { new: true, runValidators: false }
    ).select('_id').lean();

    if (!user) return res.status(404).json({ message: 'User not found' });

    Log.create({
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'toggleBiometrics',
      status:   'success',
      reason:   requireBiometrics ? 'Biometrics enabled' : 'Biometrics disabled',
      metadata: { targetUserId: userId, requireBiometrics },
    }).catch(() => {});

    res.json({
      message:          requireBiometrics ? 'Biometrics requirement enabled' : 'Biometrics requirement disabled',
      userId:           user._id,
      requireBiometrics,
    });

  } catch (err) {
    console.error('toggleUserBiometricsRequirement error:', err);
    res.status(500).json({ message: 'Failed to update biometrics settings' });
  }
};


/* ============================================================
   RESET BIOMETRICS
   ============================================================ */
exports.resetUserBiometrics = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isValidId(userId)) return res.sendStatus(400);
    if (!(await scopeGuard.canAccessUser(req.user, userId))) return res.sendStatus(404);

    const [user] = await Promise.all([
      User.findOneAndUpdate(
        { _id: userId, tenantId: req.tenantId },
        { $set: { biometricsTemplate: null, biometricsEnabled: false, biometricsRegisteredAt: null } },
        { new: false }
      ).select('_id').lean(),

      Log.create({
        tenantId: req.tenantId,
        userId:   req.user._id,
        action:   'biometricsRegistration',
        status:   'success',
        reason:   `Reset biometrics for user ${userId}`,
        metadata: { targetUserId: userId, reset: true },
      }).catch(() => {}),
    ]);

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });

  } catch (err) {
    console.error('resetUserBiometrics error:', err);
    res.status(500).json({ message: 'Failed to reset biometrics' });
  }
};


/* ============================================================
   UPDATE EMPLOYMENT STATUS
   ============================================================ */
exports.updateEmploymentStatus = async (req, res) => {
    const session = await mongoose.startSession();

  try {
  
 session.startTransaction();

    const { id }             = req.params;
    const { status, reason } = req.body;

    if (!isValidId(id)){
      await session.abortTransaction();
      return res.status(400).json({ message: 'Invalid id' });
    }
    if (!(await scopeGuard.canAccessUser(req.user, id)))
    {
      await session.abortTransaction();
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const allowedStatuses = ['active', 'resigned', 'terminated', 'suspended'];
    if (!allowedStatuses.includes(status)){
      await session.abortTransaction();
      return res.status(400).json({ message: 'Invalid employment status' });
    }

    const user = await User.findOne({ _id: id, tenantId: req.tenantId }).session(session);
    if (!user) {

  await session.abortTransaction();

  return res.status(404).json({
    message: 'User not found'
  });

}

    const lastEmployment = user.employmentHistory?.at(-1);
    if (lastEmployment?.status === status){
      await session.abortTransaction();
      return res.status(400).json({ message: `Employee is already ${status}` });
    }
    // ✅ إعادة تفعيل موظف (Rehire) بتزوّد عدد الموظفين النشطين فعليًا —
    // نفس أثر إنشاء موظف جديد بالظبط، فلازم تمر بنفس فحص الحد
    // وإلا بقت ثغرة لتخطي الليمت (استقالة وهمية ثم رجوع بدل إنشاء جديد).
    // let rehireWarning = null;
// req.subscriptionWarnings =
//   req.subscriptionWarnings || [];
  let employeeDecision = null;
let adminDecision = null;

  if (status === 'active' && lastEmployment?.status !== 'active') {
      // const employeeDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'employees');
      employeeDecision =
  await SubscriptionService.validateResourceLimit(
    req.tenantId,
    'employees'
  );
      if (!employeeDecision.allowed) {
        await session.abortTransaction();
        return res.status(403).json({
          success: false,
          message: employeeDecision.message || 'You have reached your plan\'s employee limit.',
          code: employeeDecision.reason,
        });
      }
      // if (employeeDecision.overage) rehireWarning = employeeDecision;
      
// if (employeeDecision.overage) {
//   req.subscriptionWarnings.push(
//   buildSubscriptionWarning(employeeDecision)
// );
// }
if (employeeDecision.overage) {

  if (req.body.confirmOverage !== true) {
await session.abortTransaction();
    return res.status(409).json({

      success: false,

      requiresConfirmation: true,

      warning:
        buildSubscriptionWarning(employeeDecision),

    });

  }

}
      // ✅ لو الموظف ده أدمن، إعادة تفعيله بتزوّد خانة الأدمنز كمان
      if (user.role === 'admin') {
        // const adminDecision = await SubscriptionService.validateResourceLimit(req.tenantId, 'admins');
        adminDecision =
  await SubscriptionService.validateResourceLimit(
    req.tenantId,
    'admins'
  );

        if (!adminDecision.allowed) {
          await session.abortTransaction();
          return res.status(403).json({
            success: false,
            message: adminDecision.message || 'You have reached your plan\'s admin limit.',
            code: adminDecision.reason,
          });
        } 
        // if (adminDecision.overage) rehireWarning = rehireWarning
        //   ? [rehireWarning, adminDecision]
        //   : adminDecision;
//         if (adminDecision.overage) {
//   req.subscriptionWarnings.push(
//   buildSubscriptionWarning(adminDecision)
// );
// }
if (adminDecision.overage) {

  if (req.body.confirmOverage !== true) {
    await session.abortTransaction();
    return res.status(409).json({

      success: false,

      requiresConfirmation: true,

      warning:
        buildSubscriptionWarning(adminDecision),

    });

  }

}

      }
    }

    const now = new Date();

// ✅ effective timezone الحالي للموظف — نفس سلسلة resolveTimezone المتسقة
// (workTimezone → Branch الحالي لو فرع واحد → Tenant)
let effectiveTZ = user.workTimezone;
if (!effectiveTZ || !isValidTimezone(effectiveTZ)) {
  const isSingleBranchNow = Array.isArray(user.branches) && user.branches.length === 1;
  const branchDocForTZ = isSingleBranchNow
    ? await Branch.findOne({ _id: user.branches[0], tenantId: req.tenantId }).select('timezone').session(session).lean()
    : null;
  const tenantDocForTZ = await Tenant.findById(req.tenantId).select('timezone').session(session).lean();
  effectiveTZ = resolveTimezone(branchDocForTZ, tenantDocForTZ);
}

if (
  lastEmployment &&
  !lastEmployment.endDate &&
  lastEmployment.status !== status
) {
  lastEmployment.endDate = now;
  // ✅ snapshot منفصلة للحظة إغلاق الفترة — قد تختلف عن التايم زون وقت بدايتها
  lastEmployment.endTimezoneSnapshot = effectiveTZ;
}

user.employmentHistory.push({
  status,
  startDate: now,
  endDate: null,
  reason: reason || null,
  changedBy: req.user._id,
  startTimezoneSnapshot: effectiveTZ,   
});

//     const now = new Date();
//     if (
//   lastEmployment &&
//   !lastEmployment.endDate &&
//   lastEmployment.status !== status
// ) lastEmployment.endDate = now;

//     user.employmentHistory.push({ status, startDate: now, endDate: null, reason: reason || null,
//     changedBy: req.user._id,
//      });



    user.currentEmploymentStatus = status;
    
    // terminated / resigned
if (
  ['terminated', 'resigned']
    .includes(status)
) {

  user.employmentEndedAt =
    now;

  user.employmentEndReason =
    reason || '';
}

// rehire
if (status === 'active') {

  user.rehireDate =
    now;

  user.employmentEndedAt =
    null;

  user.employmentEndReason =
    null;
}
    
    await user.save({
  session,
});

/* =======================================
   Create Pending Charges
======================================= */

let employmentEvent = null;

let subscription = null;

if (
  employeeDecision?.overage ||
  adminDecision?.overage
) {

    employmentEvent =
user.employmentHistory.at(-1);


  subscription =
    await SubscriptionService.getCurrentSubscription(
      req.tenantId,
       session,
    );
}

if (employeeDecision?.overage) {



  await SubscriptionChargeService.createOverageCharge({

    tenantId: req.tenantId,

    subscriptionId: subscription._id,

    resource: 'employees',

    unitPrice: employeeDecision.unitPrice,

    quantity: employeeDecision.extraUnits || 1,

    currency: employeeDecision.currency,



eventKey:
`employee:rehire:${employmentEvent._id.toString()}`,

    metadata: {
      userId: user._id,
      userName: user.name,
    },
 session,

  });

}
if (adminDecision?.overage) {

  

  await SubscriptionChargeService.createOverageCharge({

    tenantId: req.tenantId,

    subscriptionId: subscription._id,

    resource: 'admins',

    unitPrice: adminDecision.unitPrice,

    quantity: adminDecision.extraUnits || 1,

    currency: adminDecision.currency,

    eventKey: `admin:rehire:${employmentEvent._id.toString()}`,

    metadata: {
      userId: user._id,
      userName: user.name,
    },
 session,

  });

}
    await Log.create([{
      tenantId: req.tenantId,
      userId:   req.user._id,
      action:   'updateEmploymentStatus',
      status:   'success',
      reason:   `Status changed to ${status}`,
      metadata: { targetUserId: id, newStatus: status, reason },
    }], {
  session,
});
    await session.commitTransaction();

    // res.json({ message: 'Employment status updated', user,
    //    ...(rehireWarning ? { subscriptionWarnings: [].concat(rehireWarning) } : {}),
    //  });

return res.json({

  message: 'Employment status updated',

  user,

//  ...(req.subscriptionWarnings.length
//   ? {
//       subscriptionWarnings:
//         req.subscriptionWarnings,
//     }
//   : {}),

});



  } catch (err) {

  if (session.inTransaction()) {
    await session.abortTransaction();
  }

  console.error('updateEmploymentStatus error:', err);

  return res.status(500).json({
    message: 'Server error',
  });

}finally {

await session.endSession();
  }

};



/* ============================================================
   GET PROFILE
  
   ============================================================ */



   

exports.getProfile = async (req, res) => {
  try {
    const user = await User.findOne({
      _id: req.user._id,
      tenantId: req.tenantId
    })
      .select('-password')
      .populate('branches' ,'name timezone location radius allowedIPs')
      .populate('departments', 'name')
      .populate('adminScope.branches', 'name timezone')
  .populate({
  path: 'employmentHistory.changedBy',
  select: 'name email',
})
      .lean(); 


    if (!user)
      return res.status(404).json({ message: 'User not found' });

    const currentEmployment = user.employmentHistory?.at(-1);
    const employmentStatus  = currentEmployment?.status || null;

    // 🔥 هات آخر feedbacks (مثلاً آخر 5)
    const feedback = await Feedback.find({
      tenantId: req.tenantId,
      user: user._id,
      visibleToEmployee: true,
      isDeleted: { $ne: true }
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();


      
//       // تحديد الـ Timezone المستخدم للشيفت (الأولوية الصحيحة)
//     const workTimezone = user.workTimezone || 
//                         (user.branches && user.branches[0]?.timezone) || 
//                         req.tenant?.timezone || 
//                         'UTC';

//                         let timezoneSource = 'tenant';

// if (user.workTimezone) {
//   timezoneSource = 'user';
// }
// else if (user.branches?.[0]?.timezone) {
//   timezoneSource = 'branch';
// }

// ✅ نفس منطق shiftTZ في recalculateDayForUser — مصدر حقيقة واحد
const isMultiBranch = Array.isArray(user.branches) && user.branches.length > 1;
const effectiveBranch = isMultiBranch ? null : (user.branches?.[0] || null);

const tenant = await Tenant.findById(req.tenantId).select('timezone').lean();
const workTimezone = user.workTimezone || resolveTimezone(effectiveBranch, tenant);

let timezoneSource = 'tenant';
if (user.workTimezone) {
  timezoneSource = 'user';
} else if (isValidTimezone(effectiveBranch?.timezone)) {
  timezoneSource = 'branch';
}

    res.json({
      _id:                user._id,
      name:               user.name,
      email:              user.email,
      phone: user.phone,
      address: user.address,
      departments: user.departments,
      role:               user.role,
      adminScope:         user.adminScope,
      isActive:           user.isActive,
      isFullyRemote:      user.isFullyRemote === true, 
      employmentStatus,
      employmentStartDate:user.employmentStartDate,
      originalEmploymentStartDate:user.originalEmploymentStartDate,
      workingDaysNames:   user.workingDaysNames,
      
      timezoneSource,
      workTimezone,
      effectiveWorkTimezone: workTimezone,
      isNightShift:       user.isNightShift || false,
      workStartTime:      user.workStartTime,
      workEndTime:        user.workEndTime,
      
      workingHoursPerDay: user.workingHoursPerDay || 8,
      requiredWorkingDays:user.requiredWorkingDays || 5,
      branches:           user.branches,
      salary:             req.user.role === 'admin' ? user.salary : undefined,

      currentEmploymentStatus:
  user.currentEmploymentStatus,

employmentHistory:
  user.employmentHistory || [],

 securitySettings:        user.securitySettings,
  biometricsLastVerifiedAt: user.biometricsLastVerifiedAt,
  biometricsRegisteredAt:  user.biometricsRegisteredAt,
  biometricsEnabled:       user.biometricsEnabled,

      feedback,
    });

  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ message: 'Failed to fetch profile' });
  }
};



//updateLanguage
exports.updateLanguage = async (req, res) => {
  try {
    const { language } = req.body;
    if (!['en', 'ar'].includes(language)) {
      return res.status(400).json({ message: 'Invalid language' });
    }

    await User.findOneAndUpdate(
      { _id: req.user._id, tenantId: req.tenantId },
      { $set: { language } }
    );

    res.json({ message: 'Language updated', language });
  } catch (err) {
    console.error('updateLanguage error:', err);
    res.status(500).json({ message: 'Failed to update language' });
  }
};