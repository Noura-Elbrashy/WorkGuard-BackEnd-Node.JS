const { v4: uuidv4 } = require('uuid');
const Attendance = require('../models/Attendance');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const jwt = require('jsonwebtoken');
const { sendAlert } = require('../config/nodemailer');
const calcPayrollForUser = require('../helpers/calcPayrollForUser');
const DailyAttendanceSummary = require('../models/DailyAttendanceSummary');
const getWeekRange = require('../helpers/getWeekRange');
const recalculateDayForUser = require('../helpers/recalculateDayForUser');
const UserLeaveYear = require('../models/UserLeaveYear');
// const getEffectiveAttendancePolicy = require('../helpers/getEffectiveAttendancePolicy');
const {
  getEffectiveAttendancePolicy,
  clearPolicyCache
} = require('../helpers/getEffectiveAttendancePolicy');


const getEffectiveLeaveSettings =
  require('../helpers/getEffectiveLeaveSettings');
const normalizeDay = require('../helpers/normalizeDay');
const isPayrollLocked = require('../helpers/isPayrollLocked');


exports.getAllUsers = async (req, res) => {
  try {
    let { page = 1, limit = 10, name, branch, status } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    let query = {
      // employmentStatus: 'active',
      // isActive: true
    };

    // 🟡 status filter
   if (status) {
  switch (status) {
    case 'active':
      query.employmentStatus = 'active';
      query.isActive = true;
      break;

    case 'inactive': // لسه مافعلش
    case 'pending':
      query.isActive = false;
      break;

    case 'former':
      query.employmentStatus = { 
        $in: ['resigned', 'terminated', 'suspended'] 
      };
      break;

    case 'all':
      delete query.employmentStatus;
      delete query.isActive;
      break;
  }
}


    // 🟡 branch filter
    if (branch) {
      query.branches = branch;
    }

    // 🟡 name search
    if (name) {
      const normalizedName = name.trim().replace(/\s+/g, ' ');
      const words = normalizedName.split(' ').filter(Boolean);

      query.$and = words.map(word => ({
        name: {
          $regex: word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
          $options: 'i'
        }
      }));
    }

    const users = await User.find(query)
      .select('-password')
      .populate('branches')
      .skip(skip)
      .limit(limit);

    const totalUsers = await User.countDocuments(query);

    res.json({
      totalUsers,
      totalPages: Math.ceil(totalUsers / limit),
      currentPage: page,
      users
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch users', error: err.message });
  }
};


exports.getUserById = async (req, res) => {
  try {
    const requestedId = req.params.id === 'me' ? req.user.id : req.params.id;

    // لو مش أدمن ومش بيطلب بياناته
    if (req.user.role !== 'admin' && requestedId !== req.user.id) {
      return res.status(403).json({ message: 'You are not allowed to access this data' });
    }

    const user = await User.findById(requestedId)
      .select('-password')
      .populate('branches');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const attendance = await Attendance.find({ user: requestedId })
      .populate('branch')
      .sort({ checkInTime: -1 });
res.json({ user });

    // res.json({ user, attendance });
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({ message: 'Failed to fetch user', error: err.message });
  }
};


//  lightweight search for selects (HR safe)

//   exports.searchUsers = async (req, res) => {
//     const { q = '' } = req.query;

//     const users = await User.find({
//       $or: [
//         { name: { $regex: q, $options: 'i' } },
//         { email: { $regex: q, $options: 'i' } }
//       ]
//     })
//       .select('_id name email')
//       .limit(10)
//       .lean();

//     res.json({
//       data: users
//     });
//   }
// ;
exports.searchUsers = async (req, res) => {
  const { q = '', branch } = req.query;

  const query = {
    $or: [
      { name: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } }
    ]
  };

  if (branch) {
    query.branches = branch;
  }

  const users = await User.find(query)
    .select('_id name email')
    .limit(10)
    .lean();

  res.json({ data: users });
};

//1
// exports.updateUser = async (req, res) => {
//   try {
//     const {
//       name, email, branches, role, password, phone, address, salary,
//       requiredWorkingDays, workingDaysNames, workingHoursPerDay,
//       workStartTime, workEndTime, absenceDeductionRate, lateDeductionRate,
//       earlyLeaveDeductionRate, allowRemoteAbsence,allowedTransitMinutes,  requireBiometrics,

//     } = req.body;

//     const updateData = {};
//     if (name) updateData.name = name;
//     if (email) updateData.email = email;
//     if (role) updateData.role = role;
//     if (branches && Array.isArray(branches)) updateData.branches = branches;
//     if (phone) updateData.phone = phone;
//     if (address) updateData.address = address;
//     if (salary !== undefined) updateData.salary = Number(salary);
//     if (requiredWorkingDays !== undefined) updateData.requiredWorkingDays = Number(requiredWorkingDays);
    
//     if (workingDaysNames !== undefined) {
//   if (Array.isArray(workingDaysNames)) {
//     // الحالة الصح الجديدة: جاية Array من الفرونت
//     updateData.workingDaysNames = workingDaysNames;
//   } else if (typeof workingDaysNames === 'string') {
//     // لو عندك داتا قديمة أو كول قديم بيبعت string
//     updateData.workingDaysNames = workingDaysNames
//       .split(',')
//       .map(d => d.trim())
//       .filter(Boolean);
//   }
// }

//     if (workingHoursPerDay !== undefined) updateData.workingHoursPerDay = Number(workingHoursPerDay);
//     if (workStartTime) updateData.workStartTime = workStartTime;
//     if (workEndTime) updateData.workEndTime = workEndTime;
//     if (absenceDeductionRate !== undefined) updateData.absenceDeductionRate = Number(absenceDeductionRate);
//     if (lateDeductionRate !== undefined) updateData.lateDeductionRate = Number(lateDeductionRate);
//     if (earlyLeaveDeductionRate !== undefined) updateData.earlyLeaveDeductionRate = Number(earlyLeaveDeductionRate);
//     if (allowRemoteAbsence !== undefined) updateData.allowRemoteAbsence = allowRemoteAbsence;
// if (allowedTransitMinutes !== undefined) {
//   updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;
// }
// // if (typeof requireBiometrics === 'boolean') {
// //   updateData.securitySettings.requireBiometrics = requireBiometrics;
// // }
// if (typeof requireBiometrics === 'boolean') {
//   updateData.securitySettings = {
//     ...(updateData.securitySettings || {}),
//     requireBiometrics
//   };
// }

//     if (password) {
//       updateData.password = await bcrypt.hash(password, 10);
//     }

//     const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true }).select('-password').populate('branches');
    
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }
//     res.json({ message: 'User updated successfully', user });
//   } catch (err) {
//     console.error('Error updating user:', err);
//     res.status(500).json({ message: 'Failed to update user', error: err.message });
//   }
// };



exports.updateUser = async (req, res) => {
  try {
    const {
      name, email, branches, role, password, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime,
      allowRemoteAbsence, allowedTransitMinutes, requireBiometrics
    } = req.body;

    const updateData = {};

    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (role) updateData.role = role;
    if (Array.isArray(branches)) updateData.branches = branches;
    if (phone) updateData.phone = phone;
    if (address) updateData.address = address;
    if (salary !== undefined) updateData.salary = Number(salary);

    if (requiredWorkingDays !== undefined)
      updateData.requiredWorkingDays = Number(requiredWorkingDays);

    if (workingDaysNames !== undefined) {
      updateData.workingDaysNames = Array.isArray(workingDaysNames)
        ? workingDaysNames
        : String(workingDaysNames)
            .split(',')
            .map(d => d.trim())
            .filter(Boolean);
    }

    if (workingHoursPerDay !== undefined)
      updateData.workingHoursPerDay = Number(workingHoursPerDay);

    if (workStartTime) updateData.workStartTime = workStartTime;
    if (workEndTime) updateData.workEndTime = workEndTime;

    if (allowedTransitMinutes !== undefined)
      updateData.allowedTransitMinutes = Number(allowedTransitMinutes) || 0;

    if (typeof allowRemoteAbsence === 'boolean')
      updateData.allowRemoteAbsence = allowRemoteAbsence;

    if (typeof requireBiometrics === 'boolean') {
      updateData.securitySettings = {
        ...(updateData.securitySettings || {}),
        requireBiometrics
      };
    }

    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    )
      .select('-password')
      .populate('branches');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // 🔁 Fire & Forget recalculation
   setImmediate(async () => {
  try {
    const today = normalizeDay(new Date());
    const start = normalizeDay(new Date());
    start.setMonth(start.getMonth() - 2);

    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      const day = normalizeDay(d);

      const locked = await isPayrollLocked(user._id, day);
      if (locked) continue;

      await recalculateDayForUser(user._id, day);
    }

    console.log(`[UserRecalcDone] user=${user._id}`);
  } catch (err) {
    console.error(
      `[UserRecalcFailed] user=${user._id}`,
      err.message
    );
  }
});


    return res.json({
      message: 'User updated successfully. Attendance & payroll recalculation started.',
      user
    });

  } catch (err) {
    console.error('Error updating user:', err);
    return res.status(500).json({
      message: 'Failed to update user',
      error: err.message
    });
  }
};




//reused functions
// exports.deactivateUser = async (req, res) => {
//   try {
//     const { reason, status } = req.body;

//     const user = await User.findById(req.params.id);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // 🔴 قفل آخر فترة عمل
//     const lastPeriod = user.employmentHistory?.[user.employmentHistory.length - 1];

//     if (lastPeriod && !lastPeriod.endDate) {
//       lastPeriod.endDate = new Date();
//       lastPeriod.status = status || 'terminated';
//       lastPeriod.reason = reason || null;
//     }

//     // ⚠️ نخلي القديم شغال مؤقتًا
//     user.employmentStatus = status || 'terminated';
//     user.employmentEndedAt = new Date();
//     user.employmentEndReason = reason || null;
//     user.isActive = false;

//     await user.save();

//     res.json({
//       message: 'Employee deactivated successfully',
//       user
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to deactivate user' });
//   }
// };


// exports.rehireUser = async (req, res) => {
//   try {
//     const user = await User.findById(req.params.id);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // 🟢 فتح فترة عمل جديدة
//     user.employmentHistory.push({
//       startDate: new Date(),
//       endDate: null,
//       status: 'active'
//     });

//     // ⚠️ الحقول القديمة (مؤقتًا)
//     user.employmentStatus = 'active';
//     user.employmentEndedAt = null;
//     user.employmentEndReason = null;
//     user.isActive = true;

//     await user.save();

//     res.json({
//       message: 'Employee rehired successfully',
//       user
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Failed to rehire user' });
//   }
// };


exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ message: 'Failed to delete user', error: err.message });
  }
};

// exports.addFeedback = async (req, res) => {
//   try {
//     const { message, isWarning } = req.body;
//     const user = await User.findByIdAndUpdate(
//       req.params.id,
//       { $push: { feedback: { message, isWarning } } },
//       { new: true }
//     );
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }
//     res.json({ message: 'Feedback added', user });
//   } catch (err) {
//     console.error('Error adding feedback:', err);
//     res.status(500).json({ message: 'Failed to add feedback', error: err.message });
//   }
// };
exports.addFeedback = async (req, res) => {
  try {
    const { message, isWarning, visibleToEmployee } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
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

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Feedback added', feedback: user.feedback });
  } catch (err) {
    console.error('Error adding feedback:', err);
    res.status(500).json({ message: 'Failed to add feedback' });
  }
};

// exports.getUserFeedbacks = async (req, res) => {
//   const user = await User.findById(req.params.userId).select('name feedback');
//   if (!user) return res.status(404).json({ message: 'User not found' });
//   res.json(user);
// };
exports.getUserFeedbacks = async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Number(req.query.limit) || 5, 20);
    const skip = (page - 1) * limit;

    const user = await User.findById(req.params.userId).select('feedback');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const isAdmin = req.user.role === 'admin';

    // 1️⃣ فلترة حسب الصلاحيات
    let feedback = isAdmin
      ? user.feedback
      : user.feedback.filter(f => f.visibleToEmployee);

    // 2️⃣ فلترة التحذيرات فقط (اختياري)
    if (req.query.onlyWarnings === 'true') {
      feedback = feedback.filter(f => f.isWarning);
    }

    // 3️⃣ ترتيب من الأحدث للأقدم
    feedback = feedback.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    const total = feedback.length;

    // 4️⃣ Pagination
    const paginated = feedback.slice(skip, skip + limit);

    res.json({
      data: paginated,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('getUserFeedbacks error:', err);
    res.status(500).json({ message: 'Failed to load feedback' });
  }
};



// exports.updateFeedback = async (req, res) => {
//   const { userId, feedbackId } = req.params;
//   const { message, isWarning } = req.body;

//   const user = await User.findOneAndUpdate(
//     { _id: userId, 'feedback._id': feedbackId },
//     {
//       $set: {
//         'feedback.$.message': message,
//         'feedback.$.isWarning': isWarning,
//         'feedback.$.updatedAt': new Date()
//       }
//     },
//     { new: true }
//   );

//   if (!user) return res.status(404).json({ message: 'Feedback not found' });

//   res.json({ message: 'Feedback updated' });
// };
exports.updateFeedback = async (req, res) => {
  const { userId, feedbackId } = req.params;
  const { message, isWarning, visibleToEmployee } = req.body;

  const user = await User.findOneAndUpdate(
    { _id: userId, 'feedback._id': feedbackId },
    {
      $set: {
        'feedback.$.message': message,
        'feedback.$.isWarning': isWarning,
        'feedback.$.visibleToEmployee': visibleToEmployee,
        'feedback.$.updatedAt': new Date()
      }
    },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({ message: 'Feedback not found' });
  }

  res.json({ message: 'Feedback updated' });
};

exports.deleteFeedback = async (req, res) => {
  await User.findByIdAndUpdate(
    req.params.userId,
    { $pull: { feedback: { _id: req.params.feedbackId } } }
  );
  res.json({ message: 'Feedback deleted' });
};
exports.getMonthlyReport = async (req, res) => {
  try {
    const { userId, year, month } = req.params;
    const y = Number(year);
    const m = Number(month);
    const result = await calcPayrollForUser(userId, y, m);
    // لو حابة تحتفظي بنفس شكل الاستجابة القديمة، ممكن تعيدي بناء بعض الحقول:
    res.json({
      period: result.period,
      expectedWorkingDays: result.expectedWorkingDays,
      actualWorkingDays: result.expectedWorkingDays - result.details.absencesFromAttendance, // تقريب
      holidays: 0, // لو عندك holidays logic اضيفيها
      absences: result.payrollUnpaidDays,
      actualWorkingHours: result.hourlySalary * (result.dailySalary / (result.hourlySalary || 1)), // اختياري
      attendance: {
        workingDays: result.expectedWorkingDays - result.details.absencesFromAttendance,
        totalLateMinutes: result.details.totalLateMinutes,
        totalEarlyLeaveMinutes: result.details.totalEarlyMinutes,
        lateHours: Math.round((result.details.totalLateMinutes/60) * 100) / 100,
        earlyLeaveHours: Math.round((result.details.totalEarlyMinutes/60) * 100) / 100
      },
      salary: {
        baseSalary: result.baseSalary,
        dailySalary: result.dailySalary,
        hourlySalary: result.hourlySalary
      },
      deductions: {
        absence: result.absenceDeduction,
        late: result.lateDeduction,
        early: result.earlyDeduction,
        total: result.totalDeductions
      },
      netSalary: result.netSalary,
      records: [] // لو حبيتي ترجعي سجلات الحضور الأصلية، جبيها هنا
    });
  } catch (err) {
    console.error('Error generating payroll report:', err);
    res.status(500).json({ message: 'Failed to generate report', error: err.message });
  }
};

exports.registerUser = async (req, res) => {
  try {
    const { name, email, password, role, branches } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }
    
    // Create with plain password (pre('save') will hash)
    const user = await User.create({ 
      name, 
      email, 
      password,  // <--- plain text
      role: role || 'staff', 
      branches: branches || [] 
    });
    
    res.json({ message: 'User registered', user: { _id: user._id, name: user.name, email: user.email, role: user.role, branches: user.branches } });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Failed to register', error: err.message });
  }
};


// exports.registerDevice = async (req, res) => {
//   try {
//     const { deviceFingerprint } = req.body;
//     if (!deviceFingerprint) return res.status(400).json({ success: false, message: 'Device fingerprint required' });

//     const user = await User.findById(req.user.userId);
//     if (!user) return res.status(404).json({ success: false, message: 'User not found' });

//     if (user.registeredDevices.some(d => d.deviceFingerprint === deviceFingerprint)) {
//       return res.status(400).json({ success: false, message: 'Device already registered' });
//     }

//     user.registeredDevices.push({ deviceFingerprint, approved: false });
//     await user.save();

//     res.status(201).json({ success: true, message: 'Device registered, awaiting approval' });
//   } catch (err) {
//     res.status(500).json({ success: false, message: 'Error registering device' });
//   }
// };

exports.registerDevice = async (req, res) => {
  try {
    const { userAgent, platform } = req.body;

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // 🔒 limit devices
    const max = user.securitySettings?.maxDevicesAllowed || 3;
    if (user.registeredDevices.length >= max) {
      return res.status(403).json({
        message: 'Maximum number of devices reached'
      });
    }

    const deviceId = uuidv4();

    user.registeredDevices.push({
      deviceId,
      userAgent,
      platform,
      approved: false,
      isActive: true,
      registeredAt: new Date(),
      lastUsed: new Date()
    });

    await user.save();

    res.status(201).json({
      message: 'Device registered, awaiting admin approval',
      deviceId
    });
  } catch (err) {
    console.error('registerDevice error:', err);
    res.status(500).json({ message: 'Error registering device' });
  }
};

// ===============================
// ✅ Approve / Enable Device
// ===============================
// exports.approveDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.body;

//     if (!userId || !deviceId) {
//       return res.status(400).json({ message: 'userId and deviceId are required' });
//     }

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

//     // ✅ لو already approved & active
//     if (device.approved && device.isActive) {
//       return res.status(200).json({
//         message: 'Device already approved and active'
//       });
//     }

//     // ✅ Approve + Enable
//     device.approved = true;
//     device.isActive = true;
//     device.approvedAt = new Date();
//     device.approvedBy = req.user?.userId || req.user?.id || null;

//     await user.save();

//     return res.json({
//       message: 'Device approved and enabled successfully',
//       device: {
//         deviceId: device.deviceId,
//         approved: device.approved,
//         isActive: device.isActive
//       }
//     });

//   } catch (err) {
//     console.error('approveDevice error:', err);
//     return res.status(500).json({
//       message: 'Error approving device'
//     });
//   }
// };



// // ===============================
// // ❌ Disable Device
// // ===============================
// exports.disableDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.body;

//     if (!userId || !deviceId) {
//       return res.status(400).json({ message: 'userId and deviceId are required' });
//     }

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

//     if (!device.isActive) {
//       return res.status(200).json({
//         message: 'Device already disabled'
//       });
//     }

//     device.isActive = false;

//     await user.save();

//     return res.json({
//       message: 'Device disabled successfully',
//       device: {
//         deviceId: device.deviceId,
//         approved: device.approved,
//         isActive: device.isActive
//       }
//     });

//   } catch (err) {
//     console.error('disableDevice error:', err);
//     return res.status(500).json({
//       message: 'Error disabling device'
//     });
//   }
// };


// // exports.rejectDevice = async (req, res) => {
// //   try {
// //     const { userId, deviceId } = req.body;

// //     const user = await User.findById(userId);
// //     if (!user) {
// //       return res.status(404).json({ message: 'User not found' });
// //     }

// //     const before = user.registeredDevices.length;

// //     user.registeredDevices = user.registeredDevices.filter(
// //       d => d.deviceId !== deviceId
// //     );

// //     if (user.registeredDevices.length === before) {
// //       return res.status(404).json({ message: 'Device not found' });
// //     }

// //     await user.save();

// //     res.json({ message: 'Device rejected and removed' });
// //   } catch (err) {
// //     console.error('rejectDevice error:', err);
// //     res.status(500).json({ message: 'Error rejecting device' });
// //   }
// // };


// exports.rejectDevice = async (req, res) => {
//   try {
//     const { userId, deviceId } = req.body;

//     if (!userId || !deviceId) {
//       return res.status(400).json({
//         message: 'userId and deviceId are required'
//       });
//     }

//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     if (!Array.isArray(user.registeredDevices)) {
//       user.registeredDevices = [];
//     }

//     const before = user.registeredDevices.length;

//     user.registeredDevices = user.registeredDevices.filter(
//       d => d.deviceId !== deviceId
//     );

//     if (user.registeredDevices.length === before) {
//       return res.status(404).json({
//         message: 'Device not found'
//       });
//     }

//     await user.save();

//     return res.json({
//       message: 'Device deleted successfully'
//     });
//   } catch (err) {
//     console.error('rejectDevice error:', err);
//     return res.status(500).json({
//       message: 'Error deleting device'
//     });
//   }
// };


// // exports.rejectDevice = async (req, res) => {
// //   try {
// //     const { userId, deviceFingerprint } = req.body;
// //     const user = await User.findById(userId);
// //     if (!user) return res.status(404).json({ success: false, message: 'User not found' });

// //     user.registeredDevices = user.registeredDevices.filter(d => d.deviceFingerprint !== deviceFingerprint);
// //     await user.save();

// //     res.json({ success: true, message: 'Device rejected' });
// //   } catch (err) {
// //     res.status(500).json({ success: false, message: 'Error rejecting device' });
// //   }
// // };


// exports.getPendingDevices = async (req, res) => {
//   try {
//     const {
//       page = 1,
//       limit = 10,
//       search = '',
//       branchId
//     } = req.query;

//     const pageNum = Math.max(Number(page), 1);
//     const limitNum = Math.min(Number(limit), 50); // حماية
//     const skip = (pageNum - 1) * limitNum;

//     /* =========================
//        🔍 Build User Query
//     ========================= */
//     const userQuery = {
//       'registeredDevices.approved': false
//     };

//     // 🔎 Search by name or email
//     if (search) {
//       const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
//       userQuery.$or = [
//         { name: { $regex: safeSearch, $options: 'i' } },
//         { email: { $regex: safeSearch, $options: 'i' } }
//       ];
//     }

//     // 🏢 Filter by branch
//     if (branchId) {
//       userQuery.branches = branchId;
//     }

//     /* =========================
//        📥 Fetch Users
//     ========================= */
//     const users = await User.find(userQuery)
//       .select('name email branches registeredDevices')
//       .populate('branches', 'name');

//     /* =========================
//        🔄 Extract Pending Devices
//     ========================= */
//     const pendingDevices = users.flatMap(user =>
//       user.registeredDevices
//         .filter(d => !d.approved)
//         .map(d => ({
//           userId: user._id,
//           userName: user.name,
//           userEmail: user.email,
//           branches: user.branches,
//           deviceId: d.deviceId,
//           userAgent: d.userAgent,
//           platform: d.platform,
//           registeredAt: d.registeredAt
//         }))
//     );

//     const total = pendingDevices.length;

//     /* =========================
//        📄 Pagination (in-memory)
//     ========================= */
//     const paginatedDevices = pendingDevices.slice(
//       skip,
//       skip + limitNum
//     );

//     /* =========================
//        ✅ Response
//     ========================= */
//     res.json({
//       data: paginatedDevices,
//       pagination: {
//         total,
//         page: pageNum,
//         limit: limitNum,
//         totalPages: Math.ceil(total / limitNum)
//       }
//     });

//   } catch (err) {
//     console.error('getPendingDevices error:', err);
//     res.status(500).json({
//       message: 'Error fetching pending devices'
//     });
//   }
// };

//22222222222222222222222222
// ===============================
// ✅ Approve device (Admin)
// ===============================
exports.approveUserDevice = async (req, res) => {
  try {
    const { userId, deviceId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const device = user.registeredDevices.find(
      d => d.deviceId === deviceId
    );

    if (!device) {
      return res.status(404).json({ message: 'Device not found' });
    }

    if (device.approved) {
      return res.status(400).json({
        message: 'Device already approved'
      });
    }

    device.approved = true;
    device.isActive = true;
    device.approvedAt = new Date();

    await user.save();

    return res.json({
      message: 'Device approved successfully',
      device: {
        deviceId: device.deviceId,
        approved: device.approved,
        isActive: device.isActive
      }
    });

  } catch (err) {
    console.error('approveUserDevice error:', err);
    res.status(500).json({ message: 'Error approving device' });
  }
};

// ===============================
// ❌ Remove registered device (Admin)
// Rejecting a pending device = removing it completely
// ===============================
exports.removeUserDevice = async (req, res) => {
  try {
    const { userId, deviceId } = req.params;

    if (!userId || !deviceId) {
      return res.status(400).json({
        message: 'userId and deviceId are required'
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const deviceIndex = user.registeredDevices.findIndex(
      d => d.deviceId === deviceId
    );

    if (deviceIndex === -1) {
      return res.status(404).json({
        message: 'Device not found'
      });
    }

    const removedDevice = user.registeredDevices[deviceIndex];

    user.registeredDevices.splice(deviceIndex, 1);
    await user.save();

    return res.json({
      message: 'Device removed successfully',
      removedDevice: {
        deviceId: removedDevice.deviceId,
        userAgent: removedDevice.userAgent,
        platform: removedDevice.platform
      }
    });

  } catch (err) {
    console.error('removeUserDevice error:', err);
    return res.status(500).json({
      message: 'Error removing device'
    });
  }
};
// ===============================
// 🔄 Toggle device active status (Admin)
// ===============================


exports.toggleUserDeviceStatus = async (req, res) => {
  try {
    const { userId, deviceId } = req.params;
    const { isActive } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const device = user.registeredDevices.find(
      d => d.deviceId === deviceId
    );

    if (!device) {
      return res.status(404).json({ message: 'Device not found' });
    }

    if (!device.approved) {
      return res.status(400).json({
        message: 'Cannot change status of unapproved device'
      });
    }

    device.isActive = Boolean(isActive);
    await user.save();

    res.json({
      message: 'Device status updated',
      device
    });

  } catch (err) {
    console.error('toggleUserDeviceStatus error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ===============================
// 📱 Get user devices (Admin)
// ===============================
exports.getUserDevices = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId)
      .select('name email registeredDevices');

    if (!user) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    return res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email
      },
      devices: user.registeredDevices
    });

  } catch (err) {
    console.error('getUserDevices error:', err);
    return res.status(500).json({
      message: 'Error fetching user devices'
    });
  }
};
exports.getPendingDevices = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const skip = (Number(page) - 1) * Number(limit);

    const users = await User.find({
      'registeredDevices.approved': false
    })
      .select('name email registeredDevices')
      .lean();

    const pendingDevices = [];

    users.forEach(user => {
      user.registeredDevices.forEach(device => {
        if (!device.approved) {
          pendingDevices.push({
            userId: user._id,
            userName: user.name,
            userEmail: user.email,
            deviceId: device.deviceId,
            userAgent: device.userAgent,
            platform: device.platform,
            registeredAt: device.registeredAt,
            lastUsed: device.lastUsed,
             status: !device.approved
    ? 'pending'
    : device.isActive
    ? 'approved'
    : 'disabled'
          });
        }
      });
    });

    const total = pendingDevices.length;
    const paginated = pendingDevices.slice(skip, skip + Number(limit));

    res.json({
      data: paginated,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error('getPendingDevices error:', err);
    res.status(500).json({
      message: 'Failed to fetch pending devices'
    });
  }
};

// exports.getPendingDevices = async (req, res) => {
//   try {
//     const { page = 1, limit = 10, search} = req.query;
//     const query = { 'registeredDevices.approved': false };

//   // Add name or email filter
//  if (search) {
//       // Escape special regex characters in the search term
//       const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
//       query.$or = [
//         { name: { $regex: escapedSearch, $options: 'i' } }, // Case-insensitive name search
//         { email: { $regex: escapedSearch, $options: 'i' } } // Case-insensitive email search
//       ];
//     }

//     const users = await User.find(query).select('name email registeredDevices branches').populate('branches');
//     const pending = users.flatMap(u => u.registeredDevices.filter(d => !d.approved).map(d => ({
//       userId: u._id,
//       userName: u.name,
//       userEmail: u.email,
//       deviceFingerprint: d.deviceFingerprint,
//       branches: u.branches // Include branches for display
//     })));

//     const total = pending.length;
//     const paginated = pending.slice((page - 1) * limit, page * limit);

//     res.json({
//       pendingDevices: paginated,
//       pagination: { total, page: Number(page), pages: Math.ceil(total / limit) }
//     });
//   } catch (err) {
//     res.status(500).json({ success: false, message: 'Error fetching pending devices' });
//   }
// };

// New: Create employee and send activation email
exports.addUser = async (req, res) => {
  try {
    const {
      name,
      email,
      role,
      branches,
      phone,
      address,
      salary,
      requiredWorkingDays,
      workingDaysNames,
      workingHoursPerDay,
      workStartTime,
      workEndTime,
      absenceDeductionRate,
      lateDeductionRate,
      earlyLeaveDeductionRate,
      allowRemoteAbsence,
      allowedTransitMinutes,
       requireBiometrics,
    } = req.body;

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }
  // if (typeof requireBiometrics === 'boolean') {
  //     user.securitySettings.requireBiometrics = requireBiometrics;
  //   }
    // Generate activation token valid for 24h
    const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

    // Create user without password (will set it after activation)
    const user = new User({
      name,
      email,
      role,
      branches,
      phone,
      address,
      salary,
      requiredWorkingDays,
      workingDaysNames,
      workingHoursPerDay,
      workStartTime,
      workEndTime,
      absenceDeductionRate,
      lateDeductionRate,
      earlyLeaveDeductionRate,
      allowRemoteAbsence,
      allowedTransitMinutes: Number (allowedTransitMinutes) || 0, 
      activationToken,
      isActive: false,
    });
  //  ضبط شرط البصمة لو مبعوت من الفورم
    if (typeof requireBiometrics === 'boolean') {
      user.securitySettings.requireBiometrics = requireBiometrics;
    }
    user.employmentHistory = [
  {
    startDate: new Date(),
    endDate: null,
    status: 'active'
  }
];

    await user.save();
    // إنشاء سجل سنة إجازات افتراضي
const year = new Date().getFullYear();

// جيبي سياسة الإجازات
const leaveSettings = await getEffectiveLeaveSettings({
  userId: user._id,
  role: user.role,
  branchId: user.branches?.[0] || null,
  date: new Date()
});

await UserLeaveYear.create({
  user: user._id,
  year,

  annual: {
    total: leaveSettings.annualDays,
    usedPaid: 0
  },

  sick: {
    total: leaveSettings.sickDays,
    usedPaid: 0
  },

  unpaid: {
    absentDays: 0,
    unpaidLeaveDays: 0
  },

  effectiveFrom: new Date(year, 0, 1),

  policySnapshot: {
    scope: leaveSettings._scope,
    scopeId: leaveSettings._scopeId,
    annualDays: leaveSettings.annualDays,
    sickDays: leaveSettings.sickDays,
    accrualPerYear: leaveSettings.accrualPerYear,
    carryoverLimit: leaveSettings.carryoverLimit,
    unpaidAllowed: leaveSettings.unpaidAllowed,
    effectiveDate: new Date(),
    source: 'UserCreation'
  },

  generatedFrom: 'system'
});

    // Send activation email
    const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
    await sendAlert(
      email,
      'Activate Your WorkGuard Account',
      `Hello ${name},\n\nPlease activate your account by clicking the following link:\n${activationUrl}\n\nThe link is valid for 24 hours.`
    );

    res.status(201).json({
      success: true,
      message: 'Employee created successfully and activation email sent',
      data: user,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to create employee' });
  }
};


// New: Resend activation email
exports.resendActivation = async (req, res) => {
  const { userId } = req.body;
  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isActive) return res.status(400).json({ message: 'User already active' });

    const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
    user.activationToken = activationToken;
    await user.save();

    const activationUrl = `${process.env.FRONTEND_URL}/activate/${activationToken}`;
    await sendAlert(
      user.email,
      'Activate Your WorkGuard Account',
      `Hello ${user.name},\n\nPlease activate your account by clicking the following link:\n${activationUrl}\n\nThe link is valid for 24 hours.`
    );

    res.json({ message: 'Activation email resent' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to resend activation email' });
  }
};

// Activate account with hashing

exports.activateAccount = async (req, res) => {
  try {
    const { token, password } = req.body;

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findOne({ email: decoded.email, activationToken: token });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
    }

    // Check if user already activated
    if (user.isActive) {
      return res.status(400).json({ success: false, message: 'Account already activated' });
    }

    // Set plain password (pre('save') will hash it)
    user.password = password;  // <--- تغيير هنا: plain text بدلاً من hashed

    // Clear activation token & mark active
    user.activationToken = null;
    user.isActive = true;
    await user.save();  // <--- pre('save') يهاش مرة واحدة

    res.json({ success: true, message: 'Account activated successfully, you can now log in.' });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(400).json({ success: false, message: 'Activation link expired' });
    }
    console.error(err);
    res.status(500).json({ success: false, message: 'Failed to activate account' });
  }
};

exports.validateToken = async (req, res) => {
  try {
    const { token } = req.body;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findOne({ email: decoded.email, activationToken: token });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
    }

    res.json({ success: true, message: 'Token is valid' });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(400).json({ success: false, message: 'Activation link expired' });
    }
    res.status(500).json({ success: false, message: 'Failed to validate token' });
  }
};
// exports.toggleUserBiometricsRequirement = async (req, res) => {
//   try {
// const { id: userId } = req.params;
//     const { requireBiometrics } = req.body; // boolean

//     if (typeof requireBiometrics !== 'boolean') {
//       return res.status(400).json({ message: 'requireBiometrics (boolean) مطلوب' });
//     }

//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'المستخدم غير موجود' });
//     }

//     user.securitySettings = user.securitySettings || {};
//     user.securitySettings.requireBiometrics = requireBiometrics;
//     await user.save();

//     await Log.create({
//       userId: req.user.userId || req.user.id,
//       action: 'adminAction',
//       status: 'success',
//       reason: `Set requireBiometrics=${requireBiometrics} for user ${user._id}`,
//       metadata: { targetUserId: user._id, requireBiometrics }
//     }).catch(() => {});

//     res.json({
//       message: requireBiometrics
//         ? 'تم تفعيل شرط البصمة لهذا الموظف'
//         : 'تم إلغاء شرط البصمة لهذا الموظف',
//       userId: user._id,
//       requireBiometrics: user.securitySettings.requireBiometrics
//     });
//   } catch (err) {
//     console.error('toggleUserBiometricsRequirement error:', err);
//     res.status(500).json({ message: 'فشل تحديث إعدادات البصمة', error: err.message });
//   }
// };

exports.toggleUserBiometricsRequirement = async (req, res) => {
  try {
    const { id: userId } = req.params;
    const { requireBiometrics } = req.body;

    if (typeof requireBiometrics !== 'boolean') {
      return res.status(400).json({ message: 'requireBiometrics (boolean) is required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.securitySettings = user.securitySettings || {};
    user.securitySettings.requireBiometrics = requireBiometrics;
    await user.save();

    res.json({
      message: requireBiometrics
        ? 'Biometrics requirement enabled'
        : 'Biometrics requirement disabled',
      userId: user._id,
      requireBiometrics
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update biometrics settings' });
  }
};

exports.resetUserBiometrics = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.biometricsTemplate = null;
    user.biometricsEnabled = false;
    user.biometricsRegisteredAt = null;
    await user.save();

    await Log.create({
      userId: req.user.userId || req.user.id,
      action: 'biometricsRegistration',
      status: 'success',
      reason: `Reset biometrics for user ${user._id}`,
      metadata: { targetUserId: user._id, reset: true }
    }).catch(() => {});

    res.json({ message: 'Biometrics data has been cleared and will be requested to register again on first use' });
  } catch (err) {
    console.error('resetUserBiometrics error:', err);
    res.status(500).json({ message: 'Failed to reset biometrics', error: err.message });
  }
};

exports.getMyAttendanceSummary = async (req, res) => {
  try {
    const userId = req.user.id; // الموظف نفسه

    let {
      page = 1,
      limit = 10,
      year,
      month
    } = req.query;

    page = Number(page) || 1;
    limit = Number(limit) || 10;
    const skip = (page - 1) * limit;

    const query = { user: userId };

    // فلترة بالشهر
    if (year && month) {
      const y = Number(year);
      const m = Number(month) - 1;

      const start = new Date(y, m, 1, 0, 0, 0, 0);
      const end = new Date(y, m + 1, 0, 23, 59, 59, 999);

      query.date = { $gte: start, $lte: end };
    }

    const [rows, total] = await Promise.all([
      DailyAttendanceSummary.find(query)
        .sort({ date: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      DailyAttendanceSummary.countDocuments(query)
    ]);

    res.json({
      data: rows,
      page,
      pages: Math.ceil(total / limit),
      total
    });

  } catch (err) {
    console.error('getMyAttendanceSummary error:', err);
    res.status(500).json({
      message: 'Failed to fetch attendance summary',
      error: err.message
    });
  }
};


/**
 * 👤 User Weekly Attendance
 *
 * Rules:
 * - current user only (from token)
 * - no future days
 * - no days outside employment periods
 * - dayStatus comes ONLY from recalculateDayForUser
 */
exports.getUserWeeklyAttendance = async (req, res) => {
  try {
    /* ===============================
       1️⃣ Identity & Validation
    =============================== */
    const userId = req.user.id;
    const { year, month, week } = req.query;

    if (!year || !month || !week) {
      return res.status(400).json({
        message: 'year, month and week are required'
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

    // 🔒 Entire week in the future → empty
    if (startDate > today) {
      return res.json({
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
       6️⃣ Build Days (SOURCE OF TRUTH)
    =============================== */
    const days = [];

    for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
      const day = new Date(d);
      day.setHours(0, 0, 0, 0);

      // ❌ Outside employment
      if (!isInsideEmployment(day)) continue;

      const key = day.toISOString().slice(0, 10);
      let summary = summaryMap.get(key);

      // 🧠 Not calculated yet → calculate from core logic
      if (!summary) {
        summary = await recalculateDayForUser(userId, day);
      }

      if (summary) {
        // 🧹 remove admin-only flags
        delete summary.adminNote;
        delete summary.allInvalid;

        days.push(summary);
      }
    }

    /* ===============================
       7️⃣ Sort (Today First)
    =============================== */
    days.sort((a, b) => new Date(b.date) - new Date(a.date));

    /* ===============================
       8️⃣ Response
    =============================== */
    return res.json({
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
    console.error('getUserWeeklyAttendance error:', err);
    return res.status(500).json({
      message: 'Failed to load weekly attendance',
      error: err.message
    });
  }
};

exports.updateEmploymentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const now = new Date();

    // اقفل آخر فترة active
    if (user.employmentHistory?.length) {
      const last = user.employmentHistory[user.employmentHistory.length - 1];
      if (!last.endDate) {
        last.endDate = now;
      }
    }

    // أضف سجل جديد
    user.employmentHistory.push({
      status,
      startDate: now,
      reason: reason || null
    });

    user.employmentStatus = status;
    user.employmentEndReason = status !== 'active' ? reason : null;

    await user.save();

    return res.json({
      message: 'Employment status updated',
      user
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};
