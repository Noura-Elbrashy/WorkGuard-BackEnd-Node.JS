// models/Tenant.js
const mongoose = require('mongoose');

const TenantSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      alias: 'name', 
    },
timezone: {
  type: String,
  default: 'UTC',
  validate: {
    validator: function (tz) {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    },
    message: 'Invalid timezone'
  }
},
    // slug: {
    //   type: String,
    //   unique: true,
    //   lowercase: true,
    //   trim: true,
    //   // مثلاً: "cairo-clinic" — بيتولد تلقائياً من companyName
    // },

    subdomain: {
  type: String,
  unique: true,
  lowercase: true,
  trim: true,
  immutable: true,
}
,
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active',
    },
       // ⚠️ CACHE FIELD ONLY — DO NOT USE FOR BUSINESS LOGIC
    // هذا الحقل مخصص فقط للعرض السريع والفلترة (listTenants, getTenantStats).
    // أي عملية Validation أو حساب Limits/Overages/Features/Price
    // يجب أن تُقرأ دائماً من Tenant.currentSubscription (الـ Snapshot الكامل)
    // وليس من هذا الحقل، لأنه قد لا يعكس أحدث تغييرات الخطة.

     subscriptionPlan: {
      type: String,
      default: null,
    },

currentSubscription: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'TenantSubscription'
},

employeeCodeSettings: {
  prefix:    { type: String, default: 'EMP-', uppercase: true, trim: true, maxlength: 10 },
  padLength: { type: Number, default: 4, min: 1, max: 8 },
  counter:   { type: Number, default: 0, min: 0 },
},

payrollExportCounter: { type: Number, default: 0, min: 0 },

baseCurrency: { type: String, uppercase: true, trim: true, match: /^[A-Z]{3}$/, default: null },


storage: {
  usedBytes:     { type: Number, default: 0 },
  reservedBytes: { type: Number, default: 0 },
  fileCount:     { type: Number, default: 0 },
  warned80:      { type: Boolean, default: false },
},
storageQuotaBytesOverride: { type: Number, min: 0, default: null },
documentRetention: { type: mongoose.Schema.Types.Mixed, default: {} },


jobSchedulePreferences: {
  dailyAttendanceSummary: {
    hour: {
      type: Number,
      min: 0,
      max: 23,
      default: null,
    },
  },

  autoPayroll: {
    hour: {
      type: Number,
      min: 0,
      max: 23,
      default: null,
    },
  },

  yearlyLeaveReset: {
    hour: {
      type: Number,
      min: 0,
      max: 23,
      default: null,
    },
  },

    overtimeDigest: {
    hour: {
      type: Number,
      min: 0,
      max: 23,
      default: null,
    },
  },
  
  closeOpenAttendances: {
    gracePeriodMinutes: {
      type: Number,
      min: 0,
      default: null,
    },

    warningMinutes: {
      type: Number,
      min: 0,
      default: null,
    },
  },
},

payrollSettings: {
  advances: {
    enabled:               { type: Boolean, default: true },
     allowEmployeeRequests: { type: Boolean }, 
    maxInstallmentPercent: { type: Number, min: 1, max: 100, default: 30 },
    maxInstallments:       { type: Number, min: 1, max: 60, default: 24 },
  },
},
    
    // subscriptionStart: {
    //   type: Date,
    //   default: Date.now,
    // },

    // subscriptionEnd: {
    //   type: Date,
    //   required: true,
    //   default: () => {
    //     // trial لمدة 14 يوم افتراضياً
    //     const d = new Date();
    //     d.setDate(d.getDate() + 14);
    //     return d;
    //   },
    // },

    // maxEmployees: {
    //   type: Number,
    //   default: 50, // حسب الباقة
    // },

    // ✅ جديد — Grace Period بعد انتهاء الاشتراك
    // graceUntil: {
    //   type: Date,
    //   default: null,
    // },

    // // ✅ جديد — منع تكرار إرسال إيميلات التذكير في نفس دورة الاشتراك
    // nextReminderSent7: { type: Boolean, default: false },
    // nextReminderSent3: { type: Boolean, default: false },
    // nextReminderSent1: { type: Boolean, default: false },


    // مين عمل الشركة دي في السيستم (super admin)
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // نوتس داخلية للسوبر أدمن بس
    internalNotes: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ──────────────────────────────────────────
TenantSchema.index({ status: 1 });
// TenantSchema.index({ subscriptionEnd: 1 }); // مهم للـ cron job
// TenantSchema.index({ slug: 1 });

TenantSchema.index({ currentSubscription: 1 });
TenantSchema.index({ subscriptionPlan: 1 }); // للفلترة السريعة فقط (Cache)

// ── Slug auto-generate ───────────────────────────────



TenantSchema.pre('validate', async function (next) {
  if (!this.subdomain && this.companyName) {
    let base = this.companyName
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]/g, '')
      .substring(0, 50);

    let subdomain = base;
    let counter = 1;

    const Tenant = mongoose.model('Tenant');

    while (await Tenant.findOne({ subdomain })) {
      subdomain = `${base}-${counter++}`;
    }

    this.subdomain = subdomain;
  }

  next();
});
module.exports = mongoose.model('Tenant', TenantSchema);