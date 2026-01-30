const mongoose = require('mongoose');

const LeaveSettingSchema = new mongoose.Schema({
  scope: { type: String, enum: ['global','branch','role','user'], required: true },
  scopeId: { type: mongoose.Schema.Types.ObjectId,  refPath: 'scopeModel',default: null }, // null for global


    scopeModel: {
    type: String,
    enum: ['User', 'Branch'],
    required: function () {
      return this.scope === 'user' || this.scope === 'branch';
    }
  },
  role: {
    type: String,
    enum: ['admin', 'staff'],
    required: function () {
      return this.scope === 'role';
    }},
  values: {
    annualDays: { type: Number, default: 21 },
    sickDays: { type: Number, default: 10 },
    unpaidAllowed: { type: Boolean, default: true },
    accrualPerYear: { type: Number, default: 21 },
    carryoverLimit: { type: Number, default: 0 } // عدد الأيام الممكن ترحيلها
  },

  effectiveFrom: { type: Date, required: true },
effectiveTo: { type: Date, default: null }
,
  active: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  note: String
}, { timestamps: true });


// Indexes for faster lookups by scope/scopeId and active
LeaveSettingSchema.index({ scope: 1, scopeId: 1, active: 1 });
LeaveSettingSchema.index(
  { scope: 1, scopeId: 1, role: 1, active: 1 },
  { unique: true, partialFilterExpression: { active: true } }
);

module.exports = mongoose.model('LeaveSetting', LeaveSettingSchema);
