// helpers/emails/activationEmail.js
// ✅ مصدر واحد لشكل إيميل التفعيل — بيُستخدم في addUser وفي الـ bulk import.
// بيرجّع { subject, html } بس. مفيش أي لوجيك تاني هنا.

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const BRAND_COLOR = '#1F3864';   // نفس لون هيدر ملف الـ template
const TEXT_COLOR  = '#374151';
const MUTED_COLOR = '#6B7280';

function buildActivationEmail({
  name,
  activationUrl,
  companyName = null,
  validDays = 7,
  supportEmail = process.env.SUPPORT_EMAIL || null,
}) {
  // ⚠️ الاسم بيجي من مدخلات الأدمن/الإكسل، فلازم يتعمله escape
  const safeName    = escapeHtml(name || 'there');
  const safeUrl     = escapeHtml(activationUrl);
  const safeCompany = companyName ? escapeHtml(companyName) : null;
  const safeSupport = supportEmail ? escapeHtml(supportEmail) : null;

  const intro = safeCompany
    ? `<strong>${safeCompany}</strong> has created a WorkGuard account for you. Activate it to set your password and start tracking your attendance.`
    : `A WorkGuard account has been created for you. Activate it to set your password and start tracking your attendance.`;

  const supportBlock = safeSupport
    ? `<p style="margin:0 0 6px;font-size:14px;color:${TEXT_COLOR};">Need help? Contact us at
         <a href="mailto:${safeSupport}" style="color:${BRAND_COLOR};font-weight:bold;text-decoration:none;">${safeSupport}</a>
       </p>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activate your WorkGuard by Mokamu account</title>
</head>
<body style="margin:0;padding:0;background-color:#F3F4F6;">
  <!-- preheader: النص اللي بيظهر جنب العنوان في الـ inbox -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    Activate your account — the link is valid for ${validDays} days.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F3F4F6;">
    <tr>
      <td align="center" style="padding:32px 12px;">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"
               style="max-width:560px;background-color:#FFFFFF;border-radius:12px;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td align="center" style="background-color:${BRAND_COLOR};padding:28px 24px;">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:24px;font-weight:bold;color:#FFFFFF;letter-spacing:0.5px;">
                  WorkGuard by Mokamu

              </span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 32px 12px;font-family:Arial,Helvetica,sans-serif;">
              <h1 style="margin:0 0 16px;font-size:22px;color:${BRAND_COLOR};">Welcome, ${safeName} 👋</h1>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:${TEXT_COLOR};">${intro}</p>
            </td>
          </tr>

          <!-- Button -->
          <tr>
            <td align="center" style="padding:4px 32px 28px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" bgcolor="${BRAND_COLOR}" style="border-radius:8px;">
                    <a href="${safeUrl}" target="_blank"
                       style="display:inline-block;padding:14px 36px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:8px;">
                      Activate my account
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${MUTED_COLOR};">
                ⏳ This link is valid for ${validDays} days.
              </p>
            </td>
          </tr>

          <!-- Fallback link -->
          <tr>
            <td style="padding:0 32px 28px;font-family:Arial,Helvetica,sans-serif;">
              <div style="background-color:#F9FAFB;border:1px solid #E5E7EB;border-radius:8px;padding:14px 16px;">
                <p style="margin:0 0 6px;font-size:13px;color:${MUTED_COLOR};">
                  If the button doesn't work, copy and paste this link into your browser:
                </p>
                <a href="${safeUrl}" target="_blank"
                   style="font-size:12px;color:${BRAND_COLOR};word-break:break-all;">${safeUrl}</a>
              </div>
            </td>
          </tr>

          <!-- Support + security note -->
          <tr>
            <td style="padding:0 32px 32px;font-family:Arial,Helvetica,sans-serif;">
              ${supportBlock}
              <p style="margin:0;font-size:13px;line-height:1.5;color:${MUTED_COLOR};">
                Didn't expect this email? You can safely ignore it — no account will be activated without this link.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background-color:#F9FAFB;border-top:1px solid #E5E7EB;padding:18px 24px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;">
                © ${new Date().getFullYear()} WorkGuard · Workforce &amp; attendance management
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject: 'Activate Your WorkGuard Account',   // نفس الـ subject الحالي
    html,
  };
}

module.exports = { buildActivationEmail };