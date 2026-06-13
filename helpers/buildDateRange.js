// const { normalizeDay, resolveTimezone } = require('../helpers/normalizeDay');

// exports.buildDateRange = ({ from, to, period, date } = {}, timezone = 'UTC') => {
//   let startDate = null, endDate = null;

//   const tz = timezone || 'UTC';

//   if (from || to) {
//     if (from) {
//       startDate = normalizeDay(from, tz);
//     }

//     if (to) {
//       endDate = normalizeDay(to, tz);
//       endDate.setUTCHours(23, 59, 59, 999);
//     }

//   } else if (period && date) {
//     const ref = normalizeDay(date, tz);

//     if (period === 'week') {
//       const dayOfWeek = (ref.getUTCDay() + 6) % 7;

//       startDate = new Date(ref);
//       startDate.setUTCDate(ref.getUTCDate() - dayOfWeek);

//       endDate = new Date(startDate);
//       endDate.setUTCDate(startDate.getUTCDate() + 6);
//       endDate.setUTCHours(23, 59, 59, 999);

//     } else if (period === 'month') {
//       startDate = new Date(Date.UTC(
//         ref.getUTCFullYear(),
//         ref.getUTCMonth(),
//         1, 0, 0, 0, 0
//       ));

//       endDate = new Date(Date.UTC(
//         ref.getUTCFullYear(),
//         ref.getUTCMonth() + 1,
//         0, 23, 59, 59, 999
//       ));
//     }
//   }

//   return { startDate, endDate };
// };


const { normalizeDay, getDayBoundaries } = require('../helpers/normalizeDay');

// exports.buildDateRange = ({ from, to, period, date } = {}, timezone = 'UTC') => {
//   let startDate = null, endDate = null;
//   const tz = timezone || 'UTC';

//   if (from || to) {
//     if (from) {
//       const { queryStart } = getDayBoundaries(from, tz);
//       startDate = queryStart;
//     }

//     if (to) {
//       const { queryEnd } = getDayBoundaries(to, tz);
//       endDate = queryEnd;
//     }

//   } else if (period && date) {
//     const ref = normalizeDay(date, tz);
// if (!ref) return { startDate: null, endDate: null };


//     if (period === 'week') {
//       const dayOfWeek = (ref.getUTCDay() + 6) % 7;

//       const start = new Date(ref);
//       start.setUTCDate(ref.getUTCDate() - dayOfWeek);

//       const end = new Date(start);
//       end.setUTCDate(start.getUTCDate() + 6);

//       const { queryStart } = getDayBoundaries(start, tz);
//       const { queryEnd }   = getDayBoundaries(end, tz);

//       startDate = queryStart;
//       endDate   = queryEnd;

//     } else if (period === 'month') {
//       const start = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), 1));
//       const end   = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0));

//       const { queryStart } = getDayBoundaries(start, tz);
//       const { queryEnd }   = getDayBoundaries(end, tz);

//       startDate = queryStart;
//       endDate   = queryEnd;
//     }
//   }

//   return { startDate, endDate };
// };



exports.buildDateRange = ({ from, to, period, date } = {}, timezone = 'UTC') => {
  let startDate = null, endDate = null;
  const tz = timezone || 'UTC';

  // ✅ direct range
  if (from || to) {
    if (from) {
      const { queryStart } = getDayBoundaries(from, tz);
      startDate = queryStart;
    }

    if (to) {
      const { queryEnd } = getDayBoundaries(to, tz);
      endDate = queryEnd;
    }

  }

  // ✅ period logic
  else if (period && date) {
    //const { summaryDate } = getDayBoundaries(date, tz);
const baseDate = new Date(date);
const { summaryDate } = getDayBoundaries(baseDate, tz);
    if (!summaryDate) return { startDate: null, endDate: null };

    if (period === 'week') {
      const dayOfWeek = (summaryDate.getUTCDay() + 6) % 7;

      const start = new Date(summaryDate);
      start.setUTCDate(summaryDate.getUTCDate() - dayOfWeek);

      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 6);

      startDate = getDayBoundaries(start, tz).queryStart;
      endDate   = getDayBoundaries(end, tz).queryEnd;
    }

    else if (period === 'month') {
      const start = new Date(Date.UTC(
        summaryDate.getUTCFullYear(),
        summaryDate.getUTCMonth(),
        1
      ));

      const end = new Date(Date.UTC(
        summaryDate.getUTCFullYear(),
        summaryDate.getUTCMonth() + 1,
        0
      ));

      startDate = getDayBoundaries(start, tz).queryStart;
      endDate   = getDayBoundaries(end, tz).queryEnd;
    }
  }

  return { startDate, endDate };
};