//services/notifications/locales/en.js
// English notification templates.
// Each key is a notification `type`. Each value is a pure function
// (params) => { title, message }. No I/O, no business logic here.

module.exports = {
  GENERIC: (p = {}) => ({
    title: p.title || 'Notification',
    message: p.message || '',
  }),

    // Leave
  LEAVE_SUBMITTED: (p) => ({
    title: 'Leave Request Submitted',
    message: `Your ${p.leaveTypeLabel} request (${p.startDate} → ${p.endDate}) has been submitted and is pending approval.

    Branch: ${p.branchName}`,
  }),

  LEAVE_ADMIN_NEW_REQUEST: (p) => ({
    title: 'New Leave Request',
    message: `${p.employeeName} submitted a leave request ${p.leaveTypeLabel} request (${p.startDate} → ${p.endDate}).

    Branch: ${p.branchName}`,
  }),

  LEAVE_APPROVED: (p) => ({
    title: 'Leave Request Approved',
    message: `Your ${p.leaveTypeLabel} request (${p.startDate} → ${p.endDate}) has been approved.

    Branch: ${p.branchName}`,
  }),

  LEAVE_REJECTED: (p) => ({
    title: 'Leave Request Rejected',
    message: `Your  ${p.leaveTypeLabel} request (${p.startDate} → ${p.endDate}) was rejected. Reason: ${p.rejectionReason || 'Not specified'}.

     Branch: ${p.branchName}`,
  }),

  LEAVE_CANCELLED: (p) => ({
    title: 'Leave Cancelled',
    message: p.partial
      ? `Your ${p.leaveTypeLabel} from ${p.cancelledFrom} onward has been cancelled. Days before that remain approved.`
      : `Your ${p.leaveTypeLabel} (${p.startDate} → ${p.endDate}) has been cancelled.

       Branch: ${p.branchName}`,
  }),



  
  // Feedback
  FEEDBACK_RECEIVED: (p) => ({
    title: p.isWarning ? 'New Warning' : 'New Feedback',
    message: p.isWarning
      ? 'You have received a new warning.'
      : 'You have received new feedback.',
  }),
 
  //Holiday
HOLIDAY_ACTIVATED: (p) => ({
  title: 'Holiday Activated',
  message:
    `A holiday "${p.holidayName}" has been scheduled (${p.startDate} → ${p.endDate}).` +
    (p.branchName ? `\nBranch: ${p.branchName}` : '') +
    `\nTimezone: ${p.timezoneLabel}`,
}),

HOLIDAY_CANCELLED: (p) => ({
  title: 'Holiday Cancelled',
  message: p.cancelFrom
    ? `The holiday "${p.holidayName}" has been cancelled starting from ${p.cancelFrom}.` +
      (p.branchName ? `\nBranch: ${p.branchName}` : '') +
      `\nTimezone: ${p.timezoneLabel}`
    : `The holiday "${p.holidayName}" (${p.startDate} → ${p.endDate}) has been cancelled.` +
      (p.branchName ? `\nBranch: ${p.branchName}` : '') +
      `\nTimezone: ${p.timezoneLabel}`,
}),



  // Remote Permission
REMOTE_PERMISSION_GRANTED: (p) => {
  const scopeSuffix = p.branchName ? ` (${p.branchName})` : '';
  const reasonSuffix = p.reason ? ` Reason: ${p.reason}.` : '';
  const tzSuffix = ` Timezone: ${p.timezoneLabel}.`;

  if (p.dateLabel) {
    return {
      title: 'Remote Work Permission Granted',
      message: `You have been granted remote work permission: ${p.dateLabel}${scopeSuffix}.${reasonSuffix}${tzSuffix}`,
    };
  }

  return {
    title: 'Remote Work Permission Granted',
    message:
      p.dateFrom && p.dateTo
        ? `You have been granted remote work permission from ${p.dateFrom} to ${p.dateTo}${scopeSuffix}.${reasonSuffix}${tzSuffix}`
        : `You have been granted remote work permission on ${p.date}${scopeSuffix}.${reasonSuffix}${tzSuffix}`,
  };
},


REMOTE_PERMISSION_REVOKED: (p) => {
  const scopeSuffix = p.branchName ? ` (${p.branchName})` : '';
  const reasonSuffix = p.reason ? ` Reason: ${p.reason}.` : '';
  const tzSuffix = p.timezoneLabel ? ` Timezone: ${p.timezoneLabel}.` : '';

  return {
    title: 'Remote Work Permission Revoked',

    message:
      p.dateFrom && p.dateTo
        ? `Your remote work permission from ${p.dateFrom} to ${p.dateTo}${scopeSuffix} has been revoked.${reasonSuffix}${tzSuffix}`
        : `Your remote work permission on ${p.date}${scopeSuffix} has been revoked.${reasonSuffix}${tzSuffix}`,
  };
},
};
