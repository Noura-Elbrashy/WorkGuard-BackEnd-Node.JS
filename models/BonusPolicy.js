const mongoose = require('mongoose');
const { Schema } = mongoose;
const tenantPlugin = require('../plugins/tenant.plugin');
/* ==============================================
   📜 BonusPolicy Schema

   Scope Priority (highest → lowest):
   1. user
   2. role
   3. department
   4. branch
   5. global

   Bonus Types:
   - ATTENDANCE_BONUS  → حضر بدون غياب أو تأخير زيادة عن الحد
   - FIXED_BONUS       → مبلغ ثابت شهري
   - EXCEPTIONAL       → بونص استثنائي يضيفه الأدمن يدوي (في OvertimeEntry)
============================================== */

// -----------------------------------------------
// 🔧 Sub-schema: Attendance Bonus Condition
// -----------------------------------------------
const AttendanceBonusConditionSchema = new Schema(
  {

      // tenantId: { type: mongoose.Schema.Types.ObjectId, 
      //   ref: 'Tenant', 
      //   required: true, 
      //   index: true },
        
    // أقصى عدد أيام غياب مسموح بيها (0 = لازم يكون ماجاش)
    maxAbsences: {
      type: Number,
      default: 0,
      min: 0,
    },

    // أقصى عدد أيام تأخير مسموح بيها
    maxLateDays: {
      type: Number,
      default: 0,
      min: 0,
    },

    // أقصى عدد دقايق تأخير إجمالي في الشهر
    maxLateMinutesTotal: {
      type: Number,
      default: 0,
      min: 0,
    },

    // أقصى عدد أيام إجازة unpaid مسموح بيها
    maxUnpaidDays: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

// -----------------------------------------------
// 🔧 Sub-schema: Reward
// -----------------------------------------------
const RewardSchema = new Schema(
  {
    // fixed = مبلغ ثابت بالجنيه
    // percentage = نسبة من المرتب الأساسي
    type: {
      type: String,
      enum: ['fixed', 'percentage'],
      default: 'fixed',
    },

    // لو type = 'fixed'   → value = المبلغ (مثلاً 500)
    // لو type = 'percentage' → value = النسبة (مثلاً 5 = 5%)
    value: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

// -----------------------------------------------
// 🔧 Sub-schema: Attendance Bonus Rule
// -----------------------------------------------
const AttendanceBonusRuleSchema = new Schema(
  {
    enabled: {
      type: Boolean,
      default: false,
    },

    partialMonth: {
  type: String,
  enum: ['prorate', 'none', 'full'],
  default: 'prorate',
},

    condition: {
      type: AttendanceBonusConditionSchema,
      default: () => ({
        maxAbsences: 0,
        maxLateDays: 0,
        maxLateMinutesTotal: 0,
        maxUnpaidDays: 0,
      }),
    },

    reward: {
      type: RewardSchema,
      default: () => ({
        type: 'fixed',
        value: 0,
      }),
    },
  },
  { _id: false }
);

// -----------------------------------------------
// 🔧 Sub-schema: Fixed Bonus Rule
// -----------------------------------------------
const FixedBonusRuleSchema = new Schema(
  {
    enabled: {
      type: Boolean,
      default: false,
    },

    partialMonth: {
  type: String,
  enum: ['prorate', 'none', 'full'],
  default: 'prorate',
},

    amount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // always      → يتدفع دايماً
    // active_only → بس لو الموظف مالوش إجازة unpaid في الشهر
    condition: {
      type: String,
      enum: ['always', 'active_only'],
      default: 'always',
    },
  },
  { _id: false }
);

// -----------------------------------------------
// 📋 Main Schema
// -----------------------------------------------
const BonusPolicySchema = new Schema(
  {
tenantId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'Tenant',
  required: true,
  index: true
},

    name: {
      type: String,
      required: true,
      trim: true,
    },

    // -----------------------------------------------
    // 🎯 Scope (نفس OvertimePolicy بالظبط)
    // -----------------------------------------------
    scope: {
      type: String,
      enum: ['global', 'branch', 'department', 'role', 'user'],
      required: true,
      default: 'global',
    },

    scopeId: {
      type: Schema.Types.Mixed,
      default: null,
        set: v => typeof v === 'string' ? v.trim() : v

    },
role: {
  type: String,
  enum: ['admin', 'staff'],
  default: null
},
    isActive: {
      type: Boolean,
      default: true,
    },

    version: {
      type: Number,
      default: 1,
    },

    // -----------------------------------------------
    // 📋 Bonus Rules
    // -----------------------------------------------
    rules: {
      // ✅ Attendance Bonus
      attendanceBonus: {
        type: AttendanceBonusRuleSchema,
        default: () => ({
          enabled: false,
          condition: {
            maxAbsences: 0,
            maxLateDays: 0,
            maxLateMinutesTotal: 0,
            maxUnpaidDays: 0,
          },
          reward: { type: 'fixed', value: 0 },
        }),
      },

      // 💰 Fixed Monthly Bonus
      fixedBonus: {
        type: FixedBonusRuleSchema,
        default: () => ({
          enabled: false,
          amount: 0,
          condition: 'always',
        }),
      },

      // 🎁 Exceptional Bonus
      // مش بيتخزن هنا - بيتخزن في OvertimeEntry بـ type: 'EXCEPTIONAL'
      // الأدمن يضيفه يدوي من الـ Dashboard
    },
effectiveFrom: {
  type: Date,
  default: Date.now,
},

effectiveTo: {
  type: Date,
  default: null,
},

    timezoneSnapshot: {
  timezone: String,
  source: {
    type: String,
    enum: [
      'tenant',
      'branch',
      'user'
    ]
  },
  capturedAt: {
    type: Date,
    default: Date.now
  }
},
    // -----------------------------------------------
    // 🗒️ Audit
    // -----------------------------------------------
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'bonuspolicies',
  }
);

// -----------------------------------------------
// 🔍 Indexes
// -----------------------------------------------
// BonusPolicySchema.index({tenantId: 1, scope: 1, scopeId: 1, isActive: 1 });
BonusPolicySchema.index(
  {
    tenantId: 1,
    scope: 1,
    scopeId: 1,
    role: 1,
    isActive: 1
  },
  {
    unique: true,
    partialFilterExpression: { isActive: true }
  }
);

BonusPolicySchema.index({tenantId: 1, scope: 1, isActive: 1 });
BonusPolicySchema.index({ tenantId: 1,createdAt: -1 });

// -----------------------------------------------
// 🛡️ Validation: scopeId مطلوب لو scope مش global
// -----------------------------------------------
BonusPolicySchema.pre('save', function (next) {

  /* ===============================
     GLOBAL POLICY
  =============================== */
  if (this.scope === 'global') {
    this.scopeId = null;
    return next();
  }

  /* ===============================
     ROLE POLICY
  =============================== */
  // if (this.scope === 'role') {

  //   if (!this.scopeId || typeof this.scopeId !== 'string') {
  //     return next(
  //       new Error('Role policy requires role name as scopeId')
  //     );
  //   }
//  return next();
//   }
  if (this.scope === 'role') {
  if (!this.role) {
    return next(new Error('Role policy requires role field'));
  }
  this.scopeId = null;
}
 
  
  /* ===============================
     BRANCH / DEPARTMENT / USER
  =============================== */
  if (['branch', 'department', 'user'].includes(this.scope)) {

    if (!this.scopeId) {
      return next(
        new Error(`${this.scope} policy requires scopeId`)
      );
    }

    if (!mongoose.Types.ObjectId.isValid(this.scopeId)) {
      return next(
        new Error(`${this.scope} policy requires valid ObjectId scopeId`)
      );
    }
this.role = null;


    return next();
  }

  next();

});

BonusPolicySchema.plugin(tenantPlugin);

module.exports = mongoose.model('BonusPolicy', BonusPolicySchema);