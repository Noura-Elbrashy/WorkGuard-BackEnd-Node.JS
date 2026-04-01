const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const tenantPlugin = require('../plugins/tenant.plugin');


const userSchema = new mongoose.Schema({
  tenantId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'Tenant',
  required: [true, 'tenantId مطلوب'],
  index: true,
},
  name: {
    type: String,
    required: [true, 'الاسم مطلوب'],
  },
  email: {
    type: String,
   required: true,
   required: true,
   lowercase: true,
    // unique: true,
   match: [/.+\@.+\..+/, 'Invalid email']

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
    // default: 'GLOBAL'
    default: null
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
currentEmploymentStatus: {
  type: String,
  enum: ['active', 'resigned', 'terminated', 'suspended'],
  default: 'active',
  // index: true
},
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

  ,
  
//   registeredDevices: [
//   {
//     deviceId: {
//       type: String,
//       required: true
//     },

//     userAgent: String,
//     platform: String,

//     approved: {
//       type: Boolean,
//       default: false
//     },

//     approvedAt: Date,
//     approvedBy: {
//       type: mongoose.Schema.Types.ObjectId,
//       ref: 'User'
//     },

//     registeredAt: {
//       type: Date,
//       default: Date.now
//     },

//     lastUsed: {
//       type: Date,
//       default: Date.now
//     },

//     isActive: {
//       type: Boolean,
//       default: true
//     },

//     // Security flags 
//     securityFlags: {
//       suspiciousActivity: {
//         type: Boolean,
//         default: false
//       },
//       multipleFailedAttempts: {
//         type: Number,
//         default: 0
//       },
//       lastFailedAttempt: Date
//     }
//   }
// ]
// ,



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
// userSchema.index({ tenantId: 1,'registeredDevices.approved': 1 });

// userSchema.index({ name: 1 })
// userSchema.index({tenantId: 1, _id: 1  });
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
// ده هيخلي الإيميل unique داخل الشركة مش في الـ DB كلها
// يعني شركتين ممكن يكون فيهم نفس الإيميل — وده صح في multi-tenant

userSchema.index({ tenantId: 1, currentEmploymentStatus: 1 });
userSchema.index({ tenantId: 1, branches: 1 });
userSchema.index({ tenantId: 1, createdAt: -1 });


userSchema.index({tenantId: 1, departments: 1 });

userSchema.index({tenantId: 1,
  currentEmploymentStatus: 1,
  branches: 1
});
userSchema.index({ tenantId: 1,'employmentHistory.status': 1 });
userSchema.index({ tenantId: 1,createdAt: -1 });

userSchema.index({
  tenantId: 1,
  'employmentHistory.startDate': -1
});
userSchema.index({
  tenantId: 1,
  email: 1,
  isActive: 1
});

// userSchema.pre('save', async function (next) {
//   if (!this.isModified('password')) return next();
//   const salt = await bcrypt.genSalt(10);
//   this.password = await bcrypt.hash(this.password, salt);
//   next();
// });

userSchema.pre('save', async function (next) {
  if (!this.password) return next();

  if (!this.isModified('password')) return next();

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});
// userSchema.index({ tenantId: 1,'remotePermissions.date': 1 });
// userSchema.index({ tenantId: 1,'remotePermissions.branchId': 1 });
// userSchema.index({ tenantId: 1,'remotePermissions.revoked': 1 });


userSchema.plugin(tenantPlugin);

module.exports = mongoose.model('User', userSchema);