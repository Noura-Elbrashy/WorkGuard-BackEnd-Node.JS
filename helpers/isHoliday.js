
// const Holiday = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// module.exports = async function isHoliday(date, branchId, userId) {
//   try {
//     const dayStart = normalizeDay(date);
//     const dayEnd = new Date(dayStart);
//     dayEnd.setHours(23, 59, 59, 999);


//     const query = {
//         status: 'active',
//       startDate: { $lte: dayEnd },
//       endDate: { $gte: dayStart },
//       $or: [{ scope: 'global' }]
//     };

//     if (branchId) {
//       query.$or.push({ scope: 'branch', branch: branchId });
//     }

//     if (userId) {
//       query.$or.push({ scope: 'user', user: userId });
//     }

//     const holidays = await Holiday.find(query).lean();
//     if (!holidays.length) return null;

//     const priorityOrder = { user: 3, branch: 2, global: 1 };

//     holidays.sort(
//       (a, b) =>
//         (priorityOrder[b.scope] || 0) -
//         (priorityOrder[a.scope] || 0)
//     );

//     return holidays[0];
//   } catch (err) {
//     console.error('isHoliday error:', err);
//     return null;
//   }
// };


// //===================================================================
// const Holiday = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// const PRIORITY = {
//   user: 3,
//   branch: 2,
//   global: 1
// };

// module.exports = async function isHoliday(date, branchId, userId) {
//   try {
//     const day = normalizeDay(date);
//     const dayEnd = new Date(day);
//     dayEnd.setHours(23, 59, 59, 999);

//     const query = {
//       status: 'active',
//       startDate: { $lte: dayEnd },
//       endDate: { $gte: day },
//       $or: [{ scope: 'global' }]
//     };

//     if (branchId) {
//       query.$or.push({ scope: 'branch', branch: branchId });
//     }

//     if (userId) {
//       query.$or.push({ scope: 'user', user: userId });
//     }

//     const holidays = await Holiday.find(query).lean();
//     if (!holidays.length) return null;

//     // فلترة الإلغاءات الجزئية
//     const valid = holidays.filter(h => {
//       if (!h.cancelFrom) return true;
//       return day < new Date(h.cancelFrom);
//     });

//     if (!valid.length) return null;

//     // أعلى أولوية
//     valid.sort(
//       (a, b) => (PRIORITY[b.scope] || 0) - (PRIORITY[a.scope] || 0)
//     );

//     return valid[0];
//   } catch (err) {
//     console.error('isHoliday error:', err);
//     return null;
//   }
// };



























//-----------------------------

// // helpers/isHoliday.js
// // ✅ tenantId مضاف — بيجيب holidays داخل الشركة بس
// // ✅ المنطق الأصلي محفوظ 100%

// const Holiday    = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// const PRIORITY = { user: 3, branch: 2, global: 1 };

// module.exports = async function isHoliday(date, branchId, userId, tenantId) {
//   try {
//     const day    = normalizeDay(date);
//     const dayEnd = new Date(day); dayEnd.setHours(23, 59, 59, 999);

//     // ✅ tenantId أول حاجة في الـ query
//     const query = {
//       status:    'active',
//       startDate: { $lte: dayEnd },
//       endDate:   { $gte: day },
//       $or:       [{ scope: 'global' }],
//     };

//     if (tenantId) query.tenantId = tenantId;
//     if (branchId) query.$or.push({ scope: 'branch', branch: branchId });
//     if (userId)   query.$or.push({ scope: 'user',   user:   userId });

//     const holidays = await Holiday.find(query).lean();
//     if (!holidays.length) return null;

//     // فلترة الإلغاءات الجزئية
//     const valid = holidays.filter(h => {
//       if (!h.cancelFrom) return true;
//       return day < new Date(h.cancelFrom);
//     });

//     if (!valid.length) return null;

//     // أعلى أولوية
//     valid.sort((a, b) => (PRIORITY[b.scope] || 0) - (PRIORITY[a.scope] || 0));

//     return valid[0];

//   } catch (err) {
//     console.error('isHoliday error:', err);
//     return null;
//   }
// };
















//----------------tz---------------------------------
// helpers/isHoliday.js
 


const Holiday = require('../models/Holiday');
const { normalizeDay, getDayBoundaries, resolveTimezone ,isValidTimezone} = require('./normalizeDay');
const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');

const PRIORITY = { user: 3, branch: 2, global: 1 };

module.exports = async function isHoliday(
  date,
  branchId,
  userId,
  tenantId,
  timezone // optional
) {
  try {
    let tz = timezone;

    // ✅ fallback ذكي
 

if (!isValidTimezone(tz)) {
  let tenant = null;
  let branch = null;

  if (tenantId) {
    tenant = await Tenant.findById(tenantId).select('timezone').lean();
  }

  if (branchId) {
    branch = await Branch.findById(branchId).select('timezone').lean();
  }

  tz = resolveTimezone(branch, tenant);
}

    const day = normalizeDay(date, tz);
    if (!day) return null;

    const bounds = getDayBoundaries(day, tz);
if (!bounds?.queryStart || !bounds?.queryEnd) return null;

const { queryStart: dayStart, queryEnd: dayEnd } = bounds;

    const query = {
      status: 'active',
      startDate: { $lte: dayEnd },
      endDate:   { $gte: dayStart },
      $or: [{ scope: 'global' }],
    };

    if (tenantId) query.tenantId = tenantId;
    if (branchId) query.$or.push({ scope: 'branch', branch: branchId });
    if (userId)   query.$or.push({ scope: 'user', user: userId });

    const holidays = await Holiday.find(query).lean();
    if (!holidays.length) return null;

    const valid = holidays.filter(h => {
      if (!h.cancelFrom) return true;


const holidayTZ =
  isValidTimezone(h.timezone)
   ? h.timezone
   : tz;

const cancelFrom =
 normalizeDay(
   h.cancelFrom,
   holidayTZ
 );
      // const cancelFrom = normalizeDay(h.cancelFrom, tz);


      if (!cancelFrom) return true;
      return day < cancelFrom;
    });

    if (!valid.length) return null;

    const winningHoliday = valid.reduce(
 (best, curr) => {
   if (!best) return curr;

   return (
     (PRIORITY[curr.scope] || 0) >
     (PRIORITY[best.scope] || 0)
   )
    ? curr
    : best;
 },
 null
);

if (!winningHoliday) return null;

// ✅ holiday snapshot timezone
winningHoliday.timezone =
  isValidTimezone(winningHoliday.timezone)
    ? winningHoliday.timezone
    : tz;

return winningHoliday;

    // return valid.reduce((best, curr) => {
    //   if (!best) return curr;
    //   return (PRIORITY[curr.scope] || 0) > (PRIORITY[best.scope] || 0) ? curr : best;
    // }, null);

  } catch (err) {
    console.error('isHoliday error:', err);
    return null;
  }
};