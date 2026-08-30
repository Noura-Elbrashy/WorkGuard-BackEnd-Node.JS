// services/notifications/attendanceNotification.service.js

const User = require('../../models/User');
const NotificationService = require('./notification.service');
const NOTIFICATION_TYPES = require('./notification.types');


/* ============================================================
   Helpers
============================================================ */

/**
 * Build the common notification parameters for an
 * automatically invalidated attendance record.
 *
 * No business logic here — only notification data.
 */
// function buildParams(data = {}) {
//   return {
//     employeeName:
//       data.employee?.name ||
//       data.employeeName ||
//       'Employee',

//     branchName:
//       data.branchName ||
//       data.branch?.name ||
//       null,

//     attendanceDate:
//       data.attendanceDate || null,

//     checkInTime:
//       data.checkInTime || null,

//     expectedCheckout:
//       data.expectedCheckout || null,

//     invalidationTime:
//       data.invalidationTime || null,

//     reason:
//       data.reason ||
//       'No check-out was recorded before the allowed deadline.',
//   };
// }
// attendanceNotification.service.js

const REASON_LABELS = {
  OUTSIDE_SHIFT:               'Attendance recorded outside the assigned shift hours',
  AUTO_INVALIDATED_NO_CHECKOUT:'No check-out was recorded before the allowed deadline',
  OPEN_ATTENDANCE_REPLACED:    'A new check-in at a different branch replaced this open record',
  LATE_CHECK_IN_AFTER_SHIFT_END:'Check-in occurred after the shift had already ended',
    ADMIN_BULK_CLOSE:             'Manually closed by an administrator (bulk operation)', 

  ATTENDANCE_INVALIDATED:      'Attendance record invalidated by the system',
};

function resolveReasonLabel(reasonCode) {
  const key = String(reasonCode || '').toUpperCase();
  return REASON_LABELS[key] || REASON_LABELS.ATTENDANCE_INVALIDATED;
}

function buildParams(data = {}) {
  const reasonCode = data.reason || 'ATTENDANCE_INVALIDATED';
  return {
    employeeName: data.employee?.name || data.employeeName || 'Employee',
    branchName:   data.branchName || data.branch?.name || null,
    attendanceDate: data.attendanceDate || null,
    checkInTime:    data.checkInTime || null,
    checkOutTime:   data.checkOutTime || null,
    expectedCheckout: data.expectedCheckout || null,
    invalidationTime: data.invalidationTime || null,
    reason:      reasonCode,
    reasonLabel: data.reasonLabel || resolveReasonLabel(reasonCode),   // ✅ الفيكس
    timezone:    data.timezone || null,
  };
}

function buildCheckoutWarningParams(data = {}) {
  return {
    employeeName:
      data.employee?.name ||
      data.employeeName ||
      'Employee',

    branchName:
      data.branchName ||
      data.branch?.name ||
      null,

    attendanceDate:
      data.attendanceDate || null,

    checkInTime:
      data.checkInTime || null,

    expectedCheckout:
      data.expectedCheckout || null,

    warningDeadline:
      data.warningDeadline || null,

    timezone:
      data.timezone || null,
  };
}

/**
 * Convert notification data into the format expected by
 * NotificationService.sendBatch().
 */
function toNotificationItem({
  type,
  userId,
  tenantId,
  params,
  entityId = null,
  link = null,
}) {
  return {
    tenantId,
    userId,
    type,
    params,
    entityType: 'Attendance',
    entityId,
    link,
  };
}


/**
 * Send a batch without allowing notification failures
 * to affect attendance processing.
 */
async function sendItems(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      succeeded: 0,
      failed: 0,
    };
  }

  try {
    const {
      created,
      failedCount,
    } = await NotificationService.sendBatch(items);

    if (failedCount > 0) {
      console.warn(
        `[AttendanceNotification] ${failedCount}/${items.length} notifications failed`
      );
    }

    return {
      succeeded: created.length,
      failed: failedCount,
    };

  } catch (err) {
    console.warn(
      '[AttendanceNotification] batch failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: items.length,
    };
  }
}


/* ============================================================
   Employee Notification
============================================================ */

/**
 * Notify the employee that their attendance record was
 * automatically invalidated because they did not check out.
 *
 * Notification failure NEVER throws.
 */
async function sendAutoInvalidatedToEmployee(data = {}) {
  try {
    const employeeId =
      data.employee?._id ||
      data.employeeId ||
      data.userId;

    if (!employeeId || !data.tenantId) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const item = toNotificationItem({
      type:
        NOTIFICATION_TYPES.ATTENDANCE_AUTO_INVALIDATED,

      userId: employeeId,

      tenantId: data.tenantId,

      params: buildParams(data),

      entityId:
        data.attendanceId ||
        data.record?._id ||
        null,

      link: '/attendance',
    });

    return sendItems([item]);

  } catch (err) {
    console.warn(
      '[AttendanceNotification] sendAutoInvalidatedToEmployee failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}


async function sendCheckoutWarningToEmployee(data = {}) {
  try {
    const employeeId =
      data.employee?._id ||
      data.employeeId ||
      data.userId;

    if (!employeeId || !data.tenantId) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const item = toNotificationItem({
      type:
        NOTIFICATION_TYPES
          .ATTENDANCE_CHECKOUT_WARNING,

      userId: employeeId,

      tenantId: data.tenantId,

      params:
        buildCheckoutWarningParams(data),

      entityId:
        data.attendanceId ||
        data.record?._id ||
        null,

      link: '/attendance',
    });

    return sendItems([item]);

  } catch (err) {
    console.warn(
      '[AttendanceNotification] sendCheckoutWarningToEmployee failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}

/* ============================================================
   Admin Notifications
============================================================ */

/**
 * Notify admins about an automatically invalidated attendance.
 *
 * Recipient rules:
 *
 * Global Admin
 *   → receives EVERY invalidated attendance in the tenant.
 *
 * Branch Admin
 *   → receives ONLY invalidated attendances belonging
 *     to branches assigned to that admin.
 *
 * A Global Admin is never restricted by branch.
 */
async function sendAutoInvalidatedToAdmins(data = {}) {
  try {
    const {
      tenantId,
      branch,
      branchId,
      attendanceId,
      record,
    } = data;

    if (!tenantId) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const targetBranchId =
      branch?._id ||
      branchId ||
      record?.branch?._id ||
      record?.branchId ||
      null;

    /*
     * --------------------------------------------------------
     * Global Admins
     *
     * They receive ALL invalidated attendance records
     * inside the tenant.
     * --------------------------------------------------------
     */
    const globalAdmins = await User.find({
      tenantId,
      role: 'admin',
      'adminScope.type': 'GLOBAL',
      isActive: true,
      workforceParticipation: {
        $ne: 'VIEW_CONTROL',
      },
    })
      .select('_id')
      .lean();


    /*
     * --------------------------------------------------------
     * Branch Admins
     *
     * They receive only records belonging to one of
     * their assigned branches.
     * --------------------------------------------------------
     */
    const branchAdmins = targetBranchId
      ? await User.find({
          tenantId,
          role: 'admin',
          'adminScope.type': 'BRANCH',
          'adminScope.branches': targetBranchId,
          isActive: true,
          workforceParticipation: {
            $ne: 'VIEW_CONTROL',
          },
        })
          .select('_id')
          .lean()
      : [];


    /*
     * --------------------------------------------------------
     * Build unique recipient list
     *
     * A Global Admin must not receive the same notification
     * again through the Branch Admin path.
     * --------------------------------------------------------
     */
    const recipientIds = new Set();

    for (const admin of globalAdmins) {
      recipientIds.add(String(admin._id));
    }

    for (const admin of branchAdmins) {
      recipientIds.add(String(admin._id));
    }

    if (!recipientIds.size) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }


    const params = buildParams(data);

    const items = [...recipientIds].map((adminId) =>
      toNotificationItem({
         type:
    NOTIFICATION_TYPES
      .ATTENDANCE_AUTO_INVALIDATED_ADMIN,

        userId: adminId,

        tenantId,

        params,

        entityId:
          attendanceId ||
          record?._id ||
          null,

        link: '/employee-attendance',
      })
    );

    return sendItems(items);

  } catch (err) {
    console.warn(
      '[AttendanceNotification] sendAutoInvalidatedToAdmins failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}




/**
 * Builds notification params directly from a populated
 * Attendance record (used by closeOpenAttendances batch job).
 *
 * This normalizes field names between the Mongoose record
 * (record.user, record.checkInTime, record.invalidatedAt...)
 * and what buildParams() / the notification templates expect.
 */
function buildParamsFromRecord(record) {
  const tz = record._resolvedTz || record.user?.workTimezone || 'UTC';

  return buildParams({
    employee: record.user,
    branch:   record.branch,

    attendanceDate: record.checkInTime
      ? new Date(record.checkInTime).toLocaleDateString('en-CA', { timeZone: tz })
      : null,

    checkInTime: record.checkInTime
      ? new Date(record.checkInTime).toLocaleTimeString('en-GB', {
          hour: '2-digit', minute: '2-digit', timeZone: tz,
        })
      : null,

    checkOutTime: record.checkOutTime
      ? new Date(record.checkOutTime).toLocaleTimeString('en-GB', {
          hour: '2-digit', minute: '2-digit', timeZone: tz,
        })
      : null,

    expectedCheckout: record._expectedCheckout
      ? new Date(record._expectedCheckout).toLocaleTimeString('en-GB', {
          hour: '2-digit', minute: '2-digit', timeZone: tz,
        })
      : null,

    invalidationTime:
      (record.invalidatedAt || new Date()).toISOString(),

   reason: record.invalidatedReason || 'AUTO_INVALIDATED_NO_CHECKOUT',
    timezone: tz,
  });
}
/* ============================================================
   Bulk Admin Notifications
============================================================ */

/**
 * Preferred method for closeOpenAttendances.job.
 *
 * Sends notifications for multiple automatically invalidated
 * attendance records in one NotificationService.sendBatch().
 *
 * Recipient rules:
 *
 * Global Admin
 *   → receives EVERY record in the tenant.
 *
 * Branch Admin
 *   → receives ONLY records belonging to their assigned branches.
 *
 * Each admin receives at most ONE notification per attendance
 * record.
 */
async function sendAutoInvalidatedToAdminsBatch({
  tenantId,
  records = [],
} = {}) {
  try {
    if (
      !tenantId ||
      !Array.isArray(records) ||
      !records.length
    ) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }


    /*
     * --------------------------------------------------------
     * Global Admins
     *
     * IMPORTANT:
     * No branch filtering here.
     *
     * Global Admin receives every invalidated attendance
     * belonging to this tenant.
     * --------------------------------------------------------
     */
    const globalAdmins = await User.find({
      tenantId,
      role: 'admin',
      'adminScope.type': 'GLOBAL',
      isActive: true,
      workforceParticipation: {
        $ne: 'VIEW_CONTROL',
      },
    })
      .select('_id')
      .lean();


    /*
     * --------------------------------------------------------
     * Find all branches represented in this batch
     * --------------------------------------------------------
     */
    const branchIds = [
      ...new Set(
        records
          .map((record) => {
            const id =
              record.branch?._id ||
              record.branchId;

            return id
              ? String(id)
              : null;
          })
          .filter(Boolean)
      ),
    ];


    /*
     * --------------------------------------------------------
     * Branch Admins
     *
     * Fetch only admins responsible for branches that
     * actually appear in this batch.
     * --------------------------------------------------------
     */
    const branchAdmins = branchIds.length
      ? await User.find({
          tenantId,
          role: 'admin',
          'adminScope.type': 'BRANCH',
          'adminScope.branches': {
            $in: branchIds,
          },
          isActive: true,
          workforceParticipation: {
            $ne: 'VIEW_CONTROL',
          },
        })
          .select('_id adminScope')
          .lean()
      : [];


        const items = [];

    // ✅ Performance: احسب params مرة واحدة لكل record
    // بدل ما نعيد حسابها لكل admin × كل record (O(admins × records) → O(records))
    const paramsByRecordId = new Map(
      records.map((record) => [
        String(record._id),
        buildParamsFromRecord(record),
      ])
    );


    /*
     * --------------------------------------------------------
     * Global Admin Notifications
     *
     * Every Global Admin receives EVERY record.
     * --------------------------------------------------------
     */
    for (const admin of globalAdmins) {
      for (const record of records) {
        items.push(
          toNotificationItem({
             type:
    NOTIFICATION_TYPES
      .ATTENDANCE_AUTO_INVALIDATED_ADMIN,

            userId: admin._id,

            tenantId,

                        params: paramsByRecordId.get(String(record._id)),

            entityId: record._id,

            link: '/employee-attendance',
          })
        );
      }
    }


    /*
     * --------------------------------------------------------
     * Branch Admin Notifications
     *
     * Only the branch responsible for the record.
     * --------------------------------------------------------
     */
    const globalAdminIds = new Set(
      globalAdmins.map((admin) =>
        String(admin._id)
      )
    );

    for (const admin of branchAdmins) {
      /*
       * A Global Admin is already handled above.
       */
      if (
        globalAdminIds.has(
          String(admin._id)
        )
      ) {
        continue;
      }

      const adminBranches = new Set(
        (
          admin.adminScope?.branches ||
          []
        ).map(String)
      );


      for (const record of records) {
        const recordBranchId =
          record.branch?._id
            ? String(record.branch._id)
            : record.branchId
              ? String(record.branchId)
              : null;

        /*
         * No branch → Branch Admin does not receive it.
         */
        if (!recordBranchId) {
          continue;
        }

        /*
         * Branch Admin only receives records
         * from their assigned branches.
         */
        if (
          !adminBranches.has(recordBranchId)
        ) {
          continue;
        }

        items.push(
          toNotificationItem({
             type:
    NOTIFICATION_TYPES
      .ATTENDANCE_AUTO_INVALIDATED_ADMIN,

            userId: admin._id,

            tenantId,

            params: paramsByRecordId.get(String(record._id)),
            entityId: record._id,

            link: '/employee-attendance',
          })
        );
      }
    }


    return sendItems(items);

  } catch (err) {
    console.warn(
      '[AttendanceNotification] sendAutoInvalidatedToAdminsBatch failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}



/* ============================================================
   Unified Attendance Invalidation Notification
============================================================ */

async function sendAttendanceInvalidated(data = {}) {
  try {
    if (!data.tenantId) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const employeeResult =
      await sendAutoInvalidatedToEmployee(data);

    const adminResult =
      await sendAutoInvalidatedToAdmins(data);

    return {
      succeeded:
        (employeeResult?.succeeded || 0) +
        (adminResult?.succeeded || 0),

      failed:
        (employeeResult?.failed || 0) +
        (adminResult?.failed || 0),
    };

  } catch (err) {
    console.warn(
      '[AttendanceNotification] sendAttendanceInvalidated failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}


async function sendCheckoutReminderToEmployee(data = {}) {
  try {
    const employeeId =
      data.employee?._id ||
      data.employeeId ||
      data.userId;

    if (!employeeId || !data.tenantId) {
      return {
        succeeded: 0,
        failed: 0,
      };
    }

    const item = toNotificationItem({
      type: NOTIFICATION_TYPES.ATTENDANCE_CHECKOUT_REMINDER,

      userId: employeeId,

      tenantId: data.tenantId,

      params: buildCheckoutWarningParams(data),

      entityId:
        data.attendanceId ||
        data.record?._id ||
        null,

      link: '/attendance',
    });

    return sendItems([item]);

  } catch (err) {
    console.warn(
      '[AttendanceNotification] sendCheckoutReminderToEmployee failed:',
      err.message
    );

    return {
      succeeded: 0,
      failed: 0,
    };
  }
}


async function sendAttendanceNonWorkingDayToAdmins(data = {}) {
  try {
    const { tenantId, employee, branchIds = [], reason, checkInTime, checkOutTime, timezone } = data;
    if (!tenantId) return { succeeded: 0, failed: 0 };

    const globalAdmins = await User.find({
      tenantId, role: 'admin', 'adminScope.type': 'GLOBAL',
      isActive: true, workforceParticipation: { $ne: 'VIEW_CONTROL' },
    }).select('_id').lean();

    const branchAdmins = branchIds.length
      ? await User.find({
          tenantId, role: 'admin', 'adminScope.type': 'BRANCH',
          'adminScope.branches': { $in: branchIds },
          isActive: true, workforceParticipation: { $ne: 'VIEW_CONTROL' },
        }).select('_id').lean()
      : [];

    const recipientIds = new Set([
      ...globalAdmins.map(a => String(a._id)),
      ...branchAdmins.map(a => String(a._id)),
    ]);
    if (!recipientIds.size) return { succeeded: 0, failed: 0 };

    const params = {
      employeeName: employee?.name || 'Employee',
      reasonLabel: reason === 'holiday' ? 'Holiday' : 'Weekly off',
      checkInTime, checkOutTime, timezone,
    };

    const items = [...recipientIds].map(adminId => toNotificationItem({
      type: NOTIFICATION_TYPES.ATTENDANCE_NON_WORKING_DAY_ADMIN,
      userId: adminId, tenantId, params,
      entityType: 'DailyAttendanceSummary',
      link: '/employee-attendance',
    }));

    return sendItems(items);
  } catch (err) {
    console.warn('[AttendanceNotification] sendAttendanceNonWorkingDayToAdmins failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

// attendanceNotification.service.js — إضافة جديدة

/**
 * Batched employee notifications for multiple different employees
 * (used by admin bulk operations — closeOpenAttendances, bulk close...).
 * One sendBatch() call instead of N separate ones.
 */
async function sendAutoInvalidatedToEmployeesBatch(records = []) {
  try {
    if (!Array.isArray(records) || !records.length) {
      return { succeeded: 0, failed: 0 };
    }

        const items = records
      .filter(r => (r.user?._id || r.employeeId) && r.tenantId)
      .map(r => toNotificationItem({
        type: NOTIFICATION_TYPES.ATTENDANCE_AUTO_INVALIDATED,
        userId: r.user?._id || r.employeeId,
        tenantId: r.tenantId,
        params: buildParamsFromRecord(r),   // ✅ نفس الـ normalizer المستخدم في الأدمن باتش
        entityId: r._id || null,
        link: '/attendance',
      }));

    return sendItems(items);
  } catch (err) {
    console.warn('[AttendanceNotification] sendAutoInvalidatedToEmployeesBatch failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}



/* ============================================================
   Exports
============================================================ */

module.exports = {
  sendAutoInvalidatedToEmployee,
  sendAutoInvalidatedToAdmins,
  sendAutoInvalidatedToAdminsBatch,
  sendCheckoutWarningToEmployee,
  sendAttendanceInvalidated,
  sendCheckoutReminderToEmployee,
  buildParamsFromRecord,
  sendAttendanceNonWorkingDayToAdmins,
 sendAutoInvalidatedToEmployeesBatch,
};