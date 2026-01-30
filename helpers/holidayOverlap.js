
const Holiday = require('../models/Holiday');


exports.checkHolidayOverlap = async ({
  startDate,
  endDate,
  scope,
  branch,
  user,
  excludeId = null,
  mode = 'create',      // create | update | activate
  context = 'single'    // single | plan
}) => {
  const query = {
    scope,
    startDate: { $lte: endDate },
    endDate: { $gte: startDate }
  };

  if (mode === 'activate') {
    query.status = 'active';
  } else if (mode === 'create' || mode === 'update') {
    query.status =
      context === 'plan'
        ? ['active']
        : ['active', 'draft'];
  }

  if (scope === 'branch') {
    query.branch = branch;
  }

  if (scope === 'user') {
    query.user = user;
  }

  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  return Holiday.exists(query);
};
 
// exports.checkHolidayOverlap = async ({
//   startDate,
//   endDate,
//   scope,
//   branch,
//   user,
//   excludeId = null,
//    mode = 'create'
// }) => {
//   const query = {
//     scope,
// // status: { $in: ['active', 'draft'] },
//     startDate: { $lte: endDate },
//     endDate: { $gte: startDate }
//   };


  
//   if (mode === 'create') {
//     query.status = { $in: ['active', 'draft'] };
//   }

//   if (mode === 'activate') {
//     query.status = 'active';
//   }
//   // 🔒 scope-specific targeting
//   if (scope === 'branch') {
//     query.branch = branch;
//   }

//   if (scope === 'user') {
//     query.user = user;
//   }

//   if (excludeId) {
//     query._id = { $ne: excludeId };
//   }

//   return await Holiday.exists(query);
// };
