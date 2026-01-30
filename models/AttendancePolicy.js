const mongoose = require('mongoose');

const attendancePolicySchema = new mongoose.Schema({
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
       default: 0 }   // سماح انصراف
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
    }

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
    max: 1,
    default: 1 // 1 = يوم كامل
  }
}

,
  effectiveFrom: { type: Date, required: true },
  effectiveTo: { type: Date, default: null },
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
  scope: 1,
  scopeId: 1,
  role: 1,
  effectiveFrom: 1,
  effectiveTo: 1
});
module.exports = mongoose.model(
  'AttendancePolicy',
  attendancePolicySchema
);
