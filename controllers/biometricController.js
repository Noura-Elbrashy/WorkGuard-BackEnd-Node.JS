// // controllers/biometricController.js
// //
// // biometricController
// // │
// // ├── Imports
// // ├── Private Helpers
// // ├── Public Controllers
// // └── module.exports
// //
// // Thin orchestration layer only.
// // All WebAuthn ceremony logic lives in WebAuthnService.

// // ===============================
// // Imports
// // ===============================
// const Device = require('../models/Device');
// const Log = require('../models/Log');
// const webAuthnService = require('../services/webAuthn.service');

// // ===============================
// // Private Helpers
// // ===============================

// function extractDeviceId(req) {
//   return req.body?.deviceId || req.params?.deviceId || req.query?.deviceId;
// }

// /**
//  * Extracts the trusted request context.
//  * tenantId and userId are NEVER read from req.body — only from the
//  * authentication/tenant middleware. deviceId is the only client-supplied
//  * identifier, and it's resolved to a real device via getDeviceOrThrow().
//  */
// function getRequestContext(req) {
//   return {
//     tenantId: req.tenantId,
//     userId: req.user?._id,
//     deviceId: extractDeviceId(req),
//   };
// }

// /**
//  * Loads an approved, active device that belongs to the authenticated user.
//  * Never trusts device data coming from the client — only the deviceId
//  * identifier is taken from the request; everything else is loaded from DB.
//  */
// async function getDeviceOrThrow(tenantId, userId, deviceId) {
//   if (!deviceId) {
//     const err = new Error('deviceId is required');
// err.status = 400;
// throw err;
//   }

//   const device = await Device.findOne({
//     tenantId,
//     user: userId,
//     deviceId,
//     isActive: true,
//     approved: true,
//   });

//   if (!device) {
//     const err =new Error('Device not found or does not belong to this user');
//     err.status = 400;
//     throw err;
//   }

//   return device;
// }

// /**
//  * Builds the base fields shared by every audit log entry for this flow.
//  */
// function buildLogPayload(req, device, { action, status, reason } = {}) {
//   return {
//     tenantId: req.tenantId,
//     userId: req.user?._id,
//     action,
//     status,
//     reason,
//     ip: req.ip,
//     userAgent: req.headers['user-agent'],
//     deviceId: device?.deviceId,
//     deviceFingerprint: device?.deviceFingerprint,
//     branchId: req.user?.branchId,
//     sessionId: req.sessionID || req.session?.id || undefined,
//     metadata: {
//       route: req.originalUrl,
//       method: req.method,
//       origin: req.headers.origin,
//       referer: req.headers.referer,
//     },
//   };
// }

// async function writeSuccessLog(req, device, action) {
//   try {
//     await Log.create(
//       buildLogPayload(req, device, {
//         action,
//         status: 'success',
//       })
//     );
//   } catch {
//     // Audit logging must never break the biometric flow.
//   }
// }

// async function writeFailureLog(req, device, action, error) {
//   try {
//     await Log.create(
//       buildLogPayload(req, device, {
//         action,
//         status: 'failed',
//         reason: error.message,
//       })
//     );
//   } catch {
//     // Audit logging must never break the biometric flow.
//   }
// }

// // ===============================
// // Public Controllers
// // ===============================

// /**
//  * POST /biometrics/registration/options
//  */
// async function getRegistrationOptions(req, res, next) {
//   const { tenantId, userId, deviceId } = getRequestContext(req);

//   let device;

//   try {
//     device = await getDeviceOrThrow(tenantId, userId, deviceId);

//     const options = await webAuthnService.generateRegistrationOptions(tenantId, device);

//     return res.status(200).json({ options });
//   } catch (error) {
//     await writeFailureLog(req, device, 'biometricsRegistration', error);
//     return next(error);
//   }
// }

// /**
//  * POST /biometrics/registration/verify
//  */
// async function verifyRegistration(req, res, next) {
//   const { tenantId, userId, deviceId } = getRequestContext(req);
//   const registrationResponse = req.body?.registrationResponse;

//   let device;

//   try {
//     if (!registrationResponse) {
//       const err = new Error('registrationResponse is required');
//       err.status = 400;
//      throw err;
//     }

//     device = await getDeviceOrThrow(tenantId, userId, deviceId);

//     const result = await webAuthnService.verifyRegistration(
//       tenantId,
//       device,
//       registrationResponse
//     );

//     await writeSuccessLog(req, device, 'biometricsRegistration');

//     return res.status(200).json({ verified: result.verified });
//   } catch (error) {
//     await writeFailureLog(req, device, 'biometricsRegistration', error);
//     return next(error);
//   }
// }

// /**
//  * POST /biometrics/authentication/options
//  */
// async function getAuthenticationOptions(req, res, next) {
//   const { tenantId, userId, deviceId } = getRequestContext(req);

//   let device;

//   try {
//     device = await getDeviceOrThrow(tenantId, userId, deviceId);

//     const options = await webAuthnService.generateAuthenticationOptions(tenantId, device);

//     return res.status(200).json({ options });
//   } catch (error) {
//     await writeFailureLog(req, device, 'biometricsVerification', error);
//     return next(error);
//   }
// }

// /**
//  * POST /biometrics/authentication/verify
//  */
// async function verifyAuthentication(req, res, next) {
//   const { tenantId, userId, deviceId } = getRequestContext(req);
//   const authenticationResponse = req.body?.authenticationResponse;

//   let device;

//   try {
//     if (!authenticationResponse) {
//       const err = new Error('authenticationResponse is required');
// err.status = 400;
// throw err;
//     }

//     device = await getDeviceOrThrow(tenantId, userId, deviceId);

//     const result = await webAuthnService.verifyAuthentication(
//       tenantId,
//       device,
//       authenticationResponse
//     );

//     await writeSuccessLog(req, device, 'biometricsVerification');

//     return res.status(200).json({ verified: result.verified });
//   } catch (error) {
//     await writeFailureLog(req, device, 'biometricsVerification', error);
//     return next(error);
//   }
// }

// // ===============================
// // module.exports
// // ===============================
// module.exports = {
//   getRegistrationOptions,
//   verifyRegistration,
//   getAuthenticationOptions,
//   verifyAuthentication,
// };


// controllers/biometricController.js
//
// biometricController
// │
// ├── Imports
// ├── Private Helpers
// ├── Public Controllers
// └── module.exports
//
// Thin orchestration layer only.
// All WebAuthn ceremony logic lives in WebAuthnService.

// ===============================
// Imports
// ===============================
const Device = require('../models/Device');
const Log = require('../models/Log');
const webAuthnService = require('../services/webAuthn.service');

// ===============================
// Private Helpers
// ===============================

function extractDeviceId(req) {
  return req.body?.deviceId || req.params?.deviceId || req.query?.deviceId;
}

/**
 * Extracts the trusted request context.
 * tenantId and userId are NEVER read from req.body — only from the
 * authentication/tenant middleware. deviceId is the only client-supplied
 * identifier, and it's resolved to a real device via getDeviceOrThrow().
 */
function getRequestContext(req) {
  return {
    tenantId: req.tenantId,
    userId: req.user?._id,
    deviceId: extractDeviceId(req),
    // Origin is read from the actual browser request — never from body —
    // and validated inside WebAuthnService against the CORS allowlist.
    origin: req.headers.origin,
  };
}

/**
 * Loads an approved, active device that belongs to the authenticated user.
 * Never trusts device data coming from the client — only the deviceId
 * identifier is taken from the request; everything else is loaded from DB.
 */
async function getDeviceOrThrow(tenantId, userId, deviceId) {
  if (!deviceId) {
    const err = new Error('deviceId is required');
err.status = 400;
throw err;
  }

  const device = await Device.findOne({
    tenantId,
    user: userId,
    deviceId,
    isActive: true,
    approved: true,
  });

  if (!device) {
    const err =new Error('Device not found or does not belong to this user');
    err.status = 400;
    throw err;
  }

  return device;
}

/**
 * Builds the base fields shared by every audit log entry for this flow.
 */
function buildLogPayload(req, device, { action, status, reason } = {}) {
  return {
    tenantId: req.tenantId,
    userId: req.user?._id,
    action,
    status,
    reason,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
    deviceId: device?.deviceId,
    deviceFingerprint: device?.deviceFingerprint,
    branchId: req.user?.branchId,
    sessionId: req.sessionID || req.session?.id || undefined,
    metadata: {
      route: req.originalUrl,
      method: req.method,
      origin: req.headers.origin,
      referer: req.headers.referer,
    },
  };
}

async function writeSuccessLog(req, device, action) {
  try {
    await Log.create(
      buildLogPayload(req, device, {
        action,
        status: 'success',
      })
    );
  } catch {
    // Audit logging must never break the biometric flow.
  }
}

async function writeFailureLog(req, device, action, error) {
  try {
    await Log.create(
      buildLogPayload(req, device, {
        action,
        status: 'failed',
        reason: error.message,
      })
    );
  } catch {
    // Audit logging must never break the biometric flow.
  }
}

// ===============================
// Public Controllers
// ===============================

/**
 * POST /biometrics/registration/options
 */
async function getRegistrationOptions(req, res, next) {
  const { tenantId, userId, deviceId } = getRequestContext(req);

  let device;

  try {
    device = await getDeviceOrThrow(tenantId, userId, deviceId);

    const options = await webAuthnService.generateRegistrationOptions(tenantId, device);

    return res.status(200).json({ options });
  } catch (error) {
    await writeFailureLog(req, device, 'biometricsRegistration', error);
    return next(error);
  }
}

/**
 * POST /biometrics/registration/verify
 */
async function verifyRegistration(req, res, next) {
  const { tenantId, userId, deviceId, origin } = getRequestContext(req);
  const registrationResponse = req.body?.registrationResponse;

  let device;

  try {
    if (!registrationResponse) {
      const err = new Error('registrationResponse is required');
      err.status = 400;
     throw err;
    }

    device = await getDeviceOrThrow(tenantId, userId, deviceId);

    const result = await webAuthnService.verifyRegistration(
      tenantId,
      device,
      registrationResponse,
      origin
    );

    await writeSuccessLog(req, device, 'biometricsRegistration');

    return res.status(200).json({ verified: result.verified });
  } catch (error) {
    await writeFailureLog(req, device, 'biometricsRegistration', error);
    return next(error);
  }
}

/**
 * POST /biometrics/authentication/options
 */
async function getAuthenticationOptions(req, res, next) {
  const { tenantId, userId, deviceId } = getRequestContext(req);

  let device;

  try {
    device = await getDeviceOrThrow(tenantId, userId, deviceId);

    const options = await webAuthnService.generateAuthenticationOptions(tenantId, device);

    return res.status(200).json({ options });
  } catch (error) {
    await writeFailureLog(req, device, 'biometricsVerification', error);
    return next(error);
  }
}

/**
 * POST /biometrics/authentication/verify
 */
async function verifyAuthentication(req, res, next) {
  const { tenantId, userId, deviceId, origin } = getRequestContext(req);
  const authenticationResponse = req.body?.authenticationResponse;

  let device;

  try {
    if (!authenticationResponse) {
      const err = new Error('authenticationResponse is required');
err.status = 400;
throw err;
    }

    device = await getDeviceOrThrow(tenantId, userId, deviceId);

    const result = await webAuthnService.verifyAuthentication(
      tenantId,
      device,
      authenticationResponse,
      origin
    );

    await writeSuccessLog(req, device, 'biometricsVerification');

    return res.status(200).json({ verified: result.verified });
  } catch (error) {
    await writeFailureLog(req, device, 'biometricsVerification', error);
    return next(error);
  }
}

// ===============================
// module.exports
// ===============================
module.exports = {
  getRegistrationOptions,
  verifyRegistration,
  getAuthenticationOptions,
  verifyAuthentication,
};