const mongoose = require('mongoose');
const { Schema } = mongoose;
const tenantPlugin = require('../plugins/tenant.plugin');
/* ==============================================
   📜 OvertimeEntry Schema

   بيخزن كل entry من الـ OT أو البونص الاستثنائي
   لكل موظف لكل يوم.

   Sources:
   - auto      → اتحسب تلقائي من recalculateDayForUser
   - manual    → الأدمن أضافه يدوي

   Types:
   - BEFORE_SHIFT      → earlyArrivalMinutes OT
   - AFTER_SHIFT_DAY   → lateDepartureMinutes OT (نهاري)
   - AFTER_SHIFT_NIGHT → lateDepartureMinutes OT (ليلي)
   - WEEKLY_OFF        → حضر في يوم weekly off
   - HOLIDAY           → حضر في يوم عطلة رسمية
   - EXCEPTIONAL       → بونص استثنائي من الأدمن

   Status Flow:
   pending → approved → (payroll locked)
   pending → rejected
============================================== */

const OvertimeEntrySchema = new Schema(
  {

      tenantId: { type: mongoose.Schema.Types.ObjectId, 
        ref: 'Tenant', 
        required: true, 
        index: true },
        
    // -----------------------------------------------
    // 👤 Relations
    // -----------------------------------------------
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    date: {
      type: Date,
      required: true,
      index: true,
    },

    // -----------------------------------------------
    // 🏷️ Type & Source
    // -----------------------------------------------
    source: {
      type: String,
      enum: ['auto', 'manual'],
      required: true,
      default: 'auto',
    },

    type: {
      type: String,
      enum: [
        'BEFORE_SHIFT',       // earlyArrivalMinutes
        'AFTER_SHIFT_DAY',    // lateDepartureMinutes نهاري
        'AFTER_SHIFT_NIGHT',  // lateDepartureMinutes ليلي
        'WEEKLY_OFF',         // حضر في weekly off
        'HOLIDAY',            // حضر في عطلة رسمية
        'EXCEPTIONAL',        // بونص استثنائي
      ],
      required: true,
    },

    // -----------------------------------------------
    // ⏱️ Minutes
    // -----------------------------------------------

    // الدقايق الفعلية من الحضور
    minutes: {
      type: Number,
      default: 0,
      min: 0,
    },

    // الدقايق بعد تطبيق الـ cap (دي اللي بيتحسب عليها المبلغ)
    cappedMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },

    // -----------------------------------------------
    // 💰 Rate & Amount
    // -----------------------------------------------
    rateType: {
      type: String,
      enum: ['multiplier', 'fixed'],
      default: 'multiplier',
    },

    // مضاعف الساعة (مثلاً 1.25 أو 2.0)
    multiplier: {
      type: Number,
      default: 1,
      min: 0,
    },

    // سعر ثابت للساعة (بيُستخدم لو rateType = 'fixed')
    fixedRatePerHour: {
      type: Number,
      default: null,
      min: 0,
    },

    // snapshot للـ hourlySalary وقت الحساب
    hourlySalary: {
      type: Number,
      default: 0,
      min: 0,
    },

    // المبلغ النهائي المحسوب
    // multiplier → (cappedMinutes / 60) * hourlySalary * multiplier
    // fixed      → (cappedMinutes / 60) * fixedRatePerHour
    amount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // -----------------------------------------------
    // ✅ Approval
    // -----------------------------------------------
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',  // الـ auto بيتحسب approved مباشرة
      index: true,
    },

    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    rejectedReason: {
      type: String,
      default: null,
      trim: true,
    },

    // -----------------------------------------------
    // 📸 Policy Snapshot (لو اتغيرت السياسة بعدين)
    // -----------------------------------------------
    policySnapshot: {
      type: Schema.Types.Mixed,
      default: null,
      // select: false
    },

     // -----------------------------------------------
    // timeZoneSnapshot
     // -----------------------------------------------
    timezoneSnapshot: {
  timezone: String,
  source: String,
  capturedAt: Date
},
    // -----------------------------------------------
    // 📝 Notes (للـ manual و EXCEPTIONAL)
    // -----------------------------------------------
    notes: {
      type: String,
      default: null,
      trim: true,
    },

    // من أضاف الـ entry (للـ manual فقط)
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'overtimeentries',
  }
);

// -----------------------------------------------
// 🔍 Indexes
// -----------------------------------------------

// الأكثر استخداماً: جيب كل OT لموظف في شهر معين
// OvertimeEntrySchema.index({tenantId: 1, user: 1, date: 1 });
OvertimeEntrySchema.index({ tenantId: 1,user:1, date:-1 })
OvertimeEntrySchema.index({
  tenantId: 1,
  user: 1,
  status: 1,
  date: -1
});
OvertimeEntrySchema.index({
  tenantId: 1,
  status: 1,
  date: -1
});
OvertimeEntrySchema.index({tenantId: 1, date:-1 })
// للـ payroll: جيب الـ approved فقط
OvertimeEntrySchema.index({ tenantId: 1,user: 1, date: 1, status: 1 });

// للـ admin dashboard: جيب كل الـ pending
OvertimeEntrySchema.index({tenantId: 1, status: 1, date: -1 });

// منع التكرار: موظف + يوم + نوع OT + source
// (الأدمن ممكن يضيف manual فوق الـ auto)
OvertimeEntrySchema.index(
  {tenantId: 1, user: 1, date: 1, type: 1, source: 1 },
  { unique: true }
);

// -----------------------------------------------
// 🛡️ Validation
// -----------------------------------------------
OvertimeEntrySchema.pre('save', function (next) {
  // EXCEPTIONAL لازم يبقى معاه notes
  if (this.type === 'EXCEPTIONAL' && !this.notes) {
    return next(new Error('OvertimeEntry: notes are required for EXCEPTIONAL type'));
  }

  // manual لازم يبقى معاه createdBy
  if (this.source === 'manual' && !this.createdBy) {
    return next(new Error('OvertimeEntry: createdBy is required for manual entries'));
  }

  // cappedMinutes مينفعش تعدى minutes
  if (this.cappedMinutes > this.minutes) {
    return next(new Error('OvertimeEntry: cappedMinutes cannot exceed minutes'));
  }

  next();
});

// -----------------------------------------------
// 🧮 Virtual: hours (للعرض)
// -----------------------------------------------
OvertimeEntrySchema.virtual('hours').get(function () {
  return Number((this.cappedMinutes / 60).toFixed(2));
});

OvertimeEntrySchema.set('toJSON', { virtuals: true });
OvertimeEntrySchema.set('toObject', { virtuals: true });


OvertimeEntrySchema.plugin(tenantPlugin);
module.exports = mongoose.model('OvertimeEntry', OvertimeEntrySchema);