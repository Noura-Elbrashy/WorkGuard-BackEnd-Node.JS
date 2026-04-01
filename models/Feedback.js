const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

const feedbackSchema = new mongoose.Schema({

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
     Relations
  ========================= */
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // admin
    required: true
  },

  /* =========================
     Content
  ========================= */
  message: {
    type: String,
    required: true,
    trim: true
  },

  isWarning: {
    type: Boolean,
    default: false
  },

  visibleToEmployee: {
    type: Boolean,
    default: false
  },

  /* =========================
     Status
  ========================= */
  isEdited: {
    type: Boolean,
    default: false
  },

  editedAt: Date,

  isDeleted: {
    type: Boolean,
    default: false
  }

}, {
  timestamps: true
});


/* =========================
   Indexes (مهم جدًا)
========================= */

// per user queries
feedbackSchema.index({ tenantId: 1, user: 1, createdAt: -1 });

// filtering
feedbackSchema.index({ tenantId: 1, isWarning: 1 });
feedbackSchema.index({ tenantId: 1, visibleToEmployee: 1 });

// search
feedbackSchema.index({ tenantId: 1, message: 'text' });

feedbackSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Feedback', feedbackSchema);