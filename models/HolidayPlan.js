const mongoose = require('mongoose');

const HolidayPlanSchema = new mongoose.Schema({
  name: { type: String, required: true },
  year: Number,
  status: {
    type: String,
    enum: ['draft', 'active', 'archived'],
    default: 'draft'
  },
  cancelledAt: Date,
 cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  
}, { timestamps: true });

HolidayPlanSchema.index({ year: 1, status: 1 });
HolidayPlanSchema.index({ createdAt: -1 });

module.exports = mongoose.model('HolidayPlan', HolidayPlanSchema);
