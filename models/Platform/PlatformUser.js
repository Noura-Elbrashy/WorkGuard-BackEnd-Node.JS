// //models/Platform/PlatformUser.js
// const mongoose = require('mongoose');
// const bcrypt   = require('bcryptjs');

// const PlatformUserSchema = new mongoose.Schema(
//   {
//     name: {
//       type: String,
//       required: true,
//       trim: true,
//     },

//     email: {
//       type: String,
//       required: true,
//       unique: true,
//       lowercase: true,
//       trim: true,
//       index: true,
//     },

//     password: {
//       type: String,
//       required: true,
//       select: false,  // ✅ دايماً محتاج .select('+password') لما تجيبه
//     },

//       role: {
//       type: String,
//       enum: ['owner_admin','platform_admin', 'support_agent'],
//       default: 'platform_admin',
//     },

//     isActive: {
//       type: Boolean,
//       default: true,
//     },

// deletedAt: {
//   type: Date,
//   default: null,
// },
// loginAttempts: {
//   type: Number,
//   default: 0,
// },
// lockUntil: {
//   type: Date,
//   default: null,
// },
//     lastLoginAt: {
//       type: Date,
//       default: null,
//     },

// createdBy: {
//   type: mongoose.Schema.Types.ObjectId,
//   ref: 'PlatformUser',
//   default: null,
// },
//     // ✅ للـ token revocation
//     tokenVersion: {
//       type: Number,
//       default: 0,
//     },

//     permissions: {
//       canCreateTenant:       { type: Boolean, default: true },
//       canDeleteTenant:       { type: Boolean, default: false },
//       canViewAllData:        { type: Boolean, default: true },
//       canManageSubscriptions:{ type: Boolean, default: true },   // ✅
//       canSuspendTenant:      { type: Boolean, default: false },  // ✅
//     },
    
//   },
//   {
//     timestamps: true,
//   }
// );

// // 🔐 hash password
// PlatformUserSchema.pre('save', async function (next) {
//   if (!this.isModified('password')) return next();
//   const salt = await bcrypt.genSalt(10);
//   this.password = await bcrypt.hash(this.password, salt);
//   next();
// });

// // 🔑 compare password — ✅ بيشتغل بس لو جبت الـ doc بـ .select('+password')
// PlatformUserSchema.methods.comparePassword = async function (enteredPassword) {
//   if (!this.password) throw new Error('Password not selected — use .select("+password")');
//   return bcrypt.compare(enteredPassword, this.password);
// };

// // 🔄 token revocation — ✅ بتزود الـ tokenVersion عشان الـ JWT القديم يبطل
// PlatformUserSchema.methods.revokeAllTokens = async function () {
//   this.tokenVersion += 1;
//   await this.save();
// };

// module.exports = mongoose.model('PlatformUser', PlatformUserSchema);


// models/Platform/PlatformUser.js
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const PlatformUserSchema = new mongoose.Schema(
  {
    name: {
      type:     String,
      required: true,
      trim:     true,
    },

    email: {
      type:      String,
      required:  true,
      unique:    true,
      lowercase: true,
      trim:      true,
      index:     true,
    },

    password: {
      type:     String,
      required: true,
      select:   false, // ✅ دايماً .select('+password')
    },

    role: {
      type:    String,
      enum:    ['owner_admin', 'platform_admin', 'support_agent'],
      default: 'platform_admin',
    },

    isActive: {
      type:    Boolean,
      default: true,
    },

    // ── Soft delete ───────────────────────────────
    deletedAt: {
      type:    Date,
      default: null,
    },

    // ── Brute force protection ────────────────────
    loginAttempts: {
      type:    Number,
      default: 0,
    },
    lockUntil: {
      type:    Date,
      default: null,
    },

    lastLoginAt: {
      type:    Date,
      default: null,
    },

    // ── Audit ─────────────────────────────────────
    createdBy: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'PlatformUser',
      default: null,
    },

    // ── Token revocation ──────────────────────────
    tokenVersion: {
      type:    Number,
      default: 0,
    },

    // ── Password reset ────────────────────────────
    resetPasswordToken: {
      type:   String,
      select: false,
    },
    resetPasswordExpires: {
      type:   Date,
      select: false,
    },

    // ── Permissions ───────────────────────────────
    permissions: {
      canCreateTenant:        { type: Boolean, default: true  },
      canDeleteTenant:        { type: Boolean, default: false },
      canViewAllData:         { type: Boolean, default: true  },
      canManageSubscriptions: { type: Boolean, default: true  },
      canSuspendTenant:       { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);





//

PlatformUserSchema.index({ isActive: 1, deletedAt: 1 });

/* ─────────────────────────────────────────────
   Hash password before save
───────────────────────────────────────────── */
PlatformUserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt    = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

/* ─────────────────────────────────────────────
   comparePassword — only works if .select('+password')
───────────────────────────────────────────── */
PlatformUserSchema.methods.comparePassword = async function (entered) {
  if (!this.password)
    throw new Error('Password not loaded — use .select("+password")');
  return bcrypt.compare(entered, this.password);
};

/* ─────────────────────────────────────────────
   revokeAllTokens — increment tokenVersion
───────────────────────────────────────────── */
PlatformUserSchema.methods.revokeAllTokens = async function () {
  this.tokenVersion += 1;
  await this.save();
};

module.exports = mongoose.model('PlatformUser', PlatformUserSchema);