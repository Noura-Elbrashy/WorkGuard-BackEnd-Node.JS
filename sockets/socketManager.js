//sockets/socketsManager.js
// Holds the single `io` instance and exposes generic, room-based emit
// helpers. No feature module (notifications, attendance, chat, ...)
// should ever import `socket.io` or touch `io` directly — they all
// go through here. Rooms are the ONLY routing mechanism; no socket
// ids are tracked anywhere.

let ioInstance = null;

function setIO(io) {
  ioInstance = io;
}

function getIO() {
  if (!ioInstance) {
    console.warn('[socketManager] Socket.IO accessed before initialization — emit skipped');
    return null;
  }
  return ioInstance;
}

function emitToRoom(room, event, payload) {
  const io = getIO();
  if (!io) return;
  io.to(room).emit(event, payload);
}

function emitToUser(userId, event, payload) {
    console.log("📨 emitToUser", {
    room: `user:${String(userId)}`,
    event,
  });
  
  emitToRoom(`user:${String(userId)}`, event, payload);
}

function emitToTenant(tenantId, event, payload) {
  emitToRoom(`tenant:${String(tenantId)}`, event, payload);
}

module.exports = { setIO, getIO, emitToUser, emitToTenant, emitToRoom };
