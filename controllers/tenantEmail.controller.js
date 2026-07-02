//tanentEmail.controller
const TenantSettings = require('../models/TenantSettings');

exports.setEmailSettings = async (req, res) => {
  try {
    const { user, password, smtpHost, smtpPort, fromName } = req.body;

    if (!user || !password)
      return res.status(400).json({ message: 'Email and password required' });

    const settings = await TenantSettings.getOrCreate(req.tenantId);
    settings.email.user     = user;
    settings.email.smtpHost = smtpHost || settings.email.smtpHost;
    settings.email.smtpPort = smtpPort || settings.email.smtpPort;
    settings.email.fromName = fromName || settings.email.fromName;
    settings.setEmailPassword(password);
    await settings.save();

    res.json({ message: 'Email settings saved', data: settings });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to save email settings' });
  }
};

exports.getEmailSettings = async (req, res) => {
  try {
    const settings = await TenantSettings.findOne({ tenantId: req.tenantId });
    res.json({ data: settings || null });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch settings' });
  }
};

exports.deleteEmailSettings = async (req, res) => {
  try {
    await TenantSettings.deleteOne({ tenantId: req.tenantId });
    res.json({ message: 'Email settings deleted' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete' });
  }
};


exports.testEmailSettings = async (req, res) => {
  try {
    const { user, password, smtpHost, smtpPort } = req.body;
    if (!user || !password)
      return res.status(400).json({ message: 'Email and password required' });

    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host:              smtpHost || 'smtp.gmail.com',
      port:              Number(smtpPort) || 587,
      secure:            false,
      auth:              { user, pass: password },
      connectionTimeout: 10000,
      greetingTimeout:   10000,
      socketTimeout:     10000,
    });

    await transporter.sendMail({
      from:    `"WorkGuard" <${user}>`,
      to:      user,          // ✅ بيبعت لنفس الإيميل
      subject: 'WorkGuard — Test Connection ✓',
      html:    `<h3>Test Successful</h3><p>Your email settings are configured correctly.</p>`,
    });

    // console.log('TEST EMAIL SENT to', user);
    res.json({ message: 'Test email sent successfully' });

  } catch (err) {
    console.error('TEST EMAIL ERROR:', err.message);
    res.status(400).json({ message: 'Connection failed: ' + err.message });
  }
};

// exports.testEmailSettings = async (req, res) => {
//   console.log('TEST EMAIL HIT', req.body);
//   try {
//     const { user, password, smtpHost, smtpPort } = req.body;
//     if (!user || !password)
//       return res.status(400).json({ message: 'Email and password required' });

//     const nodemailer = require('nodemailer');
//     const transporter = nodemailer.createTransport({
//       host:   smtpHost || 'smtp.gmail.com',
//       port:   Number(smtpPort) || 587,
//       secure: false,
//       auth:   { user, pass: password },
//       connectionTimeout: 10000,  // ✅ 10 ثانية
//       greetingTimeout:   10000,
//       socketTimeout:     10000,
//     });

//     await transporter.verify();
//     console.log('TEST EMAIL SUCCESS');
//     res.json({ message: 'Connection successful' });

//   } catch (err) {
//     console.error('TEST EMAIL ERROR:', err.message);
//     res.status(400).json({ message: 'Connection failed: ' + err.message });
//   }
// };

