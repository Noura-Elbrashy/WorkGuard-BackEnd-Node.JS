
// const nodemailer = require('nodemailer');

// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// const sendAlert = async (to, subject, text) => {
//   try {
//     await transporter.sendMail({
//       from: `"RAN Clinic" <${process.env.EMAIL_USER}>`,
//       to,
//       subject,
//       text,
//     });
//     console.log(`Email sent to ${to}`);
//   } catch (err) {
//     console.error('Error sending email:', err);
//     throw new Error('Failed to send email');
//   }
// };

// module.exports = { sendAlert };

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * إرسال إيميل عام (يدعم نص + HTML)
 * @param {string|string[]} to - البريد أو قائمة البريد المراد الإرسال إليها
 * @param {string} subject - عنوان الرسالة
 * @param {string} body - محتوى الرسالة (نص أو HTML)
 * @param {boolean} isHtml - إذا كانت الرسالة HTML
 */
const sendAlert = async (to, subject, body, isHtml = false) => {
  try {
    const mailOptions = {
      from: `"RAN Clinic" <${process.env.EMAIL_USER}>`,
      to: Array.isArray(to) ? to.join(', ') : to,
      subject,
      [isHtml ? 'html' : 'text']: body,
    };

    await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent to ${to}`);
  } catch (err) {
    console.error('❌ Error sending email:', err.message);
    throw new Error('Failed to send email');
  }
};

module.exports = { sendAlert };
