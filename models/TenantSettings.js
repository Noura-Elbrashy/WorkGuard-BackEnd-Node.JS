// models/TenantSettings.js
const mongoose = require('mongoose');
const crypto   = require('crypto');

// ── Encryption helpers ───────────────────────────────

const ENCRYPTION_KEY = Buffer.from(process.env.SETTINGS_ENCRYPTION_KEY, 'hex');



function encrypt(plainText) {
  if (!plainText) return null;
  const iv     = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainText, 'utf8'),
    cipher.final(),
  ]);
  // نخزن iv:encryptedHex
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(cipherText) {
  if (!cipherText) return null;
  try {
    const [ivHex, encryptedHex] = cipherText.split(':');
    const iv        = Buffer.from(ivHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const decipher  = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_KEY, iv);
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    return null; // لو الـ key اتغير أو البيانات corrupt
  }
}

// ── Schema ────────────────────────────────────────────
const TenantSettingsSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      // unique: true,
    },

    // ── Email Settings ──────────────────────────────
    email: {
      user:  {
         type: String,
         match: /.+\@.+\..+/,
        default: null 
        
        },   // ranclinic17@gmail.com
      pass:         { type: String, default: null },   // مشفر دايماً بـ AES-256
      smtpHost:     { type: String, default: 'smtp.gmail.com' },
     smtpPort: {
  type: Number,
  min: 1,
  max: 65535,
  default: 587
},
      fromName:     { type: String, default: 'WorkGuard' },
      isConfigured: { type: Boolean, default: false }, // علم سريع
      lastVerifiedAt: Date,
    },

    // ── Branding ────────────────────────────────────
    branding: {
      logo:           { type: String, default: null },  // URL
      primaryColor:   { type: String, default: '#1a73e8' },
      companyWebsite: { type: String, default: null },
    },

    // ── Localization ────────────────────────────────
    locale: {
      timezone: { type: String, default: 'Africa/Cairo' },
      language: { type: String, default: 'ar' },
      dateFormat:{ type: String, default: 'DD/MM/YYYY' },
    },

    // ── Notifications ────────────────────────────────
    notifications: {
      sendCheckInAlert:      { type: Boolean, default: true },
      sendAbsenceAlert:      { type: Boolean, default: true },
      sendLeaveStatusUpdate: { type: Boolean, default: true },
      sendPayrollReady:      { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes ───────────────────────────────────────────
// TenantSettingsSchema.index({ tenantId: 1 });

TenantSettingsSchema.index({ tenantId: 1 }, { unique: true });
//
TenantSettingsSchema.set('toJSON', {
  transform: function (doc, ret) {
    if (ret.email) {
      ret.email.pass = undefined;
    }
    return ret;
  }
});
// ── Instance method: setEmailPassword ─────────────────
// بدل ما تشفري يدوياً في كل مكان
TenantSettingsSchema.methods.setEmailPassword = function (plainPass) {
  this.email.pass         = encrypt(plainPass);
  this.email.isConfigured = !!(this.email.user && this.email.pass);
  
  // this.email.isConfigured = !!(this.email.user && plainPass);
};

// ── Instance method: getEmailPassword ─────────────────
TenantSettingsSchema.methods.getEmailPassword = function () {
  return decrypt(this.email.pass);
};

// ── Statics ───────────────────────────────────────────
TenantSettingsSchema.statics.getOrCreate = async function (tenantId) {
  let settings = await this.findOne({ tenantId });
  if (!settings) {
    settings = await this.create({ tenantId });
  }
  return settings;
};

const TenantSettings = mongoose.model('TenantSettings', TenantSettingsSchema);

module.exports = TenantSettings;
module.exports.encrypt = encrypt;
module.exports.decrypt = decrypt;