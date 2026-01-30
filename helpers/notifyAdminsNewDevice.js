const User = require('../models/User');
const Log = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');


module.exports = async function notifyAdminsNewDevice(user, device) {
  try {
    const admins = await User.find({
      role: 'admin',
      isActive: true
    }).select('email name');

    if (!admins.length) return;

    const message = `
A new device has been registered for an employee:
Name: ${user.name}
Device: ${device.userAgent || 'Unknown'}
Device ID: ${device.deviceId}
`;

    // 🔔 Emails
    await Promise.allSettled(
      admins.map(admin =>
        sendAlert(
          admin.email,
          'New Device Approval Request',
          message
        )
      )
    );

    // 🧾 Log
    await Log.create({
      userId: user._id,
      action: 'newDevicePendingApproval',
      status: 'pending',
      metadata: {
        deviceId: device.deviceId,
        userAgent: device.userAgent
      }
    });

  } catch (err) {
    console.error('notifyAdminsNewDevice error:', err.message);
  }
};