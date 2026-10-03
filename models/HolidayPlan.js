const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const HolidayPlanSchema = new mongoose.Schema({

    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
      
  name: { type: String, trim: true,required: true },
  // year: Number,
  status: {
    type: String,
    enum: ['draft', 'active', 'archived'],
    default: 'draft'
  },

  year: {
  type: Number,
  required: true
},
  cancelledAt: Date,
 cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  
}, { timestamps: true });

HolidayPlanSchema.index({tenantId: 1, year: 1, status: 1 });
HolidayPlanSchema.index({tenantId: 1, createdAt: -1 });
// HolidayPlanSchema.index(
//   { tenantId: 1, year: 1 },
//   { unique: true }
// );
HolidayPlanSchema.index(
  { tenantId: 1, year: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['draft', 'active'] } },
    name: 'tenantId_1_year_1_open_unique',
  }
);

HolidayPlanSchema.plugin(tenantPlugin);

module.exports = mongoose.model('HolidayPlan', HolidayPlanSchema);
