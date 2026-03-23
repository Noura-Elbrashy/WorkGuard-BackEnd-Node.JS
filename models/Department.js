const mongoose = require('mongoose');
const tenantPlugin = require('../plugins/tenant.plugin');


const departmentSchema = new mongoose.Schema(
  {
      tenantId: { type: mongoose.Schema.Types.ObjectId, 
        ref: 'Tenant', 
        required: true, 
        index: true },
        
    name: {
      type: String,
      required: [true, 'اسم القسم مطلوب'],
      trim: true,
    },

    description: {
      type: String,
      trim: true,
    },

    // الفرع أو الفروع اللي القسم تابع ليها
    branches: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Branch',
      },
    ],

    // مدير القسم (موظف واحد بس)
    manager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // اللي أنشأ القسم
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Indexes ──────────────────────────────────────────────────────────────────
departmentSchema.index({tenantId: 1, name: 1 },{ unique: true });
departmentSchema.index({tenantId: 1, branches: 1 });
departmentSchema.index({ tenantId: 1,isActive: 1 });

// ── Virtual: عدد الموظفين (بيتحسب لما تعمل populate) ────────────────────────
// مش محتاج تخزنه — بتجيبه من User collection بالـ query


departmentSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Department', departmentSchema);