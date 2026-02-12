// helpers/getResponsibleAdmins.js
const User = require('../models/User');

async function getResponsibleAdmins(branchId) {
  const branchAdmins = await User.find({
    role: 'admin',
    branches: branchId,
    isActive: true
  }).select('email name');

  const superAdmins = await User.find({
    role: 'super_admin',
    isActive: true
  }).select('email name');

 
  const map = new Map();

  [...branchAdmins, ...superAdmins].forEach(admin => {
    if (admin.email) {
      map.set(admin.email, admin);
    }
  });

  return Array.from(map.values());
}

module.exports = getResponsibleAdmins;

