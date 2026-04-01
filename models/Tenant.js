// models/Tenant.js
const mongoose = require('mongoose');

const TenantSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: [true, 'اسم الشركة مطلوب'],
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
currentSubscription: {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'TenantSubscription'
},
    // subscriptionPlan: {
    //   type: String,
    //   enum: ['trial', 'basic', 'pro', 'enterprise'],
    //   default: 'trial',
    // },




    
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
// ── Slug auto-generate ───────────────────────────────
// TenantSchema.pre('validate', function (next) {
//   if (!this.slug && this.companyName) {
//     this.slug = this.companyName
//       .toLowerCase()
//       .replace(/\s+/g, '-')
//       .replace(/[^\w-]/g, '')
//       .substring(0, 50);
//   }
//   next();
// });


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