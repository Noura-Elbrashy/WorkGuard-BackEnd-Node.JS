
// // helpers/isHoliday.js
 


// const Holiday = require('../models/Holiday');
// const { normalizeDay, getDayBoundaries, resolveTimezone ,isValidTimezone} = require('./normalizeDay');
// const Tenant = require('../models/Tenant');
// const Branch = require('../models/Branch');

// const PRIORITY = { user: 3, branch: 2, global: 1 };

// module.exports = async function isHoliday(
//   date,
//   branchId,
//   userId,
//   tenantId,
//   timezone // optional
// ) {
//   try {
//     let tz = timezone;

//     // ✅ fallback ذكي
 

// if (!isValidTimezone(tz)) {
//   let tenant = null;
//   let branch = null;

//   if (tenantId) {
//     tenant = await Tenant.findById(tenantId).select('timezone').lean();
//   }

//   if (branchId) {
//     branch = await Branch.findById(branchId).select('timezone').lean();
//   }

//   tz = resolveTimezone(branch, tenant);
// }

//     const day = normalizeDay(date, tz);
//     if (!day) return null;

//     const bounds = getDayBoundaries(day, tz);
// if (!bounds?.queryStart || !bounds?.queryEnd) return null;

// const { queryStart: dayStart, queryEnd: dayEnd } = bounds;

//     const query = {
//       status: 'active',
//       startDate: { $lte: dayEnd },
//       endDate:   { $gte: dayStart },
//       $or: [{ scope: 'global' }],
//     };

//     if (tenantId) query.tenantId = tenantId;
//     if (branchId) query.$or.push({ scope: 'branch', branch: branchId });
//     if (userId)   query.$or.push({ scope: 'user', user: userId });

//     const holidays = await Holiday.find(query).lean();
//     if (!holidays.length) return null;

//     const valid = holidays.filter(h => {
//       if (!h.cancelFrom) return true;


// const holidayTZ =
//   isValidTimezone(h.timezone)
//    ? h.timezone
//    : tz;

// const cancelFrom =
//  normalizeDay(
//    h.cancelFrom,
//    holidayTZ
//  );
//       // const cancelFrom = normalizeDay(h.cancelFrom, tz);


//       if (!cancelFrom) return true;
//       return day < cancelFrom;
//     });

//     if (!valid.length) return null;

//     const winningHoliday = valid.reduce(
//  (best, curr) => {
//    if (!best) return curr;

//    return (
//      (PRIORITY[curr.scope] || 0) >
//      (PRIORITY[best.scope] || 0)
//    )
//     ? curr
//     : best;
//  },
//  null
// );

// if (!winningHoliday) return null;

// // ✅ holiday snapshot timezone
// winningHoliday.timezone =
//   isValidTimezone(winningHoliday.timezone)
//     ? winningHoliday.timezone
//     : tz;

// return winningHoliday;

//     // return valid.reduce((best, curr) => {
//     //   if (!best) return curr;
//     //   return (PRIORITY[curr.scope] || 0) > (PRIORITY[best.scope] || 0) ? curr : best;
//     // }, null);

//   } catch (err) {
//     console.error('isHoliday error:', err);
//     return null;
//   }
// };



// helpers/isHoliday.js

const Holiday = require('../models/Holiday');

const {
  normalizeDay,
  getDayBoundaries,
  resolveTimezone,
  isValidTimezone,
} = require('./normalizeDay');

const Tenant = require('../models/Tenant');
const Branch = require('../models/Branch');

const PRIORITY = {
  user: 3,
  branch: 2,
  global: 1,
};

module.exports = async function isHoliday(
  date,
  branchId,
  userId,
  tenantId,
  timezone
) {
  try {
    /* ============================================================
       RESOLVE TIMEZONE
    ============================================================ */

    let tz = timezone;

    if (!isValidTimezone(tz)) {
      let tenant = null;
      let branch = null;

      if (tenantId) {
        tenant = await Tenant.findById(tenantId)
          .select('timezone')
          .lean();
      }

      if (branchId) {
        branch = await Branch.findById(branchId)
          .select('timezone')
          .lean();
      }

      tz = resolveTimezone(
        branch,
        tenant
      );
    }

    /* ============================================================
       REQUESTED DAY
    ============================================================ */

    const day = normalizeDay(
      date,
      tz
    );

    if (!day) {
      return null;
    }

    const bounds =
      getDayBoundaries(
        day,
        tz
      );

    if (
      !bounds?.queryStart ||
      !bounds?.queryEnd
    ) {
      return null;
    }

    const {
      queryStart: dayStart,
      queryEnd: dayEnd,
    } = bounds;

    /* ============================================================
       HOLIDAY QUERY

       IMPORTANT:
       cancelled holidays must also be loaded because a cancelled
       holiday may still be valid BEFORE cancelFrom.

       Example:
       Holiday:    10 → 13
       cancelFrom: 11

       10 = Holiday
       11+ = Not Holiday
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
      status: {
        $in: [
          'active',
          'cancelled',
        ],
      },

      startDate: {
        $lte: dayEnd,
      },

      endDate: {
        $gte: dayStart,
      },

      $or: scopeConditions,
    };

    if (tenantId) {
      query.tenantId = tenantId;
    }

    const holidays =
      await Holiday.find(query).lean();

    if (!holidays.length) {
      return null;
    }

    /* ============================================================
       EXACT HOLIDAY-DAY VALIDATION
       Use the holiday's own timezone.
    ============================================================ */

    const valid =
      holidays.filter(h => {
        const holidayTZ =
          isValidTimezone(h.timezone)
            ? h.timezone
            : tz;

        const holidayStart =
          normalizeDay(
            h.startDate,
            holidayTZ
          );

        const holidayEnd =
          normalizeDay(
            h.endDate,
            holidayTZ
          );

        if (
          !holidayStart ||
          !holidayEnd
        ) {
          return false;
        }

        /*
          Make sure the requested calendar day
          is actually inside the holiday range.
        */

        if (
          day < holidayStart ||
          day > holidayEnd
        ) {
          return false;
        }

        /*
          Partial cancellation boundary:

          Holiday:    10 → 13
          cancelFrom: 11

          10 → valid
          11 → invalid
          12 → invalid
          13 → invalid
        */

        if (h.cancelFrom) {
          const cancelFrom =
            normalizeDay(
              h.cancelFrom,
              holidayTZ
            );

          if (
            cancelFrom &&
            day >= cancelFrom
          ) {
            return false;
          }
        }

        return true;
      });

    if (!valid.length) {
      return null;
    }

    /* ============================================================
       PRIORITY
       user > branch > global
    ============================================================ */

    const winningHoliday =
      valid.reduce(
        (best, curr) => {
          if (!best) {
            return curr;
          }

          return (
            (PRIORITY[curr.scope] || 0) >
            (PRIORITY[best.scope] || 0)
          )
            ? curr
            : best;
        },
        null
      );

    if (!winningHoliday) {
      return null;
    }

    /* ============================================================
       SNAPSHOT TIMEZONE
    ============================================================ */

    winningHoliday.timezone =
      isValidTimezone(
        winningHoliday.timezone
      )
        ? winningHoliday.timezone
        : tz;

    return winningHoliday;

  } catch (err) {
    console.error(
      'isHoliday error:',
      err
    );

    return null;
  }
};