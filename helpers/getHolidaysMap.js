
// // helpers/getHolidaysMap.js
// const Holiday = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// module.exports = async function getHolidaysMap({ 
//   startDate, 
//   endDate, 
//   branchId,
//   userId  // ✅ أضيفي userId
// }) {
//   const start = normalizeDay(startDate);
//   const end = normalizeDay(endDate);


//   // ✅ Priority: user > branch > global
//    const query = {
//     startDate: { $lte: end },
//     endDate: { $gte: start },
//     $or: [{ scope: 'global' }]
//   };

//   if (branchId) {
//     query.$or.push({ scope: 'branch', branch: branchId });
//   }

//   if (userId) {
//     query.$or.push({ scope: 'user', user: userId });
//   }

//   const holidays = await Holiday.find(query).lean();


//   // ✅ Sort by priority: user > branch > global
//   const priorityOrder = { user: 3, branch: 2, global: 1 };

//     // ✅ Map: timestamp -> holiday object
//   const map = new Map();

// holidays.forEach(h => {
//     let d = normalizeDay(h.startDate);
//     const endH = normalizeDay(h.endDate);

//     while (d <= endH) {
//       const ts = d.getTime();
//       const existing = map.get(ts);

//       if (
//         !existing ||
//         priorityOrder[h.scope] > priorityOrder[existing.scope]
//       ) {
//         map.set(ts, h);
//       }

//       d.setDate(d.getDate() + 1);
//     }
//   });

//   return map;

// };

//--- 




















//----------------------------tz
// helpers/getHolidaysMap.js
const Holiday          = require('../models/Holiday');
const { normalizeDay,isValidTimezone } = require('./normalizeDay');
const Tenant           = require('../models/Tenant');

const PRIORITY = { user: 3, branch: 2, global: 1 };

module.exports = async function getHolidaysMap({
  startDate,
  endDate,
  branchId,
  userId,
  tenantId,
  timezone
}) {
  if (!tenantId) throw new Error('[getHolidaysMap] tenantId is required');

  // ✅ جيب tenant timezone
  //const tenant = await Tenant.findById(tenantId).select('timezone').lean();
  //const tz     = tenant?.timezone || 'UTC';
const tz = isValidTimezone(timezone) ? timezone : 'UTC';  // ✅ normalizeDay مع timezone
  const start = normalizeDay(startDate, tz);
  const end   = normalizeDay(endDate,   tz);

  if (!start || !end) {
  throw new Error('[getHolidaysMap] Invalid date range');
}

  const query = {
    tenantId,
    status:    'active',
    startDate: { $lte: end },
    endDate:   { $gte: start },
    $or:       [{ scope: 'global' }],
  };

  if (branchId) query.$or.push({ scope: 'branch', branch: branchId });
  if (userId)   query.$or.push({ scope: 'user',   user:   userId });

  const holidays = await Holiday.find(query).lean();

  const map = new Map();

  for (const h of holidays) {
    // ✅ normalizeDay مع timezone
    // let d            = normalizeDay(h.startDate,  tz);
    // const hEnd       = normalizeDay(h.endDate,    tz);

    const hTz =
  isValidTimezone(h.timezone)
    ? h.timezone
    : tz;

let d = normalizeDay(
  h.startDate,
  hTz
);

const hEnd = normalizeDay(
  h.endDate,
  hTz
);

    if (!d || !hEnd) continue;

    // const cancelFrom = h.cancelFrom ? normalizeDay(h.cancelFrom, tz) : null;


const cancelFromRaw =
 h.cancelFrom
  ? normalizeDay(
      h.cancelFrom,
      hTz
    )
  : null;


const cancelFrom = cancelFromRaw || null;


    while (d <= hEnd && d <= end) {
      // تجاهل الأيام الملغية جزئياً
      if (cancelFrom && d >= cancelFrom) break;

      if (d >= start) {
        const ts       = d.getTime();
        const existing = map.get(ts);

        if (!existing || PRIORITY[h.scope] > PRIORITY[existing.scope]) {
map.set(
 ts,
 {
   ...h,
   timezone:
     isValidTimezone(h.timezone)
       ? h.timezone
       : hTz
 }
);        }
      }

      // ✅ setUTCDate بدل setDate
      d = new Date(d);
      d.setUTCDate(d.getUTCDate() + 1);
    }
  }

  // ✅ الـ map key هو UTC timestamp → iso string للـ caller
  const isoMap = new Map();
  for (const [ts, h] of map) {
    //const iso = normalizeDay(new Date(ts), tz).toISOString().slice(0, 10);
    const iso = new Date(ts).toISOString().slice(0, 10);

    isoMap.set(iso, h);
  }

  return isoMap;
};

// helpers/getHolidaysMap.js
// ✅ tenantId مطلوب — holidays بتاعت الشركة بس

// const Holiday     = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// const PRIORITY = { user: 3, branch: 2, global: 1 };

// module.exports = async function getHolidaysMap({
//   startDate,
//   endDate,
//   branchId,
//   userId,
//   tenantId,   // ✅ مطلوب دايماً
// }) {
//   if (!tenantId) throw new Error('[getHolidaysMap] tenantId is required');

//   const start = normalizeDay(startDate);
//   const end   = normalizeDay(endDate);

//   // ✅ tenantId أول حاجة في الـ query
//   const query = {
//     tenantId,
//     status:    'active',
//     startDate: { $lte: end },
//     endDate:   { $gte: start },
//     $or:       [{ scope: 'global' }],
//   };

//   if (branchId) query.$or.push({ scope: 'branch', branch: branchId });
//   if (userId)   query.$or.push({ scope: 'user',   user:   userId });

//   const holidays = await Holiday.find(query).lean();

//   const map = new Map();

//   for (const h of holidays) {
//     let d              = normalizeDay(h.startDate);
//     const hEnd         = normalizeDay(h.endDate);
//     const cancelFrom   = h.cancelFrom ? normalizeDay(h.cancelFrom) : null;

//     while (d <= hEnd && d <= end) {
//       // تجاهل الأيام الملغية جزئياً
//       if (cancelFrom && d >= cancelFrom) break;

//       if (d >= start) {
//         const ts       = d.getTime();
//         const existing = map.get(ts);

//         if (!existing || PRIORITY[h.scope] > PRIORITY[existing.scope]) {
//           map.set(ts, h);
//         }
//       }

//       d.setDate(d.getDate() + 1);
//     }
//   }

//   return map;
// };

// const Holiday = require('../models/Holiday');
// const normalizeDay = require('./normalizeDay');

// const PRIORITY = {
//   user: 3,
//   branch: 2,
//   global: 1
// };

// module.exports = async function getHolidaysMap({
//   startDate,
//   endDate,
//   branchId,
//   userId
// }) {
//   const start = normalizeDay(startDate);
//   const end = normalizeDay(endDate);

//   const query = {
//     status: 'active',
//     startDate: { $lte: end },
//     endDate: { $gte: start },
//     $or: [{ scope: 'global' }]
//   };

//   if (branchId) {
//     query.$or.push({ scope: 'branch', branch: branchId });
//   }

//   if (userId) {
//     query.$or.push({ scope: 'user', user: userId });
//   }

//   const holidays = await Holiday.find(query).lean();

//   const map = new Map();

//   for (const h of holidays) {
//     let d = normalizeDay(h.startDate);
//     const hEnd = normalizeDay(h.endDate);
//     const cancelFrom = h.cancelFrom ? normalizeDay(h.cancelFrom) : null;

//     while (d <= hEnd && d <= end) {
//       // تجاهل الأيام الملغية جزئيًا
//       if (cancelFrom && d >= cancelFrom) break;

//       if (d >= start) {
//         const ts = d.getTime();
//         const existing = map.get(ts);

//         if (
//           !existing ||
//           PRIORITY[h.scope] > PRIORITY[existing.scope]
//         ) {
//           map.set(ts, h);
//         }
//       }

//       d.setDate(d.getDate() + 1);
//     }
//   }

//   return map;
// };
