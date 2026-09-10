
// // helpers/getHolidaysMap.js
// const Holiday          = require('../models/Holiday');
// const { normalizeDay,isValidTimezone } = require('./normalizeDay');
// const Tenant           = require('../models/Tenant');

// const PRIORITY = { user: 3, branch: 2, global: 1 };

// module.exports = async function getHolidaysMap({
//   startDate,
//   endDate,
//   branchId,
//   userId,
//   tenantId,
//   timezone
// }) {
//   if (!tenantId) throw new Error('[getHolidaysMap] tenantId is required');

//   // ✅ جيب tenant timezone
//   //const tenant = await Tenant.findById(tenantId).select('timezone').lean();
//   //const tz     = tenant?.timezone || 'UTC';
// const tz = isValidTimezone(timezone) ? timezone : 'UTC';  // ✅ normalizeDay مع timezone
//   const start = normalizeDay(startDate, tz);
//   const end   = normalizeDay(endDate,   tz);

//   if (!start || !end) {
//   throw new Error('[getHolidaysMap] Invalid date range');
// }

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
//     // ✅ normalizeDay مع timezone
//     // let d            = normalizeDay(h.startDate,  tz);
//     // const hEnd       = normalizeDay(h.endDate,    tz);

//     const hTz =
//   isValidTimezone(h.timezone)
//     ? h.timezone
//     : tz;

// let d = normalizeDay(
//   h.startDate,
//   hTz
// );

// const hEnd = normalizeDay(
//   h.endDate,
//   hTz
// );

//     if (!d || !hEnd) continue;

//     // const cancelFrom = h.cancelFrom ? normalizeDay(h.cancelFrom, tz) : null;


// const cancelFromRaw =
//  h.cancelFrom
//   ? normalizeDay(
//       h.cancelFrom,
//       hTz
//     )
//   : null;


// const cancelFrom = cancelFromRaw || null;


//     while (d <= hEnd && d <= end) {
//       // تجاهل الأيام الملغية جزئياً
//       if (cancelFrom && d >= cancelFrom) break;

//       if (d >= start) {
//         const ts       = d.getTime();
//         const existing = map.get(ts);

//         if (!existing || PRIORITY[h.scope] > PRIORITY[existing.scope]) {
// map.set(
//  ts,
//  {
//    ...h,
//    timezone:
//      isValidTimezone(h.timezone)
//        ? h.timezone
//        : hTz
//  }
// );        }
//       }

//       // ✅ setUTCDate بدل setDate
//       d = new Date(d);
//       d.setUTCDate(d.getUTCDate() + 1);
//     }
//   }

//   // ✅ الـ map key هو UTC timestamp → iso string للـ caller
//   const isoMap = new Map();
//   for (const [ts, h] of map) {
//     //const iso = normalizeDay(new Date(ts), tz).toISOString().slice(0, 10);
//     const iso = new Date(ts).toISOString().slice(0, 10);

//     isoMap.set(iso, h);
//   }

//   return isoMap;
// };



// helpers/getHolidaysMap.js

const Holiday = require('../models/Holiday');

const {
  normalizeDay,
  isValidTimezone,
} = require('./normalizeDay');

const PRIORITY = {
  user: 3,
  branch: 2,
  global: 1,
};

module.exports = async function getHolidaysMap({
  startDate,
  endDate,
  branchId,
  userId,
  tenantId,
  timezone,
}) {
  if (!tenantId) {
    throw new Error(
      '[getHolidaysMap] tenantId is required'
    );
  }

  /* ============================================================
     REPORT TIMEZONE
  ============================================================ */

  const tz = isValidTimezone(timezone)
    ? timezone
    : 'UTC';

  const start = normalizeDay(
    startDate,
    tz
  );

  const end = normalizeDay(
    endDate,
    tz
  );

  if (!start || !end) {
    throw new Error(
      '[getHolidaysMap] Invalid date range'
    );
  }

  /* ============================================================
     HOLIDAY QUERY

     Active holidays:
       → treated normally.

     Cancelled holidays:
       → still queried only when cancelFrom is after
         the beginning of the requested range.

     This preserves historical days before cancelFrom.
  ============================================================ */

  const scopeConditions = [
    {
      scope: 'global',
    },
  ];

  if (branchId) {
    scopeConditions.push({
      scope: 'branch',
      branch: branchId,
    });
  }

  if (userId) {
    scopeConditions.push({
      scope: 'user',
      user: userId,
    });
  }

  const query = {
    tenantId,

    startDate: {
      $lte: end,
    },

    endDate: {
      $gte: start,
    },

    $or: scopeConditions,

    $and: [
      {
        $or: [
          {
            status: 'active',
          },
          {
            status: 'cancelled',
            cancelFrom: {
              $gt: start,
            },
          },
        ],
      },
    ],
  };

  const holidays =
    await Holiday.find(query).lean();

  /* ============================================================
     BUILD DAY MAP
  ============================================================ */

  const map = new Map();

  for (const h of holidays) {
    /*
      Holiday timezone is the source of truth.
      Fallback → report timezone.
    */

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

    if (!d || !hEnd) {
      continue;
    }

    /*
      cancelFrom is interpreted in the
      holiday's own timezone.
    */

    const cancelFrom =
      h.cancelFrom
        ? normalizeDay(
            h.cancelFrom,
            hTz
          )
        : null;

    /* ==========================================================
       EXPAND HOLIDAY DAY-BY-DAY
    ========================================================== */

    while (
      d <= hEnd &&
      d <= end
    ) {
      /*
        Partial cancellation boundary:

        Holiday: 10 → 13
        cancelFrom: 11

        10 → Holiday
        11 → stop
        12 → stop
        13 → stop
      */

      if (
        cancelFrom &&
        d >= cancelFrom
      ) {
        break;
      }

      if (d >= start) {
        const ts =
          d.getTime();

        const existing =
          map.get(ts);

        if (
          !existing ||
          PRIORITY[h.scope] >
            PRIORITY[existing.scope]
        ) {
          map.set(
            ts,
            {
              ...h,
              timezone: hTz,
            }
          );
        }
      }

      /*
        UTC calendar-day increment.
        Prevents server-local timezone effects.
      */

      d = new Date(d);

      d.setUTCDate(
        d.getUTCDate() + 1
      );
    }
  }

  /* ============================================================
     MAP KEYS → YYYY-MM-DD
  ============================================================ */

  const isoMap = new Map();

  for (
    const [ts, holiday] of map
  ) {
    const iso =
      new Date(ts)
        .toISOString()
        .slice(0, 10);

    isoMap.set(
      iso,
      holiday
    );
  }

  return isoMap;
};
