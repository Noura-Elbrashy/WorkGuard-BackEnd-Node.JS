const mongoose = require('mongoose');

const PayrollRunSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  period: {
    year: { type: Number, required: true },
    month: { type: Number, required: true }
  },

  /* =========================
     Salary Snapshot
  ========================= */
  baseSalary: Number,
  dailySalary: Number,
  hourlySalary: Number,

  expectedWorkingDays: Number,
  actualWorkingDays: Number,

  /* =========================
     Deductions Snapshot
  ========================= */
  deductions: {
    absence: Number,
    late: Number,
    earlyLeave: Number,
    transit: Number,
    total: Number
  },

  netSalary: Number,

  /* =========================
     Policy Snapshot
     (VERY IMPORTANT)
  ========================= */
  // attendancePolicySnapshot: {
  //   grace: Object,
  //   rates: Object,
  //   absence: Object
  // },
// في PayrollRun model أضيفي الـ fields دول

overtime: {
  total: { type: Number, default: 0 },
  breakdown: [{ type: mongoose.Schema.Types.Mixed }]
},

bonus: {
  total: { type: Number, default: 0 },
  breakdown: [{ type: mongoose.Schema.Types.Mixed }]
},

details: {
  paidLeaveDays:      { type: Number, default: 0 },
  approvedUnpaidDays: { type: Number, default: 0 },
  absences:           { type: Number, default: 0 },
  lateDeductionDays:  { type: Number, default: 0 }
},
  /* =========================
     Meta
  ========================= */
  generatedFrom: {
    type: String,
    enum: ['system'],
    default: 'system'
  },

  status: {
    type: String,
    enum: ['draft', 'approved'],
    default: 'draft'
  },
// generatedBy: {
//   type: mongoose.Schema.Types.ObjectId,
//   ref: 'User'
// }
// ,
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
/* =========================
   Audit & Tracking
========================= */
generatedAt: {
  type: Date
},

generatedBy: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User'
},

regeneratedAt: {
  type: Date
},

regeneratedBy: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User'
},
policyTimeline: [
  {
     policyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AttendancePolicy'
    },
    version: Number,
    scope: {
      type: String,
      enum: ['global', 'branch', 'role', 'user']
    },
    scopeId: mongoose.Schema.Types.ObjectId,
    role: {
      type: String,
      enum: ['admin', 'staff']
    },
     branchName: String,
    from: Date,
    to: Date,
    grace: Object,
       rates: Object,
    absence: Object

    // , grace: {
    //   lateMinutes: Number,
    //   earlyLeaveMinutes: Number
    // },
    // rates: {
    //   latePerMinute: Number,
    //   earlyLeavePerMinute: Number,
    //   transitPerMinute: Number
    // },
    // absence: {
    //   deductSalary: Boolean,
    //   paid: Boolean,
    //   dayRate: Number
    // }
  }
]
,
audit: {
  // policyVersion: Number,
  source: String
}
,
  approvedAt: Date,

  notes: String

}, { timestamps: true });

PayrollRunSchema.index(
  { user: 1, 'period.year': 1, 'period.month': 1 },
  { unique: true }
);

module.exports = mongoose.model('PayrollRun', PayrollRunSchema);
