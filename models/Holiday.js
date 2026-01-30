const mongoose = require('mongoose');

const HolidaySchema = new mongoose.Schema({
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

  activatedAt: Date,
  cancelledAt: Date
}, { timestamps: true });

HolidaySchema.index({ startDate: 1, endDate: 1, scope: 1, branch: 1, user: 1 });
HolidaySchema.index({ scope: 1, startDate: 1 });
HolidaySchema.index({ branch: 1, startDate: 1 });
HolidaySchema.index({ user: 1, startDate: 1 });
HolidaySchema.index({ status: 1 });
HolidaySchema.index({ startDate: 1, endDate: 1 });
HolidaySchema.index({ scope: 1, branch: 1, user: 1 });

// Pagination
HolidaySchema.index({ startDate: 1, _id: 1 });


module.exports = mongoose.model('Holiday', HolidaySchema);
