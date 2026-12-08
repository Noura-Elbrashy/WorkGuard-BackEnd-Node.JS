const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

const EntityHistorySchema = new mongoose.Schema({
  tenantId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true },
  entityType: { type: String, enum: ['user', 'department'], required: true },
  entityId:   { type: mongoose.Schema.Types.ObjectId, required: true },
  field:      { type: String, required: true },          // salary | birthDate | manager | ...
  oldValue:   mongoose.Schema.Types.Mixed,
  newValue:   mongoose.Schema.Types.Mixed,
  meta:       mongoose.Schema.Types.Mixed,               // أسماء وقت التغيير (للـ manager)
  changedBy:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  changedByName: { type: String, default: null },        // snapshot: يفضل حتى لو الأدمن اتمسح
  source:     { type: String, enum: ['admin', 'bulk_import', 'system'], default: 'admin' },
}, { timestamps: { createdAt: true, updatedAt: false } });

EntityHistorySchema.index({ tenantId: 1, entityType: 1, entityId: 1, createdAt: -1 });
EntityHistorySchema.index({ tenantId: 1, entityType: 1, field: 1, createdAt: -1 });
EntityHistorySchema.index({ tenantId: 1, changedBy: 1, createdAt: -1 });

// Audit log: ممنوع التعديل
EntityHistorySchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function () {
  throw new Error('History is immutable');
});

EntityHistorySchema.plugin(tenantPlugin);
module.exports = mongoose.model('EntityHistory', EntityHistorySchema);