const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const PayrollRunSchema = new mongoose.Schema({
    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  period: {
    year: { type: Number, required: true },
    month: { type: Number, min: 1, max: 12 ,required: true }
  },
currency: { type: String, default: null },

payrollBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },

   //
employeeSnapshot: {
  name:                String,
  email:               String,
  phone:               String,
  role:                String,
  salary:              Number,
  currency:            String,
  workStartTime:       String,
  workEndTime:         String,
  workingDaysNames:    [String],
  workingHoursPerDay:  Number,
  requiredWorkingDays: Number,
  isNightShift:        Boolean,
  allowedTransitMinutes: Number,
  workTimezone: String,
  employmentStartDate: Date,
  employmentHistory:   [mongoose.Schema.Types.Mixed],
  branches:    [{ _id: mongoose.Schema.Types.ObjectId, name: String }],
  departments: [{ _id: mongoose.Schema.Types.ObjectId, name: String }],
  adminScope:  mongoose.Schema.Types.Mixed,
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
    absence:     Number,
    late:        Number,
    earlyLeave:  Number,
    transit:     Number,
    gap:         Number,
    notEmployed: Number,
    historical:  Number,
    total:       Number,
  },

  netSalary: Number,
// ✅ الرقم الأصلي كما حسبه النظام آليًا — مرجع تدقيقي ثابت، لا يتغيّر بعد أول حساب
  netSalaryBeforeAdjustment: {
    type: Number,
    default: null
  },


  
  // ✅ تعديل يدوي اختياري — الأدمن ممنوع يعدّل netSalary مباشرة، بس عن طريق ده،
  // فيفضل موثّق ومبرَّر ومربوط بمين عمله وإمتى
  manualAdjustment: {
    amount:    { type: Number, default: 0 },   // + أو -
    reason:    { type: String, default: null, trim: true },
    appliedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    appliedAt: { type: Date, default: null }
  },

  // ✅ يميّز الـ run المستورد تاريخيًا عن اللي WorkGuard حسبه بنفسه — للـ audit والفلترة
  dataSource: {
    type: String,
    enum: ['system', 'historical_import'],
    default: 'system',
  },
  historicalImportBatchId: { type: mongoose.Schema.Types.ObjectId, default: null },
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

   actualMinutes: {
    type: Number,
    default: 0
  },

  paidMinutes: {
    type: Number,
    default: 0
  },
   
  breakdown: [{ type: mongoose.Schema.Types.Mixed }],

  policyTimeline: [
    { type: mongoose.Schema.Types.Mixed }
  ],
  
},

bonus: {
  total: { type: Number, default: 0 },
  breakdown: [{ type: mongoose.Schema.Types.Mixed }],
    policyTimeline: [
    { type: mongoose.Schema.Types.Mixed }
  ]
},

advances: {
  total: { type: Number, default: 0 },
  breakdown: [{ type: mongoose.Schema.Types.Mixed }],
},

allowances: {
  total:     { type: Number, default: 0 },
  breakdown: [{ type: mongoose.Schema.Types.Mixed }],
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
timezone: {
  type: String,
  default: 'UTC'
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
    name: String,
    timezone: String,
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
// audit: {
//   // policyVersion: Number,
//   source: String
// }
audit: {
  source: String,

  daily: [
    {
      type: mongoose.Schema.Types.Mixed
    }
  ],

  policies: [
    {
      type: mongoose.Schema.Types.Mixed
    }
  ]
}
,
  approvedAt: Date,

  notes: String

}, { timestamps: true });

// PayrollRunSchema.index(
//   { user: 1, 'period.year': 1, 'period.month': 1 },
//   { unique: true }
// );
PayrollRunSchema.index({ tenantId: 1, user: 1, 'period.year': 1, 'period.month': 1 }, { unique: true });

PayrollRunSchema.index({
  tenantId: 1,
  'period.year': 1,
  'period.month': 1
});
PayrollRunSchema.index({
  tenantId: 1,
  status: 1,
  'period.year': 1,
  'period.month': 1
});

PayrollRunSchema.index({ tenantId: 1, 'period.year': 1, 'period.month': 1, status: 1, payrollBranch: 1, currency: 1 });

PayrollRunSchema.pre('save', function(next) {
  if (!this.isNew && this.status === 'approved') {
    return next(new Error('Approved payroll cannot be modified'));
  }
  next();
});

PayrollRunSchema.plugin(tenantPlugin);

module.exports = mongoose.model('PayrollRun', PayrollRunSchema);
