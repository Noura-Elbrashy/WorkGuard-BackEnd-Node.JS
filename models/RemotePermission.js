const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');
const {normalizeDay} =require ('../helpers/normalizeDay')

const remotePermissionSchema = new mongoose.Schema({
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
    // required: false,
    default: null
  },
  date: {
    type: Date,
    required: true
  },
  timezone: {
 type:String,
 required:true
},
  grantedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  grantedAt: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  reason: {
    type: String,
    default: 'Remote work permission'
  },
  // Revocation fields
    revokedAt: {
      type: Date,
      default: null
    },
    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    revokedReason: {
      type: String,
      default: null
    },

  // Usage tracking
  isUsed: {
    type: Boolean,
    default: false
  },
    usedAt: {
    type: Date,
    default: null
  },
  notes: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

// Unique constraint: one active permission per user/branch/date

remotePermissionSchema.index(
  {tenantId: 1, user: 1, branch: 1, date: 1 },
  {
    unique: true,
    partialFilterExpression: { isActive: true }   // only enforce on active docs
  }
);

remotePermissionSchema.index({tenantId: 1, user: 1, date: -1 });
remotePermissionSchema.index({tenantId: 1, branch: 1, date: 1 });
remotePermissionSchema.index({tenantId: 1, date: 1, isActive: 1 });
remotePermissionSchema.index({ tenantId: 1, grantedBy: 1 });

remotePermissionSchema.index({
  tenantId: 1,
  date: -1
});

/* ─────────────────────────────────────────
   VIRTUALS
───────────────────────────────────────── */

// remotePermissionSchema.virtual('isExpired').get(function () {
//   const today = new Date();
//   today.setHours(0, 0, 0, 0);
//   const d = new Date(this.date);
//   d.setHours(0, 0, 0, 0);
//   return d < today;
// });

// remotePermissionSchema.virtual('status').get(function () {
//   if (!this.isActive) return 'revoked';
//   const today = new Date();
//   today.setHours(0, 0, 0, 0);
//   const d = new Date(this.date);
//   d.setHours(0, 0, 0, 0);
//   return d < today ? 'expired' : 'active';
// });

remotePermissionSchema.virtual('isExpired').get(function(){
 const tz=this.timezone || 'UTC';

 const today=normalizeDay(
   new Date(),
   tz
 );

 const d=normalizeDay(
   this.date,
   tz
 );

 return d < today;
});

remotePermissionSchema.virtual('status').get(function(){
 if(!this.isActive) return 'revoked';

 const tz=this.timezone || 'UTC';

 const today=normalizeDay(
   new Date(),
   tz
 );

 const d=normalizeDay(
   this.date,
   tz
 );

 return d < today
   ? 'expired'
   : 'active';
});
/* ─────────────────────────────────────────
   INSTANCE METHODS
───────────────────────────────────────── */

// Method to check if permission is valid for use
// remotePermissionSchema.methods.isValidForUse = function() {
//   const now = new Date();
//   const permissionDate = new Date(this.date);
  
//   // Check if it's the same day
//   const isSameDay = now.getDate() === permissionDate.getDate() &&
//                     now.getMonth() === permissionDate.getMonth() &&
//                     now.getFullYear() === permissionDate.getFullYear();
  
//   return this.isActive && !this.isUsed && isSameDay;
// };

// Method to mark permission as used
// remotePermissionSchema.methods.markAsUsed = async function() {
//   this.isUsed = true;
//   this.usedAt = new Date();
//   return await this.save();
// };



// remotePermissionSchema.methods.isValidForUse = function () {
//   if (!this.isActive || this.isUsed) return false;

//   const now = new Date();
//   const pd = new Date(this.date);

//   return (
//     now.getFullYear() === pd.getFullYear() &&
//     now.getMonth()    === pd.getMonth()    &&
//     now.getDate()     === pd.getDate()
//   );
// };
remotePermissionSchema.methods.isValidForUse=function(){
 if(!this.isActive || this.isUsed) return false;

 const tz=this.timezone || 'UTC';

 return (
   normalizeDay(new Date(),tz)
    .getTime()
   ===
   normalizeDay(this.date,tz)
    .getTime()
 );
};
remotePermissionSchema.methods.markAsUsed = async function () {
  this.isUsed = true;
  this.usedAt = new Date();
  return this.save();
};

remotePermissionSchema.methods.revoke = async function (adminId, reason) {
  this.isActive     = false;
  this.revokedAt    = new Date();
  this.revokedBy    = adminId;
  this.revokedReason = reason || 'Revoked by admin';
  return this.save();
};

/* ─────────────────────────────────────────
   STATIC HELPERS
───────────────────────────────────────── */

/**
 * Find the active permission for a user on a specific date/branch.
 * branchId = null  →  global permission
 */
remotePermissionSchema.statics.findActive = function (
  tenantId,
  userId,
  date,
  branchId = null,
  timezone='UTC'
) {
  const d = normalizeDay(
 date,
 timezone
);

const next = new Date(d);
next.setUTCDate(
 next.getUTCDate()+1
);

  // const d = new Date(date);
  // d.setHours(0, 0, 0, 0);

  // const next = new Date(d);
  // next.setDate(next.getDate() + 1);

  return this.findOne({
    tenantId, 
    user: userId,
    branch: branchId,
    date: { $gte: d, $lt: next },
    isActive: true
  });
};



remotePermissionSchema.plugin(tenantPlugin);

module.exports = mongoose.model('RemotePermission', remotePermissionSchema);