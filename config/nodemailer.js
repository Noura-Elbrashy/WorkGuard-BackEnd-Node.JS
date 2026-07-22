

// // config/nodemailer.js
// // ✅ sendAlert نفس الاسم — بس دلوقتي بتدعم إيميل كل شركة
// // ✅ لو tenantId مش موجود → fallback للـ .env تلقائياً
// // ✅ مفيش أي تغيير في باقي الفايلات

// const nodemailer     = require('nodemailer');
// const TenantSettings = require('../models/TenantSettings');

// // ─────────────────────────────────────────────────────────────
// // Default transporter — من الـ .env
// // ─────────────────────────────────────────────────────────────
// const defaultTransporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// // ─────────────────────────────────────────────────────────────
// // getTransporter — internal helper
// // ─────────────────────────────────────────────────────────────
// async function getTransporter(tenantId) {
//   if (!tenantId) return { transporter: defaultTransporter, fromEmail: process.env.EMAIL_USER, fromName: 'WorkGuard' };

//   try {
//     const settingsDoc = await TenantSettings.findOne({ tenantId });

//     if (settingsDoc?.email?.isConfigured && settingsDoc.email.user) {
//       const pass = settingsDoc.getEmailPassword();

//       if (pass) {
//         return {
//           transporter: nodemailer.createTransport({
//             host:   settingsDoc.email.smtpHost || 'smtp.gmail.com',
//             port:   settingsDoc.email.smtpPort || 587,
//             secure: false,
//             auth:   { user: settingsDoc.email.user, pass },
//           }),
//           fromEmail: settingsDoc.email.user,
//           fromName:  settingsDoc.email.fromName || 'WorkGuard',
//         };
//       }
//     }
//   } catch (err) {
//     console.error('[nodemailer] Failed to load tenant settings, using default:', err.message);
//   }

//   return { transporter: defaultTransporter, fromEmail: process.env.EMAIL_USER, fromName: 'WorkGuard' };
// }

// // ─────────────────────────────────────────────────────────────
// // sendAlert — نفس الاسم الأصلي، بس اتعدلت عشان تدعم tenantId
// //
// // الاستخدام القديم (شغال زي ما هو):
// //   await sendAlert(to, subject, body)
// //   await sendAlert(to, subject, body, true)
// //
// // الاستخدام الجديد (إيميل الشركة):
// //   await sendAlert(to, subject, body, true, tenantId)
// // ─────────────────────────────────────────────────────────────
// const sendAlert = async (to, subject, body, isHtml = false, tenantId = null) => {
//   try {
//     const { transporter, fromEmail, fromName } = await getTransporter(tenantId);

//     await transporter.sendMail({
//       from: `"${fromName}" <${fromEmail}>`,
//       to:   Array.isArray(to) ? to.join(', ') : to,
//       subject,
//       [isHtml ? 'html' : 'text']: body,
//     });

//     // console.log(`✅ Email sent to ${to}`);
//   } catch (err) {
//     console.error('❌ Error sending email:', err.message);
//     throw new Error('Failed to send email');
//   }
// };

// module.exports = { sendAlert };




// config/nodemailer.js
// ✅ sendAlert نفس الاسم — بس دلوقتي بتدعم إيميل كل شركة
// ✅ لو tenantId مش موجود → fallback للـ .env تلقائياً
// ✅ مفيش أي تغيير في باقي الفايلات
// ✅ family: 4 مضافة عشان تجبر الاتصال يبقى IPv4 (بيحل مشكلة ETIMEDOUT على Railway/بيئات IPv6)

const nodemailer     = require('nodemailer');
const TenantSettings = require('../models/TenantSettings');

// ─────────────────────────────────────────────────────────────
// Default transporter — من الـ .env
// ─────────────────────────────────────────────────────────────
const defaultTransporter = nodemailer.createTransport({
  host: "smtp-relay.brevo.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  family: 4,               // يجبر الاتصال يبقى IPv4 بدل ما يحاول IPv6 ويعمل timeout
  connectionTimeout: 10000, // 10 ثواني بدل الانتظار الطويل الافتراضي
});

// ─────────────────────────────────────────────────────────────
// getTransporter — internal helper
// ─────────────────────────────────────────────────────────────
async function getTransporter(tenantId) {
  if (!tenantId)
    return {
      transporter: defaultTransporter,
      fromEmail: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      fromName: 'WorkGuard'
    };

  try {
    const settingsDoc = await TenantSettings.findOne({ tenantId });

    if (settingsDoc?.email?.isConfigured && settingsDoc.email.user) {
      const pass = settingsDoc.getEmailPassword();

      if (pass) {
        return {
          transporter: nodemailer.createTransport({
            host:   settingsDoc.email.smtpHost || 'smtp.gmail.com',
            port:   settingsDoc.email.smtpPort || 587,
            secure: false,
            auth:   { user: settingsDoc.email.user, pass },
            family: 4,
            connectionTimeout: 10000,
          }),
          fromEmail: settingsDoc.email.user,
          fromName:  settingsDoc.email.fromName || 'WorkGuard',
        };
      }
    }
  } catch (err) {
    console.error('[nodemailer] Failed to load tenant settings, using default:', err.message);
  }

  return {
    transporter: defaultTransporter,
    fromEmail: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    fromName: 'WorkGuard'
  };
}

// ─────────────────────────────────────────────────────────────
// sendAlert — نفس الاسم الأصلي، بس اتعدلت عشان تدعم tenantId
//
// الاستخدام القديم (شغال زي ما هو):
//   await sendAlert(to, subject, body)
//   await sendAlert(to, subject, body, true)
//
// الاستخدام الجديد (إيميل الشركة):
//   await sendAlert(to, subject, body, true, tenantId)
// ─────────────────────────────────────────────────────────────
const sendAlert = async (to, subject, body, isHtml = false, tenantId = null) => {
  try {
    const { transporter, fromEmail, fromName } = await getTransporter(tenantId);

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to:   Array.isArray(to) ? to.join(', ') : to,
      subject,
      [isHtml ? 'html' : 'text']: body,
    });

    // console.log(`✅ Email sent to ${to}`);
  } catch (err) {
    console.error("❌ Error sending email:");
    console.error(err);
    throw new Error('Failed to send email');
  }
};

module.exports = { sendAlert };