const mongoose = require('mongoose');
const { Schema } = mongoose;
const tenantPlugin = require('../plugins/tenant.plugin');
/* ==============================================
   📜 OvertimePolicy Schema
   
   Scope Priority (highest → lowest):
   1. user
   2. role
   3. department
   4. branch
   5. global
   
   OT Types:
   - BEFORE_SHIFT      → earlyArrivalMinutes
   - AFTER_SHIFT_DAY   → lateDepartureMinutes (قبل nightShift.startTime)
   - AFTER_SHIFT_NIGHT → lateDepartureMinutes (بعد nightShift.startTime)
   - WEEKLY_OFF        → حضر في يوم weekly off
   - HOLIDAY           → حضر في يوم عطلة رسمية
============================================== */

// -----------------------------------------------
// 🔧 Sub-schema: OT Rule (لكل نوع OT)
// -----------------------------------------------
const OTRuleSchema = new Schema(
  {
     
        
    enabled: {
      type: Boolean,
      default: false,
    },

    // أقل عدد دقايق عشان يتحسب OT (مثلاً 15 دقيقة)
    minMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },

    // أقصى عدد دقايق يتحسب OT فيهم (null = بلا حد)
    maxMinutes: {
      type: Number,
      default: null,
      min: 0,
    },

    // نوع الحساب: multiplier على الساعة أو fixed rate لكل ساعة
    rateType: {
      type: String,
      enum: ['multiplier', 'fixed'],
      default: 'multiplier',
    },

    // مضاعف الساعة (مثلاً 1.25 أو 1.5)
    // بيتحسب → OT Amount = (minutes / 60) * hourlySalary * multiplier
    multiplier: {
      type: Number,
      default: 1.25,
      min: 1,
    },

    // سعر ثابت للساعة (بيُستخدم لو rateType = 'fixed')
    // بيتحسب → OT Amount = (minutes / 60) * fixedRatePerHour
    fixedRatePerHour: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  { _id: false }
);

// -----------------------------------------------
// 🔧 Sub-schema: OT Rule للـ Holiday/WeeklyOff
// (نفس OTRuleSchema + maxHours بدل maxMinutes)
// -----------------------------------------------
const OTDayOffRuleSchema = new Schema(
  {


    enabled: {
      type: Boolean,
      default: false,
    },

    // أقصى ساعات تتحسب OT فيها (null = بلا حد)
    maxHours: {
      type: Number,
      default: null,
      min: 0,
    },

    rateType: {
      type: String,
      enum: ['multiplier', 'fixed'],
      default: 'multiplier',
    },

    multiplier: {
      type: Number,
      default: 2.0,
      min: 1,
    },

    fixedRatePerHour: {
      type: Number,
      default: null,
      min: 0,
    },
  },
  { _id: false }
);

// -----------------------------------------------
// 📋 Main Schema
// -----------------------------------------------
const OvertimePolicySchema = new Schema(
  {

     tenantId: { type: mongoose.Schema.Types.ObjectId, 
        ref: 'Tenant', 
        required: true, 
        index: true },


    name: {
      type: String,
      required: true,
      trim: true,
    },

    // -----------------------------------------------
    // 🎯 Scope
    // -----------------------------------------------
    scope: {
      type: String,
      enum: ['global', 'branch', 'department', 'role', 'user'],
      required: true,
      default: 'global',
    },



    // ObjectId بتاع الـ user/branch/department
    // null لو scope = 'global'
    // String لو scope = 'role' (مثلاً 'manager')
    scopeId: {
      type: Schema.Types.Mixed,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

      // auto = الأوفر تايم يتعتمد تلقائي (السلوك الحالي)
    // manual = يستنى موافقة الأدمن
    approvalMode: {
      type: String,
      enum: ['auto', 'manual'],
      default: 'auto',
    },
    
    version: {
      type: Number,
      default: 1,
    },

    // -----------------------------------------------
    // 🌙 Night Shift Definition
    // الفترة دي بتحدد: لو الموظف انصرف فيها → AFTER_SHIFT_NIGHT
    // -----------------------------------------------
    nightShift: {
      startTime: {
        type: String,
        default: '22:00',   // HH:mm
      },
      endTime: {
        type: String,
        default: '06:00',   // HH:mm (بيعدي منتصف الليل)
      },
    },

    // -----------------------------------------------
    // 📋 OT Rules
    // -----------------------------------------------
    rules: {
      // 🌅 BEFORE_SHIFT → earlyArrivalMinutes
      beforeShift: {
        type: OTRuleSchema,
        default: () => ({
          enabled: false,
          minMinutes: 15,
          maxMinutes: null,
          rateType: 'multiplier',
          multiplier: 1.25,
          fixedRatePerHour: null,
        }),
      },

      // 🌆 AFTER_SHIFT_DAY → lateDepartureMinutes (نهاري)
      afterShiftDay: {
        type: OTRuleSchema,
        default: () => ({
          enabled: false,
          minMinutes: 15,
          maxMinutes: null,
          rateType: 'multiplier',
          multiplier: 1.25,
          fixedRatePerHour: null,
        }),
      },

      // 🌙 AFTER_SHIFT_NIGHT → lateDepartureMinutes (ليلي)
      // بيتطبق لو وقت الانصراف يقع في nightShift window
      afterShiftNight: {
        type: OTRuleSchema,
        default: () => ({
          enabled: false,
          minMinutes: 15,
          maxMinutes: null,
          rateType: 'multiplier',
          multiplier: 1.35,   // قانون العمل المصري للليل
          fixedRatePerHour: null,
        }),
      },

      // 📅 WEEKLY_OFF → حضر في يوم إجازة أسبوعية
      weeklyOff: {
        type: OTDayOffRuleSchema,
        default: () => ({
          enabled: false,
          maxHours: null,
          rateType: 'multiplier',
          multiplier: 2.0,
          fixedRatePerHour: null,
        }),
      },

      // 🎌 HOLIDAY → حضر في يوم عطلة رسمية
      holiday: {
        type: OTDayOffRuleSchema,
        default: () => ({
          enabled: false,
          maxHours: null,
          rateType: 'multiplier',
          multiplier: 2.0,
          fixedRatePerHour: null,
        }),
      },
    },

    // -----------------------------------------------
    // 🔒 Monthly Cap (حد أقصى للـ OT الشهري)
    // -----------------------------------------------
    monthlyCap: {
      enabled: {
        type: Boolean,
        default: false,
      },
      maxHours: {
        type: Number,
        default: null,
        min: 0,
      },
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
    collection: 'overtimepolicies',
  }
);

// -----------------------------------------------
// 🔍 Indexes
// -----------------------------------------------



OvertimePolicySchema.index({tenantId: 1, scope: 1, isActive: 1 });
OvertimePolicySchema.index({tenantId: 1, createdAt: -1 });
OvertimePolicySchema.index(
  {
    tenantId: 1,
    scope: 1,
    scopeId: 1,
    isActive: 1
  },
  {
    unique: true,
    partialFilterExpression: { isActive: true }
  }
);

// OvertimePolicySchema.index(
//   {tenantId: 1, scope: 1, scopeId: 1 },
//   { unique: true, partialFilterExpression: { isActive: true } }
// );
// -----------------------------------------------
// 🛡️ Validation: scopeId مطلوب لو scope مش global
// -----------------------------------------------
OvertimePolicySchema.pre('save', function (next) {
  if (this.scope !== 'global' && !this.scopeId) {
    return next(
      new Error(`OvertimePolicy: scopeId is required when scope is '${this.scope}'`)
    );
  }
  next();
});


OvertimePolicySchema.pre('save', function (next) {
  if (!this.isNew && (
    this.isModified('rules') ||
    this.isModified('nightShift') ||
    this.isModified('monthlyCap') ||
    this.isModified('name')
  )) {
    this.version += 1;
  }
  next();
});

OvertimePolicySchema.plugin(tenantPlugin);

module.exports = mongoose.model('OvertimePolicy', OvertimePolicySchema);