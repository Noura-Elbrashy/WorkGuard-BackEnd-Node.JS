// helpers/calendarDay.js
const { localDateStringToUTC } = require('./normalizeDay');

/** أي قيمة تمثل تاريخ تقويمي (string 'YYYY-MM-DD' أو Date متخزن UTC midnight) → UTC midnight لنفس اليوم، بدون أي timezone */
function toCalendarDay(v) {
  if (!v) return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) {
    const [y, m, d] = v.slice(0, 10).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }
  const x = new Date(v);
  if (isNaN(x.getTime())) return null;
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
}

/** يوم تقويمي → لحظة (ظهر اليوم ده في الـ tz). آمنة تتمرر لـ recalculateDayForUser لأنها بتقع جوه نفس اليوم في أي tz عملي */
function calendarDayToInstant(v, tz = 'UTC') {
  const d = toCalendarDay(v);
  if (!d) return null;
  const midnight = localDateStringToUTC(d.toISOString().slice(0, 10), tz);
  return new Date(midnight.getTime() + 12 * 60 * 60 * 1000);
}

module.exports = { toCalendarDay, calendarDayToInstant };