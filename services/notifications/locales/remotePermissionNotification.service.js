
// /**
//  * Remote Permission notification helper.
//  *
//  * Prepares notification parameters and dispatches localized
//  * notifications for remote-work permission grants/revocations.
//  *
//  * Timezone is always taken from permission.timezone (already resolved
//  * and stored by the controller at grant time) — no new timezone logic
//  * lives here.
//  *
//  * Performance: every public function funnels through `dispatch()`,
//  * which calls NotificationService.sendBatch() — ONE locale-resolution
//  * query and ONE insertMany for the whole batch, no matter whether
//  * you're sending 1 notification or 500. There is no per-item loop
//  * anywhere in this file.
//  *
//  * Reliability: dispatch() never throws. It logs a single aggregated
//  * warning if some/all notifications failed to persist, and returns
//  * { succeeded, failed } so a caller that wants to audit the outcome
//  * can — without forcing every caller to add its own try/catch.
//  */

// const NotificationService = require('../../notifications/notification.service');
// const NOTIFICATION_TYPES = require('../notification.types');
// const { formatDateWithTZ } = require('../../../helpers/formatDateWithTZ');

// function resolveBranchName(permission) {
//   return permission.branchName || null;
// }

// function buildParams(permission) {
//   const timezone = permission.timezone;

//   return {
//     date: formatDateWithTZ(permission.date, timezone),
//     branchName: resolveBranchName(permission),
//     reason: permission.reason,
//     timezoneLabel: timezone?.replaceAll('_', ' ') || 'UTC',
//   };
// }

// function toNotificationItem(type, permission) {
//   return {
//     tenantId: permission.tenantId,
//     userId: permission.user,
//     type,
//     params: buildParams(permission),
//     entityType: 'RemotePermission',
//     entityId: permission._id,
//   };
// }

// /**
//  * Single dispatch pipeline used by every function below.
//  * @returns {Promise<{ succeeded: number, failed: number }>}
//  */
// async function dispatch(type, permissions) {
//   if (!Array.isArray(permissions) || permissions.length === 0) {
//     return { succeeded: 0, failed: 0 };
//   }

//   const items = permissions.map((p) => toNotificationItem(type, p));

//   try {
//     const { created, failedCount } = await NotificationService.sendBatch(items);

//     if (failedCount > 0) {
//       console.warn(
//         `[RemotePermissionNotification] ${failedCount}/${items.length} "${type}" notifications failed to persist`
//       );
//     }

//     return { succeeded: created.length, failed: failedCount };
//   } catch (err) {
//     console.warn(`[RemotePermissionNotification] "${type}" batch failed entirely:`, err.message);
//     return { succeeded: 0, failed: items.length };
//   }
// }

// function sendGranted(permission) {
//   return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_GRANTED, [permission]);
// }

// function sendRevoked(permission) {
//   return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_REVOKED, [permission]);
// }

// function sendGrantedBatch(permissions) {
//   return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_GRANTED, permissions);
// }

// // Unused today (revoke is always single) — kept for symmetry so a future
// // bulk-revoke feature doesn't reintroduce a per-item loop.
// function sendRevokedBatch(permissions) {
//   return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_REVOKED, permissions);
// }

// module.exports = {
//   sendGranted,
//   sendRevoked,
//   sendGrantedBatch,
//   sendRevokedBatch,
// };



//services/notifications/remotePermission/remotePermissionNotification.service.js

const NotificationService = require('../../notifications/notification.service');
const NOTIFICATION_TYPES = require('../notification.types');
const { formatDateWithTZ } = require('../../../helpers/formatDateWithTZ');

function resolveBranchName(permission) {
  return permission.branchName || null;
}

function buildParams(permission) {
  const timezone = permission.timezone;

  return {
    date: formatDateWithTZ(permission.date, timezone),
    branchName: resolveBranchName(permission),
    reason: permission.reason,
    timezoneLabel: timezone?.replaceAll('_', ' ') || 'UTC',
  };
}

function toNotificationItem(type, permission) {
  return {
    tenantId: permission.tenantId,
    userId: permission.user,
    type,
    params: buildParams(permission),
    entityType: 'RemotePermission',
    entityId: permission._id,
  };
}

/**
 * Builds the same "From X → Y" / "X" / "X, Y, Z" label used historically
 * by the bulk-grant email, so notifications and email stay visually
 * consistent for the same grant.
 *
 * Reuses formatDateWithTZ (same helper as the single-grant path) instead
 * of introducing a second date-formatting implementation.
 *
 * @param {string[]} dates - ISO "YYYY-MM-DD" strings
 * @param {string} timezone
 * @returns {string}
 */
function buildDateLabel(dates, timezone) {
  if (!Array.isArray(dates) || dates.length === 0) return '';

  const sorted = [...new Set(dates)].sort();

  if (sorted.length === 1) {
    return formatDateWithTZ(sorted[0], timezone);
  }

  const first = new Date(sorted[0]);
  const last = new Date(sorted[sorted.length - 1]);
  const diffDays = Math.round((last - first) / (1000 * 60 * 60 * 24));
  const isConsecutive = diffDays === sorted.length - 1;

  if (isConsecutive) {
    return `From ${formatDateWithTZ(sorted[0], timezone)} → ${formatDateWithTZ(sorted[sorted.length - 1], timezone)}`;
  }

  return sorted.map((d) => formatDateWithTZ(d, timezone)).join(', ');
}

/**
 * @param {{ tenantId, userId, timezone, branchName, reason, dates }} item
 */
function toBulkNotificationItem(item) {
  return {
    tenantId: item.tenantId,
    userId: item.userId,
    type: NOTIFICATION_TYPES.REMOTE_PERMISSION_GRANTED,
    params: {
      dateLabel: buildDateLabel(item.dates, item.timezone),
      branchName: item.branchName || null,
      reason: item.reason,
      timezoneLabel: item.timezone?.replaceAll('_', ' ') || 'UTC',
    },
    entityType: 'RemotePermission',
    entityId: null, // one notification covers multiple permission docs
  };
}

/**
 * Shared send pipeline — pure "send these pre-built items" step.
 * Extracted out of dispatch() so sendBulkGranted() can reuse the exact
 * same batching/error-handling without a second try/catch copy.
 * @returns {Promise<{ succeeded: number, failed: number }>}
 */
async function sendItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { succeeded: 0, failed: 0 };
  }

  try {
    const { created, failedCount } = await NotificationService.sendBatch(items);

    if (failedCount > 0) {
      console.warn(
        `[RemotePermissionNotification] ${failedCount}/${items.length} notifications failed to persist`
      );
    }

    return { succeeded: created.length, failed: failedCount };
  } catch (err) {
    console.warn('[RemotePermissionNotification] batch failed entirely:', err.message);
    return { succeeded: 0, failed: items.length };
  }
}

/** Unchanged in behavior — now just delegates to sendItems(). */
async function dispatch(type, permissions) {
  if (!Array.isArray(permissions) || permissions.length === 0) {
    return { succeeded: 0, failed: 0 };
  }
  return sendItems(permissions.map((p) => toNotificationItem(type, p)));
}

function sendGranted(permission) {
  return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_GRANTED, [permission]);
}

function sendRevoked(permission) {
  return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_REVOKED, [permission]);
}

function sendGrantedBatch(permissions) {
  return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_GRANTED, permissions);
}

// Unused today (revoke is always single) — kept for symmetry so a future
// bulk-revoke feature doesn't reintroduce a per-item loop.
function sendRevokedBatch(permissions) {
  return dispatch(NOTIFICATION_TYPES.REMOTE_PERMISSION_REVOKED, permissions);
}

/**
 * ONE notification per employee for a bulk grant, regardless of how many
 * dates/branches were involved — mirrors the bulk-grant email's "From X → Y"
 * summary instead of one notification per (employee + day).
 *
 * @param {Array<{ tenantId, userId, timezone, branchName, reason, dates: string[] }>} notificationItems
 * @returns {Promise<{ succeeded: number, failed: number }>}
 */
async function sendBulkGranted(notificationItems) {
  if (!Array.isArray(notificationItems) || notificationItems.length === 0) {
    return { succeeded: 0, failed: 0 };
  }
  return sendItems(notificationItems.map(toBulkNotificationItem));
}

module.exports = {
  sendGranted,
  sendRevoked,
  sendGrantedBatch,
  sendRevokedBatch,
  sendBulkGranted,
};