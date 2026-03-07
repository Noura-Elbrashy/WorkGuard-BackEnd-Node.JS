const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'الاسم مطلوب'],
  },
  email: {
    type: String,
    required: [true, 'البريد الإلكتروني مطلوب'],
    unique: true,
    match: [/.+\@.+\..+/, 'يرجى إدخال بريد إلكتروني صالح'],
  },
  password: {
    type: String,
    required: function() {
        return this.isActive
    }, // يطلب الباسورد بس لما الحساب يكون مفعل
    minlength: 6,
  },
  passwordSet: { type: Boolean, default: false },
  activationTokenExpires: Date,
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  role: {
    type: String,
    enum: ['staff', 'admin'],
    default: 'staff',
  },
  adminScope: {
  type: {
    type: String,
    enum: ['GLOBAL', 'BRANCH'],
    default: 'GLOBAL'
  },
  branches: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch'
    }
  ]
},
departments: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
  },
],
//   employmentStatus: {
//   type: String,
//   enum: ['active', 'resigned', 'terminated', 'suspended'],
//   default: 'active'
// },
employmentHistory: [
  {
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ['active', 'resigned', 'terminated', 'suspended'],
      required: true
    },
    reason: String
  }
]
,
employmentStartDate: {
  type: Date,
  default: null
},

employmentEndedAt: Date,
employmentEndReason: String,

rehireDate: Date,

  branches: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch'
    },
  ],
  phone: String,
  address: String,
  salary: Number,

// leaveBalance: {
//   annualDays: { type: Number, default: 21 },
//   sickDays: { type: Number, default: 10 },
//   specialDays: { type: Number, default: 0 },

//   unpaidAllowed: { type: Boolean, default: true },

//   lastBalanceUpdatedAt: { type: Date, default: Date.now },

//   // annualYear: Number,
//   // sickYear: Number
// },

// leaveYear: {
//   type: Number,
//   required: true,
//   index: true
// }
leaveYear: {
  type: Number,
  required: true,
  default: new Date().getFullYear()
}

,
  requiredWorkingDays: {
    type: Number,
    default: 5,
  },
  workingDaysNames: {
    type: [String],
    default: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
  },
  workingHoursPerDay: {
    type: Number,
    default: 8,
  },
  workStartTime: { type: String, required: true },
  workEndTime: { type: String, required: true },
  isNightShift: { type: Boolean, default: false },
  absenceDeductionRate: {
    type: Number,
    default: 0,
  },
  lateDeductionRate: {
    type: Number,
    default: 0,
  },
  earlyLeaveDeductionRate: {
    type: Number,
    default: 0,
  },
  allowRemoteAbsence: {
    type: Boolean,
    default: false,
  },
  allowedTransitMinutes: {
  type: Number,
  default: null, 
  min : 0
}
,
  feedback: [
  {
    message: {
      type: String,
      required: true
    },
    isWarning: {
      type: Boolean,
      default: false
    },
    visibleToEmployee: {
      type: Boolean,
      default: false // 👈 الافتراضي مخفي
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date
    }
  }
]

  ,registeredDevices: [
  {
    deviceId: {
      type: String,
      required: true
    },

    userAgent: String,
    platform: String,

    approved: {
      type: Boolean,
      default: false
    },

    approvedAt: Date,
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },

    registeredAt: {
      type: Date,
      default: Date.now
    },

    lastUsed: {
      type: Date,
      default: Date.now
    },

    isActive: {
      type: Boolean,
      default: true
    },

    // Security flags 
    securityFlags: {
      suspiciousActivity: {
        type: Boolean,
        default: false
      },
      multipleFailedAttempts: {
        type: Number,
        default: 0
      },
      lastFailedAttempt: Date
    }
  }
]
,
//   remotePermissions: [
//     {
//       branchId: {
//         type: mongoose.Schema.Types.ObjectId,
//         ref: 'Branch',
//       },
//       date: Date,
    
//       grantedBy: {
//         type: mongoose.Schema.Types.ObjectId,
//         ref: 'User'
//       },
//       grantedAt: {
//         type: Date,
//         default: Date.now
//       },
//       reason: String,
//       revoked: {
//   type: Boolean,
//   default: false
// },
// revokedAt: Date,
// revokedBy: {
//   type: mongoose.Schema.Types.ObjectId,
//   ref: 'User'
// },
// revokedReason: String

//       // isActive: {
//       //   type: Boolean,
//       //   default: true
//       // }
//     },
//   ],



  activationToken: {
    type: String,
  },
  isActive: {
    type: Boolean,
    default: false,
  },
  
  // ✅ هل البصمة مطلوبة ولا لأ (الادمن يقدر يطفيها لموظف معيّن)
  biometricsRequired: {
    type: Boolean,
    default: true
  },


  // ✅ طلب إعادة تعيين بصمة
 biometricsEnabled: {
  type: Boolean,
  default: false
},
biometricsRegisteredAt: Date,
biometricsLastVerifiedAt: Date,


  // إحصائيات المستخدم
  stats: {
    totalCheckIns: {
      type: Number,
      default: 0
    },
    totalLateMinutes: {
      type: Number,
      default: 0
    },
    totalEarlyLeaves: {
      type: Number,
      default: 0
    },
    totalTransitDeductionMinutes: {
    type: Number,
    default: 0
  },
    lastCheckIn: Date,
    lastCheckOut: Date
  },
  // إعدادات الأمان
  securitySettings: {
    maxDevicesAllowed: {
      type: Number,
      default: 3
    },
    requireBiometrics: {
      type: Boolean,
      default: true
    },
    sessionTimeout: {
      type: Number,
      default: 480 // 8 hours in minutes
    }
  }
});

//index
userSchema.index({ 'registeredDevices.approved': 1 });
userSchema.index({ branches: 1 });
userSchema.index({ departments: 1 });
userSchema.index({ 'employmentHistory.status': 1 });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});


userSchema.index({ 'remotePermissions.date': 1 });
userSchema.index({ 'remotePermissions.branchId': 1 });
userSchema.index({ 'remotePermissions.revoked': 1 });

module.exports = mongoose.model('User', userSchema);