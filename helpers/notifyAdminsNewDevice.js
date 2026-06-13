// const User = require('../models/User');
// const Log = require('../models/Log');
// const { sendAlert } = require('../config/nodemailer');


// module.exports = async function notifyAdminsNewDevice(user, device) {
//   try {
//     const admins = await User.find({
//       role: 'admin',
//       isActive: true
//     }).select('email name');

//     if (!admins.length) return;

//     const message = `
// A new device has been registered for an employee:
// Name: ${user.name}
// Device: ${device.userAgent || 'Unknown'}
// Device ID: ${device.deviceId}
// `;

//     // 🔔 Emails
//     await Promise.allSettled(
//       admins.map(admin =>
//         sendAlert(
//           admin.email,
//           'New Device Approval Request',
//           message
//         )
//       )
//     );

//     // 🧾 Log
//     await Log.create({
//       userId: user._id,
//       action: 'newDevicePendingApproval',
//       status: 'pending',
//       metadata: {
//         deviceId: device.deviceId,
//         userAgent: device.userAgent
//       }
//     });

//   } catch (err) {
//     console.error('notifyAdminsNewDevice error:', err.message);
//   }
// };

//------------------------------------------------------










// helpers/notifyAdminsNewDevice.js
// ✅ tenantId في كل query — بنبعت للأدمنز داخل نفس الشركة بس

const User = require('../models/User');
const Log  = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');

module.exports = async function notifyAdminsNewDevice(user, device) {
  try {
    // ✅ tenantId في الـ User.find — admins الشركة بس


    // const admins = await User.find({
    //   tenantId: user.tenantId,
    //   role:     'admin',
    //   isActive: true,
    // }).select('email name').lean();
const admins = await User.find({
  tenantId: user.tenantId,
  role: 'admin',
  isActive: true,
  $or: [
    // Global Admin
    { 'adminScope.type': 'GLOBAL' },

    // Branch Admin لنفس الفرع
    {
      'adminScope.type': 'BRANCH',
      'adminScope.branches': { $in: user.branches }
    }
  ]
}).select('email name').lean();



    if (!admins.length) return;

const message = `
Hello,

A new device has been registered for an employee and requires approval.

👤 Employee: ${user.name}
🏢 Branches: ${(user.branches || []).join(', ')}
📱 Device: ${device.userAgent || 'Unknown'}
🆔 Device ID: ${device.deviceId}

Please review and approve this device from the admin dashboard.

Regards,
WorkGuard System
`;

    // ✅ بنبعت بإيميل الشركة — tenantId آخر parameter
    await Promise.allSettled(
      admins.map(admin =>
        sendAlert(admin.email, 'New Device Approval Request', message, false, user.tenantId)
      )
    );

    // ✅ tenantId في الـ Log.create
    await Log.create({
      tenantId: user.tenantId,
      userId:   user._id,
      action:   'newDevicePendingApproval',
      status:   'pending',
      metadata: { deviceId: device.deviceId, userAgent: device.userAgent },
    });

  } catch (err) {
    console.error('notifyAdminsNewDevice error:', err.message);
  }
};