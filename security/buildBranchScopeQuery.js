const User = require('../models/User');


module.exports = function buildBranchScopeQuery(admin){

  if (admin.adminScope?.type === 'GLOBAL') {
    return {};
  }

  return {
    _id: { $in: admin.adminScope.branches }
  };
};
