//config/socket.js
const { Server } = require('socket.io');
const { corsOriginValidator } = require('./cors');

/**
 * Creates the Socket.IO server bound to the existing http server.
 * Contains ONLY transport-level setup (CORS) — no auth, no rooms,
 * no feature logic. That all lives in sockets/.
 */
function createSocket(httpServer) {
  return new Server(httpServer, {
    cors: {
      origin: corsOriginValidator,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });
}

module.exports = createSocket;
