const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

/* ============================================================
   ActivationEmailQueue
   ✅ إيميلات التفعيل بعد Bulk Import بتتبعت تدريجيًا عن طريق cron job
      بدل ما نبعت مئات الإيميلات جوه نفس الـ HTTP request
============================================================ */
const ActivationEmailQueueSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  user:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  email:           { type: String, required: true },
  name:             String,
  activationToken:  { type: String, required: true },

  status:   { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending', index: true },
  attempts: { type: Number, default: 0 },
  lastError: String,
  sentAt:    Date,

  batchId: { type: mongoose.Schema.Types.ObjectId, default: null }, // يربط كل إيميلات نفس الـ import
}, { timestamps: true });

ActivationEmailQueueSchema.index({ tenantId: 1, status: 1, createdAt: 1 });

ActivationEmailQueueSchema.plugin(tenantPlugin);

module.exports = mongoose.model('ActivationEmailQueue', ActivationEmailQueueSchema);