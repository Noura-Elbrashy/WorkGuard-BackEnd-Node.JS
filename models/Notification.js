//models/Notification.js
const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * Notification
 * ────────────────────────────────────────────────────────────────
 * `type` + `params` are the SOURCE OF TRUTH for the notification's
 * content. They are what let us regenerate the text in any language
 * later without touching business logic or migrating old rows.
 *
 * `title` / `message` are a rendered SNAPSHOT (in `locale`) taken at
 * creation time — used as a fast path on read and as a fallback for
 * notifications created without a template (type: 'GENERIC').
 */
const notificationSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, 
         ref: "Tenant",
    required: true
    },
    userId:   { type: Schema.Types.ObjectId,   ref: "User",
    required: true},

    // Template key resolved by services/notifications/locales (e.g. 'LEAVE_APPROVED')
    type: { type: String, required: true },

    // Raw interpolation data for the template — NOT display text
    params: { type: Schema.Types.Mixed, default: {} },

    // Rendered snapshot (fast path / fallback)
    title:   { type: String, required: true },
    message: { type: String, required: true },
    locale:  { type: String, default: 'en' },

    // entityType: { type: String, default: null },
   entityType: {
    type: String,
    enum: [
        "Leave",
        "Feedback",
        "Holiday",
        "RemotePermission",
        "Device",
        'SalaryAdvance',
        "AutomatedJob",
        "Attendance",


        "Employee",
        "Shift",
        "Announcement",
        "Subscription",
        
    ],
    default: null,
},
    entityId:   { type: Schema.Types.ObjectId, default: null },
    link:       { type: String, default: null },

    isRead: { type: Boolean, default: false },
    readAt: {
    type: Date,
    default: null,
},
  },
  { timestamps: true }
);

// Newest-first feed for a user (also used for cursor pagination)
notificationSchema.index({ userId: 1, createdAt: -1 });
// Tenant-wide queries / admin tooling
notificationSchema.index({ tenantId: 1, createdAt: -1 });
// Unread badge / unread-only queries
notificationSchema.index({ userId: 1, isRead: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
