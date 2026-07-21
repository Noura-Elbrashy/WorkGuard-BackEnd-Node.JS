const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

const deviceSchema = new mongoose.Schema({

  /* =========================
     Multi-tenant
  ========================= */
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true
  },

  /* =========================
     Relation
  ========================= */
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  /* =========================
     Device Identity
  ========================= */
  deviceId: {
    type: String,
    required: true,
    index: true
  },

  deviceFingerprint: {
  type: String,
  index: true
},
  userAgent: String,
  platform: String,

  /* =========================
     Status (compatible مع القديم)
  ========================= */
  approved: {
    type: Boolean,
    default: false,
    index: true
  },

  isActive: {
    type: Boolean,
    default: true,
    index: true
  },

  /* =========================
     Approval
  ========================= */
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },

  approvedAt: Date,

  /* =========================
     Activity
  ========================= */
  registeredAt: {
    type: Date,
    default: Date.now,
    index: true
  },

  lastUsed: {
    type: Date,
    default: Date.now,
    index: true
  },
webauthn: {
    type: {

        credentialId: {
            type: String,
            default: null
        },

        publicKey: {
            type: String,
            default: null
        },

        counter: {
            type: Number,
            default: 0
        },

        transports: [{
            type: String
        }],

        version: {
            type: Number,
            default: 1
        },

        registeredAt: {
            type: Date,
            default: null
        },

        lastUsedAt: {
            type: Date,
            default: null
        }

    },

    default: null
},
  /* =========================
     Security
  ========================= */
  securityFlags: {
    suspiciousActivity: {
      type: Boolean,
      default: false
    },
    multipleFailedAttempts: {
      type: Number,
      default: 0
    },
    lastFailedAttempt: Date
  }

}, {
  timestamps: true
});


/* =========================
   Indexes (مهم جدًا للأداء)
========================= */

// device unique per tenant
//deviceSchema.index({ tenantId: 1, deviceId: 1 }, { unique: true });

deviceSchema.index(
  { tenantId: 1, deviceId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

deviceSchema.index({ tenantId: 1, user: 1, deviceId: 1 });
// devices per user
deviceSchema.index({ tenantId: 1, user: 1 });

// filtering
deviceSchema.index({ tenantId: 1, approved: 1 });
deviceSchema.index({ tenantId: 1, isActive: 1 });
deviceSchema.index({
  tenantId: 1,
  'webauthn.credentialId': 1
});
// sorting
deviceSchema.index({ tenantId: 1, registeredAt: -1 });
deviceSchema.index({ tenantId: 1, lastUsed: -1 });

deviceSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Device', deviceSchema);