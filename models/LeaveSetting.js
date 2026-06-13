// const mongoose = require('mongoose');

// const LeaveSettingSchema = new mongoose.Schema({
//     tenantId: { type: mongoose.Schema.Types.ObjectId, 
//       ref: 'Tenant', 
//       required: true, 
//       index: true },
      
//   scope: { type: String, enum: ['global','branch','role','user'], required: true },
//   scopeId: { type: mongoose.Schema.Types.ObjectId,  refPath: 'scopeModel',default: null }, // null for global


//     scopeModel: {
//     type: String,
//     enum: ['User', 'Branch'],
//     required: function () {
//       return this.scope === 'user' || this.scope === 'branch';
//     }
//   },
//   role: {
//     type: String,
//     enum: ['admin', 'staff'],
//     required: function () {
//       return this.scope === 'role';
//     }},
//   values: {
//     annualDays: { type: Number, default: 21 },
//     sickDays: { type: Number, default: 10 },
//     unpaidAllowed: { type: Boolean, default: true },
//     accrualPerYear: { type: Number, default: 21 },
//     carryoverLimit: { type: Number, default: 0 } // عدد الأيام الممكن ترحيلها
//   },

//   effectiveFrom: { type: Date, required: true },
// effectiveTo: { type: Date, default: null }
// ,
//   active: { type: Boolean, default: true },
//   createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
//   note: String
// }, { timestamps: true });


// // Indexes for faster lookups by scope/scopeId and active
// LeaveSettingSchema.index({ scope: 1, scopeId: 1, active: 1 });
// LeaveSettingSchema.index(
//   { scope: 1, scopeId: 1, role: 1, active: 1 },
//   { unique: true, partialFilterExpression: { active: true } }
// );

// module.exports = mongoose.model('LeaveSetting', LeaveSettingSchema);


const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const LeaveSettingSchema = new mongoose.Schema({
    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
      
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
    // timezone: { type: String },
    timezoneSnapshot: {
  timezone: { type: String },
  source: { type: String, enum: ['branch', 'tenant','user'] },
  capturedAt: { type: Date, default: Date.now }
},
  values: {
    annualDays: { type: Number,min: 0,  default: 21 },
    sickDays: { type: Number,min: 0,  default: 10 },
    unpaidAllowed: { type: Boolean, default: true },
    accrualPerYear: { type: Number,min: 0,  default: 21 },
    carryoverLimit: { type: Number,min: 0,  default: 0 } // عدد الأيام الممكن ترحيلها
  },

  effectiveFrom: { type: Date, required: true },
effectiveTo: { type: Date, default: null }
,
  active: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  note: String
}, { timestamps: true });


// Indexes for faster lookups by scope/scopeId and active
LeaveSettingSchema.index({ tenantId: 1,scope: 1, scopeId: 1, active: 1 });
LeaveSettingSchema.index(
  {tenantId: 1, scope: 1, scopeId: 1, role: 1, active: 1 },
  { unique: true, partialFilterExpression: { active: true } }
);
LeaveSettingSchema.index({
  tenantId: 1,
  active: 1,
  effectiveFrom: -1
});

LeaveSettingSchema.pre('validate', function(next) {

  if (this.scope === 'branch' && !this.scopeId) {
    return next(new Error('Branch scope requires scopeId'));
  }

  if (this.scope === 'user' && !this.scopeId) {
    return next(new Error('User scope requires scopeId'));
  }

  if (this.scope === 'role' && !this.role) {
    return next(new Error('Role scope requires role'));
  }

  if (this.scope === 'global') {
    this.scopeId = null;
    this.role = null;
  }

  next();
});

LeaveSettingSchema.plugin(tenantPlugin);
module.exports = mongoose.model('LeaveSetting', LeaveSettingSchema);
