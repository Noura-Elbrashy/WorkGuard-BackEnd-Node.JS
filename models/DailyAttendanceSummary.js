const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const DailyAttendanceSummarySchema = new mongoose.Schema({
    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },

  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true ,  required: true,},
 
  branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', index: true },

  attendanceInfo: {
  checkIn: Date,
  checkOut: Date,
  reason: String
}
,
branchesVisited: [
  {
    branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
    name: String,
    timezone: String  ,
    hasInvalid: { type: Boolean, default: false }
  }
]
,
shiftTimezone: {
  type: String,
  default: 'UTC'
},
  date: { type: Date,required: true, index: true }, // 2025-09-01 00:00

decisionType: {
  type: String,
  enum: [
    'WORKING_DAY',
    'ABSENT_NO_PERMISSION',
    'LEAVE_UNPAID',
    'LEAVE_PAID',
    'NON_WORKING_DAY',
    'NO_DATA'
  ],
  required: true
},
workMode: {
  type: String,
  enum: ['ONSITE', 'REMOTE'],
  default: 'ONSITE'
}
,
nonWorkingReason: {
  type: String,
  enum: ['WEEKLY_OFF', 'HOLIDAY'],
  default: null
},
  dayStatus: {
    type: String,
    enum: [
      'working',
      'holiday',
      'absent',
      'leave_paid',
      'leave_unpaid',
      'non_working_day',
      'no_data',
      // 'partial_leave'
    ],
    default: 'working'
  },
  payrollLocked: { type: Boolean, default: false }
,
  attendancePolicySnapshot: {
  grace: {
    lateMinutes: { type: Number, default: 0 },
    earlyLeaveMinutes: { type: Number, default: 0 },
    gapMinutes:       { type: Number, default: 0 },

  },
  rates: {
    latePerMinute: { type: Number, default: 0 },
    earlyLeavePerMinute: { type: Number, default: 0 },
      transitPerMinute: { type: Number, default: 0 },
    absenceDayRate: { type: Number, default: 1 },
    gapPerMinute:        { type: Number, default: 0 }, 
  },
  absence: {
    markDayAbsent: { type: Boolean, default: true },
      deductSalary: { type: Boolean, default: true },

  deductionType: {
    type: String,
    enum: ['daily', 'percentage'],
    default: 'percentage'
  },

  percentage: { type: Number, default: 100 },

  dayRate: {
    type: Number,
    min: 0,
    max: 1,
    default: 1
  },

  paid: { type: Boolean, default: false }
  },
   policyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AttendancePolicy',
    required: true
  },
   version: {
    type: Number,
    default: 1
  },

  scope: { 
    type: String,
    enum: ['global', 'branch', 'role', 'user'],
    default: 'global'
  },
  scopeId: { type: mongoose.Schema.Types.ObjectId }, 
  role: { type: String, enum: ['admin', 'staff'] },  

  effectiveFrom: Date,

effectiveTo: Date,

timezone: {
  type: String,
  default: 'UTC'
},

name: {
  type: String,
  trim: true
},

  capturedAt: {
    type: Date,
    default: Date.now,
    index:true
  }
}
,
absenceSnapshot: {
  isAbsent: Boolean,
    deductSalary: Boolean,
  paid: Boolean,
  dayRate: {
    type: Number,
    min: 0,
    max: 1
  }
  // countedAsUnpaidLeave: Boolean,
  // salaryDeducted: Boolean,
  // rule: {
  //   type: {
  //     type: String,
  //     enum: ['daily', 'percentage']
  //   },
  //   value: Number
  // }
}


,
 adminNotes: [
  {
    type: String
  }
]
,
transits: [
  {
    fromBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
    fromBranchName: String,
    toBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
    toBranchName: String,
    gapMinutes: Number,
    threshold: Number,
    deductionMinutes: Number,
    paid: Boolean
  }
]
,
// gaps: [
//   {
//     branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },
//     branchName: String,
//     gapMinutes: Number,
//     allowedBreak: Number,
//     deductionMinutes: Number,
//     paid: Boolean
//   }
// ],
gaps: [
  {
    gapMinutes: Number,
    deductionMinutes: Number,
  }
],
totalGapMinutes: { type: Number, default: 0 },

  hasCheckIn: Boolean,
  hasCheckOut: Boolean,

  firstCheckInTime: Date,
  lastCheckOutTime: Date,

   firstCheckInTimezone: String,
   lastCheckOutTimezone: String,

  attendanceCount: { type: Number, default: 0 },

  // totalWorkedMinutes: { type: Number, default: 0 },
  totalLateMinutes: { type: Number, default: 0 },
  totalEarlyLeaveMinutes: { type: Number, default: 0 },
  totalTransitDeductionMinutes: { type: Number, default: 0 },

  earlyArrivalMinutes: { type: Number, default: 0 },   // حضر قبل الشيفت
lateDepartureMinutes: { type: Number, default: 0 },  // انصرف بعد الشيفت

  allInvalid: { type: Boolean, default: false },

  // hasInvalidated: { type: Boolean, default: false },
  records: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Attendance' }],

  hasConflict: { type: Boolean, default: false },
hasIncompleteRecord: {
  type: Boolean,
  default: false
},

multiBranchHolidayInfo: {
  attendedInHolidayBranch: { type: Boolean, default: false },
  attendedInWorkingBranch: { type: Boolean, default: false },
 holidayBranchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null }
},
attendedWhileNotWorking: {
  type: Boolean,
  default: false
},
hasInvalidRecords: {
  type: Boolean,
  default: false
}
,
year: {
  type: Number,
  index: true
},
// ✅ Historical Import support — سجل مستورد ومش لازم يتلمس أبدًا من أي recalculation
 // ✅ Historical Import — الأيام المستوردة من نظام سابق قبل بداية WorkGuard
  // المبالغ هنا محسوبة ومعتمدة مسبقًا (من النظام القديم أو الأدمن) — ممنوع WorkGuard يعيد حسابها
  // بسياساته الحالية، لأن ده هيزوّر التاريخ (سياسات 2026 على حضور 2022 مثلًا)
  historicalImport: {
    isHistoricalImport: { type: Boolean, default: false },
    batchId:    { type: mongoose.Schema.Types.ObjectId, default: null },
    importedAt: { type: Date, default: null },
    importedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // المبالغ النهائية الجاهزة — مش دقائق تُحسب لاحقًا
    deductions: {
      late:       { type: Number, default: 0 },
      earlyLeave: { type: Number, default: 0 },
      transit:    { type: Number, default: 0 },
      absence:    { type: Number, default: 0 },
      gap:        { type: Number, default: 0 },
      total:      { type: Number, default: 0 },
    },
    overtimeAmount: { type: Number, default: 0 },
    bonusAmount:    { type: Number, default: 0 },
    notes: { type: String, default: null },
  },
adminOverride: {
  applied: { type: Boolean, default: false },
  decision: {
    type: String,
    enum: ['count_as_working', 'keep_leave']
  }
,
  decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  decidedAt: Date,
  reason: String
}

}, { timestamps: true });

// DailyAttendanceSummarySchema.index({ user: 1, date: 1 }, { unique: true });
DailyAttendanceSummarySchema.index({ tenantId: 1, user: 1, date: 1 }, { unique: true });


DailyAttendanceSummarySchema.index({tenantId: 1, date: -1 });
DailyAttendanceSummarySchema.index({ tenantId: 1,user: 1, date: -1 });
DailyAttendanceSummarySchema.index({ tenantId: 1,branch: 1, date: -1 });
DailyAttendanceSummarySchema.index({ tenantId: 1,dayStatus: 1 });
// في DailyAttendanceSummary model
DailyAttendanceSummarySchema.index({ tenantId: 1,decisionType: 1, date: -1 });
DailyAttendanceSummarySchema.index({ tenantId: 1,nonWorkingReason: 1 });
DailyAttendanceSummarySchema.index({ tenantId: 1,branch: 1, decisionType: 1, date: -1 });
DailyAttendanceSummarySchema.index({ tenantId: 1,user: 1, decisionType: 1, date: -1 });
DailyAttendanceSummarySchema.index({
  tenantId: 1,
  "branchesVisited.branch": 1
});

DailyAttendanceSummarySchema.index({ tenantId: 1, user: 1, year: 1, decisionType: 1 });


DailyAttendanceSummarySchema.plugin(tenantPlugin);

module.exports = mongoose.model(
  'DailyAttendanceSummary',
  DailyAttendanceSummarySchema
);
