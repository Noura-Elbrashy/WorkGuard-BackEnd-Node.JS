
const { normalizeDay, getDayBoundaries } = require('../helpers/normalizeDay');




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