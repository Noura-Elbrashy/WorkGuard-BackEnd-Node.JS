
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



// const Holiday = require('../models/Holiday');

// exports.checkHolidayOverlap = async ({
//   tenantId,
//   startDate,
//   endDate,
//   scope,
//   branch,
//   user,
//   excludeId = null,
//   mode      = 'create',
//   context   = 'single',
// }) => {
//   if (!tenantId) throw new Error('[checkHolidayOverlap] tenantId is required');

//   const query = {
//     tenantId,
//     scope,
//     startDate: { $lte: endDate },
//     endDate:   { $gte: startDate },
//   };

//   if (mode === 'activate') {
//     query.status = 'active';
//   } else if (mode === 'create' || mode === 'update') {
//     query.status = context === 'plan'
//       ? { $in: ['active'] }
//       : { $in: ['active', 'draft'] };
//   }

//   if (scope === 'branch') query.branch = branch;
//   if (scope === 'user')   query.user   = user;
//   if (excludeId)          query._id    = { $ne: excludeId };

//   return Holiday.exists(query);
// };


//-------------------------------tz
const Holiday = require('../models/Holiday');
const { normalizeDay, isValidTimezone } = require('../helpers/normalizeDay');

exports.checkHolidayOverlap = async ({
  tenantId,
  startDate,
  endDate,
  scope,
  branch,
  user,
  excludeId = null,
  mode = 'create',
  context = 'single',
  timezone = null
}) => {
  if (!tenantId) throw new Error('[checkHolidayOverlap] tenantId is required');

// if (!isValidTimezone(timezone)) {
//   timezone = 'UTC';
// }

if (!isValidTimezone(timezone)) {
  throw new Error('[checkHolidayOverlap] invalid timezone');
}

  // ✅ normalize التواريخ
  const start = normalizeDay(startDate, timezone);
  const end   = normalizeDay(endDate, timezone);

if (!start || !end) {
  throw new Error('[checkHolidayOverlap] Invalid date range');
}

if (end < start) {
  throw new Error('[checkHolidayOverlap] endDate must be >= startDate');
}

  const query = {
    tenantId,
    scope,
    startDate: { $lte: end },
    endDate:   { $gte: start },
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