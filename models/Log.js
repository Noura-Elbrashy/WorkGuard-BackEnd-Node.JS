
const mongoose = require('mongoose');

const tenantPlugin = require('../plugins/tenant.plugin');


const LOG_ACTIONS = [
  'viewOwnPayroll',


'adminYearlyLeaveReset',
'partial_cancel',
'full_cancel',
  // Attendance actions
  'checkIn',
  'checkOut',
  'attendance_checkout_warning',
  'deactivateLeavePolicy',
  'activateLeavePolicy',
  'adjustLeaveBalance',
  'transitRecorded',
  'transitExceededThreshold',
  'autoInvalidate_missingCheckout',
  'checkoutReminder',
  'checkoutReminderSent',
  'adminEditAttendance',
'adminUpdateAttendance',
'yearlyLeaveReset',
'yearlySickReset',
'adminOverrideDay',

'process_activation_email_queue',
'admin_bulk_recalculate_day',
'admin_recalculate_day',
'admin_bulk_close_open_attendances',
'admin_close_open_attendance',
'bulkImportBillingPermanentlyFailed',
'expireSubscription',
'subscriptionGraceStarted',
'subscriptionReminderSent',
'suspendSubscription',
'update_job_schedule',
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
'bulkImportBillingFailed',
'bulkImportEmployees',
  //branch
  'createBranch',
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
  'revokeRemotePermission',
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
  'archive_expired_holidays',


  // User management
  'userCreated',
  'createUser',
  'updateUser',
  'deleteUser',
  'registerUser',
  'updateEmploymentStatus',

  'activateAccount',

  'userUpdated',
  'userDeactivated',
'toggleBiometrics',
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
'auto_generate_payroll',


'updateFeedback',
'addFeedback',
'deleteFeedback',

'createLeavePolicy',
'deleteLeavePolicy',
'updateLeavePolicy',
'createBonusPolicy',
'updateBonusPolicy',
'deleteBonusPolicy',
'activateBonusPolicy',
'hardDeleteBonusPolicy',

'deleteOvertime',
'rejectOvertime',
'approveOvertime',
'addExceptional',

'createOvertimePolicy',
'updateOvertimePolicy',
'softDeleteOvertimePolicy',
'activateOvertimePolicy',
'hardDeleteOvertimePolicy',
'bulkApproveOvertime',
'bulkRejectOvertime',
//payroll
'bulkGeneratePayroll',
'bulkApprovePayroll',
'overtime_pending_digest',
'bulkImportEmployees',
'update_job_schedule_preference',
'update_job_schedule_preferences',
'payrollManualAdjustment',

'createSalaryAdvance', 'disburseSalaryAdvance', 'cancelSalaryAdvance',
'updatePayrollSettings', 'salaryAdvanceApplyIssue',

'createAllowanceType',
'updateAllowanceType',
'createAllowanceAssignment',
'reviseAllowanceAssignment',
'endAllowanceAssignment',
'cancelAllowanceAssignment',
'bulkCreateAllowanceAssignments',
'revealIban',
'updateEmployeeCodePrefix',
 'updateBaseCurrency',
 'exportPayrollRegister',
 'exportPayrollRegisterWithBank',

 'attachmentUpload',
  'attachmentView',
   'attachmentDelete',
   'attachmentRetentionNotice',
   'storageQuotaWarning', 'updateDocumentRetention', 'updateNationalId', 
'revealNationalId',
];

const logSchema = new mongoose.Schema({

tenantId: { 
  type: mongoose.Schema.Types.ObjectId, 
  ref: 'Tenant',
   required: true, 
   index: true },



  // userId optional because some logs are system-generated
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },

  action: {
    type: String,
    required: true,
    enum: LOG_ACTIONS
  },

  timestamp: { type: Date, default: Date.now},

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
  metadata: { type: mongoose.Schema.Types.Mixed,
    select: false
   },

  errorDetails: {
    code: String,
    message: String,
    // stack: String,
    stack: {
  type: String,
  select: false
}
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


//تمسح logs بعد 90 يوم
logSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
logSchema.index({ tenantId: 1, userId: 1, timestamp: -1 });
logSchema.index({ tenantId: 1, action: 1, timestamp: -1 });



logSchema.index({tenantId: 1, status: 1, timestamp: -1 });
logSchema.index({ tenantId: 1,securityLevel: 1, timestamp: -1 });
logSchema.index({ tenantId: 1,requiresAttention: 1, timestamp: -1 });
logSchema.index({tenantId: 1, branchId: 1, timestamp: -1 });
logSchema.index({tenantId: 1, deviceFingerprint: 1 });
logSchema.index({tenantId: 1, deviceId: 1 });
logSchema.index({ tenantId: 1,timestamp: -1 });
logSchema.index({ tenantId: 1,followUpStatus: 1 });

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


logSchema.plugin(tenantPlugin);

module.exports = mongoose.model('Log', logSchema);
module.exports.LOG_ACTIONS = LOG_ACTIONS;
