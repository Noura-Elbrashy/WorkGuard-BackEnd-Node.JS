const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const UserLeaveYearSchema = new mongoose.Schema({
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

  year: {
    type: Number,
    required: true,
    index: true
  },

  annual: {
    total: { type: Number, required: true },
    usedPaid: { type: Number, default: 0 },
    carriedOver: { type: Number, default: 0 }
    // usedUnpaid: { type: Number, default: 0 }
  },

  sick: {
    total: { type: Number, required: true },
    usedPaid: { type: Number, default: 0 }
  },

  unpaid: {
    absentDays: { type: Number, default: 0 },
    unpaidLeaveDays: { type: Number, default: 0 }
  },

  // في UserLeaveYearSchema أضف
adjustmentHistory: [{
  adminId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  adminName: { type: String },
  type:      { type: String, enum: ['annual', 'sick'] },
  operation: { type: String, enum: ['add', 'deduct', 'set'] },
  amount:    { type: Number },
  before:    { type: Number },
  after:     { type: Number },
  reason:    { type: String },
  date:      { type: Date, default: Date.now },
  timezone: String,
    timezoneSource: String
}]
,

effectiveFrom: { type: Date, required: true },
effectiveTo: { type: Date, default: null }
,
policySnapshot: {
  scope: { type: String }, // global | branch | role | user
  scopeId: mongoose.Schema.Types.ObjectId,

  annualDays: Number,
  sickDays: Number,
  carryoverLimit: Number,

  effectiveDate: Date,

  timezoneSnapshot: {
    timezone: String,
    source: String,
    capturedAt: Date
  },
  
  source: { type: String, default: 'YearlyReset' }


}
,
  generatedFrom: {
    type: String,
    enum: ['system', 'admin'],
    default: 'system'
  },

  lastCalculatedAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

UserLeaveYearSchema.index({ tenantId: 1,user: 1, year: 1 }, { unique: true });

UserLeaveYearSchema.index({
  tenantId: 1,
  year: 1
});
UserLeaveYearSchema.index({
  tenantId: 1,
  'policySnapshot.source': 1
});

UserLeaveYearSchema.pre('save', function(next) {

  if (this.annual.usedPaid > this.annual.total) {
    return next(new Error('Annual used exceeds total'));
  }

  if (this.sick.usedPaid > this.sick.total) {
    return next(new Error('Sick used exceeds total'));
  }

  // ✅ prevent negative values (important for partial cancel)
  if (this.annual.usedPaid < 0) this.annual.usedPaid = 0;
  if (this.sick.usedPaid < 0) this.sick.usedPaid = 0;

  if (this.unpaid.unpaidLeaveDays < 0) {
    this.unpaid.unpaidLeaveDays = 0;
  }

  if (this.unpaid.absentDays < 0) {
    this.unpaid.absentDays = 0;
  }

  next();
});

UserLeaveYearSchema.plugin(tenantPlugin);

module.exports = mongoose.model('UserLeaveYear', UserLeaveYearSchema);
