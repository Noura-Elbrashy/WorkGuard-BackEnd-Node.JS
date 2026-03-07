const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema(
  {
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
departmentSchema.index({ name: 1 });
departmentSchema.index({ branches: 1 });
departmentSchema.index({ isActive: 1 });

// ── Virtual: عدد الموظفين (بيتحسب لما تعمل populate) ────────────────────────
// مش محتاج تخزنه — بتجيبه من User collection بالـ query

module.exports = mongoose.model('Department', departmentSchema);