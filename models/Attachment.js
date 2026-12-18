const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');
const { CATEGORY_KEYS } = require('../helpers/storage/attachmentPolicy');

const { ObjectId } = mongoose.Schema.Types;

const AttachmentSchema = new mongoose.Schema({
  tenantId: { type: ObjectId, ref: 'Tenant', required: true, index: true },

  category:    { type: String, enum: CATEGORY_KEYS, required: true },
  subjectType: { type: String, enum: ['user', 'leave', 'advance', 'payrollExport', 'payrollRun'], required: true },
  subjectId:   { type: ObjectId, required: true },
  userId:      { type: ObjectId, ref: 'User', default: null },     // الموظف المعني (null لكشوف الرواتب)
  branchScope: { type: ObjectId, ref: 'Branch', default: null },   // نطاق أدمن الفرع (payrollExport)

  storageKey:   { type: String, default: null },
  originalName: { type: String, maxlength: 120 },
  mimeType:     String,
  size:         { type: Number, min: 0 },
  note:         { type: String, maxlength: 300, default: null },

  status: { type: String, enum: ['pending', 'active', 'pending_delete', 'deleted'], default: 'pending' },
  uploadedBy:     { type: ObjectId, ref: 'User', required: true },
  uploadedByName: { type: String, default: null },
  activatedAt:    { type: Date, default: null },

  expiresAt: { type: Date, default: null },     // null = دائم
  deleteAt:  { type: Date, default: null },     // موعد المسح الفعلي بعد مهلة التنبيه
  legalHold: { type: Boolean, default: false },

  deletedAt:    { type: Date, default: null },
  deletedBy:    { type: ObjectId, ref: 'User', default: null },
  deleteReason: { type: String, default: null },
}, { timestamps: true });

AttachmentSchema.index({ tenantId: 1, subjectType: 1, subjectId: 1, status: 1 });
AttachmentSchema.index({ tenantId: 1, userId: 1, status: 1 });
AttachmentSchema.index({ status: 1, expiresAt: 1 });     // job: الانتهاء
AttachmentSchema.index({ status: 1, deleteAt: 1 });      // job: المسح
AttachmentSchema.index({ status: 1, createdAt: 1 });     // job: رفع متروك

AttachmentSchema.plugin(tenantPlugin);
module.exports = mongoose.model('Attachment', AttachmentSchema);