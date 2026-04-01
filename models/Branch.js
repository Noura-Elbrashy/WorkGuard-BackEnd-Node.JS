
const mongoose = require("mongoose");
const tenantPlugin = require('../plugins/tenant.plugin');


const branchSchema = new mongoose.Schema({
    tenantId: { type: mongoose.Schema.Types.ObjectId, 
      ref: 'Tenant', 
      required: true, 
      index: true },
      
  name: { type: String, required: true,trim: true },
timezone: {
  type: String,
  default: null,
  validate: {
    validator: function (tz) {
      if (!tz) return true; // null مسموح
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    message: 'Invalid timezone'
  }
},
  location: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  radius: { type: Number, required: true,  min: 0
 },
  allowRemoteCheckin: { type: Boolean, default: false },
  allowedIPs: [{ type: String }] ,
    transitThresholdMinutes: {
    type: Number,
    min: 0,
    default: null, // null => fallback to global env TRANSIT_PAID_THRESHOLD_MINUTES
  },

}, { timestamps: true });


branchSchema.index(
  { tenantId: 1, name: 1 },
  { unique: true }
);
branchSchema.index({ location: '2dsphere' });


branchSchema.plugin(tenantPlugin);

module.exports = mongoose.model("Branch", branchSchema);