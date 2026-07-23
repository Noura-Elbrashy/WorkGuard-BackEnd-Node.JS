// //deviceNotification.service.js

// // sendPendingApproval()
// // sendApproved()
// // sendRejected()
// // sendDisabled()
// //------------------------
// // buildParams()

// // toNotificationItem()

// // sendItems()

// // sendPendingApproval()

// // sendApproved()

// // sendRejected()

// // sendDisabled()
// const scopeGuard =require('../../../security/scopeGuard')
// const NotificationService = require('../../notifications/notification.service');
// const NOTIFICATION_TYPES = require('../notification.types');

// function buildParams(data) {
//   return {
//     employeeName: data.employee?.name,

//     branchName: data.branchName || null,

//     deviceName: data.deviceName || 'Unknown Device',

//     deviceId: data.deviceId,

//     // registeredAt: data.registeredAt,

//     approvedBy: data.approvedBy,

//     // rejectionReason: data.rejectionReason,

//     disabledReason: data.disabledReason,

//     //  platform: data.deviceName,

//   };
// }

// function toNotificationItem(type, userId, tenantId, params) {
//   return {
//     tenantId,
//     userId,
//     type,
//     params,
//     entityType: 'Device',
//     entityId: null,
//     link: '/admin/devices',
//   };
// }


// async function sendItems(items) {
//   console.log("ITEMS =", items);
  
//   if (!Array.isArray(items) || items.length === 0) {
//     return {
//       succeeded: 0,
//       failed: 0,
//     };
//   }

//   try {

//     const { created, failedCount } =
//       await NotificationService.sendBatch(items);

//   console.log("CREATED =", created);
//   console.log("FAILED =", failedCount);
  
//     if (failedCount > 0) {
//       console.warn(
//         `[DeviceNotification] ${failedCount}/${items.length} notifications failed`
//       );
//     }

//     return {
//       succeeded: created.length,
//       failed: failedCount,
//     };

//   } catch (err) {

//     console.warn(
//       '[DeviceNotification] batch failed:',
//       err.message
//     );

//     return {
//       succeeded: 0,
//       failed: items.length,
//     };

//   }
// }

// async function sendPendingApproval(data) {

//   const admins =
//     await scopeGuard.getScopedAdmins(
//       data.employee
//     );

//     if (!admins.length) {
//   return {
//     succeeded: 0,
//     failed: 0,
//   };
// }

//   const items = admins.map(admin =>
//     toNotificationItem(
//       NOTIFICATION_TYPES.DEVICE_PENDING_APPROVAL,
//       admin._id,
//       data.tenantId,
//       buildParams(data),
//       data.deviceId
//     )
//   );

//   return sendItems(items);

// }


// function sendApproved(data) {

//   return sendItems([
//     toNotificationItem(
//       NOTIFICATION_TYPES.DEVICE_APPROVED,
//       data.employee._id,
//       data.tenantId,
//       buildParams(data),
//       data.deviceId
//     )
//   ]);

// }


// // function sendRejected(data) {

// //   return sendItems([
// //     toNotificationItem(
// //       NOTIFICATION_TYPES.DEVICE_REJECTED,
// //       data.employee._id,
// //       data.tenantId,
// //       buildParams(data),
// //       data.deviceId
// //     )
// //   ]);

// // }

// function sendDisabled(data) {
//   console.log("[DeviceNotification] sendDisabled", data);

//   return sendItems([
//     toNotificationItem(
//       NOTIFICATION_TYPES.DEVICE_DISABLED,
//       data.employee._id,
//       data.tenantId,
//       buildParams(data),
//       data.deviceId
//     )
//   ]);

// }

// module.exports = {

//   sendPendingApproval,

//   sendApproved,

// //   sendRejected,

//   sendDisabled,

// };


//deviceNotification.service.js

const scopeGuard = require('../../../security/scopeGuard');
const NotificationService = require('../../notifications/notification.service');
const NOTIFICATION_TYPES = require('../notification.types');

function buildParams(data) {
  return {
    employeeName: data.employee?.name || null,
    branchName: data.branchName || null,
    deviceName: data.deviceName || 'Unknown Device',
    disabledReason: data.disabledReason || null,
  };
}

function toNotificationItem(type, userId, tenantId, params, link = null) {
  return {
    tenantId,
    userId,
    type,
    params,
    entityType: 'Device',
    entityId: null,
    link,
  };
}

async function sendItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { succeeded: 0, failed: 0 };
  }

  try {
    const { created, failedCount } = await NotificationService.sendBatch(items);

    if (failedCount > 0) {
      console.warn(`[DeviceNotification] ${failedCount}/${items.length} notifications failed`);
    }

    return { succeeded: created.length, failed: failedCount };
  } catch (err) {
    console.warn('[DeviceNotification] batch failed:', err.message);
    return { succeeded: 0, failed: items.length };
  }
}

/**
 * Notifies every admin scoped to the employee that a new device is
 * pending approval. Never throws — a notification failure here must
 * NEVER break device registration / check-in, which is why the whole
 * body is wrapped, not just the sendBatch call.
 */
async function sendPendingApproval(data) {
  try {
    const admins = await scopeGuard.getScopedAdmins(data.employee);

    if (!Array.isArray(admins) || admins.length === 0) {
      return { succeeded: 0, failed: 0 };
    }

    const items = admins.map((admin) =>
      toNotificationItem(
        NOTIFICATION_TYPES.DEVICE_PENDING_APPROVAL,
        admin._id,
        data.tenantId,
        buildParams(data),
        '/admin/devices'
      )
    );

    return sendItems(items);
  } catch (err) {
    console.warn('[DeviceNotification] sendPendingApproval failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

function sendApproved(data) {
  return sendItems([
    toNotificationItem(
      NOTIFICATION_TYPES.DEVICE_APPROVED,
      data.employee._id,
      data.tenantId,
      buildParams(data),
      '/attendance'
    ),
  ]);
}

function sendDisabled(data) {
  return sendItems([
    toNotificationItem(
      NOTIFICATION_TYPES.DEVICE_DISABLED,
      data.employee._id,
      data.tenantId,
      buildParams(data),
      '/attendance'
    ),
  ]);
}

module.exports = {
  sendPendingApproval,
  sendApproved,
  sendDisabled,
};