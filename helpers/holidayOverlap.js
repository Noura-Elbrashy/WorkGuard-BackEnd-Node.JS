
// const Holiday = require('../models/Holiday');


// exports.checkHolidayOverlap = async ({
//   startDate,
//   endDate,
//   scope,
//   branch,
//   user,
//   excludeId = null,
//   mode = 'create',      // create | update | activate
//   context = 'single'    // single | plan
// }) => {
//   const query = {
//     scope,
//     startDate: { $lte: endDate },
//     endDate: { $gte: startDate }
//   };

//   if (mode === 'activate') {
//     query.status = 'active';
//   } else if (mode === 'create' || mode === 'update') {
//     query.status =
//       context === 'plan'
//         ? ['active']
//         : ['active', 'draft'];
//   }

//   if (scope === 'branch') {
//     query.branch = branch;
//   }

//   if (scope === 'user') {
//     query.user = user;
//   }

//   if (excludeId) {
//     query._id = { $ne: excludeId };
//   }

//   return Holiday.exists(query);
// };
 


// helpers/holidayOverlap.js
// ✅ tenantId مطلوب — overlap check داخل نفس الشركة بس

const Holiday = require('../models/Holiday');

exports.checkHolidayOverlap = async ({
  tenantId,             // ✅ مطلوب دايماً
  startDate,
  endDate,
  scope,
  branch,
  user,
  excludeId = null,
  mode      = 'create', // create | update | activate
  context   = 'single', // single | plan
}) => {
  if (!tenantId) throw new Error('[checkHolidayOverlap] tenantId is required');

  // ✅ tenantId أول حاجة في الـ query
  const query = {
    tenantId,
    scope,
    startDate: { $lte: endDate },
    endDate:   { $gte: startDate },
  };

  if (mode === 'activate') {
    query.status = 'active';
  } else if (mode === 'create' || mode === 'update') {
    query.status = context === 'plan'
      ? { $in: ['active'] }
      : { $in: ['active', 'draft'] };
  }

  if (scope === 'branch') query.branch = branch;
  if (scope === 'user')   query.user   = user;
  if (excludeId)          query._id    = { $ne: excludeId };

  return Holiday.exists(query);
};