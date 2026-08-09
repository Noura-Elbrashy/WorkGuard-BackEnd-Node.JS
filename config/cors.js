// //config/cors.js
// // Single source of truth for CORS origin validation — used by BOTH the
// // Express `cors()` middleware and the Socket.IO server, so the two never
// // drift apart. Behavior is identical to what server.js already had.

// const ALLOWED_ORIGINS = [
//   "http://localhost:5173",
//   "http://localhost:5174",
//   "https://work-guard-frontend.vercel.app",
//   "https://workguard-docs.vercel.app",
 
// ];

// function isOriginAllowed(origin) {
//   // Requests without Origin (Postman, curl, server-to-server)
//   if (!origin) return true;

//   return (
//     origin.includes("localhost") ||
//     origin.endsWith(".vercel.app") ||
//     ALLOWED_ORIGINS.includes(origin)
//   );
// }

// // Both `cors` and Socket.IO's `cors.origin` option accept a function with
// // the exact same (origin, callback) signature, so one validator serves both.
// function corsOriginValidator(origin, callback) {
//   if (isOriginAllowed(origin)) {
//     return callback(null, true);
//   }

//   return callback(new Error("Not allowed by CORS"));
// }
// module.exports = { ALLOWED_ORIGINS, isOriginAllowed, corsOriginValidator };


// config/cors.js

// Single source of truth for CORS origin validation.
// Used by BOTH Express and Socket.IO.
const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',

  // Existing frontend environments
  'https://work-guard-frontend.vercel.app',
  'https://workguard-docs.vercel.app',

  // Production Platform
  'https://workguard.mokamu.com',
];

const ROOT_DOMAIN =
  process.env.WORKGUARD_ROOT_DOMAIN || 'mokamu.com';

const SYSTEM_SLUG =
  process.env.WORKGUARD_SLUG || 'workguard';

function isOriginAllowed(origin) {
  // Requests without Origin:
  // Postman, curl, server-to-server, etc.
  if (!origin) return true;

  try {
    const url = new URL(origin);
    const { protocol, hostname } = url;

    // =========================================
    // LOCAL DEVELOPMENT
    // =========================================
    //
    // localhost:5173
    // company.localhost:5173
    //
    if (
      protocol === 'http:' &&
      hostname.endsWith('.localhost')
    ) {
      return true;
    }

    // localhost بدون tenant
    if (
      protocol === 'http:' &&
      (hostname === 'localhost' ||
       hostname === '127.0.0.1')
    ) {
      return true;
    }

    // =========================================
    // Existing Vercel environments
    // =========================================

    if (hostname.endsWith('.vercel.app')) {
      return true;
    }

    // =========================================
    // Explicitly allowed origins
    // =========================================

    if (ALLOWED_ORIGINS.includes(origin)) {
      return true;
    }

    // =========================================
    // PRODUCTION TENANT FRONTENDS
    // =========================================
    //
    // workguard-company.mokamu.com
    //

    if (protocol !== 'https:') {
      return false;
    }

    const expectedSuffix = `.${ROOT_DOMAIN}`;

    if (!hostname.endsWith(expectedSuffix)) {
      return false;
    }

    const subdomainPart = hostname.slice(
      0,
      -expectedSuffix.length
    );

    // Must be:
    // workguard-company

    const expectedPrefix = `${SYSTEM_SLUG}-`;

    if (!subdomainPart.startsWith(expectedPrefix)) {
      return false;
    }

    const tenantSubdomain =
      subdomainPart.slice(expectedPrefix.length);

    return Boolean(tenantSubdomain);

  } catch {
    return false;
  }
}

function corsOriginValidator(origin, callback) {
  if (isOriginAllowed(origin)) {
    return callback(null, true);
  }

  return callback(new Error('Not allowed by CORS'));
}

module.exports = {
  ALLOWED_ORIGINS,
  isOriginAllowed,
  corsOriginValidator
};