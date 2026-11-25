// models/AllowanceType.js
// هوية نوع البدل فقط (نقل، سكن، وجبات...). القواعد المالية بتتخزن في الـ Assignment كـ snapshot.
const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

const AllowanceTypeSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },

  code: {
    type: String, required: true, uppercase: true, trim: true,
    match: [/^[A-Z0-9_]{2,32}$/, 'code must be 2-32 chars: A-Z 0-9 _'],
  },
  name:        { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 300, default: null },
  active:      { type: Boolean, default: true },

  // 🔒 عدّاد تسلسل: كل عملية على assignments النوع بتعمل $inc هنا جوه الـ transaction،
  // فالعمليتين المتزامنتين على نفس النوع بيتعمل لهم WriteConflict وواحدة بتعيد → مفيش overlap.
  rev: { type: Number, default: 0 },

  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

AllowanceTypeSchema.index({ tenantId: 1, code: 1 }, { unique: true });
AllowanceTypeSchema.index({ tenantId: 1, active: 1 });

AllowanceTypeSchema.plugin(tenantPlugin);

module.exports = mongoose.model('AllowanceType', AllowanceTypeSchema);