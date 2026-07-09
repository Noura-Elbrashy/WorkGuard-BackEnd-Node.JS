
// const nodemailer = require('nodemailer');

// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// /**
//  * إرسال إيميل عام (يدعم نص + HTML)
//  * @param {string|string[]} to - البريد أو قائمة البريد المراد الإرسال إليها
//  * @param {string} subject - عنوان الرسالة
//  * @param {string} body - محتوى الرسالة (نص أو HTML)
//  * @param {boolean} isHtml - إذا كانت الرسالة HTML
//  */
// const sendAlert = async (to, subject, body, isHtml = false) => {
//   try {
//     const mailOptions = {
//       from: `"WorkGuard" <${process.env.EMAIL_USER}>`,
//       to: Array.isArray(to) ? to.join(', ') : to,
//       subject,
//       [isHtml ? 'html' : 'text']: body,
//     };

//     await transporter.sendMail(mailOptions);
//     console.log(`✅ Email sent to ${to}`);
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

const nodemailer     = require('nodemailer');
const TenantSettings = require('../models/TenantSettings');

// ─────────────────────────────────────────────────────────────
// Default transporter — من الـ .env
// ─────────────────────────────────────────────────────────────
// const defaultTransporter = nodemailer.createTransport({
//   service: 'gmail',
//    host: "smtp.gmail.com",
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });
const defaultTransporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 465,
  secure: true,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  connectionTimeout: 30000,
  greetingTimeout: 30000,
  socketTimeout: 30000,
});

console.log("EMAIL_USER:", process.env.EMAIL_USER);
console.log("EMAIL_PASS exists:", !!process.env.EMAIL_PASS);

defaultTransporter.verify((error, success) => {
  if (error) {
    console.error("SMTP Verify Error:", error);
  } else {
    console.log("SMTP Server is ready");
  }
});

// ─────────────────────────────────────────────────────────────
// getTransporter — internal helper
// ─────────────────────────────────────────────────────────────
async function getTransporter(tenantId) {
  if (!tenantId) return { transporter: defaultTransporter, fromEmail: process.env.EMAIL_USER, fromName: 'WorkGuard' };

  try {
    const settingsDoc = await TenantSettings.findOne({ tenantId });

    if (settingsDoc?.email?.isConfigured && settingsDoc.email.user) {
      const pass = settingsDoc.getEmailPassword();

      if (pass) {
        const port = settingsDoc.email.smtpPort || 587;

return {
  transporter: nodemailer.createTransport({
    host: settingsDoc.email.smtpHost || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: {
      user: settingsDoc.email.user,
      pass,
    },
    connectionTimeout: 30000,
    greetingTimeout: 30000,
    socketTimeout: 30000,
  }),
  fromEmail: settingsDoc.email.user,
  fromName: settingsDoc.email.fromName || "WorkGuard",
};
        // return {
        //   transporter: nodemailer.createTransport({
        //     host:   settingsDoc.email.smtpHost || 'smtp.gmail.com',
        //     port:   settingsDoc.email.smtpPort || 587,
        //     secure: false,
        //     auth:   { user: settingsDoc.email.user, pass },
        //   }),
        //   fromEmail: settingsDoc.email.user,
        //   fromName:  settingsDoc.email.fromName || 'WorkGuard',
        // };
      }
    }
  } catch (err) {
    console.error('[nodemailer] Failed to load tenant settings, using default:', err.message);
  }

  return { transporter: defaultTransporter, fromEmail: process.env.EMAIL_USER, fromName: 'WorkGuard' };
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
    console.error('❌ Error sending email:', err.message);
    throw new Error('Failed to send email');
  }
};

module.exports = { sendAlert };