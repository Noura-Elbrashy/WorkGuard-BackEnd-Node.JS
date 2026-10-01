//jobs/processActivationEmailQueue.job.js
const ActivationEmailQueue = require('../models/ActivationEmailQueue');
const Tenant = require('../models/Tenant');
const Log = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');
const { buildFrontendUrl } = require('../helpers/urlBuilder');

const { buildActivationEmail } = require('../helpers/emails/activationEmail');   

const BATCH_SIZE = 30; // عدد الإيميلات كل تشغيلة — لتفادي rate limits
const MAX_ATTEMPTS = 3;

module.exports = async function processActivationEmailQueue() {
  const pending = await ActivationEmailQueue.find({
    status: 'pending', attempts: { $lt: MAX_ATTEMPTS },
  }).sort({ createdAt: 1 }).limit(BATCH_SIZE);

  if (!pending.length) return;

  const tenantCache = new Map();
  let sent = 0, failed = 0;

  for (const entry of pending) {
    try {
      if (!tenantCache.has(String(entry.tenantId))) {
        tenantCache.set(String(entry.tenantId), await Tenant.findById(entry.tenantId).lean());
      }
      const tenant = tenantCache.get(String(entry.tenantId));
      const activationUrl = buildFrontendUrl(tenant, `/activate/${entry.activationToken}`);
      const { subject, html } = buildActivationEmail({
        name: entry.name,
        activationUrl,
        companyName: tenant?.name,
        validDays: 7,
      });

      await sendAlert(
        entry.email,
        subject,
        html,
        true,
        entry.tenantId,   // ✅ زي ما هو — سلوك الإرسال ما بيتغيرش
      );
      // await sendAlert(
      //   entry.email,
      //   'Activate Your WorkGuard Account',
      //   `Hello ${entry.name},\n\nPlease activate your account:\n${activationUrl}\n\nValid for 7 days.`,
      //   true,
      //   entry.tenantId,
      // );

      entry.status = 'sent';
      entry.sentAt = new Date();
      await entry.save();
      sent++;
    } catch (err) {
      entry.attempts += 1;
      entry.lastError = err.message;
      entry.status = entry.attempts >= MAX_ATTEMPTS ? 'failed' : 'pending';
      await entry.save();
      failed++;
    }
  }

  console.log(`[ActivationEmailQueue] Sent=${sent} Failed=${failed}`);
  if (sent > 0 || failed > 0) {
    await Log.create({
      tenantId: null, action: 'process_activation_email_queue', status: 'success',
      metadata: { sent, failed },
    }).catch(() => {});
  }
};