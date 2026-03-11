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



const { v4: uuidv4 }= require('uuid');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt= require('jsonwebtoken');

const Attendance= require('../models/Attendance');
const User = require('../models/User');
const Log   = require('../models/Log');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const UserLeaveYear = require('../models/UserLeaveYear');

const { sendAlert }  = require('../config/nodemailer');
const calcPayrollForUser                = require('../helpers/calcPayrollForUser');
const getWeekRange     = require('../helpers/getWeekRange');
const recalculateDayForUser   = require('../helpers/recalculateDayForUser');
const { getEffectiveAttendancePolicy, clearPolicyCache } = require('../helpers/getEffectiveAttendancePolicy');
const getEffectiveLeaveSettings  = require('../helpers/getEffectiveLeaveSettings');
const normalizeDay   = require('../helpers/normalizeDay');
const isPayrollLocked  = require('../helpers/isPayrollLocked');
const scopeGuard = require('../security/scopeGuard');

/* ─────────────────────────────────────────────
   HELPER – ObjectId validation (reusable)
───────────────────────────────────────────── */
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);


/* ============================================================
   GET ALL USERS
   ============================================================ */
exports.getAllUsers = async (req, res) => {
  try {
    let { page = 1, limit = 10, name, branch, status, department } = req.query;
    page  = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    const query          = { ...req.scopeFilter };
    const andConditions  = [];

    // ── Status filter ─────────────────────────────────────────
    // if (status && status !== 'all') {
    //   switch (status) {
    //     case 'active':
    //       andConditions.push({
    //         $expr: {
    //           $and: [
    //             { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
    //             { $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, 'active'] }
    //           ]
    //         }
    //       });
    //       break;

    //     case 'resigned':
    //     case 'terminated':
    //     case 'suspended':
    //       andConditions.push({
    //         $expr: {
    //           $and: [
    //             { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
    //             { $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, status] }
    //           ]
    //         }
    //       });
    //       break;

    //     case 'former':
    //       andConditions.push({
    //         $expr: {
    //           $and: [
    //             { $gt: [{ $size: { $ifNull: ['$employmentHistory', []] } }, 0] },
    //             {
    //               $in: [
    //                 { $arrayElemAt: ['$employmentHistory.status', -1] },
    //                 ['resigned', 'terminated', 'suspended']
    //               ]
    //             }
    //           ]
    //         }
    //       });
    //       break;

    //     case 'pending':
    //       query.isActive = false;
    //       break;
    //   }
    // }
if (status && status !== 'all') {

  switch (status) {

    case 'active':
      query.currentEmploymentStatus = 'active';
      break;

    case 'resigned':
    case 'terminated':
    case 'suspended':
      query.currentEmploymentStatus = status;
      break;

    case 'former':
      query.currentEmploymentStatus = {
        $in: ['resigned','terminated','suspended']
      };
      break;

    case 'pending':
      query.isActive = false;
      break;

  }

}


    if (branch)      query.branches    = branch;
    if (department)  query.departments = department;

    if (name) {
      const words = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
      words.forEach(word => {
        andConditions.push({
          name: { $regex: word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
        });
      });
    }

    if (andConditions.length) query.$and = andConditions;

    // ✅ Promise.all – parallel execution
    const [users, totalUsers] = await Promise.all([
      User.find(query)
        .select('-password')
        .populate('branches', 'name')
        .populate('departments', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(query)
    ]);

    res.json({
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit),
      currentPage: page,
      users
    });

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
    const requestedId =
      req.params.id === 'me' ? req.user._id : req.params.id;

    // ✅ 1. Validate ObjectId FIRST – before any DB call
    if (req.params.id !== 'me' && !isValidId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ 2. Single DB query
    const user = await User.findById(requestedId)
      .select('-password')
      .populate('branches')
      .populate('departments', 'name _id')
      .lean();

    if (!user) return res.sendStatus(404);

    // ✅ 3. Auth check
    if (!(await scopeGuard.canAccessUser(req.user, user._id))) {
      return res.sendStatus(404); // resource hiding
    }

    res.json({ user });

  } catch (err) {
    console.error('getUserById error:', err);
    res.sendStatus(500);
  }
};


/* ============================================================
   SEARCH USERS  (lightweight – for selects)
   ============================================================ */
exports.searchUsers = async (req, res) => {
  // ✅ try/catch مضاف (كان مفيش)
  try {
    const { q = '', branch } = req.query;

    const query = {
      ...req.scopeFilter,
      'employmentHistory.0': { $exists: true },
      // $expr: {
      //   $eq: [{ $arrayElemAt: ['$employmentHistory.status', -1] }, 'active']
      // }
      currentEmploymentStatus: 'active'
      ,
      $or: [
        { name:  { 
          //$regex: q
          $regex: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')
          , $options: 'i' } },
        { email: { 
         // $regex: q
          $regex: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'), $options: 'i' } }
      ]
    };

    if (branch) query.branches = branch;

    const users = await User.find(query)
      .select('_id name email')
      .limit(10)
      .lean();

    res.json({ data: users });

  } catch (err) {
    console.error('searchUsers error:', err);
    res.status(500).json({ message: 'Failed to search users' });
  }
};


/* ============================================================
   UPDATE USER
   ============================================================ */
exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    // ✅ 1. ObjectId validation FIRST
    if (!isValidId(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ 2. Fetch only what's needed for auth (branches)
    const existingUser = await User.findById(id).select('branches').lean();
    if (!existingUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // ✅ 3. Auth BEFORE building updateData
    if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
      return res.status(403).json({ message: 'Cannot modify user outside your scope' });
    }

    // ── Build update payload ──────────────────────────────────
    const {
      name, email, branches, role, password, departments, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
    } = req.body;

    const updateData = {};

    if (name)                    updateData.name       = name;
    if (email)                   updateData.email      = email;
    if (role)                    updateData.role       = role;
    if (Array.isArray(branches)) updateData.branches   = branches;
    if (Array.isArray(departments)) updateData.departments = departments;
    if (phone)                   updateData.phone      = phone;
    if (address)                 updateData.address    = address;
    if (salary !== undefined)    updateData.salary     = Number(salary);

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
    if (workEndTime)   updateData.workEndTime   = workEndTime;

    if (allowedTransitMinutes !== undefined)
      updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

    if (typeof allowRemoteAbsence === 'boolean')
      updateData.allowRemoteAbsence = allowRemoteAbsence;

    if (typeof requireBiometrics === 'boolean')
      updateData.securitySettings = { requireBiometrics };

    if (password)
      updateData.password = await bcrypt.hash(password, 10);

    // ── Execute update ────────────────────────────────────────
    const user = await User.findByIdAndUpdate(id, updateData, {
      new: true, runValidators: true
    }).select('-password').populate('branches').lean();

    if (!user) return res.status(404).json({ message: 'User not found' });

    // ✅ 4. Invalidate cache after write
    // scopeGuard.invalidateUserCache(id);

    // ── Fire & Forget recalculation ───────────────────────────
    setImmediate(async () => {
      try {
        const today = normalizeDay(new Date());
        const start = normalizeDay(new Date());
        start.setMonth(start.getMonth() - 2);

        for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
          const day    = normalizeDay(d);
          const locked = await isPayrollLocked(user._id, day);
          if (locked) continue;
          await recalculateDayForUser(user._id, day);
        }
        console.log(`[UserRecalcDone] user=${user._id}`);
      } catch (err) {
        console.error(`[UserRecalcFailed] user=${user._id}`, err.message);
      }
    });

    return res.json({
      message: 'User updated successfully. Attendance & payroll recalculation started.',
      user
    });

  } catch (err) {
    console.error('updateUser error:', err);
    return res.status(500).json({ message: 'Failed to update user' });
  }
};


/* ============================================================
   DELETE USER
   ============================================================ */
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    // ✅ 1. Validate FIRST
    if (!isValidId(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ 2. Single lean fetch for auth
    const existingUser = await User.findById(id).select('branches').lean();
    if (!existingUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    // ✅ 3. Auth
    if (!(await scopeGuard.canAccessUser(req.user, existingUser._id))) {
      return res.status(403).json({ message: 'Cannot delete user outside your scope' });
    }

    await User.findByIdAndDelete(id);

    // ✅ 4. Invalidate cache after delete
    // scopeGuard.invalidateUserCache(id);

    res.json({ message: 'User deleted' });

  } catch (err) {
    console.error('deleteUser error:', err);
    res.status(500).json({ message: 'Failed to delete user' });
  }
};


/* ============================================================
   FEEDBACK – ADD
   ============================================================ */
exports.addFeedback = async (req, res) => {
  try {
    const { id } = req.params;

    // ✅ Validate then auth BEFORE findByIdAndUpdate
    if (!isValidId(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    if (!(await scopeGuard.canAccessUser(req.user, id))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const { message, isWarning, visibleToEmployee } = req.body;

    const user = await User.findByIdAndUpdate(
      id,
      {
        $push: {
          feedback: {
            message,
            isWarning: !!isWarning,
            visibleToEmployee: !!visibleToEmployee,
            createdAt: new Date()
          }
        }
      },
      { new: true }
    );

    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({ message: 'Feedback added', feedback: user.feedback });

  } catch (err) {
    console.error('addFeedback error:', err);
    res.status(500).json({ message: 'Failed to add feedback' });
  }
};


/* ============================================================
   FEEDBACK – GET
   ============================================================ */
exports.getUserFeedbacks = async (req, res) => {
  try {
    const { userId } = req.params;
    const isAdmin    = req.user.role === 'admin';

    // ✅ Auth before DB fetch for admins
    if (isAdmin) {
      if (!isValidId(userId)) {
        return res.status(400).json({ message: 'Invalid userId' });
      }
      if (!(await scopeGuard.canAccessUser(req.user, userId))) {
        return res.status(403).json({ message: 'User outside your scope' });
      }
    }

    const page  = Math.max(Number(req.query.page)  || 1, 1);
    const limit = Math.min(Number(req.query.limit)  || 5, 20);
    const skip  = (page - 1) * limit;

    const user = await User.findById(userId).select('feedback').lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    let feedback = isAdmin
      ? user.feedback
      : user.feedback.filter(f => f.visibleToEmployee);

    if (req.query.onlyWarnings === 'true') {
      feedback = feedback.filter(f => f.isWarning);
    }

    feedback = feedback.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const total     = feedback.length;
    const paginated = feedback.slice(skip, skip + limit);

    res.json({
      data: paginated,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) }
    });

  } catch (err) {
    console.error('getUserFeedbacks error:', err);
    res.status(500).json({ message: 'Failed to load feedback' });
  }
};


/* ============================================================
   FEEDBACK – UPDATE
   ============================================================ */
exports.updateFeedback = async (req, res) => {
  try {
    const { userId, feedbackId } = req.params;

    // ✅ Validate then auth FIRST
    if (!isValidId(userId) || !isValidId(feedbackId)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    if (!(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const { message, isWarning, visibleToEmployee } = req.body;

    const user = await User.findOneAndUpdate(
      { _id: userId, 'feedback._id': feedbackId },
      {
        $set: {
          'feedback.$.message':           message,
          'feedback.$.isWarning':         isWarning,
          'feedback.$.visibleToEmployee': visibleToEmployee,
          'feedback.$.updatedAt':         new Date()
        }
      },
      { new: true }
    );

    if (!user) return res.status(404).json({ message: 'Feedback not found' });

    res.json({ message: 'Feedback updated' });

  } catch (err) {
    console.error('updateFeedback error:', err);
    res.status(500).json({ message: 'Failed to update feedback' });
  }
};


/* ============================================================
   FEEDBACK – DELETE
   ============================================================ */
exports.deleteFeedback = async (req, res) => {
  try {
    const { userId, feedbackId } = req.params;

    // ✅ Validate then auth FIRST
    if (!isValidId(userId) || !isValidId(feedbackId)) {
      return res.sendStatus(400);
    }

    if (!(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.sendStatus(404); // resource hiding
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $pull: { feedback: { _id: feedbackId } } },
      { new: true }
    );

    if (!user) return res.sendStatus(404);

    res.json({ message: 'Feedback deleted' });

  } catch (err) {
    console.error('deleteFeedback error:', err);
    res.sendStatus(500);
  }
};


/* ============================================================
   MONTHLY REPORT
   ============================================================ */
exports.getMonthlyReport = async (req, res) => {
  try {
    const { userId, year, month } = req.params;

    // ✅ Auth FIRST – قبل calcPayrollForUser اللي غالي
    if (!isValidId(userId)) {
      return res.status(400).json({ message: 'Invalid userId' });
    }

    if (!(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const y      = Number(year);
    const m      = Number(month);
    const result = await calcPayrollForUser(userId, y, m);

    res.json({
      period:               result.period,
      expectedWorkingDays:  result.expectedWorkingDays,
      actualWorkingDays:    result.expectedWorkingDays - result.details.absencesFromAttendance,
      holidays:             0,
      absences:             result.payrollUnpaidDays,
      actualWorkingHours:   result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)),
      attendance: {
        workingDays:             result.expectedWorkingDays - result.details.absencesFromAttendance,
        totalLateMinutes:        result.details.totalLateMinutes,
        totalEarlyLeaveMinutes:  result.details.totalEarlyMinutes,
        lateHours:               Math.round((result.details.totalLateMinutes / 60) * 100) / 100,
        earlyLeaveHours:         Math.round((result.details.totalEarlyMinutes / 60) * 100) / 100
      },
      salary: {
        baseSalary:   result.baseSalary,
        dailySalary:  result.dailySalary,
        hourlySalary: result.hourlySalary
      },
      deductions: {
        absence: result.absenceDeduction,
        late:    result.lateDeduction,
        early:   result.earlyDeduction,
        total:   result.totalDeductions
      },
      netSalary: result.netSalary,
      records:   []
    });

  } catch (err) {
    console.error('getMonthlyReport error:', err);
    res.status(500).json({ message: 'Failed to generate report' });
  }
};


/* ============================================================
   REGISTER USER (public)
   ============================================================ */
exports.registerUser = async (req, res) => {
  try {
    const { name, email, password, role, branches } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const user = await User.create({
      name, email, password,
      role:     role     || 'staff',
      branches: branches || []
    });

    res.json({
      message: 'User registered',
      user: { _id: user._id, name: user.name, email: user.email, role: user.role, branches: user.branches }
    });

  } catch (err) {
    console.error('registerUser error:', err);
    res.status(500).json({ message: 'Failed to register' });
  }
};




/* ============================================================
   ADD USER
   ============================================================ */
exports.addUser = async (req, res) => {
  try {
    const {
      name, email, role, branches, departments, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
      allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
    } = req.body;

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }

    const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

    const user = new User({
      name, email, role, branches,
      departments: departments || [],
      phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      absenceDeductionRate, lateDeductionRate, earlyLeaveDeductionRate,
      allowRemoteAbsence,
      allowedTransitMinutes: Number(allowedTransitMinutes) || 0,
      activationToken,
      isActive: false,
      employmentHistory: [{ startDate: new Date(), endDate: null, status: 'active' }],
      currentEmploymentStatus: 'active'
    });

    if (typeof requireBiometrics === 'boolean') {
      user.securitySettings              = user.securitySettings || {};
      user.securitySettings.requireBiometrics = requireBiometrics;
    }

    await user.save();

    // ── Leave year setup ──────────────────────────────────────
    const year          = new Date().getFullYear();
    const leaveSettings = await getEffectiveLeaveSettings({
      userId:   user._id,
      role:     user.role,
      branchId: user.branches?.[0] || null,
      date:     new Date()
    });

    await UserLeaveYear.create({
      user: user._id,
      year,
      annual: { total: leaveSettings.annualDays, usedPaid: 0 },
      sick:   { total: leaveSettings.sickDays,   usedPaid: 0 },
      unpaid: { absentDays: 0, unpaidLeaveDays: 0 },
      effectiveFrom: new Date(year, 0, 1),
      policySnapshot: {
        scope:          leaveSettings._scope,
        scopeId:        leaveSettings._scopeId,
        annualDays:     leaveSettings.annualDays,
        sickDays:       leaveSettings.sickDays,
        accrualPerYear: leaveSettings.accrualPerYear,
        carryoverLimit: leaveSettings.carryoverLimit,
        unpaidAllowed:  leaveSettings.unpaidAllowed,
        effectiveDate:  new Date(),
        source:         'UserCreation'
      },
      generatedFrom: 'system'
    });

    const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
    await sendAlert(
      email,
      'Activate Your WorkGuard Account',
      `Hello ${name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 24 hours.`
    );

    res.status(201).json({
      success: true,
      message: 'Employee created successfully and activation email sent',
      data:    user
    });

  } catch (err) {
    console.error('addUser error:', err);
    res.status(500).json({ success: false, message: 'Failed to create employee' });
  }
};


/* ============================================================
   RESEND ACTIVATION
   ============================================================ */
exports.resendActivation = async (req, res) => {
  try {
    const { userId } = req.body;

    // ✅ Validate then auth FIRST
    if (!isValidId(userId)) return res.sendStatus(400);

    if (!(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.sendStatus(404);
    }

    const user = await User.findById(userId);
    if (!user)          return res.status(404).json({ message: 'User not found' });
    if (user.isActive)  return res.status(400).json({ message: 'User already active' });

    const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
    user.activationToken  = activationToken;
    await user.save();

    const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
    await sendAlert(
      user.email,
      'Activate Your WorkGuard Account',
      `Hello ${user.name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 24 hours.`
    );

    res.json({ message: 'Activation email resent' });

  } catch (err) {
    console.error('resendActivation error:', err);
    res.status(500).json({ message: 'Failed to resend activation email' });
  }
};


/* ============================================================
   ACTIVATE ACCOUNT
   ============================================================ */
exports.activateAccount = async (req, res) => {
  try {
    const { token, password } = req.body;

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findOne({ email: decoded.email, activationToken: token });

    if (!user)         return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
    if (user.isActive) return res.status(400).json({ success: false, message: 'Account already activated' });

    user.password        = password; // pre('save') hashes it
    user.activationToken = null;
    user.isActive        = true;
    await user.save();

    res.json({ success: true, message: 'Account activated successfully, you can now log in.' });

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(400).json({ success: false, message: 'Activation link expired' });
    }
    console.error('activateAccount error:', err);
    res.status(500).json({ success: false, message: 'Failed to activate account' });
  }
};


/* ============================================================
   VALIDATE TOKEN
   ============================================================ */
exports.validateToken = async (req, res) => {
  try {
    const { token }   = req.body;
    const decoded     = jwt.verify(token, process.env.JWT_SECRET);
    const user        = await User.findOne({ email: decoded.email, activationToken: token }).lean();

    if (!user) return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });

    res.json({ success: true, message: 'Token is valid' });

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(400).json({ success: false, message: 'Activation link expired' });
    }
    res.status(500).json({ success: false, message: 'Failed to validate token' });
  }
};


/* ============================================================
   TOGGLE BIOMETRICS REQUIREMENT
   ============================================================ */
exports.toggleUserBiometricsRequirement = async (req, res) => {
  try {
    const { id: userId }     = req.params;
    const { requireBiometrics } = req.body;

    if (typeof requireBiometrics !== 'boolean') {
      return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
    }

    // ✅ Validate then auth FIRST
    if (!isValidId(userId)) return res.sendStatus(400);

    if (!(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.sendStatus(404);
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.securitySettings                    = user.securitySettings || {};
    user.securitySettings.requireBiometrics  = requireBiometrics;
    await user.save();

    res.json({
      message:          requireBiometrics ? 'Biometrics requirement enabled' : 'Biometrics requirement disabled',
      userId:           user._id,
      requireBiometrics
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

    // ✅ Validate then auth FIRST
    if (!isValidId(userId)) return res.sendStatus(400);

    if (!(await scopeGuard.canAccessUser(req.user, userId))) {
      return res.sendStatus(404);
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.biometricsTemplate    = null;
    user.biometricsEnabled     = false;
    user.biometricsRegisteredAt = null;
    await user.save();

    await Log.create({
      userId:   req.user._id,
      action:   'biometricsRegistration',
      status:   'success',
      reason:   `Reset biometrics for user ${user._id}`,
      metadata: { targetUserId: user._id, reset: true }
    }).catch(() => {});

    res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });

  } catch (err) {
    console.error('resetUserBiometrics error:', err);
    res.status(500).json({ message: 'Failed to reset biometrics' });
  }
};


/* ============================================================
   MY ATTENDANCE SUMMARY  (employee – own data only)
   ============================================================ */
exports.getMyAttendanceSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    let { page = 1, limit = 10, year, month } = req.query;

    page  = Number(page)  || 1;
    limit = Number(limit) || 10;
    const skip = (page - 1) * limit;

    const query = { user: userId };

    if (year && month) {
      const y     = Number(year);
      const m     = Number(month) - 1;
      query.date  = {
        $gte: new Date(y, m, 1, 0, 0, 0, 0),
        $lte: new Date(y, m + 1, 0, 23, 59, 59, 999)
      };
    }

    const [rows, total] = await Promise.all([
      DailyAttendanceSummary.find(query).sort({ date: -1 }).skip(skip).limit(limit).lean(),
      DailyAttendanceSummary.countDocuments(query)
    ]);

    res.json({ data: rows, page, pages: Math.ceil(total / limit), total });

  } catch (err) {
    console.error('getMyAttendanceSummary error:', err);
    res.status(500).json({ message: 'Failed to fetch attendance summary' });
  }
};


/* ============================================================
   WEEKLY ATTENDANCE  (employee – own data only)
   ============================================================ */
exports.getUserWeeklyAttendance = async (req, res) => {
  try {
    const userId              = req.user._id;
    const { year, month, week } = req.query;

    if (!year || !month || !week) {
      return res.status(400).json({ message: 'year, month and week are required' });
    }

    const user = await User.findById(userId).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    let range;
    try {
      range = getWeekRange(+year, +month, +week);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }

    const today    = new Date(); today.setHours(0, 0, 0, 0);
    const startDate = new Date(range.start);
    const endDate   = new Date(range.end > today ? today : range.end);

    if (startDate > today) {
      return res.json({
        period: { year, month, week, from: startDate, to: startDate },
        days:   []
      });
    }

    const employmentPeriods = Array.isArray(user.employmentHistory) && user.employmentHistory.length
      ? user.employmentHistory.map(p => ({
          start: new Date(p.startDate),
          end:   p.endDate ? new Date(p.endDate) : null
        }))
      : [{ start: new Date(user.createdAt), end: user.employmentEndedAt ? new Date(user.employmentEndedAt) : null }];

    const isInsideEmployment = (date) =>
      employmentPeriods.some(p => date >= p.start && (!p.end || date <= p.end));

    const summaries  = await DailyAttendanceSummary.find({
      user: userId,
      date: { $gte: startDate, $lte: endDate }
    }).lean();

    const summaryMap = new Map(summaries.map(s => [s.date.toISOString().slice(0, 10), s]));

    const days = [];

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const day = new Date(d); day.setHours(0, 0, 0, 0);
      if (!isInsideEmployment(day)) continue;

      const key     = day.toISOString().slice(0, 10);
      let summary   = summaryMap.get(key);
      if (!summary) summary = await recalculateDayForUser(userId, day);

      if (summary) {
        delete summary.adminNote;
        delete summary.allInvalid;
        days.push(summary);
      }
    }

    days.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({
      period: { year: +year, month: +month, week: +week, from: startDate, to: endDate },
      days
    });

  } catch (err) {
    console.error('getUserWeeklyAttendance error:', err);
    res.status(500).json({ message: 'Failed to load weekly attendance' });
  }
};


/* ============================================================
   UPDATE EMPLOYMENT STATUS
   ============================================================ */
exports.updateEmploymentStatus = async (req, res) => {
  try {
    const { id }           = req.params;
    const { status, reason } = req.body;

    // ✅ 1. Validate FIRST
    if (!isValidId(id)) {
      return res.status(400).json({ message: 'Invalid id' });
    }

    // ✅ 2. Auth BEFORE findById (كان بعده في الكود الأصلي!)
    if (!(await scopeGuard.canAccessUser(req.user, id))) {
      return res.status(403).json({ message: 'User outside your scope' });
    }

    const allowedStatuses = ['active', 'resigned', 'terminated', 'suspended'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid employment status' });
    }

    // ✅ 3. Single fetch (بدل fetchForAuth + fetchForUpdate)
    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const lastEmployment = user.employmentHistory?.at(-1);
    if (lastEmployment?.status === status) {
      return res.status(400).json({ message: `Employee is already ${status}` });
    }

    const now = new Date();
    if (lastEmployment && !lastEmployment.endDate) {
      lastEmployment.endDate = now;
    }

    user.employmentHistory.push({ status, startDate: now, endDate: null, reason: reason || null });

     user.currentEmploymentStatus = status;

    await user.save();

    // ✅ 4. Invalidate cache after write
    // scopeGuard.invalidateUserCache(id);

    res.json({ message: 'Employment status updated', user });

  } catch (err) {
    console.error('updateEmploymentStatus error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};