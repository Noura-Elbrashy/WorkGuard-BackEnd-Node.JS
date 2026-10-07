

// helpers/getResponsibleAdmins.js
// ✅ tenantId مطلوب — بنجيب admins داخل نفس الشركة بس

const User = require('../models/User');

async function getResponsibleAdmins(branchId, tenantId) {
  if (!tenantId) throw new Error('[getResponsibleAdmins] tenantId is required');

  const [branchAdmins, globalAdmins] = await Promise.all([
    // ✅ Branch admins — بيشوفوا الفرع ده داخل نفس الشركة
    User.find({
      tenantId,
      role:     'admin',
      branches: branchId,
      isActive: true,
      'adminScope.type': 'BRANCH',
    }).select('email name').lean(),

    // ✅ Global admins — داخل نفس الشركة بس
    User.find({
      tenantId,
      role:     'admin',
      isActive: true,
      'adminScope.type': 'GLOBAL',
    }).select('email name').lean(),
  ]);

  // dedup by email
  const map = new Map();
  [...branchAdmins, ...globalAdmins].forEach(admin => {
    if (admin.email) map.set(admin.email, admin);
  });

  return Array.from(map.values());
}

module.exports = getResponsibleAdmins;