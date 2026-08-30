const mongoose = require('mongoose');

const pushSubscriptionSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    userAgent: { type: String },
  },
  { timestamps: true }
);

// نفس المستخدم ممكن يكون عنده أكتر من subscription (أكتر من جهاز/براوزر)
pushSubscriptionSchema.index({ userId: 1, tenantId: 1 });

module.exports = mongoose.model('PushSubscription', pushSubscriptionSchema);