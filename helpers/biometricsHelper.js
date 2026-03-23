// const crypto = require('crypto');
// const Log = require('../models/Log');

// /**
//  * handleBiometricsOnCheck
//  *
//  * بنستخدمها في checkIn / checkOut:
//  *  - لو البصمة مش مطلوبة → بنعدّي
//  *  - لو أول مرة → بنسجّل البصمة
//  *  - لو عنده بصمة مسجلة → نتحقق منها
//  *  - لو فيه reset Approved → نسمح بتسجيل بصمة جديدة
//  *
//  * @param {Object} opts
//  *  - user: وثيقة اليوزر (mongoose doc)
//  *  - biometricToken: قيمة جاية من الموبايل/الفرونت تمثل البصمة (encrypted / hash)
//  *  - type: 'checkIn' | 'checkOut'
//  *  - req: request (للاستنئناس في اللوج)
//  */
// async function handleBiometricsOnCheck({ user, biometricToken, type, req }) {
//   // 1) لو البصمة مش مطلوبة للموظف ده → سكِب
//   if (user.biometricsRequired === false) {
//     return { ok: true, mode: 'skipped' };
//   }

//   // 2) لازم يبعت biometricToken
//   if (!biometricToken) {
//     const err = new Error('التحقق بالبصمة مطلوب لإتمام العملية');
//     err.status = 403;
//     throw err;
//   }

//   // helper لتكوين hash ثابت
//   const makeHash = (value) =>
//     crypto.createHash('sha256').update(String(value)).digest('hex');

//   const incomingHash = makeHash(biometricToken);

//   const hasTemplate = !!user.biometricsTemplateHash && !!user.biometricsEnabled;

//   // 3) لو عنده Reset Approved نسمح بتسجيل بصمة جديدة
//   const resetApproved =
//     user.biometricsReset &&
//     user.biometricsReset.requested &&
//     user.biometricsReset.approvedAt;

//   // 📌 حالة: مفيش بصمة مسجلة، أو في reset مصرح بيه → نسجل بصمة جديدة
//   if (!hasTemplate || resetApproved) {
//     user.biometricsTemplateHash = incomingHash;
//     user.biometricsEnabled = true;
//     user.biometricsRegisteredAt = new Date();
//     user.biometricsLastVerifiedAt = new Date();

//     // تصفير حالة الـ reset
//     if (user.biometricsReset) {
//       user.biometricsReset.requested = false;
//       user.biometricsReset.requestedAt = null;
//       user.biometricsReset.reason = null;
//       user.biometricsReset.approvedAt = null;
//       user.biometricsReset.approvedBy = null;
//     }

//     await user.save();

//     await Log.create({
//       userId: user._id,
//       action: 'biometricsRegistration',
//       status: 'success',
//       reason: `Biometrics ${type} registration`,
//       metadata: {
//         fromIp: req.ip,
//         type
//       }
//     }).catch(() => {});

//     return { ok: true, mode: 'registered' };
//   }

//   // 📌 حالة: عنده بصمة مسجلة → نتحقق
//   if (incomingHash !== user.biometricsTemplateHash) {
//     await Log.create({
//       userId: user._id,
//       action: 'biometricsVerification',
//       status: 'failed',
//       reason: `Biometrics mismatch on ${type}`,
//       metadata: { fromIp: req.ip, type }
//     }).catch(() => {});

//     const err = new Error('فشل التحقق من البصمة. يرجى المحاولة مرة أخرى أو التواصل مع الإدارة.');
//     err.status = 403;
//     throw err;
//   }

//   // نجحت
//   user.biometricsLastVerifiedAt = new Date();
//   await user.save();

//   await Log.create({
//     userId: user._id,
//     action: 'biometricsVerification',
//     status: 'success',
//     reason: `Biometrics verified on ${type}`,
//     metadata: { fromIp: req.ip, type }
//   }).catch(() => {});

//   return { ok: true, mode: 'verified' };
// }

// module.exports = {
//   handleBiometricsOnCheck
// };


//==================================================================================================



// const Log = require('../models/Log');

// /**
//  * handleBiometricsOnCheck
//  *
//  * Backend trusts OS-level biometric verification.
//  * No biometric data is stored or compared.
//  */
// async function handleBiometricsOnCheck({
//   user,
//   biometricVerified,
//   type,
//   req
// }) {
//   // 1️⃣ هل البصمة مطلوبة للموظف؟
//   const requireBiometrics =
//     user.securitySettings?.requireBiometrics === true;

//   if (!requireBiometrics) {
//     return { ok: true, mode: 'skipped' };
//   }

//   // 2️⃣ لازم الفرونت يقول verified = true
//   if (biometricVerified !== true) {
//     const err = new Error('Biometric verification required');
//     err.status = 403;
//     throw err;
//   }

//   // 3️⃣ تحديث حالة المستخدم
//   user.biometricsEnabled = true;
//   user.biometricsLastVerifiedAt = new Date();

//   if (!user.biometricsRegisteredAt) {
//     user.biometricsRegisteredAt = new Date();
//   }

//   await user.save();

//   // 4️⃣ Log
//   await Log.create({
//     userId: user._id,
//     action: 'biometricsVerification',
//     status: 'success',
//     reason: `Biometrics verified on ${type}`,
//     metadata: {
//       ip: req.ip,
//       type
//     }
//   }).catch(() => {});

//   return { ok: true, mode: 'verified' };
// }

// module.exports = {
//   handleBiometricsOnCheck
// };


//-----------------------------------------------------------------

// helpers/biometricsHelper.js
// ✅ tenantId في الـ Log.create

const Log = require('../models/Log');

async function handleBiometricsOnCheck({ user, biometricVerified, type, req }) {
  const requireBiometrics = user.securitySettings?.requireBiometrics === true;
  if (!requireBiometrics) return { ok: true, mode: 'skipped' };

  if (biometricVerified !== true) {
    const err = new Error('Biometric verification required');
    err.status = 403;
    throw err;
  }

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