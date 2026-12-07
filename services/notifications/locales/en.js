//services/notifications/locales/en.js
// English notification templates.
// Each key is a notification `type`. Each value is a pure function
// (params) => { title, message }. No I/O, no business logic here.


const n2 = (v) =>
  Number(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ADVANCE_SETTLEMENT = {
  written_off:      'was waived',
  repaid_cash:      'was repaid in cash',
  final_settlement: 'will be settled in your final settlement',
};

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



  // Device
  DEVICE_PENDING_APPROVAL: (p) => {
    const lines = [
      'An employee has attempted to access the system from a new device.',
      '',
      `Employee: ${p.employeeName}`,
    ];
    if (p.branchName) lines.push(`Branch: ${p.branchName}`);
    lines.push(
      `Device: ${p.deviceName}`,
      '',
      'Review the device and either approve it or remove it to maintain account security.'
    );
    return { title: 'New Device Approval Required', message: lines.join('\n') };
  },

  DEVICE_APPROVED: (p) => ({
    title: 'Device Approved',
    message: [
      'Your new device has been approved.',
      '',
      `Device: ${p.deviceName}`,
      '',
      'You can now use this device to access the attendance system.',
    ].join('\n'),
  }),

  DEVICE_DISABLED: (p) => ({
    title: 'Device Disabled',
    message: [
      'One of your approved devices has been disabled by an administrator.',
      '',
      `Device: ${p.deviceName}`,
      '',
      'You can no longer use this device to access the attendance system.',
    ].join('\n'),
  }),



   // Salary Advances
  SALARY_ADVANCE_APPROVED: (p) => ({
    title: 'Salary Advance Approved',
    message: [
      `A salary advance of ${n2(p.amount)} has been approved for you, deducted in ${p.installmentsCount} installment(s) starting from ${p.firstPeriod}.`,
      '',
      'You will be notified once it is paid out.',
    ].join('\n'),
  }),

  SALARY_ADVANCE_DISBURSED: (p) => ({
    title: 'Salary Advance Paid Out',
    message: `Your salary advance of ${n2(p.amount)} has been paid out. Deductions start from your ${p.firstPeriod} salary (${p.installmentsCount} installment(s)).`,
  }),

  SALARY_ADVANCE_CANCELLED: (p) => ({
    title: 'Salary Advance Cancelled',
    message: p.wasDisbursed
      ? [
          `Your salary advance of ${n2(p.amount)} has been cancelled.`,
          p.remainingAmount > 0
            ? `The remaining balance (${n2(p.remainingAmount)}) ${ADVANCE_SETTLEMENT[p.settlementMethod] || 'has been settled'}.`
            : null,
        ].filter(Boolean).join('\n')
      : `Your salary advance of ${n2(p.amount)} was cancelled before it was paid out.`,
  }),

  SALARY_ADVANCE_INSTALLMENT_DEDUCTED: (p) => {
    const deducted = Number(p.deductedAmount) || 0;

    if (deducted <= 0) {
      return {
        title: 'Salary Advance Installment Postponed',
        message: [
          `No advance installment could be deducted from your ${p.period} salary because your net salary was not enough.`,
          `The due amount (${n2(p.dueAmount)}) was added to next month's installment.`,
        ].join('\n'),
      };
    }

    const lines = [`An advance installment of ${n2(deducted)} was deducted from your ${p.period} salary.`];

    if (p.carriedAmount > 0) {
      lines.push(
        `Your net salary could only cover part of the installment (due ${n2(p.dueAmount)}). ${n2(p.carriedAmount)} was added to next month's installment.`
      );
    }

    lines.push(p.completed ? 'Your salary advance is now fully repaid.' : `Remaining balance: ${n2(p.remainingAmount)}.`);

    return {
      title: p.completed ? 'Salary Advance Fully Repaid' : 'Salary Advance Installment Deducted',
      message: lines.join('\n'),
    };
  },


    SALARY_ADVANCE_ADMIN_NEW_REQUEST: (p) => ({
    title: 'New Salary Advance Request',
    message: `${p.employeeName} requested a salary advance of ${n2(p.amount)}. Review the request to set the installments and approve it.`,
  }),

  SALARY_ADVANCE_REQUEST_SUBMITTED: (p) => ({
    title: 'Salary Advance Request Submitted',
    message: `Your request for a salary advance of ${n2(p.amount)} has been submitted and is pending review.`,
  }),

  SALARY_ADVANCE_REJECTED: (p) => ({
    title: 'Salary Advance Request Declined',
    message: p.reason
      ? `Your salary advance request of ${n2(p.amount)} was declined.\nReason: ${p.reason}`
      : `Your salary advance request of ${n2(p.amount)} was declined.`,
  }),
  
// Automated Jobs

JOB_DAILY_ATTENDANCE_SUMMARY_COMPLETED: (p) => ({
  title: 'Daily Attendance Summary Completed',
  message: [
    'The daily attendance summary has been completed successfully.',
    '',
    `Processing date: ${p.processingDate}`,
    `Employees processed: ${p.processedUsers ?? 0}`,
    `Timezone: ${p.timezone || 'UTC'}`,
  ].join('\n'),
}),

JOB_AUTO_PAYROLL_COMPLETED: (p) => ({
  title: 'Automatic Payroll Completed',
  message: [
    'Automatic payroll generation has been completed successfully.',
    '',
    `Payroll period: ${p.processingPeriod}`,
    `Employees processed: ${p.processedUsers ?? 0}`,
    `Generated: ${p.generated ?? 0}`,
    `Skipped: ${p.skipped ?? 0}`,
    `Timezone: ${p.timezone || 'UTC'}`,
    p.advancesInDrafts > 0 ? '' : null,
    p.advancesInDrafts > 0
      ? `${p.advancesInDrafts} payroll(s) include salary advance installments (total ${n2(p.advancesTotal)}). Review them before approving.`
      : null,
  ].filter((line) => line !== null).join('\n'),
}),

JOB_YEARLY_LEAVE_RESET_COMPLETED: (p) => ({
  title: 'Yearly Leave Reset Completed',
  message: [
    'The yearly leave reset has been completed successfully.',
    '',
    `Year: ${p.year}`,
    `Employees processed: ${p.processedUsers ?? 0}`,
    `Timezone: ${p.timezone || 'UTC'}`,
  ].join('\n'),
}),


// Attendance

ATTENDANCE_CHECKOUT_WARNING: (p) => ({
  title: 'Check-out Required',
  message: [
    p.attendanceDate
      ? `You have not checked out for ${p.attendanceDate}.`
      : 'You have not checked out yet.',

    p.checkInTime
      ? `Check-in time: ${p.checkInTime}`
      : null,

    p.expectedCheckout
      ? `Expected checkout: ${p.expectedCheckout}`
      : null,

    p.warningDeadline
      ? `Please check out before ${p.warningDeadline}.`
      : 'Please check out before the allowed deadline.',

    '',
    'If you do not check out before the deadline, your attendance record may be automatically invalidated.',
  ]
    .filter(Boolean)
    .join('\n'),
}),

ATTENDANCE_CHECKOUT_REMINDER: (p) => ({
  title: 'Check-out Reminder',
  message: [
    p.attendanceDate
      ? `Your attendance record for ${p.attendanceDate} is still open.`
      : 'Your attendance record is still open.',

    p.checkInTime
      ? `Check-in time: ${p.checkInTime}`
      : null,

    p.branchName
      ? `Branch: ${p.branchName}`
      : null,

    '',
    'Please record your check-out as soon as possible to avoid automatic attendance invalidation.',
  ]
    .filter(Boolean)
    .join('\n'),
}),


ATTENDANCE_AUTO_INVALIDATED: (p) => ({
  title: 'Attendance Record Invalidated',

  message: [
    p.attendanceDate
      ? `Your attendance record for ${p.attendanceDate} was automatically invalidated.`
      : 'Your attendance record was automatically invalidated.',

    p.branchName
      ? `Branch: ${p.branchName}`
      : null,

    p.checkInTime
      ? `Check-in time: ${p.checkInTime}`
      : null,

    p.checkOutTime
      ? `Check-out time: ${p.checkOutTime}`
      : null,

    p.reasonLabel
      ? `Reason: ${p.reasonLabel}`
      : null,

    p.invalidationTime
      ? `Invalidated at: ${p.invalidationTime}`
      : null,

    p.timezone
      ? `Timezone: ${p.timezone}`
      : null,
  ]
    .filter(Boolean)
    .join('\n'),
}),

ATTENDANCE_AUTO_INVALIDATED_ADMIN: (p) => ({
  title: 'Attendance Record Invalidated',

  message: [
    p.employeeName
      ? `Employee: ${p.employeeName}`
      : null,

    p.branchName
      ? `Branch: ${p.branchName}`
      : null,

    p.attendanceDate
      ? `Date: ${p.attendanceDate}`
      : null,

    p.checkInTime
      ? `Check-in: ${p.checkInTime}`
      : null,

    p.checkOutTime
      ? `Check-out: ${p.checkOutTime}`
      : null,

    p.reasonLabel
      ? `Reason: ${p.reasonLabel}`
      : null,

    p.invalidationTime
      ? `Invalidated at: ${p.invalidationTime}`
      : null,

    p.timezone
      ? `Timezone: ${p.timezone}`
      : null,
  ]
    .filter(Boolean)
    .join('\n'),
}),

ATTENDANCE_NON_WORKING_DAY_ADMIN: (p) => ({
  title: 'Attendance Recorded on Non-Working Day',
  message: [
    `Employee: ${p.employeeName}`,
    p.reasonLabel ? `Day type: ${p.reasonLabel}` : null,
    p.checkInTime  ? `Check-in: ${p.checkInTime}`   : null,
    p.checkOutTime ? `Check-out: ${p.checkOutTime}` : null,
    p.timezone ? `Timezone: ${p.timezone}` : null,
    '',
    'This attendance was recorded outside the employee\'s regular schedule and needs admin review.',
  ].filter(Boolean).join('\n'),
}),

// ATTENDANCE_AUTO_INVALIDATED: (p) => ({
//   title: 'Attendance Record Invalidated',
//   message: [
//     p.attendanceDate
//       ? `Your attendance record for ${p.attendanceDate} was automatically invalidated.`
//       : 'Your attendance record was automatically invalidated.',

//     p.checkInTime
//       ? `Check-in time: ${p.checkInTime}`
//       : null,

//     p.expectedCheckout
//       ? `Expected checkout: ${p.expectedCheckout}`
//       : null,

//     '',
//     'Reason: No check-out was recorded before the allowed deadline.',
//   ]
//     .filter(Boolean)
//     .join('\n'),
// }),

// ATTENDANCE_AUTO_INVALIDATED_ADMIN: (p) => ({
//   title: 'Attendance Record Invalidated',
//   message: [
//     `Employee: ${p.employeeName}`,

//     p.branchName
//       ? `Branch: ${p.branchName}`
//       : null,

//     p.attendanceDate
//       ? `Date: ${p.attendanceDate}`
//       : null,

//     p.checkInTime
//       ? `Check-in time: ${p.checkInTime}`
//       : null,

//     p.expectedCheckout
//       ? `Expected checkout: ${p.expectedCheckout}`
//       : null,

//     '',
//     'The attendance record was automatically invalidated because no check-out was recorded before the allowed deadline.',
//   ]
//     .filter(Boolean)
//     .join('\n'),
// }),


// Overtime
OVERTIME_PENDING_DIGEST_ADMIN: (p) => ({
  title: 'Overtime Awaiting Your Approval',
  message: [
    `${p.employees} employee(s) have ${p.entries} overtime ${p.entries === 1 ? 'entry' : 'entries'} pending your approval.`,
    '',
    'Pending overtime is not included in payroll until it is approved. Review and approve or reject each entry.',
  ].join('\n'),
}),

};
