
const mongoose = require('mongoose');

const LOG_ACTIONS = [
'adminYearlyLeaveReset',

  // Attendance actions
  'checkIn',
  'checkOut',
  'systemNotification',
  'transitRecorded',
  'transitExceededThreshold',
  'autoInvalidate_missingCheckout',
  'checkoutReminder',
  'checkoutReminderSent',
  'adminEditAttendance',
'adminUpdateAttendance',
'ensure_daily_attendance_summary',
'yearlyLeaveReset',
'yearlySickReset',
'auto_invalidate_open_attendances',
'ensure_daily_attendance_summary',
'auto_recalculate_day_after_invalidate',
  // Absence / Leave
  'recordAbsence',
  'recordAbsenceAutoLeave_paid',
  'recordAbsenceAutoLeave_mixed',
  'recordAbsence_noBalance',
  'auto_absent_no_attendance',
  'auto_absent_after_recalculate',
'cancelPendingLeave',
'cancelApprovedLeave',
'rejected',
  'submitLeave',
  'approveLeave',
  'rejectLeave',
  'cancelLeave'
,  'notifyAdminsOnLeaveSubmit',
  'notifyUserLeaveApproved',
  'notifyUserLeaveRejected',
    // Leave balance admin
  'admin_adjust_leave_balance',
  'admin_adjust_leave_balance_undo',

  'notifyUserOnApprove',
  'notifyUserOnReject',
'notifyAdminsLeave' ,
  // Daily recalculation
  'daily_recalculate_user_day',
  'daily_recalculate_error',

  // Device / Biometrics / Security
  'newDeviceRegistration',
  'newDeviceRegistrationEmailFailed',
  'deviceApproval',
  'deviceRejection',
  'deviceRemoval',
  'deviceToggle',
  'biometricsRegistration',
  'biometricsVerification',
  
  'multipleDeviceAttempt',
  'suspiciousActivity',
  'locationViolation',
  'wifiViolation',
'newDevicePendingApproval',
  // Permissions / Remote
  'remotePermissionGranted',
  'remotePermissionRevoked',
  'grantRemotePermission',
  'bulkGrantRemotePermission',
  // Policy actions
  'policyCreated',
  'policyUpdated',
  'policyDeleted',
  'policyActivated',
  'policyDeactivated',
  // Holiday actions
  'holidayCreated',
  'holidayActivated',
  'holidayCancelled',
  'holidayDeleted',
  'holidayUpdated',
  'holidayPlanCreated',
  'holidayPlanActivated',
  'holidayPlanCancelled',
  'holidayPlanDeleted',
  // User management
  'userCreated',
  'userUpdated',
  'userDeactivated',

  // System / Admin
  'systemAlert',
  'emergencyModeToggle',
  'systemNotification',
  'handlePrevAttendanceFailed',
  'recordAbsenceError',
  'adminAction',
  'forgotPassword',
  'resetPassword',
  'auto_invalidate_open_attendances',
'yearlyLeaveYearReset',
];

const logSchema = new mongoose.Schema({
  // userId optional because some logs are system-generated
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },

  action: {
    type: String,
    required: true,
    enum: LOG_ACTIONS
  },

  timestamp: { type: Date, default: Date.now },
  ip: { type: String },
  lat: { type: Number },
  lng: { type: Number },

  // status separate from action
  status: {
    type: String,
    enum: ['success', 'failed', 'pending', 'warning', 'error', 'info'],
    required: true,
    default: 'info'
  },

  reason: { type: String },
  deviceFingerprint: String,
  deviceId: String,
  userAgent: String,
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch' },

  securityLevel: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium',
  },

  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal',
  },

  requiresAttention: { type: Boolean, default: false },
  metadata: { type: mongoose.Schema.Types.Mixed },

  errorDetails: {
    code: String,
    message: String,
    stack: String,
  },

  sessionId: String,
  readBy: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    readAt: { type: Date, default: Date.now },
  }],

  followUpStatus: {
    type: String,
    enum: ['pending', 'in_progress', 'resolved', 'dismissed'],
    default: 'pending',
  },
  followUpNotes: String,
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  resolvedAt: Date,
});

logSchema.index({ userId: 1, timestamp: -1 });
logSchema.index({ action: 1, timestamp: -1 });
logSchema.index({ status: 1, timestamp: -1 });
logSchema.index({ securityLevel: 1, timestamp: -1 });
logSchema.index({ requiresAttention: 1, timestamp: -1 });
logSchema.index({ branchId: 1, timestamp: -1 });
logSchema.index({ deviceFingerprint: 1 });
logSchema.index({ deviceId: 1 });
logSchema.index({ timestamp: -1 });
logSchema.index({ followUpStatus: 1 });

logSchema.pre('save', function(next) {
  const highSecurityActions = [
    'newDeviceRegistration',
    'multipleDeviceAttempt',
    'suspiciousActivity',
    'locationViolation',
    'wifiViolation',
    'forgotPassword',
    'resetPassword',
  ];
  const criticalActions = [
    'systemAlert',
    'emergencyModeToggle',
  ];
  if (criticalActions.includes(this.action)) {
    this.securityLevel = 'critical';
    this.requiresAttention = true;
    this.priority = 'urgent';
  } else if (highSecurityActions.includes(this.action)) {
    this.securityLevel = 'high';
    this.requiresAttention = true;
    this.priority = 'high';
  } else if (this.status === 'failed') {
    this.securityLevel = 'medium';
    this.requiresAttention = true;
  }
  next();
});

module.exports = mongoose.model('Log', logSchema);
module.exports.LOG_ACTIONS = LOG_ACTIONS;
