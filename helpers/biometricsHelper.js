
// helpers/biometricsHelper.js
// requireBiometrics؟
//         │
//         ▼
// هات الجهاز
//         │
//         ▼
// ensureDeviceCanAuthenticate()
//         │
//         ▼
// getAuthenticationSession()
//         │
//         ├── لا
//         │       throw WEBAUTHN_AUTH_REQUIRED
//         │
//         └── نعم
//                │
//                ▼
// clearAuthenticationSession()
//                │
//                ▼
// حدث بيانات المستخدم
//                │
//                ▼
// Log.create()
//                │
//                ▼
// return success


const Log = require('../models/Log');
const Device = require('../models/Device');
const webAuthnService = require('../services/webAuthn.service');

async function handleBiometricsOnCheck({ user,  type, req }) {
  const requireBiometrics = user.securitySettings?.requireBiometrics === true;
  if (!requireBiometrics) return { ok: true, mode: 'skipped' };

  const device = await Device.findOne({
  tenantId: user.tenantId,
  user: user._id,
  deviceId: req.body?.deviceInfo?.deviceId,
  approved: true,
  isActive: true,
});

if (!device) {
  const err = new Error('Approved device not found');
  err.status = 404;
  err.code = 'DEVICE_NOT_APPROVED';
throw err;
}

try {
  webAuthnService.ensureDeviceCanAuthenticate(device);
} catch (error) {
  if (error.message === 'Device is not registered') {
    const err = new Error('WebAuthn registration required');
    err.status = 403;
    err.code = 'WEBAUTHN_REGISTRATION_REQUIRED';
    throw err;
  }

  throw error;
}

const session = await webAuthnService.getAuthenticationSession(
  user.tenantId,
  user._id
);

if (!session || session.deviceId !== device.deviceId) {
  const err = new Error('WebAuthn authentication required');
  err.status = 403;
  err.code = 'WEBAUTHN_AUTH_REQUIRED';
  throw err;
}

await webAuthnService.clearAuthenticationSession(
  user.tenantId,
  user._id
);

  user.biometricsEnabled          = true;
  user.biometricsLastVerifiedAt   = new Date();
  if (!user.biometricsRegisteredAt) user.biometricsRegisteredAt = new Date();
  await user.save();

  // ✅ tenantId في الـ Log.create — بنجيبه من الـ user object
  Log.create({
    tenantId: user.tenantId,
    userId:   user._id,
    action:   'biometricsVerification',
    status:   'success',
    reason:   `Biometrics verified on ${type}`,
    metadata: { ip: req.ip, type },
  }).catch(() => {});

  return { ok: true, mode: 'verified' };
}

module.exports = { handleBiometricsOnCheck };