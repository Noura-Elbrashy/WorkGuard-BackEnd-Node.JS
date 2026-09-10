const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const HolidaySchema = new mongoose.Schema({

    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
      
  name: {
    type: String,
    required: true,
    trim: true
  },
  // date: {
  //   type: Date,
  //   required: true
  // },

   startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },

totalDays: { type: Number, required: true }, 
  scope: {
    type: String,
    enum: ['global', 'branch','user'],
    default: 'global'
  },
  branch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Branch',
    default: null
  },

  user: {  // ✅ جديد
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  year: Number,
//  isCancelled: { type: Boolean, default: false }, 
 status: {
  type: String,
  enum: ['draft', 'active', 'cancelled', 'archived'],
  default: 'active'
}
,
plan: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'HolidayPlan',
  default: null
}
,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  activatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  cancelFrom: {
  type: Date,
  default: null
},
archivedAt: Date,
  timezone: String,
  activatedAt: Date,
  cancelledAt: Date
}, { timestamps: true });

HolidaySchema.index({tenantId: 1, startDate: 1, endDate: 1, scope: 1, branch: 1, user: 1 });

// scope filtering
HolidaySchema.index({tenantId: 1, scope: 1, startDate: 1 });
// branch filtering
HolidaySchema.index({tenantId: 1, branch: 1, startDate: 1 });
// user filtering
HolidaySchema.index({ tenantId: 1,user: 1, startDate: 1 });
// status
HolidaySchema.index({tenantId: 1, status: 1 });
//(range queries)
HolidaySchema.index({ tenantId: 1,startDate: 1, endDate: 1 });

HolidaySchema.index({ tenantId: 1,scope: 1, branch: 1, user: 1 });

// Pagination
HolidaySchema.index({ tenantId: 1,startDate: 1, _id: 1 });
HolidaySchema.index(
  {
    tenantId: 1,
    name: 1,
    startDate: 1,
    endDate: 1
  },
  { unique: true }
);


//validation /endDate < startDate ❌
HolidaySchema.pre('validate', function(next) {
  if (this.endDate < this.startDate) {
    return next(new Error('endDate must be after startDate'));
  }
  next();
});

//
HolidaySchema.pre('validate', function(next) {

  if (this.scope === 'branch' && !this.branch) {
    return next(new Error('Branch is required for branch scope'));
  }

  if (this.scope === 'user' && !this.user) {
    return next(new Error('User is required for user scope'));
  }

  if (this.scope === 'global') {
    this.branch = null;
    this.user = null;
  }

  next();
});

HolidaySchema.plugin(tenantPlugin);

module.exports = mongoose.model('Holiday', HolidaySchema);
