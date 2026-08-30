//jobNotification.service.js
const User = require('../../../models/User');
const NotificationService = require('../notification.service');
const NOTIFICATION_TYPES = require('../notification.types');

/**
 * Returns all admins belonging to the tenant.
 *
 * Global Admins and Branch Admins are both recipients.
 * VIEW_CONTROL users are not admins anyway, but the explicit
 * workforce filter keeps the intent clear.
 */
async function getTenantAdmins(tenantId) {
  return User.find({
    tenantId,
    role: 'admin',
    isActive: true,
    workforceParticipation: { $ne: 'VIEW_CONTROL' },
  })
    .select('_id')
    .lean();
}

async function sendToTenantAdmins({
  tenantId,
  type,
  params = {},
  link = null,
}) {
  try {
    if (!tenantId) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const admins = await getTenantAdmins(tenantId);

    if (!admins.length) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const items = admins.map((admin) => ({
      tenantId,
      userId: admin._id,
      type,
      params,
      entityType: 'AutomatedJob',
      entityId: null,
      link,
    }));

    const {
      created,
      failedCount,
    } = await NotificationService.sendBatch(items);

    if (failedCount > 0) {
      console.warn(
        `[JobNotification] ${failedCount}/${items.length} notifications failed`
      );
    }

    return {
      succeeded: created.length,
      failed: failedCount,
    };

    console.log(
  '[JobNotification] Admin recipients:',
  {
    tenantId: String(tenantId),
    count: admins.length,
    adminIds: admins.map(a => String(a._id)),
  }
);

  } catch (err) {
    /**
     * Notification failure must NEVER make
     * an already completed job look failed.
     */
    console.warn(
      '[JobNotification] failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}


/* ============================================================
   Daily Attendance Summary
============================================================ */

async function sendDailyAttendanceSummaryCompleted({
  tenantId,
  processingDate,
  processedUsers = 0,
  timezone = 'UTC',
}) {
  return sendToTenantAdmins({
    tenantId,

    type:
      NOTIFICATION_TYPES
        .JOB_DAILY_ATTENDANCE_SUMMARY_COMPLETED,

    params: {
      processingDate,
      processedUsers,
      timezone,
    },

    link: '/employee-attendance',
  });
}


/* ============================================================
   Automatic Payroll
============================================================ */

async function sendAutoPayrollCompleted({
  tenantId,
  processingPeriod,
  processedUsers = 0,
  generated = 0,
  skipped = 0,
  timezone = 'UTC',
}) {
  return sendToTenantAdmins({
    tenantId,

    type:
      NOTIFICATION_TYPES
        .JOB_AUTO_PAYROLL_COMPLETED,

    params: {
      processingPeriod,
      processedUsers,
      generated,
      skipped,
      timezone,
    },

    link: '/payroll',
  });
}


/* ============================================================
   Yearly Leave Reset
============================================================ */

async function sendYearlyLeaveResetCompleted({
  tenantId,
  year,
  processedUsers = 0,
  timezone = 'UTC',
}) {
  return sendToTenantAdmins({
    tenantId,

    type:
      NOTIFICATION_TYPES
        .JOB_YEARLY_LEAVE_RESET_COMPLETED,

    params: {
      year,
      processedUsers,
      timezone,
    },

    link: '/admin/leave-policies',
  });
}


module.exports = {
  sendDailyAttendanceSummaryCompleted,
  sendAutoPayrollCompleted,
  sendYearlyLeaveResetCompleted,
};