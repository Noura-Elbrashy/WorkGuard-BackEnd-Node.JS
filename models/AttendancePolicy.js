const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const attendancePolicySchema = new mongoose.Schema({
    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
      
  scope: {
    type: String,
    enum: ['global', 'branch', 'role', 'user'],
    required: true
  },

  scopeId: {
    type: mongoose.Schema.Types.ObjectId,
    refPath: 'scopeModel',
    default: null
  },

  scopeModel: {
    type: String,
    enum: ['Branch', 'User'],
    default: null
  },

  role: {
    type: String,
    enum: ['admin', 'staff'],
    default: null
  },
version: {
  type: Number,
  default: 1
}
,
  /* =========================
     Grace Minutes
  ========================= */
  grace: {
    lateMinutes: { type: Number, 
      min:0
      ,default: 0 },        // سماح تأخير
    earlyLeaveMinutes: { type: Number, min:0,
       default: 0 } , 
        // سماح انصراف
    gapMinutes: { type: Number, 
      min:0
      ,default: 0 }
},

  /* =========================
     Deduction Rates
     (per minute OR fixed)
  ========================= */
  rates: {
    latePerMinute: { type: Number,  min:0,default: 0 },       // خصم لكل دقيقة تأخير
    earlyLeavePerMinute: { type: Number, min:0, default: 0 }, // خصم لكل دقيقة انصراف
    // absenceDayRate: { type: Number,  min:0,default: 1 } ,      // خصم يوم كامل
// transitPerMinute: { type: Number, default: 1 }
      transitPerMinute: {
      type: Number,
      min: 0,
      default: 0
    },
    gapPerMinute: { type: Number, min: 0, default: 0 }

},

  /* =========================
     Absence Rules
  ========================= */
 
//  absence: {
//     markDayAbsent: {
//       type: Boolean,
//       default: true,
//     },
//  deductSalary: { type: Boolean, default: true },

//   deductionType: {
//     type: String,
//     enum: ['daily', 'percentage'],
//     default: 'daily'
//   },
//     paid: {
//       type: Boolean,
//       default: false
//     },

//     // نسبة من أجر اليوم
//     dayRate: {
//       type: Number,
//       min: 0,
//       max: 1,
//       default: 1
//     },
//     percentage: { type: Number, default: null }, // لو نسبة
//     countsAsUnpaidLeave: { type: Boolean, default: true }

//   },
absence: {
  deductSalary: {
    type: Boolean,
    default: true
  },
  paid: {
    type: Boolean,
    default: false
  },
  dayRate: {
    type: Number,
    min: 0,
    // max: 1,
    default: 1 // 1 = يوم كامل
  }
}

,
  effectiveFrom: { type: Date, required: true },
  effectiveTo: { type: Date, default: null },
  timezone: {
  type: String,
  required: true
},
activationHistory: [
  {
    active: Boolean,
    changedAt: {
      type: Date,
      default: Date.now
    }
    // later: changedBy
  }
]
,
  active: { type: Boolean, default: true },
  note: String

}, { timestamps: true });

/* =========================
   Indexes
========================= */
attendancePolicySchema.index({
  tenantId: 1,
  scope: 1,
  scopeId: 1,
  role: 1,
  effectiveFrom: 1,
  effectiveTo: 1
});

attendancePolicySchema.index({
  tenantId: 1,
  active: 1,
  effectiveFrom: -1
});

attendancePolicySchema.index({
  tenantId: 1,
  scope: 1,
  active: 1
});
attendancePolicySchema.index({
  tenantId: 1,
  active: 1,
  effectiveFrom: -1,
  effectiveTo: 1
});
// prevent duplicates
attendancePolicySchema.index(
  {
    tenantId: 1,
    scope: 1,
    scopeId: 1,
    role: 1,
    active: 1
  },
  {
    unique: true,
    partialFilterExpression: { active: true }
  }
);

attendancePolicySchema.pre('validate', function(next) {

  if (this.scope === 'role' && !this.role) {
    return next(new Error('Role is required when scope is role'));
  }

  if (this.scope === 'branch' && !this.scopeId) {
    return next(new Error('Branch scope requires scopeId'));
  }

  if (this.scope === 'user' && !this.scopeId) {
    return next(new Error('User scope requires scopeId'));
  }

  next();
});



attendancePolicySchema.pre('save', function(next) {

  // new policy → keep version 1
  if (this.isNew) {
    return next();
  }

  const importantFields = [
    'grace',
    'rates',
    'absence',
    'effectiveFrom',
    'effectiveTo',
    'scope',
    'scopeId',
    'role',
  ];

  const shouldBumpVersion =
    importantFields.some(field => this.isModified(field));

  if (shouldBumpVersion) {
    this.version += 1;
  }

  next();
});


attendancePolicySchema.plugin(tenantPlugin);

module.exports = mongoose.model(
  'AttendancePolicy',
  attendancePolicySchema
);
