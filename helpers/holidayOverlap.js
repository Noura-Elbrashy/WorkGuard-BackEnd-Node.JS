
// const Holiday = require('../models/Holiday');
// const { normalizeDay, isValidTimezone } = require('../helpers/normalizeDay');

// exports.checkHolidayOverlap = async ({
//   tenantId,
//   startDate,
//   endDate,
//   scope,
//   branch,
//   user,
//   excludeId = null,
//   mode = 'create',
//   context = 'single',
//   timezone = null
// }) => {
//   if (!tenantId) throw new Error('[checkHolidayOverlap] tenantId is required');

// // if (!isValidTimezone(timezone)) {
// //   timezone = 'UTC';
// // }

// if (!isValidTimezone(timezone)) {
//   throw new Error('[checkHolidayOverlap] invalid timezone');
// }

//   // ✅ normalize التواريخ
//   const start = normalizeDay(startDate, timezone);
//   const end   = normalizeDay(endDate, timezone);

// if (!start || !end) {
//   throw new Error('[checkHolidayOverlap] Invalid date range');
// }

// if (end < start) {
//   throw new Error('[checkHolidayOverlap] endDate must be >= startDate');
// }

//   const query = {
//     tenantId,
//     scope,
//     startDate: { $lte: end },
//     endDate:   { $gte: start },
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



// helpers/checkHolidayOverlap.js

const Holiday = require('../models/Holiday');
const {
  normalizeDay,
  isValidTimezone,
} = require('../helpers/normalizeDay');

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
  timezone = null,
}) => {
  if (!tenantId) {
    throw new Error(
      '[checkHolidayOverlap] tenantId is required'
    );
  }

  if (!isValidTimezone(timezone)) {
    throw new Error(
      '[checkHolidayOverlap] invalid timezone'
    );
  }

  const start = normalizeDay(
    startDate,
    timezone
  );

  const end = normalizeDay(
    endDate,
    timezone
  );

  if (!start || !end) {
    throw new Error(
      '[checkHolidayOverlap] Invalid date range'
    );
  }

  if (end < start) {
    throw new Error(
      '[checkHolidayOverlap] endDate must be >= startDate'
    );
  }

  const query = {
    tenantId,
    scope,
  };

  /* ============================================================
     ACTIVATE

     Only active holidays matter when activating a draft.
  ============================================================ */

  if (mode === 'activate') {
    query.status = 'active';

    query.startDate = {
      $lte: end,
    };

    query.endDate = {
      $gte: start,
    };
  }

  /* ============================================================
     CREATE / UPDATE

     Active + Draft:
       normal full-range overlap

     Cancelled:
       only the part before cancelFrom remains effective
  ============================================================ */

  else if (
    mode === 'create' ||
    mode === 'update'
  ) {
    // const normalStatuses =
    //   context === 'plan'
    //     ? ['active']
    //     : ['active', 'draft'];
    const normalStatuses = ['active', 'draft'];
    
    query.$or = [
      /* Active / Draft */
      {
        status: {
          $in: normalStatuses,
        },

        startDate: {
          $lte: end,
        },

        endDate: {
          $gte: start,
        },
      },

      /* Cancelled — remaining effective range */
      {
        status: 'cancelled',

        startDate: {
          $lte: end,
        },

        cancelFrom: {
          $gt: start,
        },
      },
    ];
  }

  /* ============================================================
     SCOPE
  ============================================================ */

  if (scope === 'branch') {
    query.branch = branch;
  }

  if (scope === 'user') {
    query.user = user;
  }

  /* ============================================================
     UPDATE SELF-EXCLUSION
  ============================================================ */

  if (excludeId) {
    query._id = {
      $ne: excludeId,
    };
  }

  return Holiday.exists(query);
};