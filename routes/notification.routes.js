//routers/notification.routes.js
const express = require('express');
const router = express.Router();

const { protect } = require('../middleware/auth');
const resolveLocale = require('../middleware/requestLocale');
const controller = require('../controllers/notification.controller');

router.get('/', protect, resolveLocale, controller.getNotifications);
router.get('/unread-count', protect, controller.getUnreadCount);
router.patch('/:id/read', protect, controller.markAsRead);
router.patch('/read-all', protect, controller.markAllAsRead);

module.exports = router;
