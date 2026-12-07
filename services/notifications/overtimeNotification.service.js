const NotificationService = require('./notification.service');
const NOTIFICATION_TYPES  = require('./notification.types');

/**
 * Digest إشعار الأوفر تايم المعلّق: sendBatch واحد لكل الأدمنز في الشركة.
 * Notification failure NEVER throws.
 *
 * @param {{ tenantId, digests: Array<{ adminId, employees, entries }> }} data
 */
async function sendOvertimePendingDigest({ tenantId, digests = [] } = {}) {
  try {
    if (!tenantId || !digests.length) return { succeeded: 0, failed: 0 };

    const items = digests.map(d => ({
      tenantId,
      userId: d.adminId,
      type: NOTIFICATION_TYPES.OVERTIME_PENDING_DIGEST_ADMIN,
      params: { employees: d.employees, entries: d.entries },
      entityType: 'AutomatedJob',  
      entityId: null,
      link: '/admin/overtime-entries?status=pending',
    }));

    const { created, failedCount } = await NotificationService.sendBatch(items);

    if (failedCount > 0)
      console.warn(`[OvertimeNotification] ${failedCount}/${items.length} notifications failed`);

    return { succeeded: created.length, failed: failedCount };
  } catch (err) {
    console.warn('[OvertimeNotification] sendOvertimePendingDigest failed:', err.message);
    return { succeeded: 0, failed: 0 };
  }
}

module.exports = { sendOvertimePendingDigest };