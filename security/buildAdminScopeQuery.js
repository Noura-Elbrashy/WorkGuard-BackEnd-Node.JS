// قبل القراءة

const User = require('../models/User');


module.exports = function buildAdminScopeQuery(admin){

  // GLOBAL → يشوف كله
  if (admin.adminScope?.type === 'GLOBAL') {
    return {};
  }

  const allowedBranches = admin.adminScope.branches;

  return {
    $or: [

      { scope: 'global' },

      {
        scope: 'branch',
        branch: { $in: allowedBranches }
      },

      {
        scope: 'user',
        branch: { $in: allowedBranches }
      }

    ]
  };
};

