//sockets///socketAuth.js
const jwt = require('jsonwebtoken');

/**
 * Shared Socket.IO auth middleware — verifies the JWT the same way
 * middleware/auth.js does for HTTP requests, and attaches userId/tenantId
 * to the socket.
 *
 * Registered ONCE (see sockets/notification.socket.js, called from
 * sockets/index.js). `io.use()` applies to the whole `io` instance, so
 * every current and future module can read `socket.userId` /
 * `socket.tenantId` without re-running or re-implementing JWT verification.
 */
function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Unauthorized'));

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.userId || decoded.id;
    if (!userId) return next(new Error('Unauthorized'));

    socket.userId = String(userId);
    socket.tenantId = decoded.tenantId ? String(decoded.tenantId) : null;

    next();
  } catch {
    next(new Error('Unauthorized'));
  }
}

module.exports = authenticateSocket;
