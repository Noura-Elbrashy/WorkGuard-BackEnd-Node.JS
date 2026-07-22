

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


//==============================================2 brevo
// config/nodemailer.js
// ✅ sendAlert نفس الاسم ونفس الـ signature — مفيش تغيير في أي فايل تاني
// ✅ لو tenantId مش موجود → fallback للـ .env تلقائياً
// ✅ اتغيرت آلية الإرسال من SMTP (nodemailer) لـ Brevo HTTP API
//    السبب: Railway بيعمل block لبورتات SMTP الصادرة (25/465/587) بشكل افتراضي
//    فبيحصل ETIMEDOUT مهما كانت إعدادات nodemailer. الـ HTTP API بيشتغل على
//    بورت 443 (HTTPS) اللي مش متقفل أبدًا.

const SibApiV3Sdk    = require('@getbrevo/brevo');
const nodemailer     = require('nodemailer'); // لسه مستخدمينه لو التينانت مستخدم SMTP خاص بيه (Gmail مثلاً)
const TenantSettings = require('../models/TenantSettings');

// ─────────────────────────────────────────────────────────────
// Brevo API client — للإيميلات اللي بتتبعت من حساب الشركة الافتراضي (.env)
// ─────────────────────────────────────────────────────────────
const brevoApi = new SibApiV3Sdk.TransactionalEmailsApi();
brevoApi.setApiKey(
  SibApiV3Sdk.TransactionalEmailsApiApiKeys.apiKey,
  process.env.BREVO_API_KEY
);

// ─────────────────────────────────────────────────────────────
// getSenderInfo — بيرجع بيانات المرسل (from email / from name) + tenant transporter لو موجود
// لسه بيدعم إن كل tenant يبقى ليه SMTP خاص بيه (زي الأول تمامًا)
// ─────────────────────────────────────────────────────────────
async function getSenderInfo(tenantId) {
  if (!tenantId)
    return {
      useTenantSmtp: false,
      fromEmail: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      fromName: 'WorkGuard',
    };

  try {
    const settingsDoc = await TenantSettings.findOne({ tenantId });

    if (settingsDoc?.email?.isConfigured && settingsDoc.email.user) {
      const pass = settingsDoc.getEmailPassword();

      if (pass) {
        return {
          useTenantSmtp: true,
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
    useTenantSmtp: false,
    fromEmail: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    fromName: 'WorkGuard',
  };
}

// ─────────────────────────────────────────────────────────────
// sendAlert — نفس الاسم الأصلي، نفس الـ signature بالظبط
//
// الاستخدام القديم (شغال زي ما هو):
//   await sendAlert(to, subject, body)
//   await sendAlert(to, subject, body, true)
//
// الاستخدام الجديد (إيميل الشركة):
//   await sendAlert(to, subject, body, true, tenantId)
//
// ملحوظة: لو الـ tenant مستخدم SMTP خاص بيه هيتبعت عن طريق nodemailer زي الأول،
// أما الإيميل الافتراضي (من .env) هيتبعت عن طريق Brevo API (بورت 443) عشان
// يتفادى مشكلة الـ SMTP port blocking على Railway.
// ─────────────────────────────────────────────────────────────
const sendAlert = async (to, subject, body, isHtml = false, tenantId = null) => {
  try {
    const senderInfo = await getSenderInfo(tenantId);
    const toList = Array.isArray(to) ? to : [to];

    if (senderInfo.useTenantSmtp) {
      // tenant عنده SMTP خاص بيه → استخدم nodemailer زي الأول
      await senderInfo.transporter.sendMail({
        from: `"${senderInfo.fromName}" <${senderInfo.fromEmail}>`,
        to:   toList.join(', '),
        subject,
        [isHtml ? 'html' : 'text']: body,
      });
    } else {
      // الإيميل الافتراضي → ابعت عن طريق Brevo HTTP API
      const sendSmtpEmail = new SibApiV3Sdk.SendSmtpEmail();
      sendSmtpEmail.subject = subject;
      sendSmtpEmail.sender  = { name: senderInfo.fromName, email: senderInfo.fromEmail };
      sendSmtpEmail.to      = toList.map(email => ({ email }));

      if (isHtml) {
        sendSmtpEmail.htmlContent = body;
      } else {
        sendSmtpEmail.textContent = body;
      }

      await brevoApi.sendTransacEmail(sendSmtpEmail);
    }

    // console.log(`✅ Email sent to ${to}`);
  } catch (err) {
    console.error("❌ Error sending email:");
    console.error(err.response?.body || err.message || err);
    throw new Error('Failed to send email');
  }
};

module.exports = { sendAlert };