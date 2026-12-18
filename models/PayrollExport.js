const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');

const PayrollExportSchema = new mongoose.Schema({
  tenantId:  { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  reference: { type: String, required: true },
  period:    { year: { type: Number, required: true }, month: { type: Number, required: true } },
  filters: {
    payrollBranch: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null },
    department:    { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    currency:      { type: String, default: null },
  },
  includeBank:    { type: Boolean, default: false },
  runIds:         [{ type: mongoose.Schema.Types.ObjectId, ref: 'PayrollRun' }],
  employeesCount: { type: Number, default: 0 },
  totals:         [{ _id: false, currency: String, count: Number, net: Number }],
  exportedBy:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  exportedByName: { type: String, default: null },
}, { timestamps: { createdAt: true, updatedAt: false } });

PayrollExportSchema.index({ tenantId: 1, reference: 1 }, { unique: true });
PayrollExportSchema.index({ tenantId: 1, 'period.year': 1, 'period.month': 1, createdAt: 1 });

// سجل ختم: ممنوع التعديل
PayrollExportSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function () {
  throw new Error('Payroll export records are immutable');
});

PayrollExportSchema.plugin(tenantPlugin);
module.exports = mongoose.model('PayrollExport', PayrollExportSchema);