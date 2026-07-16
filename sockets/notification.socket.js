//sockets/notification.socket.js
const authenticateSocket = require('./socketAuth');

/**
 * Notification realtime module.
 *
 * Uses the DEFAULT namespace (no `io.of('/notifications')`) so every
 * feature module shares one connection per client — required for a
 * scalable multi-module setup (attendance, chat, presence, dashboard...).
 *
 * This module currently owns the connection bootstrap because it's the
 * first module registered (see sockets/index.js):
 *   - `io.use(authenticateSocket)` runs once for the whole `io` instance.
 *   - Joining `user:<id>` / `tenant:<id>` is generic infrastructure every
 *     future module relies on, not notification-specific business logic.
 *
 * Future modules (attendance.socket.js, chat.socket.js, presence.socket.js...)
 * should NOT call `io.use(authenticateSocket)` again — `socket.userId` /
 * `socket.tenantId` are already available on every connection by the time
 * their `io.on('connection', ...)` handler runs. They only need to add
 * whatever is specific to them (extra rooms, extra event listeners).
 *
 * No socket ids are stored anywhere — rooms are the only routing mechanism,
 * and NotificationService only ever talks to sockets/socketManager.js.
 */
function initNotificationSocket(io) {
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
      console.log(
  "CONNECTED",
  socket.id,
  socket.userId
);

    socket.join(`user:${socket.userId}`);
      console.log(`✅ Joined room user:${socket.userId}`);

    if (socket.tenantId) socket.join(`tenant:${socket.tenantId}`);
  });
}

module.exports = { initNotificationSocket };
