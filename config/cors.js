// Single source of truth for CORS origin validation — used by BOTH the
// Express `cors()` middleware and the Socket.IO server, so the two never
// drift apart. Behavior is identical to what server.js already had.

const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://work-guard-frontend.vercel.app",
  "https://workguard-docs.vercel.app",
 
];

function isOriginAllowed(origin) {
  // Requests without Origin (Postman, curl, server-to-server)
  if (!origin) return true;

  return (
    origin.includes("localhost") ||
    origin.endsWith(".vercel.app") ||
    ALLOWED_ORIGINS.includes(origin)
  );
}

// Both `cors` and Socket.IO's `cors.origin` option accept a function with
// the exact same (origin, callback) signature, so one validator serves both.
function corsOriginValidator(origin, callback) {
  if (isOriginAllowed(origin)) {
    return callback(null, true);
  }

  return callback(new Error("Not allowed by CORS"));
}
module.exports = { ALLOWED_ORIGINS, isOriginAllowed, corsOriginValidator };
