
const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const attendanceSchema = new mongoose.Schema({

    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },


  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  branch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', required: true },

  checkInTime: { type: Date, required: true },
  checkOutTime: { type: Date },
  durationMinutes: { type: Number },

  locationIn: {
    lat: { type: Number, required: false },
    lng: { type: Number, required: false }
  },
  locationOut: {
    lat: { type: Number, required: false },
    lng: { type: Number, required: false }
  },

  outOfLocation: { type: Boolean, default: false },

  // dayStatus: فقط للحالات التشغيلية؛ invalidation منفصل بواسطة الحقل boolean
  dayStatus: { type: String, enum: ['working','holiday','absent','leave_paid', 'leave_unpaid'], default: 'working' },

  // علم لإبطال السجل (مستقل عن dayStatus)
  invalidated: { type: Boolean, default: false },
  invalidatedAt: { type: Date, default: null },
  invalidatedBy: { type: String, default: null }, // 'system' أو admin id
  invalidatedReason: { type: String, default: null },

  lateMinutes: { type: Number, default: 0 },
  earlyLeaveMinutes: { type: Number, default: 0 },
 earlyArrivalMinutes: { type: Number, default: 0 },   // حضر قبل الشيفت
lateDepartureMinutes: { type: Number, default: 0 },  // انصرف بعد الشيفت

  // transit info
  transitFromBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
  transitGapMinutes: { type: Number, default: 0 },
  transitPaid: { type: Boolean, default: true },
  transitDeductionMinutes: { type: Number, default: 0 },
transitAppliedAt: { type: Date, default: null },

  reviewRequired: { type: Boolean, default: false }, // لو الأدمن لازم يفحصه
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },

notes: [{ type: String }],
adminNotes: [{ type: String }],

  // أمان/جهاز
  deviceFingerprint: { type: String }, // لو محتاجة تخلّيها required فكري قبل كده
  deviceId: { type: String },
  deviceInfo: {
    userAgent: { type: String },
    platform: { type: String },
    browserFingerprint: { type: String }
  },
// Attendance schema
workMode: {
  type: String,
  enum: ['ONSITE', 'REMOTE'],
  default: 'ONSITE'
}
,
date: {
  type: String,
  index: true
},
  verificationMethods: [{
    method: { type: String, enum: ['location', 'wifi', 'biometrics', 'device', 'emergency'] },
    verified: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now }
  }],

  ipAddress: { type: String },
  isRemoteCheckin: { type: Boolean, default: false },
  isRemoteCheckout: { type: Boolean, default: false },
autoInvalidated: {
  type: Boolean,
  default: false
},

  approved: { type: Boolean, default: true }, // لو عندك عملية موافقة لاحقة، خليها false افتراضيًا حسب سياستك

  securityScore: { type: Number, min: 0, max: 100, default: 100 },


metadata: { 
  type: mongoose.Schema.Types.Mixed, 
  default: {},
  select: false
}
  // metadata: { type: mongoose.Schema.Types.Mixed, default: {} }

}, {
  timestamps: true
});

// Indexes مفيدة
attendanceSchema.index({ tenantId: 1, user: 1, checkInTime: -1 });

// attendanceSchema.index({ branch: 1, checkInTime: -1 });
attendanceSchema.index({ tenantId: 1, branch: 1, checkInTime: -1 });
// attendanceSchema.index({  tenantId: 1,checkInTime: -1 });
attendanceSchema.index({  tenantId: 1,dayStatus: 1 });
// attendanceSchema.index({  tenantId: 1,deviceFingerprint: 1 });
attendanceSchema.index({ tenantId: 1, deviceId: 1 });
attendanceSchema.index({ tenantId: 1, invalidated: 1 })

// attendanceSchema.index({  tenantId: 1,branch: 1, checkInTime: 1 });
attendanceSchema.index({ tenantId: 1, createdAt: 1 });
attendanceSchema.index({
  tenantId: 1,
  date: 1
});



// partial index للي لسه معملهمش checkout
attendanceSchema.index(
  { tenantId: 1, user: 1 },
  { partialFilterExpression: { checkOutTime: { $exists: false } } }
);
attendanceSchema.index({
  tenantId: 1,
  user: 1,
  date: 1
});
// Methods
attendanceSchema.methods.calculateWorkDuration = function() {
  if (this.checkInTime && this.checkOutTime) {
    const durationMs = new Date(this.checkOutTime) - new Date(this.checkInTime);
    this.durationMinutes = Math.max(0, Math.floor(durationMs / 60000));
    return this.durationMinutes;
  }
  this.durationMinutes = undefined;
  return 0;
};

attendanceSchema.methods.calculateSecurityScore = function() {
  let score = 100;

  if (this.outOfLocation) score -= 20;
  if (this.isRemoteCheckin) score -= 10;
  if (this.lateMinutes && this.lateMinutes > 0) score -= Math.min(this.lateMinutes / 2, 15);
  if (this.earlyLeaveMinutes && this.earlyLeaveMinutes > 0) score -= Math.min(this.earlyLeaveMinutes / 2, 15);

  const verifiedMethods = (this.verificationMethods || []).filter(v => v.verified).length;
  if (verifiedMethods > 2) score += 5;

  score = Math.max(0, Math.min(100, score));
  this.securityScore = score;
  return score;
};


attendanceSchema.pre('save', function(next) {
  if (this.checkInTime) {
    const d = new Date(this.checkInTime);
    this.date = d.toISOString().slice(0, 10);
  }
  next();
});

attendanceSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Attendance', attendanceSchema);
