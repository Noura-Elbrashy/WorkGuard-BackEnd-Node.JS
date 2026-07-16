//sockets/index.js
const { setIO } = require('./socketManager');
const { initNotificationSocket } = require('./notification.socket');

// Future modules — just uncomment/add, nothing else changes:
// const { initAttendanceSocket } = require('./attendance.socket');
// const { initDashboardSocket }  = require('./dashboard.socket');
// const { initChatSocket }       = require('./chat.socket');
// const { initPresenceSocket }   = require('./presence.socket');

/**
 * Single initialization point for every realtime module.
 * server.js only ever calls `initSockets(io)` — it never knows about
 * namespaces, rooms, auth, or any individual module.
 */
function initSockets(io) {
  setIO(io);

  initNotificationSocket(io);
  // initAttendanceSocket(io);
  // initDashboardSocket(io);
  // initChatSocket(io);
  // initPresenceSocket(io);
}

module.exports = { initSockets };
