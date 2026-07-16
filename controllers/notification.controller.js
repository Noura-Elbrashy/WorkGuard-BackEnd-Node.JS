//controllers/notification.controller.js
const NotificationService = require('../services/notifications/notification.service');

/* GET /notifications?cursor=&limit= */
exports.getNotifications = async (req, res) => {
  try {
    const { cursor, limit } = req.query;
console.log({
    user: req.user._id.toString(),
    tenant: req.tenantId.toString()
});
    const result = await NotificationService.list({
      tenantId: req.tenantId,
      userId:   req.user._id,
      cursor,
      limit: Math.min(Number(limit) || 20, 50),
      locale: req.locale,
    });

    return res.json(result);
  } catch (err) {
    console.error('getNotifications error:', err);
    return res.status(500).json({ message: 'Failed to fetch notifications' });
  }
};

/* GET /notifications/unread-count */
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await NotificationService.getUnreadCount({
      tenantId: req.tenantId,
      userId:   req.user._id,
    });
    return res.json({ count });
  } catch (err) {
    console.error('getUnreadCount error:', err);
    return res.status(500).json({ message: 'Failed to get unread count' });
  }
};

/* PATCH /notifications/:id/read */
exports.markAsRead = async (req, res) => {
  try {
    const notification = await NotificationService.markAsRead({
      tenantId: req.tenantId,
      userId:   req.user._id,
      notificationId: req.params.id,
    });

    if (!notification) return res.status(404).json({ message: 'Notification not found' });
    return res.json({ notification });
  } catch (err) {
    console.error('markAsRead error:', err);
    return res.status(500).json({ message: 'Failed to mark notification as read' });
  }
};

/* PATCH /notifications/read-all */
exports.markAllAsRead = async (req, res) => {
  try {
    const result = await NotificationService.markAllAsRead({
      tenantId: req.tenantId,
      userId:   req.user._id,
    });
    return res.json({ modifiedCount: result.modifiedCount });
  } catch (err) {
    console.error('markAllAsRead error:', err);
    return res.status(500).json({ message: 'Failed to mark all notifications as read' });
  }
};
