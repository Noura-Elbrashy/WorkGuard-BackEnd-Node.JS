// models/Platform/PlatformLog.js
const mongoose = require('mongoose');

const PLATFORM_ACTIONS = [
  // Auth
  'loginPlatformUser',
  'logoutPlatformUser',
  'forgotPasswordPlatform',
  'resetPasswordPlatform',
  'createPlatformUser',
  'updatePlatformUser',
  'deletePlatformUser',
  ' LIMIT_ACTION_MAP[resource]',
  'LIMIT_ACTION_MAP',
  // Tenant management
  'createTenant',
  'updateTenantStatus',
  'deleteTenant',
'updateTenant',



  // Subscription & Plans
  'createSubscriptionPlan',
  'updateSubscriptionPlan',
  'deletePlatformPlan',
  'assignSubscription',
  'cancelSubscription',

  // ✅ plans
  'createPlan',
'updatePlan',
'togglePlan',
'deletePlan',

// Subscription lifecycle
  'renewSubscription',
  'changeSubscriptionPlan',
  'suspendSubscription',
  'expireSubscription',

   // ✅ مقسّمة لـ 3 (لا يجوز تجميعها في limitReached واحدة — كده التقارير بتضيع)
  'employeeLimitReached',
  'branchLimitReached',
  'adminLimitReached',
  
  'limitReached',
  'overageCreated',

  'subscriptionReminderSent',
  'subscriptionGraceStarted',
  'updateStorageQuota',
];

const PlatformLogSchema = new mongoose.Schema(
  {
    userId: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'PlatformUser',
      default:  null,
    },

    // لو الـ action بيخص tenant معين
    tenantId: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     'Tenant',
      default: null,
    },

    action: {
      type:     String,
      required: true,
      enum:     PLATFORM_ACTIONS,
    },

    status: {
      type:    String,
      enum:    ['success', 'error', 'warning'],
      default: 'success',
    },

duration: Number // ms

,
    reason:   { type: String, default: null },
    ip:       { type: String, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, select: false },

    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

// ✅ تمسح بعد 180 يوم
PlatformLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });
PlatformLogSchema.index({ userId:   1, timestamp: -1 });
PlatformLogSchema.index({ tenantId: 1, timestamp: -1 });
PlatformLogSchema.index({ action:   1, timestamp: -1 });
PlatformLogSchema.index({ status:   1, timestamp: -1 });

module.exports = mongoose.model('PlatformLog', PlatformLogSchema);

module.exports.PLATFORM_ACTIONS = PLATFORM_ACTIONS;