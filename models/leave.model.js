
const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const leaveSchema = new mongoose.Schema({
    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
      
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    required: true
  },

  leaveType: {
    type: String,
    enum: ['annual', 'sick', 'unpaid'],
    required: true
  },

  startDate: {
    type: Date,
    required: true
  },

  endDate: {
    type: Date,
    required: true
  },

  leaveYear: {
    type: Number,
    index: true
  },

  totalDays: {
    type: Number,
    required: true
  },
workingDays: { type: Number },

  reason: {
    type: String,
    trim: true
  },

  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending',
    index: true
  },

  // 🎯 Decision (Single source of truth)
  decision: {
    type: String,
    enum: ['approved', 'rejected', 'cancelled'],
    default: null
  },

  decidedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  decidedAt: {
    type: Date,
    default: null
  },

  rejectionReason: {
    type: String,
    trim: true
  },

  // 💰 Payment result (after approval)
  isPaid: {
    type: Boolean,
    default: false
  },

  autoApplied: {
    type: Boolean,
    default: false
  },

  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }

}, { timestamps: true });


// Indexes
leaveSchema.index({ tenantId: 1,user: 1, startDate: -1 });
leaveSchema.index({tenantId: 1, user: 1, status: 1 });
leaveSchema.index({tenantId: 1, leaveType: 1 });
leaveSchema.index({
  tenantId: 1,
  startDate: 1,
  endDate: 1
});
leaveSchema.index({ tenantId: 1, status: 1, branch: 1 });
leaveSchema.pre('validate', function(next) {
  if (this.endDate < this.startDate) {
    return next(new Error('endDate must be after startDate'));
  }
  next();
});

leaveSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Leave', leaveSchema);
